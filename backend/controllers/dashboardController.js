
const {
    getBusinessById
} = require("../models/businessModel");

const {
    getBusinessMembership
} = require("../models/businessMemberModel");

const {
    getDashboardStatistics,
    getRecentDashboardConversations
} = require("../models/dashboardModel");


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


// GET DASHBOARD OVERVIEW
async function getDashboardOverview(req, res, next) {
    try {
        const { businessId } = req.params;

        await checkBusinessAccess(
            businessId,
            req.user.user_id
        );

        const statistics = await getDashboardStatistics(
            businessId
        );

        const recentConversations =
            await getRecentDashboardConversations(
                businessId
            );

        res.status(200).json({
            success: true,
            data: {
                statistics,
                recent_conversations: recentConversations
            }
        });

    } catch (error) {
        next(error);
    }
}


module.exports = {
    getDashboardOverview
};
