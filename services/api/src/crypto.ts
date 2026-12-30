
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function hexToBytes(hex: string): Uint8Array {
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) {
    throw new Error("Clé de chiffrement invalide");
  }

  return new Uint8Array(
    hex.match(/.{2}/g)!.map((byte) => parseInt(byte, 16))
  );
}

function toBase64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes));
}

function fromBase64(value: string): Uint8Array {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}

async function importEncryptionKey(secretHex: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    hexToBytes(secretHex),
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptApiKey(
  apiKey: string,
  secretHex: string
): Promise<{ encryptedApiKey: string; encryptionIv: string }> {
  if (!apiKey) {
    throw new Error("Clé API vide");
  }

  const key = await importEncryptionKey(secretHex);
  const iv = crypto.getRandomValues(new Uint8Array(12));

  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoder.encode(apiKey)
  );

  return {
    encryptedApiKey: toBase64(new Uint8Array(encrypted)),
    encryptionIv: toBase64(iv),
  };
}

export async function decryptApiKey(
  encryptedApiKey: string,
  encryptionIv: string,
  secretHex: string
): Promise<string> {
  const key = await importEncryptionKey(secretHex);

  const decrypted = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: fromBase64(encryptionIv),
    },
    key,
    fromBase64(encryptedApiKey)
  );

  return decoder.decode(decrypted);
}
