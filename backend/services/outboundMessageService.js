const { getCustomerById } = require("../models/customerModel");

const { getConversationById } = require("../models/conversationModel");

const {
  getWhatsAppCredentialsByBusinessId,
} = require("../models/whatsappAccountModel");

const {
  createOutgoingMessageWithOutbox,
  updateMessageExternalIdAndStatus,
  updateMessageDeliveryStatus,
} = require("../models/messageModel");

const {
  claimNextOutboxJob,
  markOutboxJobAsSent,
  markOutboxJobAsFailed,
} = require("../models/messageOutboxModel");

const { decrypt } = require("../utils/encryption");

const { sendWhatsAppTextMessage } = require("./whatsappService");

// NORMALIZE WHATSAPP RECIPIENT
function normalizeWhatsAppRecipient(customer) {
  if (!customer) {
    throw new Error("Customer was not found.");
  }

  // PREFER WHATSAPP ID WHEN AVAILABLE.
  if (customer.whatsapp_id) {
    const whatsappId = String(customer.whatsapp_id).replace(/\D/g, "");

    if (/^\d{8,15}$/.test(whatsappId)) {
      return whatsappId;
    }
  }

  if (!customer.phone) {
    throw new Error("The customer does not have a valid WhatsApp number.");
  }

  let phone = String(customer.phone).replace(/\D/g, "");

  // CONVERT KENYAN LOCAL MOBILE NUMBERS.
  if (/^0[17]\d{8}$/.test(phone)) {
    phone = `254${phone.substring(1)}`;
  }

  if (!/^\d{8,15}$/.test(phone)) {
    throw new Error("The customer's WhatsApp number is invalid.");
  }

  return phone;
}

// GET AND VALIDATE WHATSAPP ACCOUNT
async function getActiveWhatsAppCredentials(businessId) {
  const account = await getWhatsAppCredentialsByBusinessId(businessId);

  if (!account) {
    throw new Error("No WhatsApp account is connected to this business.");
  }

  if (account.status !== "connected") {
    throw new Error("The business WhatsApp account is not connected.");
  }

  if (!account.phone_number_id || !account.access_token_encrypted) {
    throw new Error("The business WhatsApp credentials are incomplete.");
  }

  if (account.token_expires_at) {
    const expiry = new Date(account.token_expires_at);

    if (Number.isNaN(expiry.getTime()) || expiry.getTime() <= Date.now()) {
      throw new Error("The WhatsApp access token has expired.");
    }
  }

  const accessToken = decrypt(account.access_token_encrypted);

  return {
    phoneNumberId: account.phone_number_id,
    accessToken,
  };
}

// QUEUE A NEW WHATSAPP MESSAGE
async function queueWhatsAppMessage({
  businessId,
  conversationId,
  senderType,
  messageContent,
}) {
  if (!businessId || !conversationId) {
    throw new Error("Business ID and conversation ID are required.");
  }

  if (!["human", "ai"].includes(senderType)) {
    throw new Error("Only human and AI messages can be queued.");
  }

  if (typeof messageContent !== "string" || !messageContent.trim()) {
    throw new Error("Message content must be a non-empty string.");
  }

  const content = messageContent.trim();

  if (content.length > 4096) {
    throw new Error("WhatsApp text messages cannot exceed 4096 characters.");
  }

  // MESSAGE AND OUTBOX JOB ARE CREATED ATOMICALLY.
  return createOutgoingMessageWithOutbox({
    business_id: businessId,
    conversation_id: conversationId,
    sender_type: senderType,
    message_type: "text",
    message_content: content,
  });
}

// DETERMINE WHETHER AN AI MESSAGE CAN STILL BE SENT
function isConversationUnavailableForAI(conversation) {
  if (!conversation) {
    return true;
  }

  return (
    ["pending", "resolved", "closed"].includes(conversation.status) ||
    (conversation.assigned_member_id !== null &&
      conversation.assigned_member_id !== undefined)
  );
}

// DETERMINE WHETHER A DELIVERY ERROR CAN BE RETRIED
function isRetryableWhatsAppError(error) {
  const statusCode = Number(error?.statusCode || error?.response?.status);

  // RATE LIMIT RESPONSE.
  if (statusCode === 429) {
    return true;
  }

  // DO NOT BLINDLY RETRY NETWORK TIMEOUTS OR SERVER ERRORS.
  // META MAY HAVE ACCEPTED THE MESSAGE BEFORE THE CONNECTION FAILED.
  //
  // HTTP 4XX ERRORS OTHER THAN 429 ALSO REQUIRE INTERVENTION.
  return false;
}

// MARK A MESSAGE AS FAILED WITHOUT SENDING IT
async function failWithoutSending(job, workerId, reason) {
  await markOutboxJobAsFailed(
    job.outbox_id,
    workerId,
    new Error(reason),
    false,
  );

  await updateMessageDeliveryStatus(job.message_id, job.business_id, "failed");

  return {
    processed: true,
    success: false,
    skipped: true,
    messageId: job.message_id,
    error: reason,
  };
}

// PROCESS ONE OUTGOING WHATSAPP MESSAGE
async function processNextOutboxMessage(workerId) {
  const job = await claimNextOutboxJob(workerId);

  if (!job) {
    return {
      processed: false,
      message: "No outgoing messages are waiting.",
    };
  }

  let metaAcceptedMessage = false;

  try {
    // VALIDATE CHANNEL.
    if (job.channel !== "whatsapp") {
      throw new Error("The conversation is not a WhatsApp conversation.");
    }

    // VALIDATE MESSAGE TYPE.
    if (job.message_type !== "text") {
      throw new Error("This worker currently supports text messages only.");
    }

    // VALIDATE SENDER.
    if (!["human", "ai"].includes(job.sender_type)) {
      throw new Error("Invalid outgoing message sender type.");
    }

    // VALIDATE CONTENT.
    if (
      typeof job.message_content !== "string" ||
      !job.message_content.trim()
    ) {
      throw new Error("The outgoing message has no valid text content.");
    }

    if (job.message_content.length > 4096) {
      throw new Error("WhatsApp text messages cannot exceed 4096 characters.");
    }

    // CHECK WHETHER THIS MESSAGE WAS ALREADY ACCEPTED BY META.
    // THIS PREVENTS A RECLAIMED JOB FROM SENDING IT AGAIN
    // WHEN ITS EXTERNAL ID WAS SAVED BEFORE A WORKER CRASHED.
    if (job.external_message_id) {
      await updateMessageExternalIdAndStatus(
        job.message_id,
        job.business_id,
        job.external_message_id,
      );

      const completedJob = await markOutboxJobAsSent(job.outbox_id, workerId);

      return {
        processed: true,
        success: true,
        alreadyAccepted: true,
        messageId: job.message_id,
        externalMessageId: job.external_message_id,
        outbox: completedJob,
      };
    }

    // AI MESSAGES MUST NOT BE SENT AFTER HUMAN HANDOVER.
    // HUMAN MESSAGES ARE NOT SUBJECT TO THIS AI CHECK.
    if (job.sender_type === "ai") {
      const conversation = await getConversationById(
        job.conversation_id,
        job.business_id,
      );

      if (isConversationUnavailableForAI(conversation)) {
        return failWithoutSending(
          job,
          workerId,
          "AI message was suppressed because the conversation is assigned to a human or is no longer open.",
        );
      }
    }

    // VALIDATE MESSAGE DELIVERY STATUS.
    if (job.delivery_status !== "pending") {
      throw new Error("The message is not in a pending delivery state.");
    }

    // LOAD CUSTOMER.
    const customer = await getCustomerById(job.customer_id, job.business_id);

    if (!customer) {
      throw new Error("The conversation customer could not be found.");
    }

    if (customer.status !== "active") {
      throw new Error("The customer account is not active.");
    }

    // NORMALIZE RECIPIENT NUMBER.
    const recipient = normalizeWhatsAppRecipient(customer);

    // LOAD WHATSAPP CREDENTIALS.
    const credentials = await getActiveWhatsAppCredentials(job.business_id);

    // SEND MESSAGE THROUGH META.
    const response = await sendWhatsAppTextMessage({
      phoneNumberId: credentials.phoneNumberId,
      accessToken: credentials.accessToken,
      recipient,
      message: job.message_content,
    });

    const externalMessageId = response?.messages?.[0]?.id;

    if (typeof externalMessageId !== "string" || !externalMessageId.trim()) {
      throw new Error(
        "Meta did not return a valid external message ID. Delivery result is uncertain.",
      );
    }

    // META HAS ACCEPTED THE MESSAGE.
    // NEVER AUTOMATICALLY RESEND AFTER THIS POINT.
    metaAcceptedMessage = true;

    // SAVE EXTERNAL META MESSAGE ID.
    await updateMessageExternalIdAndStatus(
      job.message_id,
      job.business_id,
      externalMessageId,
    );

    // MARK OUTBOX JOB AS SENT.
    const completedJob = await markOutboxJobAsSent(job.outbox_id, workerId);

    return {
      processed: true,
      success: true,
      messageId: job.message_id,
      externalMessageId,
      outbox: completedJob,
    };
  } catch (error) {
    const retryable = metaAcceptedMessage
      ? false
      : isRetryableWhatsAppError(error);

    // IF META ALREADY ACCEPTED THE MESSAGE, DO NOT RETRY.
    // KEEP THE ERROR FOR MANUAL RECONCILIATION.
    const errorMessage = metaAcceptedMessage
      ? `Meta accepted the message, but the backend could not complete its database update. Manual reconciliation required: ${error.message}`
      : error.message;

    try {
      await markOutboxJobAsFailed(
        job.outbox_id,
        workerId,
        new Error(errorMessage),
        retryable,
      );

      // ONLY MARK THE MESSAGE FAILED WHEN WE KNOW
      // IT WAS NOT ACCEPTED AND WILL NOT BE RETRIED.
      if (!metaAcceptedMessage && !retryable) {
        await updateMessageDeliveryStatus(
          job.message_id,
          job.business_id,
          "failed",
        );
      }
    } catch (queueError) {
      throw new Error(
        `Message processing failed: ${errorMessage}. ` +
          `Outbox update failed: ${queueError.message}`,
      );
    }

    return {
      processed: true,
      success: false,
      messageId: job.message_id,
      retryable,
      uncertainDelivery: metaAcceptedMessage,
      error: errorMessage,
    };
  }
}

module.exports = {
  normalizeWhatsAppRecipient,
  getActiveWhatsAppCredentials,
  queueWhatsAppMessage,
  processNextOutboxMessage,
  isRetryableWhatsAppError,
};
