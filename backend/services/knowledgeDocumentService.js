
/**
 * KNOWLEDGE DOCUMENT SERVICE
 *
 * Coordinates document processing and chunk storage.
 */

const {
    getKnowledgeDocumentById,
    updateKnowledgeDocumentProcessingStatus
} = require("../models/knowledgeDocumentModel");

const {
    createKnowledgeDocumentChunks
} = require("../models/knowledgeDocumentChunkModel");

const {
    splitDocumentIntoChunks
} = require("./knowledgeDocumentProcessor");

// PROCESS A BUSINESS KNOWLEDGE DOCUMENT
async function processKnowledgeDocument(
    documentId,
    businessId
) {
    try {
        // VALIDATE IDENTIFIERS
        if (!documentId || !businessId) {
            throw new Error(
                "Document ID and business ID are required."
            );
        }

        // RETRIEVE DOCUMENT
        const document = await getKnowledgeDocumentById(
            documentId,
            businessId
        );

        if (!document) {
            throw new Error(
                "Knowledge document not found."
            );
        }

        // VALIDATE DOCUMENT CONTENT
        if (
            typeof document.content !== "string" ||
            !document.content.trim()
        ) {
            throw new Error(
                "Knowledge document has no valid content."
            );
        }

        // MARK DOCUMENT AS PROCESSING
        await updateKnowledgeDocumentProcessingStatus(
            documentId,
            businessId,
            "processing"
        );

        // SPLIT DOCUMENT INTO CHUNKS
        const chunks = splitDocumentIntoChunks(
            document.content
        );

        if (!chunks.length) {
            throw new Error(
                "Document processing produced no chunks."
            );
        }

        // STORE DOCUMENT CHUNKS
        // Previous chunks are replaced transactionally
        // inside the chunk model.
        const savedChunks = await createKnowledgeDocumentChunks(
            documentId,
            businessId,
            chunks
        );

        // MARK DOCUMENT AS COMPLETED
        await updateKnowledgeDocumentProcessingStatus(
            documentId,
            businessId,
            "completed"
        );

        // RETURN PROCESSING RESULTS
        return {
            success: true,
            message: "Knowledge document processed successfully.",
            document_id: documentId,
            business_id: businessId,
            total_chunks: savedChunks.length
        };

    } catch (error) {

        // MARK DOCUMENT AS FAILED
        try {
            await updateKnowledgeDocumentProcessingStatus(
                documentId,
                businessId,
                "failed"
            );
        } catch (statusError) {
            console.error(
                "Failed to update processing status:",
                statusError.message
            );
        }

        console.error(
            "Knowledge document processing error:",
            error.message
        );

        throw error;
    }
}

// EXPORT SERVICE FUNCTIONS
module.exports = {
    processKnowledgeDocument
};
