
import api from "./api";

// ============================================
// CONVERSATIONS
// ============================================

// Get all conversations for a business
export async function getConversations(businessId) {
    const response = await api.get(`/conversations/${businessId}`);
    return response.data.data;
}

// Get one conversation
export async function getConversation(businessId, conversationId) {
    const response = await api.get(
        `/conversations/${businessId}/${conversationId}`
    );

    return response.data.data;
}

// Create a new conversation
export async function createConversation(businessId, conversationData) {
    const response = await api.post(
        `/conversations/${businessId}`,
        conversationData
    );

    return response.data.data;
}

// Update conversation status
export async function updateConversationStatus(
    businessId,
    conversationId,
    status
) {
    const response = await api.put(
        `/conversations/${businessId}/${conversationId}/status`,
        { status }
    );

    return response.data.data;
}

// Assign or unassign a conversation
export async function assignConversation(
    businessId,
    conversationId,
    memberId
) {
    const response = await api.put(
        `/conversations/${businessId}/${conversationId}/assign`,
        { member_id: memberId }
    );

    return response.data.data;
}

// ============================================
// MESSAGES
// ============================================

// Get conversation messages
export async function getConversationMessages(
    businessId,
    conversationId
) {
    const response = await api.get(
        `/messages/${businessId}/${conversationId}`
    );

    return response.data.data;
}

// Send a human reply
export async function sendConversationMessage(
    businessId,
    conversationId,
    messageContent
) {
    const response = await api.post(
        `/messages/${businessId}/${conversationId}`,
        {
            sender_type: "human",
            message_type: "text",
            message_content: messageContent
        }
    );

    return response.data.data;
}

// ============================================
// CUSTOMERS
// ============================================

// Get business customers
export async function getCustomers(businessId) {
    const response = await api.get(`/customers/${businessId}`);
    return response.data.data;
}

// ============================================
// BUSINESS TEAM MEMBERS
// ============================================

// Get business team members
export async function getBusinessMembers(businessId) {
    const response = await api.get(
        `/businesses/${businessId}/members`
    );

    return response.data.members;
}