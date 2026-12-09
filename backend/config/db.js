
const mysql = require("mysql2/promise");
require("dotenv").config();

// Create MySQL connection pool
const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: Number(process.env.DB_PORT) || 3306,

    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,

    enableKeepAlive: true
});

// Test database connection
async function testDatabaseConnection() {
    let connection;

    try {
        connection = await pool.getConnection();

        const [rows] = await connection.execute(
            "SELECT DATABASE() AS database_name"
        );

        console.log(
            `MySQL connected successfully: ${rows[0].database_name}`
        );

        return true;

    } catch (error) {
        console.error("MySQL connection failed:", error.message);

        return false;

    } finally {
        if (connection) {
            connection.release();
        }
    }
}

module.exports = {
    pool,
    testDatabaseConnection
};