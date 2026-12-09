
const { pool } = require("../config/db");

// GET COMPLETED KNOWLEDGE DOCUMENTS FOR A BUSINESS
async function getKnowledgeDocumentsByBusinessId(businessId) {
    const [rows] = await pool.execute(
        `SELECT
            document_id,
            business_id,
            title,
            document_type,
            content,
            processing_status,
            created_at,
            updated_at
         FROM knowledge_documents
         WHERE business_id = ?
         AND processing_status = 'completed'
         ORDER BY created_at DESC`,
        [businessId]
    );

    return rows;
}

// GET ALL KNOWLEDGE DOCUMENTS FOR MANAGEMENT
async function getAllKnowledgeDocumentsByBusinessId(businessId) {
    const [rows] = await pool.execute(
        `SELECT
            document_id,
            business_id,
            title,
            document_type,
            content,
            processing_status,
            created_at,
            updated_at
         FROM knowledge_documents
         WHERE business_id = ?
         ORDER BY created_at DESC`,
        [businessId]
    );

    return rows;
}

// GET A SINGLE KNOWLEDGE DOCUMENT
async function getKnowledgeDocumentById(documentId, businessId) {
    const [rows] = await pool.execute(
        `SELECT
            document_id,
            business_id,
            title,
            document_type,
            content,
            processing_status,
            created_at,
            updated_at
         FROM knowledge_documents
         WHERE document_id = ?
         AND business_id = ?
         LIMIT 1`,
        [documentId, businessId]
    );

    return rows[0] || null;
}

// CREATE KNOWLEDGE DOCUMENT
async function createKnowledgeDocument(documentData) {
    const {
        business_id,
        title,
        document_type,
        content
    } = documentData;

    const [result] = await pool.execute(
        `INSERT INTO knowledge_documents (
            business_id,
            title,
            document_type,
            content,
            processing_status
         )
         VALUES (?, ?, ?, ?, 'pending')`,
        [
            business_id,
            title,
            document_type || "general_information",
            content
        ]
    );

    return getKnowledgeDocumentById(
        result.insertId,
        business_id
    );
}

// UPDATE KNOWLEDGE DOCUMENT
async function updateKnowledgeDocument(
    documentId,
    businessId,
    documentData
) {
    const {
        title,
        document_type,
        content
    } = documentData;

    await pool.execute(
        `UPDATE knowledge_documents
         SET
            title = ?,
            document_type = ?,
            content = ?,
            processing_status = 'pending'
         WHERE document_id = ?
         AND business_id = ?`,
        [
            title,
            document_type,
            content,
            documentId,
            businessId
        ]
    );

    return getKnowledgeDocumentById(
        documentId,
        businessId
    );
}

// UPDATE KNOWLEDGE DOCUMENT PROCESSING STATUS
async function updateKnowledgeDocumentProcessingStatus(
    documentId,
    businessId,
    processingStatus
) {
    const allowedStatuses = [
        "pending",
        "processing",
        "completed",
        "failed"
    ];

    if (!allowedStatuses.includes(processingStatus)) {
        throw new Error("Invalid document processing status.");
    }

    const [result] = await pool.execute(
        `UPDATE knowledge_documents
         SET processing_status = ?
         WHERE document_id = ?
         AND business_id = ?`,
        [
            processingStatus,
            documentId,
            businessId
        ]
    );

    if (result.affectedRows === 0) {
        return null;
    }

    return getKnowledgeDocumentById(
        documentId,
        businessId
    );
}

// DELETE KNOWLEDGE DOCUMENT
async function deleteKnowledgeDocument(
    documentId,
    businessId
) {
    const [result] = await pool.execute(
        `DELETE FROM knowledge_documents
         WHERE document_id = ?
         AND business_id = ?`,
        [documentId, businessId]
    );

    return result.affectedRows > 0;
}

// EXPORT KNOWLEDGE DOCUMENT FUNCTIONS
module.exports = {
    getKnowledgeDocumentsByBusinessId,
    getAllKnowledgeDocumentsByBusinessId,
    getKnowledgeDocumentById,
    createKnowledgeDocument,
    updateKnowledgeDocument,
    updateKnowledgeDocumentProcessingStatus,
    deleteKnowledgeDocument
};