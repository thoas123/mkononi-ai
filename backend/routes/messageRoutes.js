
const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware");

const {
    getConversationMessages,
    getSingleMessage,
    sendMessage,
    changeMessageDeliveryStatus
} = require("../controllers/messageController");

// All message routes require authentication
router.use(protect);

// GET ALL MESSAGES IN A CONVERSATION
router.get(
    "/:businessId/:conversationId",
    getConversationMessages
);

// GET A SINGLE MESSAGE
router.get(
    "/:businessId/:conversationId/:messageId",
    getSingleMessage
);

// CREATE A MESSAGE
router.post(
    "/:businessId/:conversationId",
    sendMessage
);

// UPDATE MESSAGE DELIVERY STATUS
router.put(
    "/:businessId/:conversationId/:messageId/status",
    changeMessageDeliveryStatus
);

module.exports = router;
