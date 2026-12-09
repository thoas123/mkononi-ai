
const jwt = require("jsonwebtoken");


// AUTHENTICATION MIDDLEWARE

function protect(req, res, next) {

    // Retrieve Authorization header
    const authHeader = req.headers.authorization;

    // Extract JWT token
    let token;

    if (authHeader && authHeader.startsWith("Bearer ")) {
        token = authHeader.split(" ")[1];
    }

    // Check whether token exists
    if (!token) {
        res.status(401);

        return next(
            new Error("Authentication required. No token provided.")
        );
    }

    try {

        // Verify JWT token
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // Attach authenticated user information
        req.user = {
            user_id: decoded.user_id,
            email: decoded.email,
            system_role: decoded.system_role
        };

        // Continue to the next middleware or controller
        next();

    } catch (error) {

        res.status(401);

        if (error.name === "TokenExpiredError") {
            return next(
                new Error("Authentication token has expired.")
            );
        }

        return next(
            new Error("Invalid authentication token.")
        );
    }
}



// SYSTEM ROLE AUTHORIZATION


function authorizeRoles(...allowedRoles) {

    return (req, res, next) => {

        // Check authentication
        if (!req.user) {
            res.status(401);

            return next(
                new Error("Authentication required.")
            );
        }

        // Check user's system role
        if (!allowedRoles.includes(req.user.system_role)) {
            res.status(403);

            return next(
                new Error(
                    "You do not have permission to perform this action."
                )
            );
        }

        // Allow access
        next();
    };
}


// EXPORT MIDDLEWARE

module.exports = {
    protect,
    authorizeRoles
};
