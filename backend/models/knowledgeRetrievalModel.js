
const { pool } = require("../config/db");

// SEARCH BUSINESS KNOWLEDGE CHUNKS
async function searchBusinessKnowledgeChunks(
    businessId,
    searchTerms,
    limit = 5
) {
    if (
        !businessId ||
        !Array.isArray(searchTerms) ||
        searchTerms.length === 0
    ) {
        return [];
    }

    if (
        !Number.isInteger(limit) ||
        limit <= 0 ||
        limit > 20
    ) {
        throw new Error("Invalid knowledge search limit.");
    }

    // REMOVE EMPTY SEARCH TERMS
    const terms = [
        ...new Set(
            searchTerms
                .filter(term => typeof term === "string")
                .map(term => term.trim().toLowerCase())
                .filter(term => term.length >= 2)
        )
    ];

    if (terms.length === 0) {
        return [];
    }

    // BUILD SQL CONDITIONS
    const conditions = terms.map(
        () => "LOWER(chunks.chunk_content) LIKE ?"
    );

    const searchConditions = conditions.join(" OR ");

    // BUILD SEARCH PARAMETERS
    const searchParameters = terms.map(
        term => `%${term}%`
    );

    const [rows] = await pool.execute(
        `SELECT
            chunks.chunk_id,
            chunks.document_id,
            chunks.business_id,
            chunks.chunk_index,
            chunks.chunk_content,
            documents.title,
            documents.document_type,
            documents.processing_status
         FROM knowledge_document_chunks AS chunks
         INNER JOIN knowledge_documents AS documents
            ON documents.document_id = chunks.document_id
            AND documents.business_id = chunks.business_id
         WHERE chunks.business_id = ?
         AND documents.processing_status = 'completed'
         AND (${searchConditions})
         ORDER BY documents.updated_at DESC
         LIMIT ?`,
        [
            businessId,
            ...searchParameters,
            limit
        ]
    );

    return rows;
}

// EXPORT RETRIEVAL MODEL
module.exports = {
    searchBusinessKnowledgeChunks
};
