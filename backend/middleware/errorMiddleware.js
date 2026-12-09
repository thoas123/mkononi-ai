
/**
 * CENTRALIZED ERROR HANDLING MIDDLEWARE
 */

// Handle requests to routes that do not exist
function notFound(req, res, next) {
    const error = new Error(
        `Route not found: ${req.originalUrl}`
    );

    res.status(404);

    next(error);
}

// Handle application errors
function errorHandler(err, req, res, next) {

    // Determine the HTTP status code
    const statusCode =
        res.statusCode && res.statusCode !== 200
            ? res.statusCode
            : 500;

    // Log the error for debugging
  console.error("Application Error:", {
    message: err.message,
    path: req.originalUrl,
    method: req.method,
    stack: err.stack
});

    // Send a structured error response
    res.status(statusCode).json({
        success: false,
        message: err.message || "Internal Server Error",

    });
}

// Export middleware functions
module.exports = {
    notFound,
    errorHandler
};