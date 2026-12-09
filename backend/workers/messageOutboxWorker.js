
const os = require("os");
const crypto = require("crypto");

const {
    processNextOutboxMessage
} = require("../services/outboundMessageService");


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
let wakeSleep = null;


// WAIT BETWEEN POLLS
// ALLOWS SHUTDOWN TO INTERRUPT THE WAIT.
function sleep(milliseconds) {
    return new Promise((resolve) => {
        let completed = false;

        const finish = () => {
            if (completed) {
                return;
            }

            completed = true;

            clearTimeout(timer);

            if (wakeSleep === finish) {
                wakeSleep = null;
            }

            resolve();
        };

        const timer = setTimeout(
            finish,
            milliseconds
        );

        wakeSleep = finish;
    });
}


// PROCESS AVAILABLE OUTBOX JOBS
async function runWorker() {
    if (isRunning) {
        console.log(
            "[Message Outbox Worker] Worker is already running."
        );

        return activeWorkerPromise;
    }

    isRunning = true;
    isStopping = false;

    console.log(
        `[Message Outbox Worker] Started. Worker ID: ${WORKER_ID}`
    );

    try {
        while (!isStopping) {
            try {
                const result = await processNextOutboxMessage(
                    WORKER_ID
                );

                if (result.processed) {
                    if (result.success) {
                        console.log(
                            "[Message Outbox Worker] Message sent:",
                            result.messageId
                        );

                        if (result.alreadyAccepted) {
                            console.log(
                                "[Message Outbox Worker] Existing Meta acceptance recovered:",
                                result.messageId
                            );
                        }

                    } else {
                        console.error(
                            "[Message Outbox Worker] Message processing failed:",
                            result.messageId,
                            result.error
                        );

                        if (result.uncertainDelivery) {
                            console.error(
                                "[Message Outbox Worker] DELIVERY REQUIRES MANUAL RECONCILIATION:",
                                result.messageId
                            );
                        }

                        if (result.skipped) {
                            console.log(
                                "[Message Outbox Worker] Message suppressed:",
                                result.messageId
                            );
                        }
                    }

                } else {
                    // NO JOB AVAILABLE.
                    await sleep(POLL_INTERVAL_MS);
                }

            } catch (error) {
                console.error(
                    "[Message Outbox Worker] Worker error:",
                    error.message
                );

                // AVOID RAPID RETRIES DURING DATABASE OR SERVICE FAILURES.
                if (!isStopping) {
                    await sleep(POLL_INTERVAL_MS);
                }
            }
        }

    } finally {
        isRunning = false;
        isStopping = false;
        activeWorkerPromise = null;
        wakeSleep = null;

        console.log(
            "[Message Outbox Worker] Stopped."
        );
    }
}


// START THE WORKER
function startMessageOutboxWorker() {
    if (isRunning) {
        return activeWorkerPromise;
    }

    activeWorkerPromise = runWorker();

    return activeWorkerPromise;
}


// GRACEFUL SHUTDOWN
async function stopMessageOutboxWorker() {
    if (!isRunning) {
        return;
    }

    console.log(
        "[Message Outbox Worker] Shutdown requested."
    );

    isStopping = true;

    // INTERRUPT THE POLLING SLEEP.
    if (wakeSleep) {
        wakeSleep();
    }

    // WAIT FOR THE CURRENT DELIVERY OPERATION TO FINISH.
    if (activeWorkerPromise) {
        await activeWorkerPromise;
    }
}


// EXPORT WORKER FUNCTIONS
module.exports = {
    startMessageOutboxWorker,
    stopMessageOutboxWorker
};
