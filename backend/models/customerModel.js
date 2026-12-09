
const { pool } = require("../config/db");

// GET ALL CUSTOMERS FOR A BUSINESS
async function getCustomersByBusinessId(businessId) {
    const [rows] = await pool.execute(
        `SELECT
            customer_id,
            business_id,
            full_name,
            phone,
            whatsapp_id,
            email,
            address,
            notes,
            status,
            created_at,
            updated_at
         FROM customers
         WHERE business_id = ?
         ORDER BY created_at DESC`,
        [businessId]
    );

    return rows;
}

// GET CUSTOMER BY ID
async function getCustomerById(customerId, businessId) {
    const [rows] = await pool.execute(
        `SELECT
            customer_id,
            business_id,
            full_name,
            phone,
            whatsapp_id,
            email,
            address,
            notes,
            status,
            created_at,
            updated_at
         FROM customers
         WHERE customer_id = ?
         AND business_id = ?
         LIMIT 1`,
        [customerId, businessId]
    );

    return rows[0] || null;
}

// GET CUSTOMER BY PHONE NUMBER
async function getCustomerByPhone(phone, businessId) {
    const [rows] = await pool.execute(
        `SELECT
            customer_id,
            business_id,
            full_name,
            phone,
            whatsapp_id,
            email,
            address,
            notes,
            status,
            created_at,
            updated_at
         FROM customers
         WHERE phone = ?
         AND business_id = ?
         LIMIT 1`,
        [phone, businessId]
    );

    return rows[0] || null;
}

// GET CUSTOMER BY WHATSAPP ID
async function getCustomerByWhatsAppId(whatsappId, businessId) {
    const [rows] = await pool.execute(
        `SELECT
            customer_id,
            business_id,
            full_name,
            phone,
            whatsapp_id,
            email,
            address,
            notes,
            status,
            created_at,
            updated_at
         FROM customers
         WHERE whatsapp_id = ?
         AND business_id = ?
         LIMIT 1`,
        [whatsappId, businessId]
    );

    return rows[0] || null;
}

// CREATE CUSTOMER
async function createCustomer(customerData) {
    const {
        business_id,
        full_name,
        phone,
        whatsapp_id,
        email,
        address,
        notes
    } = customerData;

    const [result] = await pool.execute(
        `INSERT INTO customers (
            business_id,
            full_name,
            phone,
            whatsapp_id,
            email,
            address,
            notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
            business_id,
            full_name || null,
            phone,
            whatsapp_id || null,
            email || null,
            address || null,
            notes || null
        ]
    );

    return getCustomerById(result.insertId, business_id);
}

// UPDATE CUSTOMER
async function updateCustomer(customerId, businessId, customerData) {
    const allowedFields = [
        "full_name",
        "phone",
        "whatsapp_id",
        "email",
        "address",
        "notes",
        "status"
    ];

    const fields = [];
    const values = [];

    for (const field of allowedFields) {
        if (Object.prototype.hasOwnProperty.call(customerData, field)) {
            fields.push(`${field} = ?`);
            values.push(customerData[field]);
        }
    }

    if (fields.length === 0) {
        throw new Error("No customer details provided for update.");
    }

    values.push(customerId, businessId);

    await pool.execute(
        `UPDATE customers
         SET ${fields.join(", ")}
         WHERE customer_id = ?
         AND business_id = ?`,
        values
    );

    return getCustomerById(customerId, businessId);
}

// UPDATE CUSTOMER STATUS
async function updateCustomerStatus(customerId, businessId, status) {
    await pool.execute(
        `UPDATE customers
         SET status = ?
         WHERE customer_id = ?
         AND business_id = ?`,
        [status, customerId, businessId]
    );

    return getCustomerById(customerId, businessId);
}

// DELETE CUSTOMER
async function deleteCustomer(customerId, businessId) {
    const [result] = await pool.execute(
        `DELETE FROM customers
         WHERE customer_id = ?
         AND business_id = ?`,
        [customerId, businessId]
    );

    return result.affectedRows > 0;
}

module.exports = {
    getCustomersByBusinessId,
    getCustomerById,
    getCustomerByPhone,
    getCustomerByWhatsAppId,
    createCustomer,
    updateCustomer,
    updateCustomerStatus,
    deleteCustomer
};
