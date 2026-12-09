
const express = require("express");

const router = express.Router();

// Import authentication middleware
const {
    protect
} = require("../middleware/authMiddleware");

// Import AI settings controllers
const {
    getAISettings,
    updateAISettingsController
} = require("../controllers/aiSettingsController");


// GET BUSINESS AI SETTINGS
router.get(
    "/:businessId",
    protect,
    getAISettings
);


// UPDATE BUSINESS AI SETTINGS
router.put(
    "/:businessId",
    protect,
    updateAISettingsController
);


// EXPORT ROUTER
module.exports = router;
