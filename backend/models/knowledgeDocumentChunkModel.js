
const { pool } = require("../config/db");

// CREATE MULTIPLE DOCUMENT CHUNKS
async function createKnowledgeDocumentChunks(
    documentId,
    businessId,
    chunks
) {
    if (!Array.isArray(chunks) || chunks.length === 0) {
        throw new Error("Document chunks are required.");
    }

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        // REMOVE PREVIOUS CHUNKS
        await connection.execute(
            `DELETE FROM knowledge_document_chunks
             WHERE document_id = ?
             AND business_id = ?`,
            [documentId, businessId]
        );

        // INSERT NEW CHUNKS
        const insertQuery = `
            INSERT INTO knowledge_document_chunks (
                document_id,
                business_id,
                chunk_index,
                chunk_content
            )
            VALUES (?, ?, ?, ?)
        `;

        for (let index = 0; index < chunks.length; index++) {
            const chunkContent = String(chunks[index] || "").trim();

            if (!chunkContent) {
                continue;
            }

            await connection.execute(
                insertQuery,
                [
                    documentId,
                    businessId,
                    index,
                    chunkContent
                ]
            );
        }

        await connection.commit();

        return getKnowledgeDocumentChunks(
            documentId,
            businessId
        );

    } catch (error) {
        await connection.rollback();
        throw error;

    } finally {
        connection.release();
    }
}

// GET CHUNKS FOR A DOCUMENT
async function getKnowledgeDocumentChunks(
    documentId,
    businessId
) {
    const [rows] = await pool.execute(
        `SELECT
            chunk_id,
            document_id,
            business_id,
            chunk_index,
            chunk_content,
            created_at
         FROM knowledge_document_chunks
         WHERE document_id = ?
         AND business_id = ?
         ORDER BY chunk_index ASC`,
        [documentId, businessId]
    );

    return rows;
}

// GET ALL COMPLETED DOCUMENT CHUNKS FOR A BUSINESS
async function getBusinessKnowledgeChunks(businessId) {
    const [rows] = await pool.execute(
        `SELECT
            chunks.chunk_id,
            chunks.document_id,
            chunks.business_id,
            chunks.chunk_index,
            chunks.chunk_content,
            documents.title,
            documents.document_type
         FROM knowledge_document_chunks AS chunks
         INNER JOIN knowledge_documents AS documents
            ON documents.document_id = chunks.document_id
            AND documents.business_id = chunks.business_id
         WHERE chunks.business_id = ?
         AND documents.processing_status = 'completed'
         ORDER BY chunks.document_id, chunks.chunk_index`,
        [businessId]
    );

    return rows;
}

// DELETE ALL CHUNKS FOR A DOCUMENT
async function deleteKnowledgeDocumentChunks(
    documentId,
    businessId
) {
    const [result] = await pool.execute(
        `DELETE FROM knowledge_document_chunks
         WHERE document_id = ?
         AND business_id = ?`,
        [documentId, businessId]
    );

    return result.affectedRows;
}

// EXPORT MODEL FUNCTIONS
module.exports = {
    createKnowledgeDocumentChunks,
    getKnowledgeDocumentChunks,
    getBusinessKnowledgeChunks,
    deleteKnowledgeDocumentChunks
};