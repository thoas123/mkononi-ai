
const express = require("express");

const router = express.Router();

const {
    verifyWhatsAppWebhook,
    receiveWhatsAppWebhook
} = require("../controllers/whatsappWebhookController");

// Meta webhook verification
router.get("/", verifyWhatsAppWebhook);

// Receive incoming WhatsApp messages and status notifications
router.post("/", receiveWhatsAppWebhook);

module.exports = router;