
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");

require("dotenv").config();

const {
    pool,
    testDatabaseConnection
} = require("./config/db");

const {
    notFound,
    errorHandler
} = require("./middleware/errorMiddleware");

// WORKERS
const {
    startAIProcessingWorker,
    stopAIProcessingWorker
} = require("./workers/aiProcessingWorker");

const {
    startMessageOutboxWorker,
    stopMessageOutboxWorker
} = require("./workers/messageOutboxWorker");

// APPLICATION ROUTES
const authRoutes = require("./routes/authRoutes");
const businessRoutes = require("./routes/businessRoutes");
const businessMemberRoutes = require("./routes/businessMemberRoutes");
const aiSettingsRoutes = require("./routes/aiSettingsRoutes");
const knowledgeDocumentRoutes = require("./routes/knowledgeDocumentRoutes");
const conversationRoutes = require("./routes/conversationRoutes");
const messageRoutes = require("./routes/messageRoutes");
const customerRoutes = require("./routes/customerRoutes");
const whatsappAccountRoutes = require("./routes/whatsappAccountRoutes");
const whatsappWebhookRoutes = require("./routes/whatsappWebhookRoutes");
const aiRoutes = require("./routes/aiRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");

// ==========================================
// INITIALIZE EXPRESS
// ==========================================

const app = express();

const PORT = Number(process.env.PORT) || 5000;

// ==========================================
// SERVER STATE
// ==========================================

let server = null;
let isShuttingDown = false;
let shutdownPromise = null;

// ==========================================
// MIDDLEWARE CONFIGURATION
// ==========================================

app.use(helmet());

app.use(
    cors({
        origin: process.env.CLIENT_URL || "http://localhost:5173",
        credentials: true
    })
);

// WHATSAPP WEBHOOK JSON PARSER
// PRESERVE RAW BODY FOR META SIGNATURE VERIFICATION.

app.use(
    "/api/webhooks/whatsapp",
    express.json({
        limit: "1mb",
        verify: (req, res, buffer) => {
            req.rawBody = Buffer.from(buffer);
        }
    })
);

// GENERAL JSON PARSER
app.use(
    express.json({
        limit: "10kb"
    })
);

app.use(
    express.urlencoded({
        extended: true,
        limit: "10kb"
    })
);

// ==========================================
// BASIC API ROUTES
// ==========================================

app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Welcome to Mkononi AI API",
        version: "1.0.0"
    });
});

// ==========================================
// API HEALTH CHECK
// ==========================================

app.get("/api/health", async (req, res) => {
    try {
        const [rows] = await pool.execute(
            "SELECT 1 AS database_status"
        );

        res.status(200).json({
            success: true,
            message: "Mkononi AI API is running",
            database: rows[0].database_status === 1
                ? "Connected"
                : "Disconnected"
        });

    } catch (error) {
        console.error(
            "Health check failed:",
            error.message
        );

        res.status(503).json({
            success: false,
            message: "API is running but database is unavailable"
        });
    }
});

// ==========================================
// APPLICATION ROUTES
// ==========================================

app.use("/api/auth", authRoutes);

app.use("/api/businesses", businessRoutes);
app.use("/api/businesses", businessMemberRoutes);

app.use("/api/ai-settings", aiSettingsRoutes);

app.use("/api/knowledge-documents", knowledgeDocumentRoutes);

app.use("/api/conversations", conversationRoutes);

app.use("/api/messages", messageRoutes);

app.use("/api/customers", customerRoutes);

app.use("/api/whatsapp-accounts", whatsappAccountRoutes);

app.use("/api/webhooks/whatsapp", whatsappWebhookRoutes);

app.use("/api/ai", aiRoutes);

app.use("/api/notifications", notificationRoutes);

app.use("/api/dashboard", dashboardRoutes);

// ==========================================
// ERROR HANDLING
// ==========================================

app.use(notFound);

app.use(errorHandler);

// ==========================================
// HTTP SERVER SHUTDOWN
// ==========================================

function closeHttpServer() {
    return new Promise((resolve, reject) => {
        if (!server || !server.listening) {
            resolve();
            return;
        }

        server.close((error) => {
            if (error) {
                reject(error);
                return;
            }

            console.log(
                "[Server] HTTP server closed."
            );

            resolve();
        });
    });
}

// ==========================================
// GRACEFUL APPLICATION SHUTDOWN
// ==========================================

async function shutdown(signal = "UNKNOWN") {
    if (shutdownPromise) {
        return shutdownPromise;
    }

    isShuttingDown = true;

    console.log(
        `\n[Server] ${signal} received. Starting graceful shutdown...`
    );

    shutdownPromise = (async () => {
        try {
            // STOP ACCEPTING NEW HTTP REQUESTS.
            await closeHttpServer();

            console.log(
                "[Server] Stopping background workers..."
            );

            // WAIT FOR ACTIVE WORKER OPERATIONS TO FINISH.
            const workerResults = await Promise.allSettled([
                stopAIProcessingWorker(),
                stopMessageOutboxWorker()
            ]);

            workerResults.forEach((result, index) => {
                if (result.status === "rejected") {
                    console.error(
                        `[Server] Worker ${index + 1} shutdown failed:`,
                        result.reason
                    );
                }
            });

            console.log(
                "[Server] Background workers stopped."
            );

        } catch (error) {
            console.error(
                "[Server] Error while closing HTTP server:",
                error.message
            );

        } finally {
            // CLOSE MYSQL CONNECTION POOL AFTER WORKERS STOP.
            try {
                await pool.end();

                console.log(
                    "[Server] MySQL connection pool closed."
                );

            } catch (error) {
                console.error(
                    "[Server] Database shutdown failed:",
                    error.message
                );
            }

            console.log(
                "[Server] Graceful shutdown completed."
            );
        }
    })();

    return shutdownPromise;
}

// ==========================================
// SERVER STARTUP
// ==========================================

async function startServer() {
    try {
        // VERIFY DATABASE CONNECTION FIRST.
        const databaseConnected = await testDatabaseConnection();

        if (!databaseConnected) {
            throw new Error(
                "Database connection failed."
            );
        }

        console.log(
            "[Server] Database connection verified."
        );

        // START HTTP SERVER.
        server = app.listen(PORT);

        // WAIT UNTIL THE SERVER IS ACTUALLY LISTENING.
        await new Promise((resolve, reject) => {
            server.once("listening", resolve);
            server.once("error", reject);
        });

        console.log("-----------------------------------");
        console.log("Mkononi AI Backend Started");
        console.log(`Server running on port ${PORT}`);
        console.log(`API URL: http://localhost:${PORT}`);
        console.log("-----------------------------------");

        // START BACKGROUND WORKERS.
        // THESE RUN INDEPENDENTLY OF HTTP REQUESTS.

        if (!isShuttingDown) {
            startAIProcessingWorker();

            console.log(
                "[Server] AI processing worker started."
            );

            startMessageOutboxWorker();

            console.log(
                "[Server] Message outbox worker started."
            );
        }

    } catch (error) {
        console.error(
            "[Server] Startup failed:",
            error.message
        );

        await shutdown("STARTUP FAILURE");

        process.exitCode = 1;
    }
}

// ==========================================
// PROCESS SIGNAL HANDLERS
// ==========================================

process.once("SIGINT", () => {
    shutdown("SIGINT").catch((error) => {
        console.error(
            "[Server] Shutdown error:",
            error.message
        );

        process.exitCode = 1;
    });
});

process.once("SIGTERM", () => {
    shutdown("SIGTERM").catch((error) => {
        console.error(
            "[Server] Shutdown error:",
            error.message
        );

        process.exitCode = 1;
    });
});

// ==========================================
// START APPLICATION
// ==========================================

startServer();

// ==========================================
// EXPORTS
// ==========================================

module.exports = app;
module.exports.startServer = startServer;
module.exports.shutdown = shutdown;