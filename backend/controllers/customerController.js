
const {
    getBusinessById
} = require("../models/businessModel");

const {
    getBusinessMembership
} = require("../models/businessMemberModel");

const {
    getCustomersByBusinessId,
    getCustomerById,
    createCustomer,
    updateCustomer,
    updateCustomerStatus,
    deleteCustomer
} = require("../models/customerModel");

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

// GET ALL CUSTOMERS
async function getCustomers(req, res, next) {
    try {
        const { businessId } = req.params;

        await checkBusinessAccess(
            businessId,
            req.user.user_id
        );

        const customers = await getCustomersByBusinessId(
            businessId
        );

        res.status(200).json({
            success: true,
            count: customers.length,
            data: customers
        });
    } catch (error) {
        next(error);
    }
}

// GET SINGLE CUSTOMER
async function getCustomer(req, res, next) {
    try {
        const { businessId, customerId } = req.params;

        await checkBusinessAccess(
            businessId,
            req.user.user_id
        );

        const customer = await getCustomerById(
            customerId,
            businessId
        );

        if (!customer) {
            return res.status(404).json({
                success: false,
                message: "Customer not found."
            });
        }

        res.status(200).json({
            success: true,
            data: customer
        });
    } catch (error) {
        next(error);
    }
}

// CREATE CUSTOMER
async function addCustomer(req, res, next) {
    try {
        const { businessId } = req.params;

        await checkBusinessAccess(
            businessId,
            req.user.user_id
        );

        const {
            full_name,
            phone,
            whatsapp_id,
            email,
            address,
            notes
        } = req.body;

        if (
            typeof phone !== "string" ||
            !phone.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "A valid phone number is required."
            });
        }

        if (phone.trim().length > 30) {
            return res.status(400).json({
                success: false,
                message: "Phone number cannot exceed 30 characters."
            });
        }

        if (
            full_name !== undefined &&
            full_name !== null &&
            (typeof full_name !== "string" || full_name.length > 150)
        ) {
            return res.status(400).json({
                success: false,
                message: "Full name must be text and cannot exceed 150 characters."
            });
        }

        if (
            whatsapp_id !== undefined &&
            whatsapp_id !== null &&
            (typeof whatsapp_id !== "string" || whatsapp_id.length > 100)
        ) {
            return res.status(400).json({
                success: false,
                message: "WhatsApp ID must be text and cannot exceed 100 characters."
            });
        }

        if (
            email !== undefined &&
            email !== null &&
            (
                typeof email !== "string" ||
                email.length > 191 ||
                !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid email address."
            });
        }

        const customer = await createCustomer({
            business_id: businessId,
            full_name: full_name?.trim() || null,
            phone: phone.trim(),
            whatsapp_id: whatsapp_id?.trim() || null,
            email: email?.trim() || null,
            address: address || null,
            notes: notes || null
        });

        res.status(201).json({
            success: true,
            message: "Customer created successfully.",
            data: customer
        });
    } catch (error) {
        next(error);
    }
}

// UPDATE CUSTOMER DETAILS
async function editCustomer(req, res, next) {
    try {
        const { businessId, customerId } = req.params;

        const membership = await checkBusinessAccess(
            businessId,
            req.user.user_id
        );

        if (!["owner", "manager", "support_agent"].includes(membership.role)) {
            return res.status(403).json({
                success: false,
                message: "You are not permitted to update customer details."
            });
        }

        const existingCustomer = await getCustomerById(
            customerId,
            businessId
        );

        if (!existingCustomer) {
            return res.status(404).json({
                success: false,
                message: "Customer not found."
            });
        }

        const allowedFields = [
            "full_name",
            "phone",
            "whatsapp_id",
            "email",
            "address",
            "notes"
        ];

        const customerData = {};

        for (const field of allowedFields) {
            if (Object.prototype.hasOwnProperty.call(req.body, field)) {
                customerData[field] = req.body[field];
            }
        }

        if (Object.keys(customerData).length === 0) {
            return res.status(400).json({
                success: false,
                message: "No valid customer details provided."
            });
        }

        if (
            Object.prototype.hasOwnProperty.call(customerData, "phone") &&
            (
                typeof customerData.phone !== "string" ||
                !customerData.phone.trim() ||
                customerData.phone.trim().length > 30
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid phone number of at most 30 characters."
            });
        }

        if (
            Object.prototype.hasOwnProperty.call(customerData, "full_name") &&
            customerData.full_name !== null &&
            (
                typeof customerData.full_name !== "string" ||
                customerData.full_name.length > 150
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Full name must be text and cannot exceed 150 characters."
            });
        }

        if (
            Object.prototype.hasOwnProperty.call(customerData, "whatsapp_id") &&
            customerData.whatsapp_id !== null &&
            (
                typeof customerData.whatsapp_id !== "string" ||
                customerData.whatsapp_id.length > 100
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "WhatsApp ID must be text and cannot exceed 100 characters."
            });
        }

        if (
            Object.prototype.hasOwnProperty.call(customerData, "email") &&
            customerData.email !== null &&
            (
                typeof customerData.email !== "string" ||
                customerData.email.length > 191 ||
                !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerData.email)
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid email address."
            });
        }

        if (
            Object.prototype.hasOwnProperty.call(customerData, "address") &&
            customerData.address !== null &&
            typeof customerData.address !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Address must be text."
            });
        }

        if (
            Object.prototype.hasOwnProperty.call(customerData, "notes") &&
            customerData.notes !== null &&
            typeof customerData.notes !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Notes must be text."
            });
        }

        for (const field of ["full_name", "phone", "whatsapp_id", "email"]) {
            if (typeof customerData[field] === "string") {
                customerData[field] = customerData[field].trim();
            }
        }

        const customer = await updateCustomer(
            customerId,
            businessId,
            customerData
        );

        res.status(200).json({
            success: true,
            message: "Customer updated successfully.",
            data: customer
        });
    } catch (error) {
        next(error);
    }
}

// UPDATE CUSTOMER STATUS
async function changeCustomerStatus(req, res, next) {
    try {
        const { businessId, customerId } = req.params;
        const { status } = req.body;

        const membership = await checkBusinessAccess(
            businessId,
            req.user.user_id
        );

        if (!["owner", "manager"].includes(membership.role)) {
            return res.status(403).json({
                success: false,
                message: "Only owners and managers can change customer status."
            });
        }

        const allowedStatuses = ["active", "inactive", "blocked"];

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid customer status."
            });
        }

        const existingCustomer = await getCustomerById(
            customerId,
            businessId
        );

        if (!existingCustomer) {
            return res.status(404).json({
                success: false,
                message: "Customer not found."
            });
        }

        const customer = await updateCustomerStatus(
            customerId,
            businessId,
            status
        );

        res.status(200).json({
            success: true,
            message: "Customer status updated successfully.",
            data: customer
        });
    } catch (error) {
        next(error);
    }
}

// DELETE CUSTOMER
async function removeCustomer(req, res, next) {
    try {
        const { businessId, customerId } = req.params;

        const membership = await checkBusinessAccess(
            businessId,
            req.user.user_id
        );

        if (!["owner", "manager"].includes(membership.role)) {
            return res.status(403).json({
                success: false,
                message: "Only owners and managers can delete customers."
            });
        }

        const existingCustomer = await getCustomerById(
            customerId,
            businessId
        );

        if (!existingCustomer) {
            return res.status(404).json({
                success: false,
                message: "Customer not found."
            });
        }

        const deleted = await deleteCustomer(
            customerId,
            businessId
        );

        if (!deleted) {
            return res.status(404).json({
                success: false,
                message: "Customer could not be deleted."
            });
        }

        res.status(200).json({
            success: true,
            message: "Customer deleted successfully."
        });
    } catch (error) {
        next(error);
    }
}

module.exports = {
    getCustomers,
    getCustomer,
    addCustomer,
    editCustomer,
    changeCustomerStatus,
    removeCustomer
};
