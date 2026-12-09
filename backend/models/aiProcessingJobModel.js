
const { pool } = require("../config/db");

const BASE_RETRY_DELAY_SECONDS = 30;
const MAX_RETRY_DELAY_SECONDS = 900;
const STALE_LOCK_MINUTES = 5;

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

// CALCULATE EXPONENTIAL RETRY DELAY
function getRetryDelay(attempts) {
    const delay =
        BASE_RETRY_DELAY_SECONDS *
        Math.pow(2, Math.max(0, attempts - 1));

    return Math.min(
        delay,
        MAX_RETRY_DELAY_SECONDS
    );
}

// GET AI JOB BY ID
async function getAIProcessingJobById(jobId) {
    const [rows] = await pool.execute(
        `SELECT
            job_id,
            business_id,
            conversation_id,
            source_message_id,
            status,
            attempts,
            max_attempts,
            available_at,
            locked_at,
            locked_by,
            last_error,
            created_at,
            updated_at,
            completed_at
         FROM ai_processing_jobs
         WHERE job_id = ?
         LIMIT 1`,
        [jobId]
    );

    return rows[0] || null;
}

// GET AI JOB BY SOURCE MESSAGE
async function getAIProcessingJobBySourceMessage(
    sourceMessageId,
    businessId
) {
    const [rows] = await pool.execute(
        `SELECT
            job_id,
            business_id,
            conversation_id,
            source_message_id,
            status,
            attempts,
            max_attempts,
            available_at,
            locked_at,
            locked_by,
            last_error,
            created_at,
            updated_at,
            completed_at
         FROM ai_processing_jobs
         WHERE
            source_message_id = ?
            AND business_id = ?
         LIMIT 1`,
        [sourceMessageId, businessId]
    );

    return rows[0] || null;
}

// CLAIM NEXT AVAILABLE AI JOB
async function claimNextAIProcessingJob(workerId) {
    validateWorkerId(workerId);

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        // Move exhausted jobs to failed if their worker
        // crashed or they can no longer be retried.
        await connection.execute(
            `UPDATE ai_processing_jobs
             SET
                status = 'failed',
                locked_at = NULL,
                locked_by = NULL,
                last_error = COALESCE(
                    last_error,
                    'Maximum processing attempts reached.'
                )
             WHERE
                attempts >= max_attempts
                AND (
                    status = 'pending'
                    OR (
                        status = 'processing'
                        AND locked_at <= DATE_SUB(
                            NOW(),
                            INTERVAL ? MINUTE
                        )
                    )
                )`,
            [STALE_LOCK_MINUTES]
        );

        // Find one available job.
        // FOR UPDATE prevents simultaneous workers from
        // claiming the same job.
        const [jobs] = await connection.execute(
            `SELECT
                job_id
             FROM ai_processing_jobs
             WHERE
                attempts < max_attempts
                AND (
                    (
                        status = 'pending'
                        AND available_at <= NOW()
                    )
                    OR
                    (
                        status = 'processing'
                        AND locked_at <= DATE_SUB(
                            NOW(),
                            INTERVAL ? MINUTE
                        )
                    )
                )
             ORDER BY
                available_at ASC,
                job_id ASC
             LIMIT 1
             FOR UPDATE`,
            [STALE_LOCK_MINUTES]
        );

        if (jobs.length === 0) {
            await connection.commit();
            return null;
        }

        const jobId = jobs[0].job_id;

        // Lock the selected job for this worker.
        const [updateResult] = await connection.execute(
            `UPDATE ai_processing_jobs
             SET
                status = 'processing',
                attempts = attempts + 1,
                locked_at = NOW(),
                locked_by = ?
             WHERE
                job_id = ?
                AND attempts < max_attempts`,
            [workerId, jobId]
        );

        if (updateResult.affectedRows !== 1) {
            throw new Error(
                "Unable to claim the AI-processing job."
            );
        }

        // Retrieve the claimed job and its related data.
        const [claimedJobs] = await connection.execute(
            `SELECT
                j.job_id,
                j.business_id,
                j.conversation_id,
                j.source_message_id,
                j.status AS job_status,
                j.attempts,
                j.max_attempts,
                j.available_at,
                j.locked_at,
                j.locked_by,
                j.last_error,

                m.sender_type,
                m.message_type,
                m.message_content,
                m.media_url,
                m.external_message_id,
                m.delivery_status,
                m.created_at AS message_created_at,

                c.customer_id,
                c.assigned_member_id,
                c.channel,
                c.status AS conversation_status

             FROM ai_processing_jobs j

             INNER JOIN messages m
                ON m.message_id = j.source_message_id

             INNER JOIN conversations c
                ON c.conversation_id = j.conversation_id
                AND c.business_id = j.business_id

             WHERE
                j.job_id = ?
                AND j.status = 'processing'
                AND j.locked_by = ?
             LIMIT 1`,
            [jobId, workerId]
        );

        if (claimedJobs.length === 0) {
            throw new Error(
                "Claimed AI job could not be retrieved."
            );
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

// MARK AI JOB AS COMPLETED
async function markAIProcessingJobAsCompleted(
    jobId,
    workerId
) {
    validateWorkerId(workerId);

    const [result] = await pool.execute(
        `UPDATE ai_processing_jobs
         SET
            status = 'completed',
            completed_at = NOW(),
            locked_at = NULL,
            locked_by = NULL,
            last_error = NULL
         WHERE
            job_id = ?
            AND status = 'processing'
            AND locked_by = ?`,
        [jobId, workerId]
    );

    if (result.affectedRows === 0) {
        const existingJob = await getAIProcessingJobById(
            jobId
        );

        if (
            existingJob &&
            existingJob.status === "completed"
        ) {
            return existingJob;
        }

        throw new Error(
            "AI job could not be marked as completed. The worker may no longer own the job."
        );
    }

    return getAIProcessingJobById(jobId);
}

// MARK AI JOB AS FAILED OR SCHEDULE RETRY
async function markAIProcessingJobAsFailed(
    jobId,
    workerId,
    error,
    retryable = true
) {
    validateWorkerId(workerId);

    const errorMessage =
        error instanceof Error
            ? error.message
            : String(error || "Unknown AI-processing error.");

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [jobs] = await connection.execute(
            `SELECT
                job_id,
                status,
                attempts,
                max_attempts,
                locked_by
             FROM ai_processing_jobs
             WHERE job_id = ?
             FOR UPDATE`,
            [jobId]
        );

        if (jobs.length === 0) {
            throw new Error("AI-processing job not found.");
        }

        const job = jobs[0];

        if (
            job.status !== "processing" ||
            job.locked_by !== workerId
        ) {
            throw new Error(
                "This worker does not own the AI-processing job."
            );
        }

        const shouldRetry =
            retryable &&
            job.attempts < job.max_attempts;

        const safeErrorMessage = errorMessage.slice(0, 5000);

        if (shouldRetry) {
            const retryDelay = getRetryDelay(
                job.attempts
            );

            await connection.execute(
                `UPDATE ai_processing_jobs
                 SET
                    status = 'pending',
                    available_at = DATE_ADD(
                        NOW(),
                        INTERVAL ? SECOND
                    ),
                    locked_at = NULL,
                    locked_by = NULL,
                    last_error = ?
                 WHERE
                    job_id = ?
                    AND status = 'processing'
                    AND locked_by = ?`,
                [
                    retryDelay,
                    safeErrorMessage,
                    jobId,
                    workerId
                ]
            );

        } else {
            await connection.execute(
                `UPDATE ai_processing_jobs
                 SET
                    status = 'failed',
                    locked_at = NULL,
                    locked_by = NULL,
                    last_error = ?
                 WHERE
                    job_id = ?
                    AND status = 'processing'
                    AND locked_by = ?`,
                [
                    safeErrorMessage,
                    jobId,
                    workerId
                ]
            );
        }

        await connection.commit();

        return getAIProcessingJobById(jobId);

    } catch (error) {
        await connection.rollback();
        throw error;

    } finally {
        connection.release();
    }
}

// EXPORT MODEL FUNCTIONS
module.exports = {
    getAIProcessingJobById,
    getAIProcessingJobBySourceMessage,
    claimNextAIProcessingJob,
    markAIProcessingJobAsCompleted,
    markAIProcessingJobAsFailed
};