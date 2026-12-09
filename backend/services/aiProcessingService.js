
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
} = require("./knowledgeRetrievalService");

const {
    generateAIResponse
} = require("./aiService");

const {
    getFirstAvailableSupportMember
} = require("../models/businessMemberModel");

const {
    createNotification
} = require("../models/notificationModel");

const {
    queueWhatsAppMessage
} = require("./outboundMessageService");

// NORMALIZE BOOLEAN VALUES FROM MYSQL
function toBoolean(value) {
    if (typeof value === "boolean") {
        return value;
    }

    if (typeof value === "number") {
        return value === 1;
    }

    if (typeof value === "string") {
        return ["1", "true", "yes"].includes(
            value.trim().toLowerCase()
        );
    }

    return false;
}

// CHECK WHETHER AI CAN STILL HANDLE THE CONVERSATION
function isConversationUnavailableForAI(conversation) {
    return (
        !conversation ||
        ["pending", "resolved", "closed"].includes(conversation.status) ||
        (
            conversation.assigned_member_id !== null &&
            conversation.assigned_member_id !== undefined
        )
    );
}

// PROCESS A CLAIMED AI JOB
async function processAIProcessingJob(job) {
    if (!job || typeof job !== "object") {
        throw new Error("A valid AI processing job is required.");
    }

    const {
        job_id,
        business_id,
        conversation_id,
        source_message_id
    } = job;

    if (
        !job_id ||
        !business_id ||
        !conversation_id ||
        !source_message_id
    ) {
        throw new Error(
            "The AI processing job is missing required identifiers."
        );
    }

    // LOAD CONVERSATION
    const conversation = await getConversationById(
        conversation_id,
        business_id
    );

    if (!conversation) {
        throw new Error("Conversation was not found.");
    }

    // DO NOT PROCESS CONVERSATIONS ALREADY HANDED OVER.
    if (isConversationUnavailableForAI(conversation)) {
        return {
            success: true,
            skipped: true,
            reason: "Conversation is assigned to a human or is not available for AI processing."
        };
    }

    // LOAD ORIGINAL CUSTOMER MESSAGE
    const customerMessage = await getMessageById(
        source_message_id,
        conversation_id,
        business_id
    );

    if (!customerMessage) {
        throw new Error("Source customer message was not found.");
    }

    if (customerMessage.sender_type !== "customer") {
        throw new Error("The source message is not a customer message.");
    }

    // LOAD CUSTOMER
    const customer = await getCustomerById(
        conversation.customer_id,
        business_id
    );

    if (!customer || customer.status !== "active") {
        throw new Error("The customer is unavailable or inactive.");
    }

    // LOAD BUSINESS AI SETTINGS
    const settings = await getAISettingsByBusinessId(
        business_id
    );

    if (!settings) {
        return {
            success: true,
            skipped: true,
            reason: "AI settings have not been configured for this business."
        };
    }

    const aiEnabled = toBoolean(settings.is_enabled);

    const humanHandoverEnabled = toBoolean(
        settings.human_handover_enabled
    );

    if (!aiEnabled) {
        return {
            success: true,
            skipped: true,
            reason: "AI assistant is disabled for this business."
        };
    }

    // CHECK WHETHER THE MESSAGE CAN BE PROCESSED.
    if (
        customerMessage.message_type !== "text" ||
        typeof customerMessage.message_content !== "string" ||
        !customerMessage.message_content.trim()
    ) {
        if (humanHandoverEnabled) {
            await handoverConversation({
                businessId: business_id,
                conversationId: conversation_id,
                customer,
                reason: "The customer sent a message that requires human assistance."
            });

            return {
                success: true,
                handedOver: true,
                reason: "Unsupported message type."
            };
        }

        if (!settings.fallback_message) {
            return {
                success: true,
                skipped: true,
                reason: "Unsupported message type and no fallback message is configured."
            };
        }

        const fallbackMessage = await queueAIReply({
            businessId: business_id,
            conversationId: conversation_id,
            channel: conversation.channel,
            messageContent: settings.fallback_message
        });

        return {
            success: true,
            fallbackUsed: true,
            message: fallbackMessage
        };
    }

    // RETRIEVE BUSINESS KNOWLEDGE
    const knowledgeRetrieval = await retrieveBusinessKnowledge(
        business_id,
        customerMessage.message_content,
        5
    );

    // THE NODE KNOWLEDGE SERVICE RETURNS AN OBJECT
    // CONTAINING A RESULTS ARRAY.
    const knowledgeDocuments = (
        Array.isArray(knowledgeRetrieval?.results)
            ? knowledgeRetrieval.results
            : []
    ).map((item) => ({
        title: item.title || "Business information",
        content: item.chunk_content || item.content || ""
    })).filter((item) => item.content.trim());

    // NORMALIZE SETTINGS
    const temperature = Number(settings.temperature);
    const confidenceThreshold = Number(
        settings.confidence_threshold
    );

    if (
        !Number.isFinite(temperature) ||
        temperature < 0 ||
        temperature > 2
    ) {
        throw new Error("AI temperature setting is invalid.");
    }

    if (
        !Number.isFinite(confidenceThreshold) ||
        confidenceThreshold < 0 ||
        confidenceThreshold > 1
    ) {
        throw new Error("AI confidence threshold setting is invalid.");
    }

    // PREPARE THE REQUEST USING THE PYTHON PYDANTIC SCHEMA.
    const processingData = {
        request: {
            business_id: Number(business_id),
            conversation_id: Number(conversation_id),
            customer_id: Number(conversation.customer_id),
            message: customerMessage.message_content.trim(),
            message_type: customerMessage.message_type,
            language: settings.language || null
        },

        settings: {
            assistant_name: settings.assistant_name || "AI Assistant",
            system_prompt: settings.system_prompt || "You are a helpful business assistant.",
            welcome_message: settings.welcome_message || "Hello! How can I help you today?",
            fallback_message: settings.fallback_message || "I'm sorry, I couldn't find a reliable answer. Let me connect you with a team member.",
            language: settings.language || "en",
            temperature,
            confidence_threshold: confidenceThreshold,
            is_enabled: aiEnabled,
            human_handover_enabled: humanHandoverEnabled
        },

        knowledge_documents: knowledgeDocuments
    };

    // GENERATE AI RESPONSE
    const aiResponse = await generateAIResponse(
        processingData
    );

    if (
        !aiResponse ||
        typeof aiResponse.response !== "string" ||
        !aiResponse.response.trim()
    ) {
        throw new Error(
            "The AI service returned an invalid or empty response."
        );
    }

    // CHECK AI CONFIDENCE
    const confidence = Number(aiResponse.confidence);

    const confidenceTooLow =
        !Number.isFinite(confidence) ||
        confidence < confidenceThreshold;

    const requiresHuman =
        toBoolean(aiResponse.requires_human) ||
        (
            humanHandoverEnabled &&
            confidenceTooLow
        );

    // HANDLE HUMAN HANDOVER BEFORE SENDING AN AI REPLY.
    if (requiresHuman && humanHandoverEnabled) {
        const handoverResult = await handoverConversation({
            businessId: business_id,
            conversationId: conversation_id,
            customer,
            reason: "The AI assistant requires human assistance."
        });

        return {
            success: true,
            handedOver: true,
            confidence,
            handover: handoverResult
        };
    }

    // RECHECK CONVERSATION BEFORE SENDING THE AI RESPONSE.
    // A HUMAN MAY HAVE TAKEN OVER WHILE AI WAS GENERATING.
    const latestConversation = await getConversationById(
        conversation_id,
        business_id
    );

    if (isConversationUnavailableForAI(latestConversation)) {
        return {
            success: true,
            skipped: true,
            reason: "Conversation was assigned to a human during AI processing."
        };
    }

    // USE FALLBACK WHEN CONFIDENCE IS TOO LOW.
    const responseContent =
        confidenceTooLow && settings.fallback_message
            ? settings.fallback_message
            : aiResponse.response.trim();

    // SAVE OR QUEUE THE AI RESPONSE.
    const savedMessage = await queueAIReply({
        businessId: business_id,
        conversationId: conversation_id,
        channel: latestConversation.channel,
        messageContent: responseContent
    });

    return {
        success: true,
        message: savedMessage,
        confidence,
        fallbackUsed: (
            toBoolean(aiResponse.fallback_used) ||
            confidenceTooLow
        ),
        handedOver: false
    };
}

// SAVE OR QUEUE AN AI REPLY
async function queueAIReply({
    businessId,
    conversationId,
    channel,
    messageContent
}) {
    if (
        typeof messageContent !== "string" ||
        !messageContent.trim()
    ) {
        throw new Error("AI reply content cannot be empty.");
    }

    // WHATSAPP MESSAGES MUST USE THE OUTBOX.
    if (channel === "whatsapp") {
        return queueWhatsAppMessage({
            businessId,
            conversationId,
            senderType: "ai",
            messageContent: messageContent.trim()
        });
    }

    // SAVE NON-WHATSAPP AI MESSAGES DIRECTLY.
    return createMessage({
        business_id: businessId,
        conversation_id: conversationId,
        sender_type: "ai",
        message_type: "text",
        message_content: messageContent.trim(),
        delivery_status: "sent"
    });
}

// HAND OVER A CONVERSATION TO A HUMAN
async function handoverConversation({
    businessId,
    conversationId,
    customer,
    reason
}) {
    const conversation = await getConversationById(
        conversationId,
        businessId
    );

    if (!conversation) {
        throw new Error(
            "Conversation was not found during handover."
        );
    }

    // AVOID REASSIGNING AN ALREADY ASSIGNED CONVERSATION.
    if (conversation.assigned_member_id != null) {
        if (conversation.status !== "pending") {
            await updateConversationStatus(
                conversationId,
                businessId,
                "pending"
            );
        }

        return {
            handedOver: true,
            assignedMemberId: conversation.assigned_member_id
        };
    }

    // FIND AN AVAILABLE SUPPORT MEMBER.
    const supportMember = await getFirstAvailableSupportMember(
        businessId
    );

    if (supportMember) {
        // CHECK AGAIN BEFORE ASSIGNING.
        const latestConversation = await getConversationById(
            conversationId,
            businessId
        );

        if (!latestConversation) {
            throw new Error(
                "Conversation no longer exists during handover."
            );
        }

        // ANOTHER WORKER OR USER MAY HAVE ASSIGNED IT.
        if (latestConversation.assigned_member_id != null) {
            if (latestConversation.status !== "pending") {
                await updateConversationStatus(
                    conversationId,
                    businessId,
                    "pending"
                );
            }

            return {
                handedOver: true,
                assignedMemberId: latestConversation.assigned_member_id
            };
        }

        await assignConversationMember(
            conversationId,
            businessId,
            supportMember.member_id
        );

        await updateConversationStatus(
            conversationId,
            businessId,
            "pending"
        );

        // VERIFY THE ASSIGNMENT BEFORE SENDING NOTIFICATION.
        const assignedConversation = await getConversationById(
            conversationId,
            businessId
        );

        if (
            !assignedConversation ||
            String(assignedConversation.assigned_member_id) !==
                String(supportMember.member_id)
        ) {
            return {
                handedOver: true,
                assignedMemberId:
                    assignedConversation?.assigned_member_id || null,
                reason: "The conversation assignment changed during handover."
            };
        }

        // NOTIFY THE ASSIGNED SUPPORT MEMBER.
        await createNotification({
            business_id: businessId,
            member_id: supportMember.member_id,
            conversation_id: conversationId,
            notification_type: "human_handover",
            title: "New conversation requires human assistance",
            message: reason
        });

        return {
            handedOver: true,
            assignedMemberId: supportMember.member_id
        };
    }

    // NO SUPPORT MEMBER IS CURRENTLY AVAILABLE.
    await updateConversationStatus(
        conversationId,
        businessId,
        "pending"
    );

    return {
        handedOver: true,
        assignedMemberId: null,
        reason: "No support member is currently available."
    };
}

module.exports = {
    processAIProcessingJob
};