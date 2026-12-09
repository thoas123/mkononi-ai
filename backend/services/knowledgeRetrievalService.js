
/**
 KNOWLEDGE RETRIEVAL SERVICE
 
  Retrieves relevant business knowledge
  using keyword-based search.
 */

const {
    searchBusinessKnowledgeChunks
} = require("../models/knowledgeRetrievalModel");

// COMMON WORDS TO IGNORE
const STOP_WORDS = new Set([
    "the",
    "is",
    "are",
    "am",
    "a",
    "an",
    "and",
    "or",
    "but",
    "to",
    "of",
    "in",
    "on",
    "at",
    "for",
    "from",
    "with",
    "what",
    "when",
    "where",
    "who",
    "why",
    "how",
    "do",
    "does",
    "did",
    "can",
    "could",
    "would",
    "should",
    "will",
    "me",
    "my",
    "your",
    "our",
    "their",
    "please",
    "tell",
    "about"
]);

// EXTRACT SEARCH KEYWORDS
function extractSearchKeywords(question) {
    if (
        typeof question !== "string" ||
        !question.trim()
    ) {
        return [];
    }

    const words = question
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter(word => word.length >= 2)
        .filter(word => !STOP_WORDS.has(word));

    return [...new Set(words)];
}

// CALCULATE RELEVANCE SCORE
function calculateRelevanceScore(chunk, keywords) {
    const content = chunk.chunk_content.toLowerCase();

    const title = (chunk.title || "").toLowerCase();

    let score = 0;

    for (const keyword of keywords) {
        if (content.includes(keyword)) {
            score += 1;
        }

        if (title.includes(keyword)) {
            score += 2;
        }
    }

    return score;
}

// RETRIEVE RELEVANT BUSINESS KNOWLEDGE
async function retrieveBusinessKnowledge(
    businessId,
    question,
    limit = 5
) {
    if (!businessId) {
        throw new Error("Business ID is required.");
    }

    if (
        typeof question !== "string" ||
        !question.trim()
    ) {
        throw new Error(
            "Customer question must be a non-empty string."
        );
    }

    if (
        !Number.isInteger(limit) ||
        limit <= 0 ||
        limit > 20
    ) {
        throw new Error("Invalid retrieval limit.");
    }

    // EXTRACT SEARCH KEYWORDS
    const keywords = extractSearchKeywords(question);

    if (keywords.length === 0) {
        return {
            success: true,
            question,
            keywords: [],
            results: []
        };
    }

    // SEARCH DATABASE
    const chunks = await searchBusinessKnowledgeChunks(
        businessId,
        keywords,
        20
    );

    // RANK SEARCH RESULTS
    const rankedChunks = chunks
        .map(chunk => ({
            ...chunk,
            relevance_score: calculateRelevanceScore(
                chunk,
                keywords
            )
        }))
        .filter(chunk => chunk.relevance_score > 0)
        .sort(
            (a, b) =>
                b.relevance_score - a.relevance_score
        )
        .slice(0, limit);

    // RETURN RETRIEVAL RESULTS
    return {
        success: true,
        question,
        keywords,
        total_results: rankedChunks.length,
        results: rankedChunks
    };
}

// EXPORT SERVICE FUNCTIONS
module.exports = {
    extractSearchKeywords,
    calculateRelevanceScore,
    retrieveBusinessKnowledge
};