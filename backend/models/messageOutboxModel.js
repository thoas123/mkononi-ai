const { pool } = require("../config/db");

// OUTBOX RETRY CONFIGURATION
const BASE_RETRY_DELAY_SECONDS = 30;
const MAX_RETRY_DELAY_SECONDS = 900;
const STALE_LOCK_MINUTES = 5;

// VALIDATE REQUIRED POSITIVE IDs
function validateId(value, fieldName) {
  if (
    value === undefined ||
    value === null ||
    !/^[1-9]\d*$/.test(String(value))
  ) {
    throw new Error(`${fieldName} must be a positive integer.`);
  }
}

// VALIDATE WORKER ID
function validateWorkerId(workerId) {
  if (
    typeof workerId !== "string" ||
    !workerId.trim() ||
    workerId.length > 100
  ) {
    throw new Error("A valid worker ID is required.");
  }
}

// GET OUTBOX JOB BY ID
async function getOutboxJobById(outboxId) {
  validateId(outboxId, "Outbox ID");

  const [rows] = await pool.execute(
    `SELECT *
         FROM message_outbox
         WHERE outbox_id = ?
         LIMIT 1`,
    [outboxId],
  );

  return rows[0] || null;
}

// GET OUTBOX JOB BY MESSAGE ID
async function getOutboxJobByMessageId(messageId) {
  validateId(messageId, "Message ID");

  const [rows] = await pool.execute(
    `SELECT *
         FROM message_outbox
         WHERE message_id = ?
         LIMIT 1`,
    [messageId],
  );

  return rows[0] || null;
}

// MARK EXHAUSTED JOBS AS FAILED
async function markExhaustedOutboxJobs(connection) {
  await connection.execute(
    `UPDATE message_outbox
         SET
            status = 'failed',
            locked_at = NULL,
            locked_by = NULL,
            last_error = 'Maximum delivery attempts exceeded.'
         WHERE attempts >= max_attempts
         AND (
            status = 'pending'
            OR (
                status = 'processing'
                AND (
                    locked_at IS NULL
                    OR locked_at <= DATE_SUB(
                        CURRENT_TIMESTAMP,
                        INTERVAL ? MINUTE
                    )
                )
            )
         )`,
    [STALE_LOCK_MINUTES],
  );
}

// CLAIM THE NEXT AVAILABLE OUTGOING MESSAGE
async function claimNextOutboxJob(workerId) {
  validateWorkerId(workerId);

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // MARK EXHAUSTED JOBS.
    await markExhaustedOutboxJobs(connection);

    // FIND AN AVAILABLE JOB.
    // SKIP LOCKED ALLOWS OTHER WORKERS TO CLAIM
    // DIFFERENT JOBS WITHOUT WAITING FOR THIS ROW.
    const [jobs] = await connection.execute(
      `SELECT outbox_id
             FROM message_outbox
             WHERE
                attempts < max_attempts
                AND (
                    (
                        status = 'pending'
                        AND available_at <= CURRENT_TIMESTAMP
                    )
                    OR
                    (
                        status = 'processing'
                        AND locked_at IS NOT NULL
                        AND locked_at <= DATE_SUB(
                            CURRENT_TIMESTAMP,
                            INTERVAL ? MINUTE
                        )
                    )
                )
             ORDER BY available_at ASC, outbox_id ASC
             LIMIT 1
             FOR UPDATE SKIP LOCKED`,
      [STALE_LOCK_MINUTES],
    );

    if (jobs.length === 0) {
      await connection.commit();
      return null;
    }

    const outboxId = jobs[0].outbox_id;

    // CLAIM THE JOB AND INCREMENT ATTEMPTS.
    const [updateResult] = await connection.execute(
      `UPDATE message_outbox
             SET
                status = 'processing',
                attempts = attempts + 1,
                locked_at = CURRENT_TIMESTAMP,
                locked_by = ?,
                last_error = NULL
             WHERE outbox_id = ?
             AND attempts < max_attempts
             AND (
                status = 'pending'
                OR (
                    status = 'processing'
                    AND locked_at <= DATE_SUB(
                        CURRENT_TIMESTAMP,
                        INTERVAL ? MINUTE
                    )
                )
             )`,
      [workerId, outboxId, STALE_LOCK_MINUTES],
    );

    if (updateResult.affectedRows !== 1) {
      throw new Error("Unable to claim the outbox job.");
    }

    // RETRIEVE THE CLAIMED JOB WITH MESSAGE DETAILS.
    const [claimedJobs] = await connection.execute(
      `SELECT
                o.outbox_id,
                o.business_id,
                o.conversation_id,
                o.message_id,
                o.status AS outbox_status,
                o.attempts,
                o.max_attempts,
                o.locked_at,
                o.locked_by,

                m.external_message_id,
                m.sender_type,
                m.message_type,
                m.message_content,
                m.media_url,
                m.delivery_status,

                c.customer_id,
                c.channel,
                c.status AS conversation_status

             FROM message_outbox o

             INNER JOIN messages m
                ON m.message_id = o.message_id
                AND m.business_id = o.business_id
                AND m.conversation_id = o.conversation_id

             INNER JOIN conversations c
                ON c.conversation_id = o.conversation_id
                AND c.business_id = o.business_id

             WHERE o.outbox_id = ?
             AND o.status = 'processing'
             AND o.locked_by = ?
             LIMIT 1`,
      [outboxId, workerId],
    );

    if (claimedJobs.length === 0) {
      throw new Error("The claimed outbox job could not be retrieved.");
    }

    await connection.commit();

    return claimedJobs[0];
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

// MARK AN OUTBOX JOB AS SUCCESSFULLY SENT
async function markOutboxJobAsSent(outboxId, workerId) {
  validateId(outboxId, "Outbox ID");
  validateWorkerId(workerId);

  const [result] = await pool.execute(
    `UPDATE message_outbox
         SET
            status = 'sent',
            sent_at = CURRENT_TIMESTAMP,
            locked_at = NULL,
            locked_by = NULL,
            last_error = NULL
         WHERE outbox_id = ?
         AND status = 'processing'
         AND locked_by = ?`,
    [outboxId, workerId],
  );

  if (result.affectedRows === 0) {
    const existingJob = await getOutboxJobById(outboxId);

    if (existingJob && existingJob.status === "sent") {
      return existingJob;
    }

    throw new Error(
      "The outbox job could not be marked as sent. " +
        "It may no longer be owned by this worker.",
    );
  }

  return getOutboxJobById(outboxId);
}

// MARK AN OUTBOX JOB AS FAILED OR SCHEDULE A RETRY
async function markOutboxJobAsFailed(
  outboxId,
  workerId,
  error,
  retryable = true,
) {
  validateId(outboxId, "Outbox ID");
  validateWorkerId(workerId);

  if (typeof retryable !== "boolean") {
    throw new Error("Retryable must be a boolean value.");
  }

  const errorMessage =
    error instanceof Error
      ? error.message
      : String(error || "Unknown message delivery error.");

  const lastError = errorMessage.substring(0, 5000);

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // LOCK THE JOB.
    const [jobs] = await connection.execute(
      `SELECT
                outbox_id,
                attempts,
                max_attempts,
                status,
                locked_by
             FROM message_outbox
             WHERE outbox_id = ?
             LIMIT 1
             FOR UPDATE`,
      [outboxId],
    );

    if (jobs.length === 0) {
      throw new Error("Outbox job not found.");
    }

    const job = jobs[0];

    // VERIFY WORKER OWNERSHIP.
    if (job.status !== "processing" || job.locked_by !== workerId) {
      throw new Error("This worker does not own the outbox job.");
    }

    const shouldRetry = retryable && job.attempts < job.max_attempts;

    if (shouldRetry) {
      // EXPONENTIAL BACKOFF.
      const retryDelaySeconds = Math.min(
        BASE_RETRY_DELAY_SECONDS * Math.pow(2, Math.max(0, job.attempts - 1)),
        MAX_RETRY_DELAY_SECONDS,
      );

      await connection.execute(
        `UPDATE message_outbox
                 SET
                    status = 'pending',
                    available_at = DATE_ADD(
                        CURRENT_TIMESTAMP,
                        INTERVAL ? SECOND
                    ),
                    locked_at = NULL,
                    locked_by = NULL,
                    last_error = ?
                 WHERE outbox_id = ?`,
        [retryDelaySeconds, lastError, outboxId],
      );
    } else {
      // PERMANENT FAILURE OR RETRIES EXHAUSTED.
      await connection.execute(
        `UPDATE message_outbox
                 SET
                    status = 'failed',
                    locked_at = NULL,
                    locked_by = NULL,
                    last_error = ?
                 WHERE outbox_id = ?`,
        [lastError, outboxId],
      );
    }

    await connection.commit();

    return getOutboxJobById(outboxId);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

// EXPORT MODEL FUNCTIONS
module.exports = {
  getOutboxJobById,
  getOutboxJobByMessageId,
  claimNextOutboxJob,
  markOutboxJobAsSent,
  markOutboxJobAsFailed,
};
