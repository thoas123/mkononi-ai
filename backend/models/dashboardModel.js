
const { pool } = require("../config/db");

// GET DASHBOARD STATISTICS FOR A BUSINESS
async function getDashboardStatistics(businessId) {
    const [conversationStats] = await pool.execute(
        `SELECT
            COUNT(*) AS total_conversations,
            SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS open_conversations,
            SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_conversations,
            SUM(CASE WHEN status = 'resolved' THEN 1 ELSE 0 END) AS resolved_conversations,
            SUM(CASE WHEN status = 'closed' THEN 1 ELSE 0 END) AS closed_conversations
         FROM conversations
         WHERE business_id = ?`,
        [businessId]
    );

    const [customerStats] = await pool.execute(
        `SELECT
            COUNT(*) AS total_customers,
            SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active_customers
         FROM customers
         WHERE business_id = ?`,
        [businessId]
    );

    const [messageStats] = await pool.execute(
        `SELECT
            COUNT(*) AS total_messages,
            SUM(CASE WHEN sender_type = 'ai' THEN 1 ELSE 0 END) AS ai_messages,
            SUM(CASE WHEN sender_type = 'human' THEN 1 ELSE 0 END) AS human_messages
         FROM messages
         WHERE business_id = ?`,
        [businessId]
    );

    const [aiSettings] = await pool.execute(
        `SELECT
            assistant_name,
            is_enabled,
            human_handover_enabled
         FROM ai_settings
         WHERE business_id = ?
         LIMIT 1`,
        [businessId]
    );

    const conversations = conversationStats[0];
    const customers = customerStats[0];
    const messages = messageStats[0];

    return {
        conversations: {
            total: Number(conversations.total_conversations || 0),
            open: Number(conversations.open_conversations || 0),
            pending: Number(conversations.pending_conversations || 0),
            active:
                Number(conversations.open_conversations || 0) +
                Number(conversations.pending_conversations || 0),
            resolved: Number(conversations.resolved_conversations || 0),
            closed: Number(conversations.closed_conversations || 0)
        },

        customers: {
            total: Number(customers.total_customers || 0),
            active: Number(customers.active_customers || 0)
        },

        messages: {
            total: Number(messages.total_messages || 0),
            ai: Number(messages.ai_messages || 0),
            human: Number(messages.human_messages || 0)
        },

        ai: aiSettings[0] || null
    };
}


// GET RECENT CONVERSATIONS
async function getRecentDashboardConversations(businessId) {
    const [rows] = await pool.execute(
        `SELECT
            c.conversation_id,
            c.customer_id,
            c.channel,
            c.status,
            c.last_message_at,
            c.created_at,
            cu.full_name AS customer_name,
            cu.phone AS customer_phone,
            (
                SELECT m.message_content
                FROM messages m
                WHERE m.conversation_id = c.conversation_id
                AND m.business_id = c.business_id
                ORDER BY m.created_at DESC, m.message_id DESC
                LIMIT 1
            ) AS last_message
         FROM conversations c
         LEFT JOIN customers cu
            ON cu.customer_id = c.customer_id
            AND cu.business_id = c.business_id
         WHERE c.business_id = ?
         ORDER BY COALESCE(c.last_message_at, c.created_at) DESC
         LIMIT 8`,
        [businessId]
    );

    return rows;
}


module.exports = {
    getDashboardStatistics,
    getRecentDashboardConversations
};
