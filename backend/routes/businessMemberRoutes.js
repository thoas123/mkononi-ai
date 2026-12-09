
const express = require("express");

const router = express.Router();

// Import business member controller functions
const {
    addMember,
    getMembers,
    changeMemberRole,
    changeMemberStatus
} = require("../controllers/businessMemberController");

// Import authentication middleware
const { protect } = require("../middleware/authMiddleware");

// ============================================
// BUSINESS MEMBER ROUTES
// ============================================

// Add a member to a business
router.post("/:businessId/members", protect, addMember);

// Get all members of a business
router.get("/:businessId/members", protect, getMembers);

// Change a business member's role
router.put(
    "/:businessId/members/:memberId/role",
    protect,
    changeMemberRole
);

// Change a business member's status
router.put(
    "/:businessId/members/:memberId/status",
    protect,
    changeMemberStatus
);

// Export router
module.exports = router;
