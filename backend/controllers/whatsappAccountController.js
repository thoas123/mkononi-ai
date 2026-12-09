
const {
    getWhatsAppAccountByBusinessId,
    createWhatsAppAccount,
    updateWhatsAppAccount,
    updateWhatsAppAccountStatus,
    deleteWhatsAppAccount
} = require("../models/whatsappAccountModel");

const { getBusinessById } = require("../models/businessModel");
const { getBusinessMembership } = require("../models/businessMemberModel");
const { encrypt } = require("../utils/encryption");

const {
    verifyWhatsAppCredentials
} = require("../services/whatsappService");

// CHECK BUSINESS PERMISSION
async function checkWhatsAppPermission(businessId, userId) {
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

    if (!membership || membership.status !== "active") {
        const error = new Error(
            "You do not have access to this business."
        );
        error.statusCode = 403;
        throw error;
    }

    if (!["owner", "manager"].includes(membership.role)) {
        const error = new Error(
            "Only business owners and managers can manage WhatsApp integration."
        );
        error.statusCode = 403;
        throw error;
    }

    return membership;
}

// GET WHATSAPP ACCOUNT
async function getWhatsAppAccount(req, res, next) {
    try {
        const { businessId } = req.params;

        await checkWhatsAppPermission(
            businessId,
            req.user.user_id
        );

        const account = await getWhatsAppAccountByBusinessId(
            businessId
        );

        res.status(200).json({
            success: true,
            account
        });

    } catch (error) {
        next(error);
    }
}

// CREATE AND CONNECT WHATSAPP ACCOUNT
async function connectWhatsAppAccount(req, res, next) {
    try {
        const { businessId } = req.params;

        await checkWhatsAppPermission(
            businessId,
            req.user.user_id
        );

        const {
            phone_number,
            phone_number_id,
            whatsapp_business_account_id,
            access_token,
            token_expires_at
        } = req.body;

        // VALIDATE REQUIRED FIELDS
        if (
            !phone_number ||
            !phone_number_id ||
            !whatsapp_business_account_id ||
            !access_token
        ) {
            res.status(400);
            throw new Error(
                "All WhatsApp account connection details are required."
            );
        }

        // VALIDATE FIELD TYPES
        if (
            typeof phone_number !== "string" ||
            typeof phone_number_id !== "string" ||
            typeof whatsapp_business_account_id !== "string" ||
            typeof access_token !== "string"
        ) {
            res.status(400);
            throw new Error(
                "WhatsApp account details must be valid strings."
            );
        }

        if (
            !phone_number.trim() ||
            !phone_number_id.trim() ||
            !whatsapp_business_account_id.trim() ||
            !access_token.trim()
        ) {
            res.status(400);
            throw new Error(
                "WhatsApp account details cannot be empty."
            );
        }

        // PREVENT DUPLICATE BUSINESS CONNECTION
        const existingAccount = await getWhatsAppAccountByBusinessId(
            businessId
        );

        if (existingAccount) {
            res.status(409);
            throw new Error(
                "This business already has a WhatsApp account. Update the existing connection instead."
            );
        }

        // VERIFY CREDENTIALS WITH META
        const verification = await verifyWhatsAppCredentials({
            phoneNumberId: phone_number_id.trim(),
            accessToken: access_token.trim()
        });

        if (!verification.verified) {
            res.status(400);
            throw new Error(
                "WhatsApp credentials could not be verified."
            );
        }

        // VERIFY PHONE NUMBER ID MATCHES THE SUBMITTED NUMBER
        const verifiedPhone = verification.phone_number.replace(
            /\D/g,
            ""
        );

        const submittedPhone = phone_number.replace(
            /\D/g,
            ""
        );

        if (verifiedPhone !== submittedPhone) {
            res.status(400);
            throw new Error(
                "The submitted phone number does not match the phone number registered with Meta."
            );
        }

        // ENCRYPT ACCESS TOKEN
        const encryptedToken = encrypt(access_token.trim());

        // SAVE VERIFIED ACCOUNT
        const account = await createWhatsAppAccount({
            business_id: businessId,
            phone_number: verification.phone_number,
            phone_number_id: verification.phone_number_id,
            whatsapp_business_account_id:
                whatsapp_business_account_id.trim(),
            access_token_encrypted: encryptedToken,
            token_expires_at: token_expires_at || null,
            status: "connected"
        });

        res.status(201).json({
            success: true,
            message: "WhatsApp credentials verified and account connected successfully.",
            account,
            verification: {
                verified: true,
                verified_name: verification.verified_name
            }
        });

    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            error.statusCode = 409;
            error.message =
                "This WhatsApp account or phone number is already registered.";
        }

        next(error);
    }
}

// UPDATE WHATSAPP ACCOUNT
async function editWhatsAppAccount(req, res, next) {
    try {
        const { businessId } = req.params;

        await checkWhatsAppPermission(
            businessId,
            req.user.user_id
        );

        const existingAccount = await getWhatsAppAccountByBusinessId(
            businessId
        );

        if (!existingAccount) {
            res.status(404);
            throw new Error("WhatsApp account not found.");
        }

        const allowedFields = [
            "phone_number",
            "phone_number_id",
            "whatsapp_business_account_id",
            "token_expires_at"
        ];

        const updates = {};

        for (const field of allowedFields) {
            if (Object.prototype.hasOwnProperty.call(req.body, field)) {
                updates[field] = req.body[field];
            }
        }

        // ENCRYPT REPLACEMENT ACCESS TOKEN
        if (
            Object.prototype.hasOwnProperty.call(
                req.body,
                "access_token"
            )
        ) {
            if (
                typeof req.body.access_token !== "string" ||
                !req.body.access_token.trim()
            ) {
                res.status(400);
                throw new Error("A valid access token is required.");
            }

            // Verify replacement token before storing
            const verification = await verifyWhatsAppCredentials({
                phoneNumberId:
                    updates.phone_number_id ||
                    existingAccount.phone_number_id,
                accessToken: req.body.access_token.trim()
            });

            if (!verification.verified) {
                res.status(400);
                throw new Error(
                    "The replacement WhatsApp credentials could not be verified."
                );
            }

            updates.access_token_encrypted = encrypt(
                req.body.access_token.trim()
            );

            updates.status = "connected";
            updates.phone_number = verification.phone_number;
            updates.phone_number_id = verification.phone_number_id;
        }

        if (Object.keys(updates).length === 0) {
            res.status(400);
            throw new Error(
                "No valid WhatsApp account details provided."
            );
        }

        const account = await updateWhatsAppAccount(
            businessId,
            updates
        );

        res.status(200).json({
            success: true,
            message: "WhatsApp account updated successfully.",
            account
        });

    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            error.statusCode = 409;
            error.message =
                "The WhatsApp phone number is already registered.";
        }

        next(error);
    }
}

// UPDATE WHATSAPP CONNECTION STATUS
async function changeWhatsAppStatus(req, res, next) {
    try {
        const { businessId } = req.params;
        const { status } = req.body;

        await checkWhatsAppPermission(
            businessId,
            req.user.user_id
        );

        const allowedStatuses = [
            "disconnected",
            "pending",
            "error"
        ];

        if (!allowedStatuses.includes(status)) {
            res.status(400);
            throw new Error(
                "Status must be disconnected, pending, or error. Connected status requires successful Meta verification."
            );
        }

        const existingAccount = await getWhatsAppAccountByBusinessId(
            businessId
        );

        if (!existingAccount) {
            res.status(404);
            throw new Error("WhatsApp account not found.");
        }

        const account = await updateWhatsAppAccountStatus(
            businessId,
            status
        );

        res.status(200).json({
            success: true,
            message: "WhatsApp connection status updated successfully.",
            account
        });

    } catch (error) {
        next(error);
    }
}

// DISCONNECT WHATSAPP ACCOUNT
async function disconnectWhatsAppAccount(req, res, next) {
    try {
        const { businessId } = req.params;

        await checkWhatsAppPermission(
            businessId,
            req.user.user_id
        );

        const existingAccount = await getWhatsAppAccountByBusinessId(
            businessId
        );

        if (!existingAccount) {
            res.status(404);
            throw new Error("WhatsApp account not found.");
        }

        const account = await updateWhatsAppAccountStatus(
            businessId,
            "disconnected"
        );

        res.status(200).json({
            success: true,
            message: "WhatsApp account disconnected successfully.",
            account
        });

    } catch (error) {
        next(error);
    }
}

// DELETE WHATSAPP ACCOUNT
async function removeWhatsAppAccount(req, res, next) {
    try {
        const { businessId } = req.params;

        await checkWhatsAppPermission(
            businessId,
            req.user.user_id
        );

        const deleted = await deleteWhatsAppAccount(
            businessId
        );

        if (!deleted) {
            res.status(404);
            throw new Error("WhatsApp account not found.");
        }

        res.status(200).json({
            success: true,
            message: "WhatsApp account removed successfully."
        });

    } catch (error) {
        next(error);
    }
}

// EXPORT CONTROLLER FUNCTIONS
module.exports = {
    getWhatsAppAccount,
    connectWhatsAppAccount,
    editWhatsAppAccount,
    changeWhatsAppStatus,
    disconnectWhatsAppAccount,
    removeWhatsAppAccount
};
