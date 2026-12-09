
const axios = require("axios");

// AI SERVICE CONFIGURATION
const AI_SERVICE_URL =
    process.env.AI_SERVICE_URL || "http://127.0.0.1:8000";

const AI_SERVICE_API_KEY = process.env.AI_SERVICE_API_KEY;

// CREATE AXIOS CLIENT
const aiClient = axios.create({
    baseURL: AI_SERVICE_URL,
    timeout: 60000,
    headers: {
        "Content-Type": "application/json"
    }
});

// GENERATE AI RESPONSE
async function generateAIResponse(processingData) {

    // VERIFY API KEY CONFIGURATION
    if (
        !AI_SERVICE_API_KEY ||
        !AI_SERVICE_API_KEY.trim()
    ) {
        throw new Error(
            "AI service API key is not configured."
        );
    }

    try {

        // SEND REQUEST TO PYTHON AI SERVICE
        const response = await aiClient.post(
            "/api/v1/ai/generate",
            processingData,
            {
                headers: {
                    "X-API-Key": AI_SERVICE_API_KEY
                }
            }
        );

        // RETURN AI RESPONSE
        return response.data;

    } catch (error) {

        // HANDLE ERRORS RETURNED BY FASTAPI
        if (error.response) {

            const responseData = error.response.data;

            const errorDetails =
                responseData?.detail ||
                responseData?.message ||
                responseData;

            let errorMessage;

            if (typeof errorDetails === "string") {
                errorMessage = errorDetails;
            } else {
                errorMessage = JSON.stringify(errorDetails);
            }

            const serviceError = new Error(
                errorMessage ||
                "AI service returned an error."
            );

            serviceError.status = error.response.status;
            serviceError.details = responseData;

            throw serviceError;
        }

        // HANDLE CONNECTION ERRORS
        if (error.request) {

            throw new Error(
                `Unable to communicate with AI service at ${AI_SERVICE_URL}. ` +
                "Check whether FastAPI is running."
            );
        }

        // HANDLE OTHER ERRORS
        throw new Error(
            error.message ||
            "An unexpected error occurred while communicating with the AI service."
        );
    }
}

// EXPORT SERVICE
module.exports = {
    generateAIResponse
};