
const { pool } = require("../config/db");

// CREATE A NEW USER


async function createUser(user) {
    const {
        full_name,
        email,
        phone,
        password_hash
    } = user;

    const [result] = await pool.execute(
        `INSERT INTO users (
            full_name,
            email,
            phone,
            password_hash
        ) VALUES (?, ?, ?, ?)`,
        [
            full_name,
            email,
            phone || null,
            password_hash
        ]
    );

    return getUserById(result.insertId);
}


// FIND USER BY EMAIL


async function getUserByEmail(email) {
    const [rows] = await pool.execute(
        `SELECT
            user_id,
            full_name,
            email,
            phone,
            password_hash,
            system_role,
            status,
            email_verified_at,
            last_login_at,
            created_at,
            updated_at
         FROM users
         WHERE email = ?
         LIMIT 1`,
        [email]
    );

    return rows[0] || null;
}


// FIND USER BY ID


async function getUserById(userId) {
    const [rows] = await pool.execute(
        `SELECT
            user_id,
            full_name,
            email,
            phone,
            system_role,
            status,
            email_verified_at,
            last_login_at,
            created_at,
            updated_at
         FROM users
         WHERE user_id = ?
         LIMIT 1`,
        [userId]
    );

    return rows[0] || null;
}


// UPDATE LAST LOGIN


async function updateLastLogin(userId) {
    const [result] = await pool.execute(
        `UPDATE users
         SET last_login_at = CURRENT_TIMESTAMP
         WHERE user_id = ?`,
        [userId]
    );

    return result.affectedRows > 0;
}


// EXPORT USER MODEL FUNCTIONS


module.exports = {
    createUser,
    getUserByEmail,
    getUserById,
    updateLastLogin
};