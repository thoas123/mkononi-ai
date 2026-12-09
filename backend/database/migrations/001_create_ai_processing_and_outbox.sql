
-- =====================================================
-- MKONONI AI
-- MIGRATION 001: AI PROCESSING JOBS AND MESSAGE OUTBOX
-- =====================================================

-- =====================================================
-- 1. AI PROCESSING JOBS
-- Tracks incoming customer messages awaiting AI processing.
-- =====================================================

CREATE TABLE ai_processing_jobs (
    job_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,

    business_id BIGINT UNSIGNED NOT NULL,
    conversation_id BIGINT UNSIGNED NOT NULL,
    source_message_id BIGINT UNSIGNED NOT NULL,

    status ENUM(
        'pending',
        'processing',
        'completed',
        'failed'
    ) NOT NULL DEFAULT 'pending',

    attempts INT UNSIGNED NOT NULL DEFAULT 0,
    max_attempts INT UNSIGNED NOT NULL DEFAULT 5,

    available_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    locked_at DATETIME DEFAULT NULL,
    locked_by VARCHAR(100) DEFAULT NULL,

    last_error TEXT DEFAULT NULL,

    created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,
    completed_at DATETIME DEFAULT NULL,

    PRIMARY KEY (job_id),

    -- One AI processing job per incoming message per business.
    UNIQUE KEY uq_ai_job_source_message (
        business_id,
        source_message_id
    ),

    KEY idx_ai_jobs_available (
        status,
        available_at
    ),

    KEY idx_ai_jobs_locked (
        status,
        locked_at
    ),

    KEY idx_ai_jobs_conversation (
        business_id,
        conversation_id
    ),

    CONSTRAINT fk_ai_job_source_message
        FOREIGN KEY (source_message_id)
        REFERENCES messages (message_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_ai_job_conversation
        FOREIGN KEY (business_id, conversation_id)
        REFERENCES conversations (business_id, conversation_id)
        ON DELETE CASCADE

) ENGINE=InnoDB
DEFAULT CHARSET=utf8mb4
COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- 2. MESSAGE OUTBOX
-- Tracks outgoing messages waiting to be delivered.
-- =====================================================

CREATE TABLE message_outbox (
    outbox_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,

    business_id BIGINT UNSIGNED NOT NULL,
    conversation_id BIGINT UNSIGNED NOT NULL,
    message_id BIGINT UNSIGNED NOT NULL,

    status ENUM(
        'pending',
        'processing',
        'sent',
        'failed'
    ) NOT NULL DEFAULT 'pending',

    attempts INT UNSIGNED NOT NULL DEFAULT 0,
    max_attempts INT UNSIGNED NOT NULL DEFAULT 5,

    available_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    locked_at DATETIME DEFAULT NULL,
    locked_by VARCHAR(100) DEFAULT NULL,

    last_error TEXT DEFAULT NULL,

    created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    sent_at DATETIME DEFAULT NULL,

    PRIMARY KEY (outbox_id),

    -- One outbox entry per outgoing message.
    UNIQUE KEY uq_outbox_message (message_id),

    KEY idx_outbox_available (
        status,
        available_at
    ),

    KEY idx_outbox_locked (
        status,
        locked_at
    ),

    KEY idx_outbox_conversation (
        business_id,
        conversation_id
    ),

    CONSTRAINT fk_outbox_message
        FOREIGN KEY (message_id)
        REFERENCES messages (message_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_outbox_conversation
        FOREIGN KEY (business_id, conversation_id)
        REFERENCES conversations (business_id, conversation_id)
        ON DELETE CASCADE

) ENGINE=InnoDB
DEFAULT CHARSET=utf8mb4
COLLATE=utf8mb4_unicode_ci;