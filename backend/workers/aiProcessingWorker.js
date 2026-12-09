
const os = require("os");
const crypto = require("crypto");

const {
    claimNextAIProcessingJob,
    markAIProcessingJobAsCompleted,
    markAIProcessingJobAsFailed
} = require("../models/aiProcessingJobModel");

const {
    processAIProcessingJob
} = require("../services/aiProcessingService");

// WORKER CONFIGURATION
const POLL_INTERVAL_MS = 3000;

// UNIQUE WORKER ID
const WORKER_ID = [
    os.hostname(),
    process.pid,
    crypto.randomBytes(4).toString("hex")
].join("-");

// WORKER STATE
let isRunning = false;
let isStopping = false;
let activeWorkerPromise = null;

// WAIT BETWEEN POLLS
function sleep(milliseconds) {
    return new Promise((resolve) => {
        setTimeout(resolve, milliseconds);
    });
}

// DETERMINE WHETHER AN ERROR CAN BE RETRIED
function isRetryableError(error) {
    const statusCode = Number(error?.status || error?.statusCode);

    if (statusCode) {
        return (
            statusCode === 408 ||
            statusCode === 429 ||
            statusCode >= 500
        );
    }

    const nonRetryableCodes = [
        "ER_BAD_FIELD_ERROR",
        "ER_NO_REFERENCED_ROW_2",
        "ER_DUP_ENTRY",
        "ER_DATA_TOO_LONG",
        "ER_TRUNCATED_WRONG_VALUE"
    ];

    if (nonRetryableCodes.includes(error?.code)) {
        return false;
    }

    // Unknown, database, and network errors receive
    // a limited number of retries.
    return true;
}

// PROCESS ONE AI JOB
async function processNextAIJob() {
    const job = await claimNextAIProcessingJob(
        WORKER_ID
    );

    if (!job) {
        return {
            processed: false
        };
    }

    try {
        const result = await processAIProcessingJob(job);

        await markAIProcessingJobAsCompleted(
            job.job_id,
            WORKER_ID
        );

        return {
            processed: true,
            success: true,
            jobId: job.job_id,
            result
        };

    } catch (error) {
        console.error(
            "[AI Processing Worker] Job failed:",
            job.job_id,
            error.message
        );

        try {
            await markAIProcessingJobAsFailed(
                job.job_id,
                WORKER_ID,
                error,
                isRetryableError(error)
            );

        } catch (markError) {
            console.error(
                "[AI Processing Worker] Unable to update failed job:",
                job.job_id,
                markError.message
            );

            throw markError;
        }

        return {
            processed: true,
            success: false,
            jobId: job.job_id,
            error: error.message
        };
    }
}

// RUN THE WORKER LOOP
async function runAIProcessingWorker() {
    if (isRunning) {
        console.log(
            "[AI Processing Worker] Worker is already running."
        );

        return;
    }

    isRunning = true;
    isStopping = false;

    console.log(
        `[AI Processing Worker] Started. Worker ID: ${WORKER_ID}`
    );

    try {
        while (!isStopping) {
            try {
                const result = await processNextAIJob();

                if (result.processed) {
                    if (result.success) {
                        console.log(
                            "[AI Processing Worker] Job completed:",
                            result.jobId
                        );
                    } else {
                        console.error(
                            "[AI Processing Worker] Job processing failed:",
                            result.jobId,
                            result.error
                        );
                    }
                } else {
                    await sleep(POLL_INTERVAL_MS);
                }

            } catch (error) {
                console.error(
                    "[AI Processing Worker] Worker error:",
                    error.message
                );

                await sleep(POLL_INTERVAL_MS);
            }
        }

    } finally {
        isRunning = false;
        activeWorkerPromise = null;

        console.log(
            "[AI Processing Worker] Stopped."
        );
    }
}

// START THE WORKER
function startAIProcessingWorker() {
    if (isRunning) {
        return activeWorkerPromise;
    }

    activeWorkerPromise = runAIProcessingWorker();

    return activeWorkerPromise;
}

// GRACEFUL SHUTDOWN
async function stopAIProcessingWorker() {
    if (!isRunning) {
        return;
    }

    console.log(
        "[AI Processing Worker] Shutdown requested."
    );

    isStopping = true;

    if (activeWorkerPromise) {
        await activeWorkerPromise;
    }
}

// EXPORT WORKER FUNCTIONS
module.exports = {
    startAIProcessingWorker,
    stopAIProcessingWorker
};