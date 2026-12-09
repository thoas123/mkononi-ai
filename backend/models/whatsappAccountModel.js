
const { pool } = require("../config/db");

// GET WHATSAPP ACCOUNT BY BUSINESS ID
async function getWhatsAppAccountByBusinessId(businessId) {
    const [rows] = await pool.execute(
        `SELECT
            whatsapp_account_id,
            business_id,
            phone_number,
            phone_number_id,
            whatsapp_business_account_id,
            token_expires_at,
            webhook_verified,
            status,
            created_at,
            updated_at
         FROM whatsapp_accounts
         WHERE business_id = ?
         LIMIT 1`,
        [businessId]
    );

    return rows[0] || null;
}

// GET ENCRYPTED WHATSAPP CREDENTIALS BY BUSINESS ID
// Internal use only. Never expose this result through an API response.
async function getWhatsAppCredentialsByBusinessId(businessId) {
    const [rows] = await pool.execute(
        `SELECT
            whatsapp_account_id,
            business_id,
            phone_number_id,
            whatsapp_business_account_id,
            access_token_encrypted,
            token_expires_at,
            status
         FROM whatsapp_accounts
         WHERE business_id = ?
         LIMIT 1`,
        [businessId]
    );

    return rows[0] || null;
}

// GET ENCRYPTED WHATSAPP CREDENTIALS BY PHONE NUMBER ID
// Used to identify the business receiving a Meta webhook event.
async function getWhatsAppCredentialsByPhoneNumberId(phoneNumberId) {
    const [rows] = await pool.execute(
        `SELECT
            whatsapp_account_id,
            business_id,
            phone_number_id,
            whatsapp_business_account_id,
            access_token_encrypted,
            token_expires_at,
            status
         FROM whatsapp_accounts
         WHERE phone_number_id = ?
         LIMIT 1`,
        [phoneNumberId]
    );

    return rows[0] || null;
}

// CREATE WHATSAPP ACCOUNT
async function createWhatsAppAccount(account) {
    const [result] = await pool.execute(
        `INSERT INTO whatsapp_accounts (
            business_id,
            phone_number,
            phone_number_id,
            whatsapp_business_account_id,
            access_token_encrypted,
            token_expires_at,
            status
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
            account.business_id,
            account.phone_number,
            account.phone_number_id,
            account.whatsapp_business_account_id,
            account.access_token_encrypted,
            account.token_expires_at || null,
            account.status || "pending"
        ]
    );

    return getWhatsAppAccountByBusinessId(account.business_id);
}

// UPDATE WHATSAPP ACCOUNT DETAILS
async function updateWhatsAppAccount(businessId, account) {
    const allowedFields = [
        "phone_number",
        "phone_number_id",
        "whatsapp_business_account_id",
        "access_token_encrypted",
        "token_expires_at",
        "webhook_verified",
        "status"
    ];

    const fields = [];
    const values = [];

    for (const field of allowedFields) {
        if (Object.prototype.hasOwnProperty.call(account, field)) {
            fields.push(`${field} = ?`);
            values.push(account[field]);
        }
    }

    if (fields.length === 0) {
        throw new Error("No WhatsApp account details provided for update.");
    }

    values.push(businessId);

    await pool.execute(
        `UPDATE whatsapp_accounts
         SET ${fields.join(", ")}
         WHERE business_id = ?`,
        values
    );

    return getWhatsAppAccountByBusinessId(businessId);
}

// UPDATE WHATSAPP CONNECTION STATUS
async function updateWhatsAppAccountStatus(businessId, status) {
    const allowedStatuses = [
        "connected",
        "disconnected",
        "pending",
        "error"
    ];

    if (!allowedStatuses.includes(status)) {
        throw new Error("Invalid WhatsApp account status.");
    }

    await pool.execute(
        `UPDATE whatsapp_accounts
         SET status = ?
         WHERE business_id = ?`,
        [status, businessId]
    );

    return getWhatsAppAccountByBusinessId(businessId);
}

// DELETE WHATSAPP ACCOUNT
async function deleteWhatsAppAccount(businessId) {
    const [result] = await pool.execute(
        `DELETE FROM whatsapp_accounts
         WHERE business_id = ?`,
        [businessId]
    );

    return result.affectedRows > 0;
}

module.exports = {
    getWhatsAppAccountByBusinessId,
    getWhatsAppCredentialsByBusinessId,
    getWhatsAppCredentialsByPhoneNumberId,
    createWhatsAppAccount,
    updateWhatsAppAccount,
    updateWhatsAppAccountStatus,
    deleteWhatsAppAccount
};
