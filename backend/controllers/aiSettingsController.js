
const {
    getAISettingsByBusinessId,
    createAISettings,
    updateAISettings
} = require("../models/aiSettingsModel");

const {
    getBusinessById
} = require("../models/businessModel");

const {
    getBusinessMembership
} = require("../models/businessMemberModel");


// CHECK BUSINESS PERMISSIONS
async function checkBusinessPermission(businessId, userId) {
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
            "You do not have an active membership in this business."
        );
        error.statusCode = 403;
        throw error;
    }

    if (!["owner", "manager"].includes(membership.role)) {
        const error = new Error(
            "You do not have permission to manage AI settings."
        );
        error.statusCode = 403;
        throw error;
    }

    return membership;
}


// GET AI SETTINGS
async function getAISettings(req, res, next) {
    try {
        const { businessId } = req.params;
        const userId = req.user.user_id;

        await checkBusinessPermission(businessId, userId);

        let settings = await getAISettingsByBusinessId(businessId);

        if (!settings) {
            settings = await createAISettings(businessId);
        }

        return res.status(200).json({
            success: true,
            message: "AI settings retrieved successfully.",
            data: settings
        });

    } catch (error) {
        next(error);
    }
}


// UPDATE AI SETTINGS
async function updateAISettingsController(req, res, next) {
    try {
        const { businessId } = req.params;
        const userId = req.user.user_id;

        await checkBusinessPermission(businessId, userId);

        const existingSettings =
            await getAISettingsByBusinessId(businessId);

        if (!existingSettings) {
            const error = new Error("AI settings not found.");
            error.statusCode = 404;
            throw error;
        }

        const allowedFields = [
            "assistant_name",
            "system_prompt",
            "welcome_message",
            "fallback_message",
            "language",
            "temperature",
            "confidence_threshold",
            "is_enabled",
            "human_handover_enabled"
        ];

        const settings = {};

        for (const field of allowedFields) {
            settings[field] =
                req.body[field] !== undefined
                    ? req.body[field]
                    : existingSettings[field];
        }

        if (
            typeof settings.assistant_name !== "string" ||
            !settings.assistant_name.trim()
        ) {
            const error = new Error("Assistant name is required.");
            error.statusCode = 400;
            throw error;
        }

        if (
            typeof settings.language !== "string" ||
            !settings.language.trim()
        ) {
            const error = new Error("Language is required.");
            error.statusCode = 400;
            throw error;
        }

        const temperature = Number(settings.temperature);

        if (
            !Number.isFinite(temperature) ||
            temperature < 0 ||
            temperature > 9.99
        ) {
            const error = new Error(
                "Temperature must be between 0 and 9.99."
            );
            error.statusCode = 400;
            throw error;
        }

        const confidence = Number(settings.confidence_threshold);

        if (
            !Number.isFinite(confidence) ||
            confidence < 0 ||
            confidence > 1
        ) {
            const error = new Error(
                "Confidence threshold must be between 0 and 1."
            );
            error.statusCode = 400;
            throw error;
        }

        settings.temperature = temperature;
        settings.confidence_threshold = confidence;

        const booleanFields = [
            "is_enabled",
            "human_handover_enabled"
        ];

        for (const field of booleanFields) {
            if (![true, false, 0, 1].includes(settings[field])) {
                const error = new Error(
                    `${field} must be true, false, 0 or 1.`
                );
                error.statusCode = 400;
                throw error;
            }

            settings[field] =
                settings[field] === true || settings[field] === 1
                    ? 1
                    : 0;
        }

        const updatedSettings = await updateAISettings(
            businessId,
            settings
        );

        return res.status(200).json({
            success: true,
            message: "AI settings updated successfully.",
            data: updatedSettings
        });

    } catch (error) {
        next(error);
    }
}


// EXPORT CONTROLLER FUNCTIONS
module.exports = {
    getAISettings,
    updateAISettingsController
};
