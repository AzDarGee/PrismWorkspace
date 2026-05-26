/**
 * Secure client-side End-to-End Encryption (E2EE) utilities
 * utilizing the standard Web Cryptography API (AES-GCM 256).
 */

// Helper to convert string to ArrayBuffer
function stringToBuffer(str: string): Uint8Array {
  return new TextEncoder().encode(str);
}

// Helper to convert ArrayBuffer to string
function bufferToString(buf: ArrayBuffer): string {
  return new TextDecoder().decode(buf);
}

// Convert bytes to hex string for transmission
function bufToHex(buffer: ArrayBuffer): string {
  return Array.prototype.map.call(new Uint8Array(buffer), (x: number) => ('00' + x.toString(16)).slice(-2)).join('');
}

// Convert hex string to bytes
function hexToBuf(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.substring(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

/**
 * Derives an AES-GCM 256-bit key from a user passphrase and a salt.
 */
async function deriveKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const baseKey = await window.crypto.subtle.importKey(
    "raw",
    stringToBuffer(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"]
  );

  return window.crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations: 100000,
      hash: "SHA-256"
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

/**
 * Encrypts a plaintext string using AES-GCM with a user-supplied key.
 * Output includes the salt, initialization vector (IV), and ciphertext.
 */
export async function encryptText(plaintext: string, secretKey: string): Promise<string> {
  if (!secretKey) return plaintext; // Bypass if key is empty
  
  try {
    const salt = window.crypto.getRandomValues(new Uint8Array(16));
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(secretKey, salt);

    const ciphertext = await window.crypto.subtle.encrypt(
      {
        name: "AES-GCM",
        iv: iv
      },
      key,
      stringToBuffer(plaintext)
    );

    // Combine Salt (32 hex characters) + IV (24 hex characters) + Ciphertext
    const saltHex = bufToHex(salt);
    const ivHex = bufToHex(iv);
    const ciphertextHex = bufToHex(ciphertext);

    return `${saltHex}:${ivHex}:${ciphertextHex}`;
  } catch (error) {
    console.error("Encryption failed:", error);
    throw new Error("Failed to encrypt data");
  }
}

/**
 * Decrypts a structured AES-GCM ciphertext hex string using a user-supplied key.
 */
export async function decryptText(encryptedHex: string, secretKey: string): Promise<string> {
  if (!secretKey || !encryptedHex.includes(":")) return encryptedHex;

  try {
    const parts = encryptedHex.split(":");
    if (parts.length !== 3) {
      throw new Error("Invalid encrypted packet structure");
    }

    const [saltHex, ivHex, ciphertextHex] = parts;
    const salt = hexToBuf(saltHex);
    const iv = hexToBuf(ivHex);
    const ciphertext = hexToBuf(ciphertextHex);

    const key = await deriveKey(secretKey, salt);

    const decryptedBuffer = await window.crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: iv
      },
      key,
      ciphertext
    );

    return bufferToString(decryptedBuffer);
  } catch (error) {
    console.error("Decryption failed:", error);
    throw new Error("Incorrect encryption passphrase or corrupted file");
  }
}
