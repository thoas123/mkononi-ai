
const {
    getMemberNotifications,
    countUnreadNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    deleteNotification
} = require("../models/notificationModel");

const {
    getBusinessMembership
} = require("../models/businessMemberModel");

// VERIFY ACTIVE BUSINESS MEMBERSHIP
async function verifyMembership(businessId, userId) {
    const membership = await getBusinessMembership(
        businessId,
        userId
    );

    if (!membership || membership.status !== "active") {
        return null;
    }

    return membership;
}

// GET MEMBER NOTIFICATIONS
async function getNotifications(req, res, next) {
    try {
        const businessId = Number(req.params.businessId);
        const userId = req.user.user_id;

        if (!Number.isInteger(businessId) || businessId <= 0) {
            return res.status(400).json({
                success: false,
                message: "A valid business ID is required."
            });
        }

        const membership = await verifyMembership(
            businessId,
            userId
        );

        if (!membership) {
            return res.status(403).json({
                success: false,
                message: "You do not have active membership in this business."
            });
        }

        const limit = Math.min(
            Math.max(Number(req.query.limit) || 20, 1),
            100
        );

        const offset = Math.max(
            Number(req.query.offset) || 0,
            0
        );

        const notifications = await getMemberNotifications(
            businessId,
            membership.member_id,
            limit,
            offset
        );

        const unreadCount = await countUnreadNotifications(
            businessId,
            membership.member_id
        );

        return res.status(200).json({
            success: true,
            message: "Notifications retrieved successfully.",
            data: {
                notifications,
                unread_count: unreadCount
            }
        });

    } catch (error) {
        next(error);
    }
}

// GET UNREAD NOTIFICATION COUNT
async function getUnreadNotificationCount(req, res, next) {
    try {
        const businessId = Number(req.params.businessId);
        const userId = req.user.user_id;

        if (!Number.isInteger(businessId) || businessId <= 0) {
            return res.status(400).json({
                success: false,
                message: "A valid business ID is required."
            });
        }

        const membership = await verifyMembership(
            businessId,
            userId
        );

        if (!membership) {
            return res.status(403).json({
                success: false,
                message: "You do not have active membership in this business."
            });
        }

        const unreadCount = await countUnreadNotifications(
            businessId,
            membership.member_id
        );

        return res.status(200).json({
            success: true,
            data: {
                unread_count: unreadCount
            }
        });

    } catch (error) {
        next(error);
    }
}

// MARK ONE NOTIFICATION AS READ
async function readNotification(req, res, next) {
    try {
        const businessId = Number(req.params.businessId);
        const notificationId = Number(req.params.notificationId);
        const userId = req.user.user_id;

        if (
            !Number.isInteger(businessId) ||
            businessId <= 0 ||
            !Number.isInteger(notificationId) ||
            notificationId <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid business and notification IDs are required."
            });
        }

        const membership = await verifyMembership(
            businessId,
            userId
        );

        if (!membership) {
            return res.status(403).json({
                success: false,
                message: "You do not have active membership in this business."
            });
        }

        const notification = await markNotificationAsRead(
            businessId,
            membership.member_id,
            notificationId
        );

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Notification marked as read.",
            data: notification
        });

    } catch (error) {
        next(error);
    }
}

// MARK ALL NOTIFICATIONS AS READ
async function readAllNotifications(req, res, next) {
    try {
        const businessId = Number(req.params.businessId);
        const userId = req.user.user_id;

        if (!Number.isInteger(businessId) || businessId <= 0) {
            return res.status(400).json({
                success: false,
                message: "A valid business ID is required."
            });
        }

        const membership = await verifyMembership(
            businessId,
            userId
        );

        if (!membership) {
            return res.status(403).json({
                success: false,
                message: "You do not have active membership in this business."
            });
        }

        const updatedCount = await markAllNotificationsAsRead(
            businessId,
            membership.member_id
        );

        return res.status(200).json({
            success: true,
            message: "All notifications marked as read.",
            data: {
                updated_count: updatedCount
            }
        });

    } catch (error) {
        next(error);
    }
}

// DELETE NOTIFICATION
async function removeNotification(req, res, next) {
    try {
        const businessId = Number(req.params.businessId);
        const notificationId = Number(req.params.notificationId);
        const userId = req.user.user_id;

        if (
            !Number.isInteger(businessId) ||
            businessId <= 0 ||
            !Number.isInteger(notificationId) ||
            notificationId <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid business and notification IDs are required."
            });
        }

        const membership = await verifyMembership(
            businessId,
            userId
        );

        if (!membership) {
            return res.status(403).json({
                success: false,
                message: "You do not have active membership in this business."
            });
        }

        const deleted = await deleteNotification(
            businessId,
            membership.member_id,
            notificationId
        );

        if (!deleted) {
            return res.status(404).json({
                success: false,
                message: "Notification not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Notification deleted successfully."
        });

    } catch (error) {
        next(error);
    }
}

module.exports = {
    getNotifications,
    getUnreadNotificationCount,
    readNotification,
    readAllNotifications,
    removeNotification
};