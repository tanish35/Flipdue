const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function randomToken(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return base64UrlEncode(bytes);
}

export function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function base64UrlDecode(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function sha256Base64Url(input: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(input));
  return base64UrlEncode(new Uint8Array(digest));
}

async function importAesKey(secret: string): Promise<CryptoKey> {
  // Derive a 256-bit AES key from whatever ENCRYPTION_KEY string is supplied
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(secret));
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

export async function encryptSecretJson(data: Record<string, string>, encryptionKey?: string): Promise<string> {
  const json = JSON.stringify(data);
  if (!encryptionKey || encryptionKey.trim().length < 8) {
    return `plain:${json}`;
  }
  const key = await importAesKey(encryptionKey.trim());
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoder.encode(json));
  return `gcm:${base64UrlEncode(iv)}.${base64UrlEncode(new Uint8Array(encrypted))}`;
}

export async function decryptSecretJson(
  payload: string | null,
  encryptionKey?: string,
): Promise<Record<string, string>> {
  if (!payload) return {};
  if (payload.startsWith("plain:")) {
    try {
      return JSON.parse(payload.slice(6)) as Record<string, string>;
    } catch {
      return {};
    }
  }
  if (payload.startsWith("gcm:")) {
    if (!encryptionKey || encryptionKey.trim().length < 8) return {};
    const rest = payload.slice(4);
    const [ivPart, dataPart] = rest.split(".");
    if (!ivPart || !dataPart) return {};
    try {
      const key = await importAesKey(encryptionKey.trim());
      const iv = base64UrlDecode(ivPart);
      const data = base64UrlDecode(dataPart);
      const decrypted = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: iv as BufferSource },
        key,
        data as BufferSource,
      );
      return JSON.parse(decoder.decode(decrypted)) as Record<string, string>;
    } catch {
      return {};
    }
  }
  return {};
}
