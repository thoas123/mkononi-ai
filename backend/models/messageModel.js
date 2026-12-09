
const { pool } = require("../config/db");

const VALID_SENDERS = ["customer", "ai", "human"];

const VALID_MESSAGE_TYPES = [
    "text",
    "image",
    "audio",
    "video",
    "document",
    "location",
    "interactive",
    "other"
];

const VALID_DELIVERY_STATUSES = [
    "pending",
    "sent",
    "delivered",
    "read",
    "failed"
];

// GET MESSAGE BY ID USING A DATABASE CONNECTION
async function getMessageByIdWithConnection(
    connection,
    messageId,
    conversationId,
    businessId
) {
    const [rows] = await connection.execute(
        `SELECT
            message_id,
            business_id,
            conversation_id,
            external_message_id,
            sender_type,
            message_type,
            message_content,
            media_url,
            delivery_status,
            created_at
         FROM messages
         WHERE
            message_id = ?
            AND conversation_id = ?
            AND business_id = ?
         LIMIT 1`,
        [messageId, conversationId, businessId]
    );

    return rows[0] || null;
}

// VALIDATE MESSAGE DATA
function validateMessageData(messageData) {
    const {
        business_id,
        conversation_id,
        sender_type,
        message_type,
        delivery_status
    } = messageData;

    if (!business_id || !conversation_id) {
        throw new Error(
            "Business ID and conversation ID are required."
        );
    }

    if (!VALID_SENDERS.includes(sender_type)) {
        throw new Error("Invalid message sender type.");
    }

    if (
        message_type &&
        !VALID_MESSAGE_TYPES.includes(message_type)
    ) {
        throw new Error("Invalid message type.");
    }

    if (
        delivery_status &&
        !VALID_DELIVERY_STATUSES.includes(delivery_status)
    ) {
        throw new Error("Invalid message delivery status.");
    }
}

// GET ALL MESSAGES FOR A CONVERSATION
async function getMessagesByConversationId(
    conversationId,
    businessId
) {
    const [rows] = await pool.execute(
        `SELECT
            message_id,
            business_id,
            conversation_id,
            external_message_id,
            sender_type,
            message_type,
            message_content,
            media_url,
            delivery_status,
            created_at
         FROM messages
         WHERE
            conversation_id = ?
            AND business_id = ?
         ORDER BY created_at ASC, message_id ASC`,
        [conversationId, businessId]
    );

    return rows;
}

// GET A SINGLE MESSAGE
async function getMessageById(
    messageId,
    conversationId,
    businessId
) {
    const [rows] = await pool.execute(
        `SELECT
            message_id,
            business_id,
            conversation_id,
            external_message_id,
            sender_type,
            message_type,
            message_content,
            media_url,
            delivery_status,
            created_at
         FROM messages
         WHERE
            message_id = ?
            AND conversation_id = ?
            AND business_id = ?
         LIMIT 1`,
        [messageId, conversationId, businessId]
    );

    return rows[0] || null;
}

// GET MESSAGE BY EXTERNAL MESSAGE ID
async function getMessageByExternalId(
    externalMessageId,
    businessId
) {
    const [rows] = await pool.execute(
        `SELECT
            message_id,
            business_id,
            conversation_id,
            external_message_id,
            sender_type,
            message_type,
            message_content,
            media_url,
            delivery_status,
            created_at
         FROM messages
         WHERE
            external_message_id = ?
            AND business_id = ?
         LIMIT 1`,
        [externalMessageId, businessId]
    );

    return rows[0] || null;
}

// CREATE A GENERAL MESSAGE
// Used for incoming customer messages and non-outbox messages.
async function createMessage(messageData) {
    validateMessageData(messageData);

    const {
        business_id,
        conversation_id,
        external_message_id,
        sender_type,
        message_type,
        message_content,
        media_url,
        delivery_status
    } = messageData;

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [conversations] = await connection.execute(
            `SELECT conversation_id
             FROM conversations
             WHERE
                conversation_id = ?
                AND business_id = ?
             FOR UPDATE`,
            [conversation_id, business_id]
        );

        if (conversations.length === 0) {
            throw new Error("Conversation not found.");
        }

        const [result] = await connection.execute(
            `INSERT INTO messages (
                business_id,
                conversation_id,
                external_message_id,
                sender_type,
                message_type,
                message_content,
                media_url,
                delivery_status
             )
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                business_id,
                conversation_id,
                external_message_id || null,
                sender_type,
                message_type || "text",
                message_content || null,
                media_url || null,
                delivery_status || "pending"
            ]
        );

        await connection.execute(
            `UPDATE conversations
             SET last_message_at = CURRENT_TIMESTAMP
             WHERE
                conversation_id = ?
                AND business_id = ?`,
            [conversation_id, business_id]
        );

        const message = await getMessageByIdWithConnection(
            connection,
            result.insertId,
            conversation_id,
            business_id
        );

        await connection.commit();

        return message;

    } catch (error) {
        await connection.rollback();
        throw error;

    } finally {
        connection.release();
    }
}

// CREATE INCOMING CUSTOMER MESSAGE AND AI JOB ATOMICALLY
async function createIncomingMessageWithAIJob(messageData) {
    validateMessageData(messageData);

    const {
        business_id,
        conversation_id,
        external_message_id,
        sender_type,
        message_type,
        message_content
    } = messageData;

    if (sender_type !== "customer") {
        throw new Error(
            "Only customer messages can create AI-processing jobs."
        );
    }

    if (
        typeof external_message_id !== "string" ||
        !external_message_id.trim()
    ) {
        throw new Error(
            "External WhatsApp message ID is required."
        );
    }

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        // Lock and verify the conversation.
        const [conversations] = await connection.execute(
            `SELECT
                conversation_id,
                channel,
                status
             FROM conversations
             WHERE
                conversation_id = ?
                AND business_id = ?
             FOR UPDATE`,
            [conversation_id, business_id]
        );

        if (conversations.length === 0) {
            throw new Error("Conversation not found.");
        }

        const conversation = conversations[0];

        if (conversation.channel !== "whatsapp") {
            throw new Error(
                "AI-processing jobs require a WhatsApp conversation."
            );
        }

        // Do not create jobs for closed conversations.
        if (
            conversation.status === "closed" ||
            conversation.status === "resolved"
        ) {
            throw new Error(
                "Cannot queue AI processing for a closed or resolved conversation."
            );
        }

        // Insert the incoming customer message.
        const [messageResult] = await connection.execute(
            `INSERT INTO messages (
                business_id,
                conversation_id,
                external_message_id,
                sender_type,
                message_type,
                message_content,
                media_url,
                delivery_status
             )
             VALUES (?, ?, ?, 'customer', ?, ?, NULL, 'delivered')`,
            [
                business_id,
                conversation_id,
                external_message_id.trim(),
                message_type || "text",
                message_content || null
            ]
        );

        const messageId = messageResult.insertId;

        // Create the AI-processing job.
        // The unique source-message constraint prevents duplicate jobs.
        const [jobResult] = await connection.execute(
            `INSERT INTO ai_processing_jobs (
                business_id,
                conversation_id,
                source_message_id,
                status
             )
             VALUES (?, ?, ?, 'pending')`,
            [
                business_id,
                conversation_id,
                messageId
            ]
        );

        // Update conversation activity.
        await connection.execute(
            `UPDATE conversations
             SET last_message_at = CURRENT_TIMESTAMP
             WHERE
                conversation_id = ?
                AND business_id = ?`,
            [conversation_id, business_id]
        );

        // Retrieve the saved message.
        const savedMessage = await getMessageByIdWithConnection(
            connection,
            messageId,
            conversation_id,
            business_id
        );

        await connection.commit();

        return {
            message: savedMessage,
            ai_job_id: jobResult.insertId
        };

    } catch (error) {
        await connection.rollback();
        throw error;

    } finally {
        connection.release();
    }
}

// CREATE OUTGOING MESSAGE AND OUTBOX JOB ATOMICALLY
async function createOutgoingMessageWithOutbox(messageData) {
    validateMessageData(messageData);

    const {
        business_id,
        conversation_id,
        sender_type,
        message_type,
        message_content
    } = messageData;

    if (!["human", "ai"].includes(sender_type)) {
        throw new Error(
            "Only AI and human messages can be queued."
        );
    }

    if (message_type !== "text") {
        throw new Error(
            "The WhatsApp outbox currently supports text messages only."
        );
    }

    if (
        typeof message_content !== "string" ||
        !message_content.trim()
    ) {
        throw new Error("Outgoing message content is required.");
    }

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [conversations] = await connection.execute(
            `SELECT
                conversation_id,
                channel
             FROM conversations
             WHERE
                conversation_id = ?
                AND business_id = ?
             FOR UPDATE`,
            [conversation_id, business_id]
        );

        if (conversations.length === 0) {
            throw new Error("Conversation not found.");
        }

        if (conversations[0].channel !== "whatsapp") {
            throw new Error(
                "Outbox messages require a WhatsApp conversation."
            );
        }

        // Create the outgoing message first.
        const [messageResult] = await connection.execute(
            `INSERT INTO messages (
                business_id,
                conversation_id,
                external_message_id,
                sender_type,
                message_type,
                message_content,
                media_url,
                delivery_status
             )
             VALUES (?, ?, NULL, ?, ?, ?, NULL, 'pending')`,
            [
                business_id,
                conversation_id,
                sender_type,
                message_type,
                message_content.trim()
            ]
        );

        const messageId = messageResult.insertId;

        // Create its delivery job in the same transaction.
        const [outboxResult] = await connection.execute(
            `INSERT INTO message_outbox (
                business_id,
                conversation_id,
                message_id,
                status
             )
             VALUES (?, ?, ?, 'pending')`,
            [
                business_id,
                conversation_id,
                messageId
            ]
        );

        await connection.execute(
            `UPDATE conversations
             SET last_message_at = CURRENT_TIMESTAMP
             WHERE
                conversation_id = ?
                AND business_id = ?`,
            [conversation_id, business_id]
        );

        const message = await getMessageByIdWithConnection(
            connection,
            messageId,
            conversation_id,
            business_id
        );

        await connection.commit();

        return {
            message,
            outbox_id: outboxResult.insertId
        };

    } catch (error) {
        await connection.rollback();
        throw error;

    } finally {
        connection.release();
    }
}

// UPDATE EXTERNAL MESSAGE ID AFTER META ACCEPTS THE MESSAGE
async function updateMessageExternalIdAndStatus(
    messageId,
    businessId,
    externalMessageId
) {
    if (!externalMessageId) {
        throw new Error("External message ID is required.");
    }

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [rows] = await connection.execute(
            `SELECT
                message_id,
                conversation_id,
                external_message_id,
                delivery_status
             FROM messages
             WHERE
                message_id = ?
                AND business_id = ?
             FOR UPDATE`,
            [messageId, businessId]
        );

        if (rows.length === 0) {
            throw new Error("Message not found.");
        }

        const existingMessage = rows[0];

        if (
            existingMessage.external_message_id &&
            existingMessage.external_message_id !== externalMessageId
        ) {
            throw new Error(
                "This message already has a different external message ID."
            );
        }

        await connection.execute(
            `UPDATE messages
             SET
                external_message_id = ?,
                delivery_status = CASE
                    WHEN delivery_status IN ('delivered', 'read', 'failed')
                    THEN delivery_status
                    ELSE 'sent'
                END
             WHERE
                message_id = ?
                AND business_id = ?`,
            [
                externalMessageId,
                messageId,
                businessId
            ]
        );

        const updatedMessage = await getMessageByIdWithConnection(
            connection,
            messageId,
            existingMessage.conversation_id,
            businessId
        );

        await connection.commit();

        return updatedMessage;

    } catch (error) {
        await connection.rollback();
        throw error;

    } finally {
        connection.release();
    }
}

// UPDATE MESSAGE DELIVERY STATUS WITHOUT REGRESSING SUCCESSFUL STATES
async function updateMessageDeliveryStatus(
    messageId,
    businessId,
    deliveryStatus
) {
    if (!VALID_DELIVERY_STATUSES.includes(deliveryStatus)) {
        throw new Error("Invalid message delivery status.");
    }

    const [result] = await pool.execute(
        `UPDATE messages
         SET delivery_status = CASE
            WHEN delivery_status = 'read'
                THEN 'read'

            WHEN delivery_status = 'delivered'
                AND ? NOT IN ('delivered', 'read')
                THEN 'delivered'

            WHEN delivery_status = 'failed'
                AND ? NOT IN ('delivered', 'read')
                THEN 'failed'

            ELSE ?
         END
         WHERE
            message_id = ?
            AND business_id = ?`,
        [
            deliveryStatus,
            deliveryStatus,
            deliveryStatus,
            messageId,
            businessId
        ]
    );

    if (result.affectedRows === 0) {
        const existingMessage = await getMessageByIdByBusiness(
            messageId,
            businessId
        );

        if (!existingMessage) {
            throw new Error("Message not found.");
        }
    }

    return getMessageByIdByBusiness(
        messageId,
        businessId
    );
}

// GET MESSAGE BY ID AND BUSINESS
async function getMessageByIdByBusiness(
    messageId,
    businessId
) {
    const [rows] = await pool.execute(
        `SELECT
            message_id,
            business_id,
            conversation_id,
            external_message_id,
            sender_type,
            message_type,
            message_content,
            media_url,
            delivery_status,
            created_at
         FROM messages
         WHERE
            message_id = ?
            AND business_id = ?
         LIMIT 1`,
        [messageId, businessId]
    );

    return rows[0] || null;
}

// EXPORT MODEL FUNCTIONS
module.exports = {
    getMessagesByConversationId,
    getMessageById,
    getMessageByExternalId,
    createMessage,
    createIncomingMessageWithAIJob,
    createOutgoingMessageWithOutbox,
    updateMessageExternalIdAndStatus,
    updateMessageDeliveryStatus,
    getMessageByIdByBusiness
};