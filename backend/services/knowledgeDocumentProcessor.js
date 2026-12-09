
/**
 * KNOWLEDGE DOCUMENT PROCESSOR
 *
 * Splits business knowledge documents into smaller
 * text chunks suitable for AI retrieval.
 */

// DEFAULT CHUNK CONFIGURATION
const DEFAULT_MAX_CHUNK_SIZE = 1200;
const DEFAULT_CHUNK_OVERLAP = 150;

// SPLIT DOCUMENT CONTENT INTO CHUNKS
function splitDocumentIntoChunks(
    content,
    maxChunkSize = DEFAULT_MAX_CHUNK_SIZE,
    overlap = DEFAULT_CHUNK_OVERLAP
) {
    // VALIDATE DOCUMENT CONTENT
    if (
        typeof content !== "string" ||
        !content.trim()
    ) {
        throw new Error(
            "Document content must be a non-empty string."
        );
    }

    // VALIDATE CHUNK CONFIGURATION
    if (
        !Number.isInteger(maxChunkSize) ||
        !Number.isInteger(overlap) ||
        maxChunkSize <= 0 ||
        overlap < 0 ||
        overlap >= maxChunkSize
    ) {
        throw new Error(
            "Invalid document chunk configuration."
        );
    }

    // NORMALIZE DOCUMENT CONTENT
    const normalizedContent = content
        .replace(/\s+/g, " ")
        .trim();

    // SPLIT CONTENT INTO WORDS
    const words = normalizedContent.split(" ");

    const chunks = [];

    let startIndex = 0;

    while (startIndex < words.length) {
        let endIndex = startIndex;
        let currentLength = 0;

        // BUILD A CHUNK WITHOUT EXCEEDING THE LIMIT
        while (endIndex < words.length) {
            const word = words[endIndex];

            const additionalLength =
                currentLength === 0
                    ? word.length
                    : word.length + 1;

            if (
                currentLength + additionalLength >
                maxChunkSize
            ) {
                break;
            }

            currentLength += additionalLength;
            endIndex++;
        }

        // HANDLE A SINGLE WORD LONGER THAN THE LIMIT
        if (endIndex === startIndex) {
            const oversizedWord = words[startIndex];

            chunks.push(
                oversizedWord.slice(0, maxChunkSize)
            );

            // Continue through the oversized word if necessary.
            let remaining = oversizedWord.slice(maxChunkSize);

            while (remaining.length > 0) {
                chunks.push(
                    remaining.slice(0, maxChunkSize)
                );

                remaining = remaining.slice(maxChunkSize);
            }

            startIndex++;
            continue;
        }

        // SAVE THE CURRENT CHUNK
        const chunk = words
            .slice(startIndex, endIndex)
            .join(" ")
            .trim();

        if (chunk) {
            chunks.push(chunk);
        }

        if (endIndex >= words.length) {
            break;
        }

        // MOVE FORWARD WHILE PRESERVING OVERLAP
        let overlapLength = 0;
        let nextStartIndex = endIndex;

        while (
            nextStartIndex > startIndex &&
            overlapLength < overlap
        ) {
            const previousWord = words[nextStartIndex - 1];

            const additionalLength =
                overlapLength === 0
                    ? previousWord.length
                    : previousWord.length + 1;

            if (
                overlapLength + additionalLength >
                overlap
            ) {
                break;
            }

            overlapLength += additionalLength;
            nextStartIndex--;
        }

        // GUARANTEE PROGRESS
        if (nextStartIndex <= startIndex) {
            nextStartIndex = endIndex;
        }

        startIndex = nextStartIndex;
    }

    return chunks;
}

// EXPORT PROCESSING FUNCTIONS
module.exports = {
    splitDocumentIntoChunks
};