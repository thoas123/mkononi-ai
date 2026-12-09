
const {
    addBusinessMember,
    getBusinessMembers,
    getBusinessMembership,
    updateMemberRole,
    updateMemberStatus
} = require("../models/businessMemberModel");

const { getBusinessById } = require("../models/businessModel");
const { getUserByEmail } = require("../models/userModel");

// CHECK BUSINESS PERMISSION
async function checkBusinessPermission(businessId, userId) {
    const business = await getBusinessById(businessId);

    if (!business) {
        const error = new Error("Business not found.");
        error.statusCode = 404;
        throw error;
    }

    const membership = await getBusinessMembership(
        businessId,
        userId
    );

    if (
        !membership ||
        membership.status !== "active"
    ) {
        const error = new Error("You do not have access to this business.");
        error.statusCode = 403;
        throw error;
    }

    if (!["owner", "manager"].includes(membership.role)) {
        const error = new Error("You are not allowed to manage business members.");
        error.statusCode = 403;
        throw error;
    }

    return membership;
}

// ADD BUSINESS MEMBER
async function addMember(req, res, next) {
    try {
        const { businessId } = req.params;
        const { email, role } = req.body;

        const currentMembership = await checkBusinessPermission(
            businessId,
            req.user.user_id
        );

        // Validate email
        if (!email || typeof email !== "string") {
            res.status(400);
            throw new Error("A valid user email is required.");
        }

        // Validate role
        const allowedRoles = [
            "manager",
            "support_agent",
            "inventory_manager"
        ];

        if (!allowedRoles.includes(role)) {
            res.status(400);
            throw new Error("Invalid business member role.");
        }

        // Managers cannot assign manager roles
        if (
            currentMembership.role === "manager" &&
            role === "manager"
        ) {
            res.status(403);
            throw new Error("Only the business owner can assign the manager role.");
        }

        // Find registered user
        const user = await getUserByEmail(email.trim());

        if (!user || user.status !== "active") {
            res.status(404);
            throw new Error("Active registered user not found.");
        }

        // Add member
        const member = await addBusinessMember(
            businessId,
            user.user_id,
            role
        );

        res.status(201).json({
            success: true,
            message: "Business member invited successfully.",
            member
        });

    } catch (error) {
        if (error.message.includes("already a member")) {
            error.statusCode = 409;
        }

        next(error);
    }
}

// GET BUSINESS MEMBERS
async function getMembers(req, res, next) {
    try {
        const { businessId } = req.params;

        await checkBusinessPermission(
            businessId,
            req.user.user_id
        );

        const members = await getBusinessMembers(businessId);

        res.status(200).json({
            success: true,
            count: members.length,
            members
        });

    } catch (error) {
        next(error);
    }
}

// UPDATE MEMBER ROLE
async function changeMemberRole(req, res, next) {
    try {
        const { businessId, memberId } = req.params;
        const { role } = req.body;

        const currentMembership = await checkBusinessPermission(
            businessId,
            req.user.user_id
        );

        const allowedRoles = [
            "manager",
            "support_agent",
            "inventory_manager"
        ];

        if (!allowedRoles.includes(role)) {
            res.status(400);
            throw new Error("Invalid business member role.");
        }

        // Get target membership
        const members = await getBusinessMembers(businessId);

        const targetMember = members.find(
            member => String(member.member_id) === String(memberId)
        );

        if (!targetMember) {
            res.status(404);
            throw new Error("Business member not found.");
        }

        // Protect owner membership
        if (targetMember.role === "owner") {
            res.status(403);
            throw new Error("The business owner's role cannot be changed here.");
        }

        // Managers cannot modify managers
        if (
            currentMembership.role === "manager" &&
            targetMember.role === "manager"
        ) {
            res.status(403);
            throw new Error("Only the business owner can modify a manager.");
        }

        if (
            currentMembership.role === "manager" &&
            role === "manager"
        ) {
            res.status(403);
            throw new Error("Only the business owner can assign the manager role.");
        }

        const updatedMember = await updateMemberRole(
            businessId,
            memberId,
            role
        );

        res.status(200).json({
            success: true,
            message: "Business member role updated successfully.",
            member: updatedMember
        });

    } catch (error) {
        next(error);
    }
}

// UPDATE MEMBER STATUS
async function changeMemberStatus(req, res, next) {
    try {
        const { businessId, memberId } = req.params;
        const { status } = req.body;

        const currentMembership = await checkBusinessPermission(
            businessId,
            req.user.user_id
        );

        // Validate status
        if (!["active", "inactive"].includes(status)) {
            res.status(400);
            throw new Error("Status must be active or inactive.");
        }

        // Get target membership
        const members = await getBusinessMembers(businessId);

        const targetMember = members.find(
            member => String(member.member_id) === String(memberId)
        );

        if (!targetMember) {
            res.status(404);
            throw new Error("Business member not found.");
        }

        // Protect owner membership
        if (targetMember.role === "owner") {
            res.status(403);
            throw new Error("The business owner's membership cannot be changed here.");
        }

        // Managers cannot modify managers
        if (
            currentMembership.role === "manager" &&
            targetMember.role === "manager"
        ) {
            res.status(403);
            throw new Error("Only the business owner can modify a manager.");
        }

        const updatedMember = await updateMemberStatus(
            businessId,
            memberId,
            status
        );

        res.status(200).json({
            success: true,
            message: "Business member status updated successfully.",
            member: updatedMember
        });

    } catch (error) {
        next(error);
    }
}

// EXPORT FUNCTIONS
module.exports = {
    addMember,
    getMembers,
    changeMemberRole,
    changeMemberStatus
};