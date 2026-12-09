
import api from "./api";

// GET WHATSAPP ACCOUNT
export async function getWhatsAppAccount(businessId) {
    const response = await api.get(
        `/whatsapp-accounts/${businessId}`
    );

    return response.data;
}

// CONNECT WHATSAPP ACCOUNT
export async function connectWhatsAppAccount(businessId, accountData) {
    const response = await api.post(
        `/whatsapp-accounts/${businessId}`,
        accountData
    );

    return response.data;
}

// UPDATE WHATSAPP ACCOUNT
export async function updateWhatsAppAccount(businessId, accountData) {
    const response = await api.put(
        `/whatsapp-accounts/${businessId}`,
        accountData
    );

    return response.data;
}

// CHANGE WHATSAPP STATUS
export async function changeWhatsAppStatus(businessId, status) {
    const response = await api.patch(
        `/whatsapp-accounts/${businessId}/status`,
        { status }
    );

    return response.data;
}

// DISCONNECT WHATSAPP ACCOUNT
export async function disconnectWhatsAppAccount(businessId) {
    const response = await api.patch(
        `/whatsapp-accounts/${businessId}/disconnect`
    );

    return response.data;
}

// DELETE WHATSAPP ACCOUNT
export async function deleteWhatsAppAccount(businessId) {
    const response = await api.delete(
        `/whatsapp-accounts/${businessId}`
    );

    return response.data;
}