
const express = require("express");

const router = express.Router();

const {
    protect
} = require("../middleware/authMiddleware");

const {
    getNotifications,
    getUnreadNotificationCount,
    readNotification,
    readAllNotifications,
    removeNotification
} = require("../controllers/notificationController");

// All notification routes require authentication
router.use(protect);

// GET ALL MEMBER NOTIFICATIONS
router.get(
    "/:businessId",
    getNotifications
);

// GET UNREAD NOTIFICATION COUNT
router.get(
    "/:businessId/unread-count",
    getUnreadNotificationCount
);

// MARK ALL NOTIFICATIONS AS READ
router.patch(
    "/:businessId/read-all",
    readAllNotifications
);

// MARK ONE NOTIFICATION AS READ
router.patch(
    "/:businessId/:notificationId/read",
    readNotification
);

// DELETE NOTIFICATION
router.delete(
    "/:businessId/:notificationId",
    removeNotification
);

module.exports = router;
