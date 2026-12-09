
const bcrypt = require("bcryptjs");

const {
    createUser,
    getUserByEmail,
    getUserById,
    updateLastLogin
} = require("../models/userModel");

const generateToken = require("../utils/generateToken");


// REGISTER USER
async function registerUser(req, res, next) {
    try {
        const {
            full_name,
            email,
            phone,
            password
        } = req.body;

        // Validate required fields
        if (!full_name || !email || !password) {
            res.status(400);
            throw new Error(
                "Full name, email and password are required."
            );
        }

        // Normalize input
        const normalizedName = full_name.trim();
        const normalizedEmail = email.trim().toLowerCase();

        // Validate full name
        if (normalizedName.length < 2) {
            res.status(400);
            throw new Error(
                "Full name must contain at least 2 characters."
            );
        }

        // Validate email
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailRegex.test(normalizedEmail)) {
            res.status(400);
            throw new Error("Please provide a valid email address.");
        }

        // Validate password
        if (
            typeof password !== "string" ||
            password.length < 8
        ) {
            res.status(400);
            throw new Error(
                "Password must contain at least 8 characters."
            );
        }

        // Check existing user
        const existingUser = await getUserByEmail(
            normalizedEmail
        );

        if (existingUser) {
            res.status(409);
            throw new Error(
                "An account with this email already exists."
            );
        }

        // Hash password
        const password_hash = await bcrypt.hash(password, 12);

        // Create user
        const user = await createUser({
            full_name: normalizedName,
            email: normalizedEmail,
            phone: phone ? phone.trim() : null,
            password_hash
        });

        // Generate token
        const token = generateToken(user);

        res.status(201).json({
            success: true,
            message: "Account created successfully.",
            token,
            user
        });

    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            res.status(409);
            error.message =
                "An account with this email already exists.";
        }

        next(error);
    }
}


// LOGIN USER
async function loginUser(req, res, next) {
    try {
        const {
            email,
            password
        } = req.body;

        // Validate required fields
        if (!email || !password) {
            res.status(400);
            throw new Error(
                "Email and password are required."
            );
        }

        // Normalize email
        const normalizedEmail = email.trim().toLowerCase();

        // Find user
        const user = await getUserByEmail(normalizedEmail);

        if (!user) {
            res.status(401);
            throw new Error("Invalid email or password.");
        }

        // Check account status
        if (user.status !== "active") {
            res.status(403);
            throw new Error(
                "Your account is not active. Please contact support."
            );
        }

        // Verify password
        const passwordMatches = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordMatches) {
            res.status(401);
            throw new Error("Invalid email or password.");
        }

        // Update last login
        await updateLastLogin(user.user_id);

        // Generate token
        const token = generateToken(user);

        // Remove password hash
        const {
            password_hash,
            ...safeUser
        } = user;

        res.status(200).json({
            success: true,
            message: "Login successful.",
            token,
            user: safeUser
        });

    } catch (error) {
        next(error);
    }
}


// GET CURRENT USER
async function getCurrentUser(req, res, next) {
    try {
        // Get authenticated user ID
        const userId = req.user.user_id;

        // Find user
        const user = await getUserById(userId);

        if (!user) {
            res.status(404);
            throw new Error("User account not found.");
        }

        res.status(200).json({
            success: true,
            message: "User profile retrieved successfully.",
            user
        });

    } catch (error) {
        next(error);
    }
}


// EXPORT FUNCTIONS
module.exports = {
    registerUser,
    loginUser,
    getCurrentUser
};
