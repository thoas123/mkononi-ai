
const {
    getAllKnowledgeDocumentsByBusinessId,
    getKnowledgeDocumentById,
    createKnowledgeDocument,
    updateKnowledgeDocument,
    updateKnowledgeDocumentProcessingStatus,
    deleteKnowledgeDocument
} = require("../models/knowledgeDocumentModel");

const {
    getBusinessById
} = require("../models/businessModel");

const {
    getBusinessMembership
} = require("../models/businessMemberModel");

// IMPORT KNOWLEDGE DOCUMENT PROCESSING SERVICE
const {
    processKnowledgeDocument
} = require("../services/knowledgeDocumentService");

// CHECK BUSINESS PERMISSIONS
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

    if (!membership || membership.status !== "active") {
        const error = new Error(
            "You do not have an active membership in this business."
        );

        error.statusCode = 403;
        throw error;
    }

    if (!["owner", "manager"].includes(membership.role)) {
        const error = new Error(
            "You do not have permission to manage knowledge documents."
        );

        error.statusCode = 403;
        throw error;
    }

    return membership;
}

// VALIDATE DOCUMENT DATA
function validateDocumentData(data) {
    const {
        title,
        document_type,
        content
    } = data;

    if (
        typeof title !== "string" ||
        !title.trim()
    ) {
        const error = new Error("Document title is required.");
        error.statusCode = 400;
        throw error;
    }

    const allowedTypes = [
        "faq",
        "product_information",
        "business_policy",
        "general_information",
        "other"
    ];

    if (
        document_type !== undefined &&
        !allowedTypes.includes(document_type)
    ) {
        const error = new Error("Invalid document type.");
        error.statusCode = 400;
        throw error;
    }

    if (
        typeof content !== "string" ||
        !content.trim()
    ) {
        const error = new Error("Document content is required.");
        error.statusCode = 400;
        throw error;
    }
}

// GET ALL BUSINESS KNOWLEDGE DOCUMENTS
async function getBusinessKnowledgeDocuments(req, res, next) {
    try {
        const { businessId } = req.params;
        const userId = req.user.user_id;

        await checkBusinessPermission(businessId, userId);

        const documents = await getAllKnowledgeDocumentsByBusinessId(
            businessId
        );

        return res.status(200).json({
            success: true,
            message: "Knowledge documents retrieved successfully.",
            results: documents.length,
            data: documents
        });

    } catch (error) {
        next(error);
    }
}

// GET SINGLE KNOWLEDGE DOCUMENT
async function getSingleKnowledgeDocument(req, res, next) {
    try {
        const {
            businessId,
            documentId
        } = req.params;

        const userId = req.user.user_id;

        await checkBusinessPermission(businessId, userId);

        const document = await getKnowledgeDocumentById(
            documentId,
            businessId
        );

        if (!document) {
            const error = new Error("Knowledge document not found.");
            error.statusCode = 404;
            throw error;
        }

        return res.status(200).json({
            success: true,
            message: "Knowledge document retrieved successfully.",
            data: document
        });

    } catch (error) {
        next(error);
    }
}

// CREATE KNOWLEDGE DOCUMENT
async function createBusinessKnowledgeDocument(req, res, next) {
    try {
        const { businessId } = req.params;
        const userId = req.user.user_id;

        await checkBusinessPermission(businessId, userId);

        validateDocumentData(req.body);

        const document = await createKnowledgeDocument({
            business_id: businessId,
            title: req.body.title.trim(),
            document_type:
                req.body.document_type || "general_information",
            content: req.body.content.trim()
        });

        return res.status(201).json({
            success: true,
            message: "Knowledge document created successfully.",
            data: document
        });

    } catch (error) {
        next(error);
    }
}

// UPDATE KNOWLEDGE DOCUMENT
async function updateBusinessKnowledgeDocument(req, res, next) {
    try {
        const {
            businessId,
            documentId
        } = req.params;

        const userId = req.user.user_id;

        await checkBusinessPermission(businessId, userId);

        validateDocumentData(req.body);

        const existingDocument = await getKnowledgeDocumentById(
            documentId,
            businessId
        );

        if (!existingDocument) {
            const error = new Error("Knowledge document not found.");
            error.statusCode = 404;
            throw error;
        }

        const document = await updateKnowledgeDocument(
            documentId,
            businessId,
            {
                title: req.body.title.trim(),
                document_type:
                    req.body.document_type || "general_information",
                content: req.body.content.trim()
            }
        );

        return res.status(200).json({
            success: true,
            message: "Knowledge document updated successfully.",
            data: document
        });

    } catch (error) {
        next(error);
    }
}

// PROCESS KNOWLEDGE DOCUMENT
async function processBusinessKnowledgeDocument(req, res, next) {
    try {
        const {
            businessId,
            documentId
        } = req.params;

        const userId = req.user.user_id;

        // VERIFY BUSINESS PERMISSIONS
        await checkBusinessPermission(businessId, userId);

        // VERIFY DOCUMENT EXISTS
        const existingDocument = await getKnowledgeDocumentById(
            documentId,
            businessId
        );

        if (!existingDocument) {
            const error = new Error("Knowledge document not found.");
            error.statusCode = 404;
            throw error;
        }

        // PROCESS AND STORE DOCUMENT CHUNKS
        const result = await processKnowledgeDocument(
            documentId,
            businessId
        );

        return res.status(200).json({
            success: true,
            message: "Knowledge document processed successfully.",
            data: result
        });

    } catch (error) {
        next(error);
    }
}

// UPDATE KNOWLEDGE DOCUMENT PROCESSING STATUS
async function updateBusinessKnowledgeDocumentProcessingStatus(
    req,
    res,
    next
) {
    try {
        const {
            businessId,
            documentId
        } = req.params;

        const userId = req.user.user_id;
        const { processing_status } = req.body;

        await checkBusinessPermission(businessId, userId);

        const allowedStatuses = [
            "pending",
            "processing",
            "completed",
            "failed"
        ];

        if (!allowedStatuses.includes(processing_status)) {
            const error = new Error(
                "Invalid processing status. Allowed statuses are pending, processing, completed and failed."
            );

            error.statusCode = 400;
            throw error;
        }

        const document = await updateKnowledgeDocumentProcessingStatus(
            documentId,
            businessId,
            processing_status
        );

        if (!document) {
            const error = new Error("Knowledge document not found.");
            error.statusCode = 404;
            throw error;
        }

        return res.status(200).json({
            success: true,
            message: "Knowledge document processing status updated successfully.",
            data: document
        });

    } catch (error) {
        next(error);
    }
}

// DELETE KNOWLEDGE DOCUMENT
async function deleteBusinessKnowledgeDocument(req, res, next) {
    try {
        const {
            businessId,
            documentId
        } = req.params;

        const userId = req.user.user_id;

        await checkBusinessPermission(businessId, userId);

        const document = await getKnowledgeDocumentById(
            documentId,
            businessId
        );

        if (!document) {
            const error = new Error("Knowledge document not found.");
            error.statusCode = 404;
            throw error;
        }

        await deleteKnowledgeDocument(
            documentId,
            businessId
        );

        return res.status(200).json({
            success: true,
            message: "Knowledge document deleted successfully."
        });

    } catch (error) {
        next(error);
    }
}

// EXPORT CONTROLLER FUNCTIONS
module.exports = {
    getBusinessKnowledgeDocuments,
    getSingleKnowledgeDocument,
    createBusinessKnowledgeDocument,
    updateBusinessKnowledgeDocument,
    processBusinessKnowledgeDocument,
    updateBusinessKnowledgeDocumentProcessingStatus,
    deleteBusinessKnowledgeDocument
};
