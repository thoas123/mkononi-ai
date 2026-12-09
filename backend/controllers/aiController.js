
const {
    getBusinessMembership,
    getFirstAvailableSupportMember
} = require("../models/businessMemberModel");

const {
    getConversationById,
    updateConversationStatus,
    assignConversationMember
} = require("../models/conversationModel");

const {
    getMessageById,
    createMessage
} = require("../models/messageModel");

const {
    getCustomerById
} = require("../models/customerModel");

const {
    getAISettingsByBusinessId
} = require("../models/aiSettingsModel");

const {
    retrieveBusinessKnowledge
} = require("../services/knowledgeRetrievalService");

const {
    generateAIResponse: requestAIResponse
} = require("../services/aiService");

const {
    queueWhatsAppMessage
} = require("../services/outboundMessageService");

const {
    createNotification
} = require("../models/notificationModel");

// GENERATE AI RESPONSE
async function generateAIResponse(req, res, next) {
    try {
        const {
            business_id,
            conversation_id,
            message_id
        } = req.body;

        const userId = req.user.user_id;

        // VALIDATE REQUIRED INPUTS
        if (!business_id || !conversation_id || !message_id) {
            return res.status(400).json({
                success: false,
                message: "Business ID, conversation ID and message ID are required."
            });
        }

        // VERIFY BUSINESS MEMBERSHIP
        const membership = await getBusinessMembership(
            business_id,
            userId
        );

        if (!membership || membership.status !== "active") {
            return res.status(403).json({
                success: false,
                message: "You do not have active membership in this business."
            });
        }

        // VERIFY CONVERSATION
        const conversation = await getConversationById(
            conversation_id,
            business_id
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
                message: "Cannot generate an AI response for a closed conversation."
            });
        }

        // VERIFY CUSTOMER
        const customer = await getCustomerById(
            conversation.customer_id,
            business_id
        );

        if (!customer || customer.status !== "active") {
            return res.status(404).json({
                success: false,
                message: "Active customer not found."
            });
        }

        // VERIFY CUSTOMER MESSAGE
        const customerMessage = await getMessageById(
            message_id,
            conversation_id,
            business_id
        );

        if (!customerMessage) {
            return res.status(404).json({
                success: false,
                message: "Customer message not found."
            });
        }

        if (customerMessage.sender_type !== "customer") {
            return res.status(400).json({
                success: false,
                message: "AI can only process customer messages."
            });
        }

        if (
            customerMessage.message_type !== "text" ||
            !customerMessage.message_content
        ) {
            return res.status(400).json({
                success: false,
                message: "Only text messages can currently be processed by the AI."
            });
        }

        // RETRIEVE BUSINESS AI SETTINGS
        const aiSettings = await getAISettingsByBusinessId(
            business_id
        );

        if (!aiSettings) {
            return res.status(404).json({
                success: false,
                message: "AI settings have not been configured for this business."
            });
        }

        if (!Boolean(Number(aiSettings.is_enabled))) {
            return res.status(403).json({
                success: false,
                message: "AI assistant is disabled for this business."
            });
        }

        // RETRIEVE RELEVANT BUSINESS KNOWLEDGE
        const knowledgeRetrieval = await retrieveBusinessKnowledge(
            business_id,
            customerMessage.message_content,
            5
        );

        // PREPARE RELEVANT KNOWLEDGE FOR AI
        const knowledgeDocuments = (
            knowledgeRetrieval.results || []
        ).map((chunk) => ({
            title: chunk.title || "",
            content: chunk.chunk_content || ""
        }));

        // PREPARE AI PROCESSING REQUEST
        const processingData = {
            request: {
                business_id: Number(business_id),
                conversation_id: Number(conversation_id),
                customer_id: Number(customer.customer_id),
                message: customerMessage.message_content,
                message_type: customerMessage.message_type,
                language: aiSettings.language || "en"
            },

            settings: {
                assistant_name:
                    aiSettings.assistant_name ||
                    "Mkononi AI Assistant",

                system_prompt:
                    aiSettings.system_prompt ||
                    "You are a helpful, professional business assistant. Answer customer questions accurately using the available business information. Do not invent business details. If you do not know an answer, politely explain that you need assistance from a human team member.",

                welcome_message:
                    aiSettings.welcome_message ||
                    "Hello! How can I help you today?",

                fallback_message:
                    aiSettings.fallback_message ||
                    "I'm sorry, I couldn't find a reliable answer. Let me connect you with a team member.",

                language: aiSettings.language || "en",

                temperature: Number(
                    aiSettings.temperature ?? 0.7
                ),

                confidence_threshold: Number(
                    aiSettings.confidence_threshold ?? 0.7
                ),

                is_enabled: Boolean(
                    Number(aiSettings.is_enabled)
                ),

                human_handover_enabled: Boolean(
                    Number(aiSettings.human_handover_enabled)
                )
            },

            knowledge_documents: knowledgeDocuments
        };

        // GENERATE AI RESPONSE
        const aiResponse = await requestAIResponse(
            processingData
        );

        if (
            !aiResponse ||
            typeof aiResponse.response !== "string" ||
            !aiResponse.response.trim()
        ) {
            throw new Error(
                "The AI service returned an invalid response."
            );
        }

        const responseText = aiResponse.response.trim();

        // SAVE OR QUEUE AI RESPONSE
        let savedMessage;
        let deliveryQueued = false;

        if (conversation.channel === "whatsapp") {
            // Create the AI message and outbox job atomically.
            const result = await queueWhatsAppMessage({
                businessId: Number(business_id),
                conversationId: Number(conversation_id),
                senderType: "ai",
                messageContent: responseText
            });

            savedMessage = result.message;
            deliveryQueued = true;

        } else {
            // Web and other channels do not use the WhatsApp outbox.
            savedMessage = await createMessage({
                business_id: Number(business_id),
                conversation_id: Number(conversation_id),
                external_message_id: null,
                sender_type: "ai",
                message_type: "text",
                message_content: responseText,
                media_url: null,
                delivery_status: "sent"
            });
        }

        // AUTOMATIC HUMAN HANDOVER
        let notification = null;

        if (aiResponse.requires_human) {
            // Create notification only for a new handover.
            const isNewHandover =
                conversation.status !== "pending";

            let assignedMemberId =
                conversation.assigned_member_id || null;

            // Find and assign a support member if necessary.
            if (!assignedMemberId) {
                const supportMember =
                    await getFirstAvailableSupportMember(
                        business_id
                    );

                if (supportMember) {
                    assignedMemberId =
                        supportMember.member_id;

                    await assignConversationMember(
                        conversation_id,
                        business_id,
                        assignedMemberId
                    );
                }
            }

            // Update conversation status.
            await updateConversationStatus(
                conversation_id,
                business_id,
                "pending"
            );

            // Notify the assigned member.
            if (isNewHandover && assignedMemberId) {
                notification = await createNotification({
                    business_id: Number(business_id),

                    member_id: Number(assignedMemberId),

                    conversation_id: Number(conversation_id),

                    notification_type: "human_handover",

                    title: "New Customer Support Request",

                    message:
                        "A customer conversation requires human assistance. Please review and respond to the conversation."
                });
            }
        }

        // RETURN RESULT
        return res.status(200).json({
            success: true,

            message: deliveryQueued
                ? "AI response generated and queued for WhatsApp delivery."
                : "AI response generated successfully.",

            data: {
                ai_response: aiResponse,

                saved_message: savedMessage,

                delivery: {
                    channel: conversation.channel,
                    queued: deliveryQueued,
                    status: savedMessage.delivery_status
                },

                human_handover: {
                    required: Boolean(aiResponse.requires_human),

                    conversation_status:
                        aiResponse.requires_human
                            ? "pending"
                            : conversation.status,

                    notification_created: Boolean(notification),

                    notification
                }
            }
        });

    } catch (error) {
        next(error);
    }
}

// EXPORT CONTROLLER
module.exports = {
    generateAIResponse
};