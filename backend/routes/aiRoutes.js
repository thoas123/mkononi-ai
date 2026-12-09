
const express = require("express");

const router = express.Router();

const {
    protect
} = require("../middleware/authMiddleware");

const {
    generateAIResponse
} = require("../controllers/aiController");


// GENERATE AI RESPONSE
router.post(
    "/generate",
    protect,
    generateAIResponse
);


module.exports = router;
