const crypto = require("crypto");

// WhatsApp account model
const {
  getWhatsAppCredentialsByPhoneNumberId,
} = require("../models/whatsappAccountModel");

// Customer model
const {
  getCustomerByPhone,
  getCustomerByWhatsAppId,
  createCustomer,
  updateCustomer,
} = require("../models/customerModel");

// Conversation model
const {
  getActiveConversationByCustomer,
  createConversation,
} = require("../models/conversationModel");

// Message model
const {
  getMessageByExternalId,
  createIncomingMessageWithAIJob,
  updateMessageDeliveryStatus,
} = require("../models/messageModel");

// VERIFY META WEBHOOK SUBSCRIPTION
function verifyWhatsAppWebhook(req, res) {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  const verifyToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;

  if (!verifyToken) {
    return res
      .status(500)
      .send("Webhook verification token is not configured.");
  }

  if (
    mode === "subscribe" &&
    typeof token === "string" &&
    token === verifyToken
  ) {
    return res.status(200).send(challenge);
  }

  return res.sendStatus(403);
}

// VERIFY META WEBHOOK SIGNATURE
function verifyMetaSignature(req) {
  const appSecret = process.env.META_APP_SECRET;
  const signature = req.get("X-Hub-Signature-256");

  if (!appSecret || !Buffer.isBuffer(req.rawBody) || !signature) {
    return false;
  }

  const expectedSignature =
    "sha256=" +
    crypto.createHmac("sha256", appSecret).update(req.rawBody).digest("hex");

  const receivedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expectedSignature);

  if (receivedBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(receivedBuffer, expectedBuffer);
}

// GET MESSAGE CONTENT
function getMessageContent(message) {
  switch (message.type) {
    case "text":
      return message.text?.body || null;

    case "image":
      return message.image?.caption || null;

    case "video":
      return message.video?.caption || null;

    case "document":
      return message.document?.caption || message.document?.filename || null;

    case "audio":
      return null;

    case "location":
      if (
        message.location?.latitude !== undefined &&
        message.location?.longitude !== undefined
      ) {
        return `Latitude: ${message.location.latitude}, Longitude: ${message.location.longitude}`;
      }

      return null;

    case "interactive":
      return (
        message.interactive?.button_reply?.title ||
        message.interactive?.list_reply?.title ||
        null
      );

    case "button":
      return message.button?.text || null;

    default:
      return null;
  }
}

// MAP WHATSAPP MESSAGE TYPES TO DATABASE ENUM
function getDatabaseMessageType(messageType) {
  const allowedTypes = [
    "text",
    "image",
    "audio",
    "video",
    "document",
    "location",
    "interactive",
  ];

  return allowedTypes.includes(messageType) ? messageType : "other";
}

// FIND OR CREATE CUSTOMER
async function findOrCreateWhatsAppCustomer(
  businessId,
  whatsappId,
  profileName,
) {
  // First search by WhatsApp ID.
  let customer = await getCustomerByWhatsAppId(whatsappId, businessId);

  // Search using the phone number if necessary.
  if (!customer) {
    customer = await getCustomerByPhone(whatsappId, businessId);
  }

  if (!customer) {
    customer = await getCustomerByPhone(`+${whatsappId}`, businessId);
  }

  // Update an existing customer's WhatsApp ID if missing.
  if (customer) {
    if (!customer.whatsapp_id) {
      customer = await updateCustomer(customer.customer_id, businessId, {
        whatsapp_id: whatsappId,
      });
    }

    return customer;
  }

  // Create a new customer.
  return createCustomer({
    business_id: businessId,
    full_name: profileName || null,
    phone: `+${whatsappId}`,
    whatsapp_id: whatsappId,
  });
}

// FIND OR CREATE WHATSAPP CONVERSATION
async function findOrCreateWhatsAppConversation(businessId, customerId) {
  let conversation = await getActiveConversationByCustomer(
    customerId,
    businessId,
  );

  if (conversation) {
    return conversation;
  }

  return createConversation({
    business_id: businessId,
    customer_id: customerId,
    channel: "whatsapp",
  });
}

// PROCESS INCOMING WHATSAPP MESSAGE
async function processIncomingMessage(phoneNumberId, contact, message) {
  const account = await getWhatsAppCredentialsByPhoneNumberId(phoneNumberId);

  if (!account || account.status !== "connected") {
    console.warn(
      "WhatsApp message received for an unavailable account:",
      phoneNumberId,
    );

    return;
  }

  const businessId = account.business_id;
  const whatsappId = message.from;

  if (!whatsappId || !message.id) {
    console.warn("WhatsApp message is missing its sender or message ID.");

    return;
  }

  // Check whether this message was already processed.
  const existingMessage = await getMessageByExternalId(message.id, businessId);

  if (existingMessage) {
    return;
  }

  const profileName = contact?.profile?.name || null;

  // Find or create the customer.
  const customer = await findOrCreateWhatsAppCustomer(
    businessId,
    whatsappId,
    profileName,
  );

  if (!customer) {
    throw new Error("Unable to find or create WhatsApp customer.");
  }

  // Find or create the conversation.
  const conversation = await findOrCreateWhatsAppConversation(
    businessId,
    customer.customer_id,
  );

  if (!conversation) {
    throw new Error("Unable to find or create WhatsApp conversation.");
  }

  // Save the customer message and create its AI job atomically.
  try {
    const result = await createIncomingMessageWithAIJob({
      business_id: businessId,
      conversation_id: conversation.conversation_id,
      external_message_id: message.id,
      sender_type: "customer",
      message_type: getDatabaseMessageType(message.type),
      message_content: getMessageContent(message),
      media_url: null,
      delivery_status: "delivered",
    });

    console.log(
      `WhatsApp message saved and AI job queued. Business: ${businessId}, Message: ${message.id}, AI Job: ${result.ai_job_id}`,
    );
  } catch (error) {
    // A repeated webhook may attempt to insert the same external ID.
    if (error.code === "ER_DUP_ENTRY") {
      const duplicate = await getMessageByExternalId(message.id, businessId);

      if (duplicate) {
        return;
      }
    }

    throw error;
  }
}

// PROCESS MESSAGE DELIVERY STATUS
async function processMessageStatus(phoneNumberId, status) {
  const account = await getWhatsAppCredentialsByPhoneNumberId(phoneNumberId);

  if (!account) {
    return;
  }

  const allowedStatuses = ["sent", "delivered", "read", "failed"];

  if (!allowedStatuses.includes(status.status)) {
    return;
  }

  if (!status.id) {
    return;
  }

  const message = await getMessageByExternalId(status.id, account.business_id);

  if (!message) {
    return;
  }

  await updateMessageDeliveryStatus(
    message.message_id,
    account.business_id,
    status.status,
  );
}

// HANDLE META WEBHOOK NOTIFICATIONS
async function receiveWhatsAppWebhook(req, res) {
  // Verify request authenticity.
  if (!verifyMetaSignature(req)) {
    console.warn("Rejected WhatsApp webhook: Invalid signature.");

    return res.sendStatus(401);
  }

  const body = req.body;

  if (
    !body ||
    body.object !== "whatsapp_business_account" ||
    !Array.isArray(body.entry)
  ) {
    return res.sendStatus(400);
  }

  try {
    for (const entry of body.entry) {
      for (const change of entry.changes || []) {
        const value = change.value || {};

        const phoneNumberId = value.metadata?.phone_number_id;

        if (!phoneNumberId) {
          continue;
        }

        // Process incoming messages.
        for (const message of value.messages || []) {
          const contact = (value.contacts || []).find(
            (item) => item.wa_id === message.from,
          );

          await processIncomingMessage(phoneNumberId, contact, message);
        }

        // Process delivery and read statuses.
        for (const status of value.statuses || []) {
          await processMessageStatus(phoneNumberId, status);
        }
      }
    }

    return res.sendStatus(200);
  } catch (error) {
    console.error("WhatsApp webhook processing failed:", error.message);

    return res.sendStatus(500);
  }
}

// EXPORT CONTROLLER FUNCTIONS
module.exports = {
  verifyWhatsAppWebhook,
  receiveWhatsAppWebhook,
};
