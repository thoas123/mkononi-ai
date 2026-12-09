
const {
    getBusinessById
} = require("../models/businessModel");

const {
    getBusinessMembership
} = require("../models/businessMemberModel");

const {
    getConversationById
} = require("../models/conversationModel");

const {
    getCustomerById
} = require("../models/customerModel");

const {
    getWhatsAppCredentialsByBusinessId
} = require("../models/whatsappAccountModel");

const {
    getMessagesByConversationId,
    getMessageById,
    createMessage,
    updateMessageDeliveryStatus
} = require("../models/messageModel");

const { decrypt } = require("../utils/encryption");

const {
    sendWhatsAppTextMessage
} = require("../services/whatsappService");

// CHECK BUSINESS ACCESS
async function checkBusinessAccess(businessId, userId) {
    const business = await getBusinessById(businessId);

    if (!business) {
        const error = new Error("Business not found.");
        error.statusCode = 404;
        throw error;
    }

    const membership = await getBusinessMembership(
        businessId,
        userId
    );

    if (!membership || membership.status !== "active") {
        const error = new Error(
            "You do not have access to this business."
        );
        error.statusCode = 403;
        throw error;
    }

    return membership;
}

// NORMALIZE WHATSAPP RECIPIENT
function normalizeWhatsAppRecipient(customer) {
    // Prefer the WhatsApp ID populated by incoming WhatsApp messages.
    if (customer.whatsapp_id) {
        const whatsappId = String(customer.whatsapp_id).replace(/\D/g, "");

        if (/^\d{8,15}$/.test(whatsappId)) {
            return whatsappId;
        }
    }

    if (!customer.phone) {
        return null;
    }

    let phone = String(customer.phone).trim();

    // Remove spaces, brackets, hyphens and other formatting.
    phone = phone.replace(/\D/g, "");

    // Convert Kenyan local mobile numbers to international format.
    // Example: 0712345678 becomes 254712345678.
    if (/^0[17]\d{8}$/.test(phone)) {
        phone = `254${phone.substring(1)}`;
    }

    if (!/^\d{8,15}$/.test(phone)) {
        return null;
    }

    return phone;
}

// GET ALL MESSAGES FOR A CONVERSATION
async function getConversationMessages(req, res, next) {
    try {
        const { businessId, conversationId } = req.params;

        await checkBusinessAccess(
            businessId,
            req.user.user_id
        );

        const conversation = await getConversationById(
            conversationId,
            businessId
        );

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found."
            });
        }

        const messages = await getMessagesByConversationId(
            conversationId,
            businessId
        );

        return res.status(200).json({
            success: true,
            count: messages.length,
            data: messages
        });

    } catch (error) {
        next(error);
    }
}

// GET A SINGLE MESSAGE
async function getSingleMessage(req, res, next) {
    try {
        const {
            businessId,
            conversationId,
            messageId
        } = req.params;

        await checkBusinessAccess(
            businessId,
            req.user.user_id
        );

        const message = await getMessageById(
            messageId,
            conversationId,
            businessId
        );

        if (!message) {
            return res.status(404).json({
                success: false,
                message: "Message not found."
            });
        }

        return res.status(200).json({
            success: true,
            data: message
        });

    } catch (error) {
        next(error);
    }
}

// SEND WHATSAPP MESSAGE
async function sendWhatsAppMessage({
    businessId,
    conversation,
    messageContent
}) {
    if (conversation.channel !== "whatsapp") {
        throw new Error(
            "This conversation is not a WhatsApp conversation."
        );
    }

    const customer = await getCustomerById(
        conversation.customer_id,
        businessId
    );

    if (!customer) {
        throw new Error(
            "The customer associated with this conversation was not found."
        );
    }

    if (customer.status !== "active") {
        throw new Error(
            "Cannot send a WhatsApp message to an inactive customer."
        );
    }

    const recipient = normalizeWhatsAppRecipient(customer);

    if (!recipient) {
        throw new Error(
            "The customer does not have a valid WhatsApp number. Save the number in international format or receive a WhatsApp message from the customer first."
        );
    }

    const account = await getWhatsAppCredentialsByBusinessId(
        businessId
    );

    if (!account || account.status !== "connected") {
        throw new Error(
            "WhatsApp is not connected for this business."
        );
    }

    if (!account.access_token_encrypted) {
        throw new Error(
            "The WhatsApp access token is missing."
        );
    }

    const accessToken = decrypt(
        account.access_token_encrypted
    );

    const response = await sendWhatsAppTextMessage({
        phoneNumberId: account.phone_number_id,
        accessToken,
        recipient,
        message: messageContent
    });

    const externalMessageId = response.messages?.[0]?.id;

    if (!externalMessageId) {
        throw new Error(
            "Meta accepted no identifiable WhatsApp message. The message ID was not returned."
        );
    }

    return {
        externalMessageId,
        recipient
    };
}

// CREATE A MESSAGE
async function sendMessage(req, res, next) {
    try {
        const { businessId, conversationId } = req.params;

        const membership = await checkBusinessAccess(
            businessId,
            req.user.user_id
        );

        const conversation = await getConversationById(
            conversationId,
            businessId
        );

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found."
            });
        }

        if (conversation.status === "closed") {
            return res.status(400).json({
                success: false,
                message: "Cannot send a message to a closed conversation."
            });
        }

        const {
            sender_type,
            message_type,
            message_content,
            media_url
        } = req.body;

        const allowedSenderTypes = ["customer", "ai", "human"];

        if (!allowedSenderTypes.includes(sender_type)) {
            return res.status(400).json({
                success: false,
                message: "Invalid sender type."
            });
        }

        // Human messages must be sent by an authenticated business member.
        if (sender_type === "human") {
            if (!membership.member_id) {
                return res.status(403).json({
                    success: false,
                    message: "Business membership is required to send a human message."
                });
            }

            if (
                conversation.assigned_member_id &&
                Number(conversation.assigned_member_id) !==
                    Number(membership.member_id) &&
                !["owner", "manager"].includes(membership.role)
            ) {
                return res.status(403).json({
                    success: false,
                    message: "This conversation is assigned to another member."
                });
            }
        }

        const allowedMessageTypes = [
            "text",
            "image",
            "audio",
            "video",
            "document",
            "location",
            "interactive",
            "other"
        ];

        const selectedMessageType = message_type || "text";

        if (!allowedMessageTypes.includes(selectedMessageType)) {
            return res.status(400).json({
                success: false,
                message: "Invalid message type."
            });
        }

        if (
            message_content !== undefined &&
            message_content !== null &&
            typeof message_content !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Message content must be text."
            });
        }

        if (
            media_url !== undefined &&
            media_url !== null &&
            typeof media_url !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Media URL must be text."
            });
        }

        if (
            (!message_content || !message_content.trim()) &&
            !media_url
        ) {
            return res.status(400).json({
                success: false,
                message: "Message content or media URL is required."
            });
        }

        // WhatsApp text sending is implemented first.
        // Media sending will require separate Meta media handling.
        if (
            conversation.channel === "whatsapp" &&
            sender_type === "human" &&
            (
                selectedMessageType !== "text" ||
                media_url
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Only text messages are currently supported for outgoing WhatsApp messages."
            });
        }

        let externalMessageId = null;
        let deliveryStatus = "pending";

        // Send actual WhatsApp messages through Meta.
        if (
            conversation.channel === "whatsapp" &&
            sender_type === "human"
        ) {
            try {
                const whatsappResult = await sendWhatsAppMessage({
                    businessId,
                    conversation,
                    messageContent: message_content.trim()
                });

                externalMessageId =
                    whatsappResult.externalMessageId;

                // Meta accepted the message.
                deliveryStatus = "sent";

            } catch (whatsappError) {
                console.error(
                    "WhatsApp sending failed:",
                    whatsappError.message
                );

                // Keep a record of the failed outgoing message.
                const failedMessage = await createMessage({
                    business_id: businessId,
                    conversation_id: conversationId,
                    external_message_id: null,
                    sender_type: "human",
                    message_type: "text",
                    message_content: message_content.trim(),
                    media_url: null,
                    delivery_status: "failed"
                });

                return res.status(
                    whatsappError.statusCode || 502
                ).json({
                    success: false,
                    message: whatsappError.message,
                    data: failedMessage
                });
            }
        }

        // Save the message after successful WhatsApp acceptance
        // or save normally for Web and other channels.
        const message = await createMessage({
            business_id: businessId,
            conversation_id: conversationId,
            external_message_id: externalMessageId,
            sender_type,
            message_type: selectedMessageType,
            message_content: message_content || null,
            media_url: media_url || null,
            delivery_status: deliveryStatus
        });

        return res.status(201).json({
            success: true,
            message:
                conversation.channel === "whatsapp" &&
                sender_type === "human"
                    ? "WhatsApp message accepted by Meta."
                    : "Message created successfully.",
            data: message
        });

    } catch (error) {
        next(error);
    }
}

// UPDATE MESSAGE DELIVERY STATUS
async function changeMessageDeliveryStatus(req, res, next) {
    try {
        const {
            businessId,
            conversationId,
            messageId
        } = req.params;

        const membership = await checkBusinessAccess(
            businessId,
            req.user.user_id
        );

        if (!["owner", "manager"].includes(membership.role)) {
            return res.status(403).json({
                success: false,
                message: "You are not permitted to update message delivery status."
            });
        }

        const conversation = await getConversationById(
            conversationId,
            businessId
        );

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found."
            });
        }

        const existingMessage = await getMessageById(
            messageId,
            conversationId,
            businessId
        );

        if (!existingMessage) {
            return res.status(404).json({
                success: false,
                message: "Message not found."
            });
        }

        const { delivery_status } = req.body;

        const allowedStatuses = [
            "pending",
            "sent",
            "delivered",
            "read",
            "failed"
        ];

        if (!allowedStatuses.includes(delivery_status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid delivery status."
            });
        }

        const message = await updateMessageDeliveryStatus(
            messageId,
            businessId,
            delivery_status
        );

        return res.status(200).json({
            success: true,
            message: "Message delivery status updated successfully.",
            data: message
        });

    } catch (error) {
        next(error);
    }
}

module.exports = {
    getConversationMessages,
    getSingleMessage,
    sendMessage,
    changeMessageDeliveryStatus
};