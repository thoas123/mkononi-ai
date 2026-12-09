
import logging
import re
from typing import Any


logger = logging.getLogger(__name__)


# COMMON WORDS TO IGNORE
STOP_WORDS = {
    "the", "is", "are", "am", "a", "an",
    "and", "or", "but", "to", "of", "in",
    "on", "at", "for", "from", "with",
    "what", "when", "where", "who", "why",
    "how", "do", "does", "did", "can",
    "could", "would", "should", "will",
    "me", "my", "your", "our", "their",
    "you", "we", "they", "it", "this",
    "that", "please", "tell", "about"
}


# EXTRACT SEARCH KEYWORDS
def extract_keywords(text: str) -> set[str]:

    if not isinstance(text, str):
        return set()

    words = re.findall(
        r"\b[a-z0-9]+\b",
        text.lower()
    )

    return {
        word
        for word in words
        if len(word) >= 2 and word not in STOP_WORDS
    }


# CALCULATE KNOWLEDGE RELEVANCE
def calculate_relevance_score(
    title: str,
    content: str,
    question_keywords: set[str]
) -> int:

    title_keywords = extract_keywords(title)
    content_keywords = extract_keywords(content)

    title_matches = question_keywords.intersection(
        title_keywords
    )

    content_matches = question_keywords.intersection(
        content_keywords
    )

    # TITLES RECEIVE EXTRA WEIGHT
    return (
        len(title_matches) * 2
        + len(content_matches)
    )


# RETRIEVE RELEVANT KNOWLEDGE CONTEXT
def retrieve_knowledge_context(
    knowledge_documents: list[dict[str, Any]],
    customer_message: str
) -> str:

    if (
        not isinstance(customer_message, str)
        or not customer_message.strip()
    ):
        return ""

    if not knowledge_documents:
        return ""

    question_keywords = extract_keywords(
        customer_message
    )

    if not question_keywords:
        return ""

    knowledge_sections = []

    for document in knowledge_documents:

        if not isinstance(document, dict):
            continue

        title = str(
            document.get("title") or ""
        ).strip()

        content = str(
            document.get("content") or ""
        ).strip()

        if not content:
            continue

        relevance_score = calculate_relevance_score(
            title,
            content,
            question_keywords
        )

        # IGNORE IRRELEVANT KNOWLEDGE
        if relevance_score <= 0:
            continue

        if title:
            section = (
                f"Document: {title}\n"
                f"{content}"
            )
        else:
            section = content

        knowledge_sections.append({
            "section": section,
            "relevance_score": relevance_score
        })

    if not knowledge_sections:
        return ""

    # SORT BY RELEVANCE
    knowledge_sections.sort(
        key=lambda item: item["relevance_score"],
        reverse=True
    )

    # RETURN RELEVANT KNOWLEDGE
    return "\n\n".join(
        item["section"]
        for item in knowledge_sections
    )
