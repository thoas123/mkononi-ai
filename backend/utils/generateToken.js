
const jwt = require("jsonwebtoken");

// GENERATE AUTHENTICATION TOKEN

function generateToken(user) {

    // Ensure JWT secret is configured
    if (!process.env.JWT_SECRET) {
        throw new Error("JWT_SECRET is not configured.");
    }

    // Extract user information for the token
    const payload = {
        user_id: user.user_id,
        email: user.email,
        system_role: user.system_role
    };

    // Sign and return the JWT
    return jwt.sign(
        payload,
        process.env.JWT_SECRET,
        {
            expiresIn: process.env.JWT_EXPIRES_IN || "7d"
        }
    );
}

// EXPORT TOKEN GENERATION FUNCTION
module.exports = generateToken;
