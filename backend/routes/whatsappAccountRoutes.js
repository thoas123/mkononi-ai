
const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware");

const {
    getWhatsAppAccount,
    connectWhatsAppAccount,
    editWhatsAppAccount,
    changeWhatsAppStatus,
    disconnectWhatsAppAccount,
    removeWhatsAppAccount
} = require("../controllers/whatsappAccountController");

// All WhatsApp account routes require authentication
router.use(protect);

// GET WHATSAPP ACCOUNT
router.get("/:businessId", getWhatsAppAccount);

// CREATE WHATSAPP ACCOUNT
router.post("/:businessId", connectWhatsAppAccount);

// UPDATE WHATSAPP ACCOUNT
router.put("/:businessId", editWhatsAppAccount);

// UPDATE CONNECTION STATUS
router.patch("/:businessId/status", changeWhatsAppStatus);

// DISCONNECT WHATSAPP ACCOUNT
router.patch("/:businessId/disconnect", disconnectWhatsAppAccount);

// DELETE WHATSAPP ACCOUNT
router.delete("/:businessId", removeWhatsAppAccount);

module.exports = router;
