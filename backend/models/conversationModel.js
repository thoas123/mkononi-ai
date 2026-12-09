
const { pool } = require("../config/db");

// GET ALL CONVERSATIONS FOR A BUSINESS
async function getConversationsByBusinessId(businessId) {
    const [rows] = await pool.execute(
        `SELECT
            conversation_id,
            business_id,
            customer_id,
            assigned_member_id,
            channel,
            status,
            last_message_at,
            created_at,
            updated_at
         FROM conversations
         WHERE business_id = ?
         ORDER BY COALESCE(last_message_at, created_at) DESC`,
        [businessId]
    );

    return rows;
}

// GET A SINGLE CONVERSATION
async function getConversationById(conversationId, businessId) {
    const [rows] = await pool.execute(
        `SELECT
            conversation_id,
            business_id,
            customer_id,
            assigned_member_id,
            channel,
            status,
            last_message_at,
            created_at,
            updated_at
         FROM conversations
         WHERE conversation_id = ?
         AND business_id = ?
         LIMIT 1`,
        [conversationId, businessId]
    );

    return rows[0] || null;
}

// GET ACTIVE WHATSAPP CONVERSATION FOR A CUSTOMER
async function getActiveConversationByCustomer(customerId, businessId) {
    const [rows] = await pool.execute(
        `SELECT
            conversation_id,
            business_id,
            customer_id,
            assigned_member_id,
            channel,
            status,
            last_message_at,
            created_at,
            updated_at
         FROM conversations
         WHERE customer_id = ?
         AND business_id = ?
         AND channel = 'whatsapp'
         AND status IN ('open', 'pending')
         ORDER BY COALESCE(last_message_at, created_at) DESC
         LIMIT 1`,
        [customerId, businessId]
    );

    return rows[0] || null;
}

// CREATE A CONVERSATION
async function createConversation(conversationData) {
    const {
        business_id,
        customer_id,
        assigned_member_id,
        channel
    } = conversationData;

    const [result] = await pool.execute(
        `INSERT INTO conversations (
            business_id,
            customer_id,
            assigned_member_id,
            channel
         )
         VALUES (?, ?, ?, ?)`,
        [
            business_id,
            customer_id,
            assigned_member_id || null,
            channel || "whatsapp"
        ]
    );

    return getConversationById(
        result.insertId,
        business_id
    );
}

// UPDATE CONVERSATION STATUS
async function updateConversationStatus(
    conversationId,
    businessId,
    status
) {
    await pool.execute(
        `UPDATE conversations
         SET status = ?
         WHERE conversation_id = ?
         AND business_id = ?`,
        [status, conversationId, businessId]
    );

    return getConversationById(conversationId, businessId);
}

// ASSIGN CONVERSATION TO A BUSINESS MEMBER
async function assignConversationMember(
    conversationId,
    businessId,
    memberId
) {
    await pool.execute(
        `UPDATE conversations
         SET assigned_member_id = ?
         WHERE conversation_id = ?
         AND business_id = ?`,
        [memberId, conversationId, businessId]
    );

    return getConversationById(conversationId, businessId);
}

module.exports = {
    getConversationsByBusinessId,
    getConversationById,
    getActiveConversationByCustomer,
    createConversation,
    updateConversationStatus,
    assignConversationMember
};
