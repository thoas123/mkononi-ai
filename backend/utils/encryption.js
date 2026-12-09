
const crypto = require("crypto");

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const KEY_LENGTH = 32;

// GET ENCRYPTION KEY
function getEncryptionKey() {
    const key = process.env.ENCRYPTION_KEY;

    if (!key || !/^[0-9a-fA-F]{64}$/.test(key)) {
        throw new Error(
            "ENCRYPTION_KEY must be a valid 64-character hexadecimal key."
        );
    }

    return Buffer.from(key, "hex");
}

// ENCRYPT ACCESS TOKEN
function encrypt(text) {
    if (!text || typeof text !== "string") {
        throw new Error("A valid text value is required for encryption.");
    }

    const key = getEncryptionKey();
    const iv = crypto.randomBytes(IV_LENGTH);

    const cipher = crypto.createCipheriv(
        ALGORITHM,
        key,
        iv,
        { authTagLength: AUTH_TAG_LENGTH }
    );

    const encrypted = Buffer.concat([
        cipher.update(text, "utf8"),
        cipher.final()
    ]);

    const authTag = cipher.getAuthTag();

    return [
        iv.toString("hex"),
        authTag.toString("hex"),
        encrypted.toString("hex")
    ].join(":");
}

// DECRYPT ACCESS TOKEN
function decrypt(encryptedData) {
    if (!encryptedData || typeof encryptedData !== "string") {
        throw new Error("A valid encrypted value is required.");
    }

    const parts = encryptedData.split(":");

    if (parts.length !== 3) {
        throw new Error("Invalid encrypted data format.");
    }

    const [ivHex, authTagHex, encryptedHex] = parts;

    if (
        !/^[0-9a-fA-F]{24}$/.test(ivHex) ||
        !/^[0-9a-fA-F]{32}$/.test(authTagHex) ||
        !/^(?:[0-9a-fA-F]{2})+$/.test(encryptedHex)
    ) {
        throw new Error("Invalid encrypted data.");
    }

    const key = getEncryptionKey();
    const iv = Buffer.from(ivHex, "hex");
    const authTag = Buffer.from(authTagHex, "hex");
    const encrypted = Buffer.from(encryptedHex, "hex");

    const decipher = crypto.createDecipheriv(
        ALGORITHM,
        key,
        iv,
        { authTagLength: AUTH_TAG_LENGTH }
    );

    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([
        decipher.update(encrypted),
        decipher.final()
    ]);

    return decrypted.toString("utf8");
}

module.exports = {
    encrypt,
    decrypt
};
