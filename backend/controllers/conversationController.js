
const {
    getBusinessById
} = require("../models/businessModel");

const {
    getBusinessMembership,
    getBusinessMemberById
} = require("../models/businessMemberModel");

const {
    getConversationsByBusinessId,
    getConversationById,
    createConversation,
    updateConversationStatus,
    assignConversationMember
} = require("../models/conversationModel");

const { pool } = require("../config/db");

// CHECK BUSINESS ACCESS
async function checkBusinessAccess(businessId, userId) {
    const business = await getBusinessById(businessId);

    if (!business) {
        throw new Error("Business not found.");
    }

    const membership = await getBusinessMembership(
        businessId,
        userId
    );

    if (!membership || membership.status !== "active") {
        throw new Error("You do not have access to this business.");
    }

    return membership;
}

// GET ALL BUSINESS CONVERSATIONS
async function getConversations(req, res, next) {
    try {
        const { businessId } = req.params;

        await checkBusinessAccess(
            businessId,
            req.user.user_id
        );

        const conversations = await getConversationsByBusinessId(
            businessId
        );

        res.status(200).json({
            success: true,
            count: conversations.length,
            data: conversations
        });
    } catch (error) {
        next(error);
    }
}

// GET SINGLE CONVERSATION
async function getConversation(req, res, next) {
    try {
        const { businessId, conversationId } = req.params;

        await checkBusinessAccess(
            businessId,
            req.user.user_id
        );

        const conversation = await getConversationById(
            conversationId,
            businessId
        );

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found."
            });
        }

        res.status(200).json({
            success: true,
            data: conversation
        });
    } catch (error) {
        next(error);
    }
}

// CREATE CONVERSATION
async function createNewConversation(req, res, next) {
    try {
        const { businessId } = req.params;

        await checkBusinessAccess(
            businessId,
            req.user.user_id
        );

        const {
            customer_id,
            assigned_member_id,
            channel
        } = req.body;

        if (!customer_id) {
            return res.status(400).json({
                success: false,
                message: "Customer ID is required."
            });
        }

        const [customers] = await pool.execute(
            `SELECT customer_id
             FROM customers
             WHERE customer_id = ?
             AND business_id = ?
             AND status = 'active'
             LIMIT 1`,
            [customer_id, businessId]
        );

        if (customers.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Active customer not found in this business."
            });
        }

        if (
            assigned_member_id !== undefined &&
            assigned_member_id !== null
        ) {
            const member = await getBusinessMemberById(
                businessId,
                assigned_member_id
            );

            if (!member || member.membership_status !== "active") {
                return res.status(400).json({
                    success: false,
                    message: "Assigned member must be an active member of this business."
                });
            }
        }

        const allowedChannels = ["whatsapp", "web", "other"];

        if (
            channel !== undefined &&
            !allowedChannels.includes(channel)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation channel."
            });
        }

        const conversation = await createConversation({
            business_id: businessId,
            customer_id,
            assigned_member_id,
            channel
        });

        res.status(201).json({
            success: true,
            message: "Conversation created successfully.",
            data: conversation
        });
    } catch (error) {
        next(error);
    }
}

// UPDATE CONVERSATION STATUS
async function changeConversationStatus(req, res, next) {
    try {
        const { businessId, conversationId } = req.params;
        const { status } = req.body;

        const membership = await checkBusinessAccess(
            businessId,
            req.user.user_id
        );

        const allowedRoles = ["owner", "manager", "support_agent"];

        if (!allowedRoles.includes(membership.role)) {
            return res.status(403).json({
                success: false,
                message: "You are not permitted to update conversation status."
            });
        }

        const allowedStatuses = [
            "open",
            "pending",
            "resolved",
            "closed"
        ];

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation status."
            });
        }

        const existingConversation = await getConversationById(
            conversationId,
            businessId
        );

        if (!existingConversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found."
            });
        }

        const conversation = await updateConversationStatus(
            conversationId,
            businessId,
            status
        );

        res.status(200).json({
            success: true,
            message: "Conversation status updated successfully.",
            data: conversation
        });
    } catch (error) {
        next(error);
    }
}

// ASSIGN CONVERSATION TO A MEMBER
async function assignConversation(req, res, next) {
    try {
        const { businessId, conversationId } = req.params;
        const { member_id } = req.body;

        const membership = await checkBusinessAccess(
            businessId,
            req.user.user_id
        );

        const allowedRoles = ["owner", "manager"];

        if (!allowedRoles.includes(membership.role)) {
            return res.status(403).json({
                success: false,
                message: "Only business owners and managers can assign conversations."
            });
        }

        const existingConversation = await getConversationById(
            conversationId,
            businessId
        );

        if (!existingConversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found."
            });
        }

        if (
            member_id !== null &&
            member_id !== undefined
        ) {
            const member = await getBusinessMemberById(
                businessId,
                member_id
            );

            if (!member || member.membership_status !== "active") {
                return res.status(400).json({
                    success: false,
                    message: "Assigned member must be an active member of this business."
                });
            }
        }

        const conversation = await assignConversationMember(
            conversationId,
            businessId,
            member_id ?? null
        );

        res.status(200).json({
            success: true,
            message: "Conversation assignment updated successfully.",
            data: conversation
        });
    } catch (error) {
        next(error);
    }
}

module.exports = {
    getConversations,
    getConversation,
    createNewConversation,
    changeConversationStatus,
    assignConversation
};
