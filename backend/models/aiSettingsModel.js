
const { pool } = require("../config/db");


// GET AI SETTINGS BY BUSINESS ID
async function getAISettingsByBusinessId(businessId) {
    const [rows] = await pool.execute(
        `SELECT
            ai_setting_id,
            business_id,
            assistant_name,
            system_prompt,
            welcome_message,
            fallback_message,
            language,
            temperature,
            confidence_threshold,
            is_enabled,
            human_handover_enabled,
            created_at,
            updated_at
         FROM ai_settings
         WHERE business_id = ?
         LIMIT 1`,
        [businessId]
    );

    return rows[0] || null;
}


// CREATE DEFAULT AI SETTINGS
async function createAISettings(businessId) {
    await pool.execute(
        `INSERT INTO ai_settings (business_id)
         VALUES (?)`,
        [businessId]
    );

    return getAISettingsByBusinessId(businessId);
}


// UPDATE AI SETTINGS
async function updateAISettings(businessId, settings) {
    const {
        assistant_name,
        system_prompt,
        welcome_message,
        fallback_message,
        language,
        temperature,
        confidence_threshold,
        is_enabled,
        human_handover_enabled
    } = settings;

    await pool.execute(
        `UPDATE ai_settings
         SET
            assistant_name = ?,
            system_prompt = ?,
            welcome_message = ?,
            fallback_message = ?,
            language = ?,
            temperature = ?,
            confidence_threshold = ?,
            is_enabled = ?,
            human_handover_enabled = ?
         WHERE business_id = ?`,
        [
            assistant_name,
            system_prompt,
            welcome_message,
            fallback_message,
            language,
            temperature,
            confidence_threshold,
            is_enabled,
            human_handover_enabled,
            businessId
        ]
    );

    return getAISettingsByBusinessId(businessId);
}


// EXPORT MODEL FUNCTIONS
module.exports = {
    getAISettingsByBusinessId,
    createAISettings,
    updateAISettings
};
