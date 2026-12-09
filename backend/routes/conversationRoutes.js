
const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware");

const {
    getConversations,
    getConversation,
    createNewConversation,
    changeConversationStatus,
    assignConversation
} = require("../controllers/conversationController");

// All conversation routes require authentication
router.use(protect);

// GET ALL CONVERSATIONS FOR A BUSINESS
router.get("/:businessId", getConversations);

// GET A SINGLE CONVERSATION
router.get("/:businessId/:conversationId", getConversation);

// CREATE A CONVERSATION
router.post("/:businessId", createNewConversation);

// UPDATE CONVERSATION STATUS
router.put(
    "/:businessId/:conversationId/status",
    changeConversationStatus
);

// ASSIGN OR UNASSIGN A CONVERSATION
router.put(
    "/:businessId/:conversationId/assign",
    assignConversation
);

module.exports = router;
