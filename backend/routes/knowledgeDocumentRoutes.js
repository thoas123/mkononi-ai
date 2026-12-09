
const express = require("express");

const router = express.Router();

// IMPORT AUTHENTICATION MIDDLEWARE
const { protect } = require("../middleware/authMiddleware");

// IMPORT KNOWLEDGE DOCUMENT CONTROLLERS
const {
    getBusinessKnowledgeDocuments,
    getSingleKnowledgeDocument,
    createBusinessKnowledgeDocument,
    updateBusinessKnowledgeDocument,
    processBusinessKnowledgeDocument,
    updateBusinessKnowledgeDocumentProcessingStatus,
    deleteBusinessKnowledgeDocument
} = require("../controllers/knowledgeDocumentController");

// GET ALL KNOWLEDGE DOCUMENTS
router.get(
    "/:businessId",
    protect,
    getBusinessKnowledgeDocuments
);

// GET A SINGLE KNOWLEDGE DOCUMENT
router.get(
    "/:businessId/:documentId",
    protect,
    getSingleKnowledgeDocument
);

// CREATE KNOWLEDGE DOCUMENT
router.post(
    "/:businessId",
    protect,
    createBusinessKnowledgeDocument
);

// UPDATE KNOWLEDGE DOCUMENT
router.put(
    "/:businessId/:documentId",
    protect,
    updateBusinessKnowledgeDocument
);

// PROCESS KNOWLEDGE DOCUMENT
router.post(
    "/:businessId/:documentId/process",
    protect,
    processBusinessKnowledgeDocument
);

// UPDATE KNOWLEDGE DOCUMENT PROCESSING STATUS
router.patch(
    "/:businessId/:documentId/processing-status",
    protect,
    updateBusinessKnowledgeDocumentProcessingStatus
);

// DELETE KNOWLEDGE DOCUMENT
router.delete(
    "/:businessId/:documentId",
    protect,
    deleteBusinessKnowledgeDocument
);

// EXPORT ROUTER
module.exports = router;
