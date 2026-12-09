
const {
    createBusiness,
    getBusinessById,
    getUserBusinesses,
    updateBusiness
} = require("../models/businessModel");

// CREATE BUSINESS
async function registerBusiness(req, res, next) {
    try {
        const {
            business_name,
            business_type,
            description,
            email,
            phone,
            country,
            currency,
            timezone,
            address
        } = req.body;

        // Validate required fields
        if (!business_name || !business_type) {
            res.status(400);
            throw new Error("Business name and business type are required.");
        }

        if (
            typeof business_name !== "string" ||
            business_name.trim().length < 2
        ) {
            res.status(400);
            throw new Error("Business name must contain at least 2 characters.");
        }

        if (
            typeof business_type !== "string" ||
            business_type.trim().length < 2
        ) {
            res.status(400);
            throw new Error("Please provide a valid business type.");
        }

        // Prepare business data
        const businessData = {
            business_name: business_name.trim(),
            business_type: business_type.trim(),
            description,
            email,
            phone,
            country,
            currency,
            timezone,
            address
        };

        // Create business
        const business = await createBusiness(
            businessData,
            req.user.user_id
        );

        res.status(201).json({
            success: true,
            message: "Business registered successfully.",
            business
        });

    } catch (error) {
        next(error);
    }
}

// GET BUSINESS BY ID
async function getBusiness(req, res, next) {
    try {
        const businessId = req.params.businessId;

        // Find business
        const business = await getBusinessById(businessId);

        if (!business) {
            res.status(404);
            throw new Error("Business not found.");
        }

        // Check user membership
        const userBusinesses = await getUserBusinesses(
            req.user.user_id
        );

        const isMember = userBusinesses.some(
            item => String(item.business_id) === String(businessId)
        );

        if (!isMember) {
            res.status(403);
            throw new Error("You do not have access to this business.");
        }

        res.status(200).json({
            success: true,
            business
        });

    } catch (error) {
        next(error);
    }
}

// GET LOGGED-IN USER BUSINESSES
async function getMyBusinesses(req, res, next) {
    try {
        const businesses = await getUserBusinesses(
            req.user.user_id
        );

        res.status(200).json({
            success: true,
            count: businesses.length,
            businesses
        });

    } catch (error) {
        next(error);
    }
}

// UPDATE BUSINESS PROFILE
async function editBusiness(req, res, next) {
    try {
        const businessId = req.params.businessId;

        // Find business
        const business = await getBusinessById(businessId);

        if (!business) {
            res.status(404);
            throw new Error("Business not found.");
        }

        // Check active membership and role
        const userBusinesses = await getUserBusinesses(
            req.user.user_id
        );

        const membership = userBusinesses.find(
            item => String(item.business_id) === String(businessId)
        );

        if (!membership) {
            res.status(403);
            throw new Error("You do not have access to this business.");
        }

        if (!["owner", "manager"].includes(membership.role)) {
            res.status(403);
            throw new Error("You are not allowed to update this business.");
        }

        const allowedFields = [
            "business_name",
            "business_type",
            "description",
            "email",
            "phone",
            "country",
            "currency",
            "timezone",
            "address",
            "logo_url"
        ];

        // Prepare submitted fields
        const businessData = {};

        for (const field of allowedFields) {
            if (Object.prototype.hasOwnProperty.call(req.body, field)) {
                businessData[field] = req.body[field];
            }
        }

        // Validate business name
        if (
            businessData.business_name !== undefined &&
            (
                typeof businessData.business_name !== "string" ||
                businessData.business_name.trim().length < 2
            )
        ) {
            res.status(400);
            throw new Error("Business name must contain at least 2 characters.");
        }

        // Validate business type
        if (
            businessData.business_type !== undefined &&
            (
                typeof businessData.business_type !== "string" ||
                businessData.business_type.trim().length < 2
            )
        ) {
            res.status(400);
            throw new Error("Please provide a valid business type.");
        }

        if (businessData.business_name !== undefined) {
            businessData.business_name = businessData.business_name.trim();
        }

        if (businessData.business_type !== undefined) {
            businessData.business_type = businessData.business_type.trim();
        }

        // Update business
        const updatedBusiness = await updateBusiness(
            businessId,
            businessData
        );

        res.status(200).json({
            success: true,
            message: "Business profile updated successfully.",
            business: updatedBusiness
        });

    } catch (error) {
        next(error);
    }
}

// EXPORT FUNCTIONS
module.exports = {
    registerBusiness,
    getBusiness,
    getMyBusinesses,
    editBusiness
};