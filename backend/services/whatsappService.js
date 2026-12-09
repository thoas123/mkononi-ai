
const axios = require("axios");

const API_VERSION = process.env.WHATSAPP_API_VERSION;

// GET META GRAPH API BASE URL
function getGraphApiUrl() {
    if (!API_VERSION || !/^v\d+\.\d+$/.test(API_VERSION)) {
        throw new Error("A valid WHATSAPP_API_VERSION is required.");
    }

    return `https://graph.facebook.com/${API_VERSION}`;
}

// VERIFY WHATSAPP BUSINESS CREDENTIALS
async function verifyWhatsAppCredentials({
    phoneNumberId,
    accessToken
}) {
    if (!phoneNumberId || !accessToken) {
        throw new Error("Phone number ID and access token are required.");
    }

    try {
        const response = await axios.get(
            `${getGraphApiUrl()}/${encodeURIComponent(phoneNumberId)}`,
            {
                headers: {
                    Authorization: `Bearer ${accessToken}`
                },
                params: {
                    fields: "id,display_phone_number,verified_name"
                },
                timeout: 15000
            }
        );

        return {
            verified: true,
            phone_number_id: response.data.id,
            phone_number: response.data.display_phone_number,
            verified_name: response.data.verified_name || null
        };

    } catch (error) {
        const apiMessage =
            error.response?.data?.error?.message;

        const verificationError = new Error(
            apiMessage || "Unable to verify WhatsApp credentials with Meta."
        );

        verificationError.statusCode =
            error.response?.status || 502;

        throw verificationError;
    }
}

// SEND WHATSAPP TEXT MESSAGE
async function sendWhatsAppTextMessage({
    phoneNumberId,
    accessToken,
    recipient,
    message
}) {
    if (!phoneNumberId || !accessToken || !recipient || !message) {
        throw new Error("All WhatsApp message details are required.");
    }

    try {
        const response = await axios.post(
            `${getGraphApiUrl()}/${encodeURIComponent(phoneNumberId)}/messages`,
            {
                messaging_product: "whatsapp",
                recipient_type: "individual",
                to: recipient,
                type: "text",
                text: {
                    preview_url: false,
                    body: message
                }
            },
            {
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    "Content-Type": "application/json"
                },
                timeout: 15000
            }
        );

        return response.data;

    } catch (error) {
        const apiMessage =
            error.response?.data?.error?.message;

        const messageError = new Error(
            apiMessage || "Failed to send WhatsApp message."
        );

        messageError.statusCode =
            error.response?.status || 502;

        throw messageError;
    }
}

module.exports = {
    verifyWhatsAppCredentials,
    sendWhatsAppTextMessage
};
