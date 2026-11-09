// AES-256-GCM encryption for Herio passwords
// Uses HERIO_ENCRYPTION_KEY env var (32-byte base64 key)

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function decodeBase64(value: string): Uint8Array {
  const normalized = value.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

function decodeHex(value: string): Uint8Array {
  const bytes = new Uint8Array(value.length / 2);
  for (let i = 0; i < value.length; i += 2) {
    bytes[i / 2] = Number.parseInt(value.slice(i, i + 2), 16);
  }
  return bytes;
}

function configuredKey(): string | undefined {
  const runtime = globalThis as typeof globalThis & { Deno?: { env: { get(name: string): string | undefined } } };
  return runtime.Deno?.env.get('HERIO_ENCRYPTION_KEY') ?? runtime.Deno?.env.get('ENCRYPTION_KEY');
}

export function resolveKeyMaterial(secret = configuredKey()): Uint8Array {
  if (!secret) {
    throw new Error("HERIO_ENCRYPTION_KEY not configured");
  }

  const trimmed = secret.trim().replace(/^"|"$/g, "");
  const attempts: Array<() => Uint8Array> = [
    () => decodeBase64(trimmed),
    () => (/^[0-9a-fA-F]{64}$/.test(trimmed) ? decodeHex(trimmed) : new Uint8Array()),
    () => (trimmed.length === 32 ? encoder.encode(trimmed) : new Uint8Array()),
  ];

  for (const attempt of attempts) {
    try {
      const raw = attempt();
      if (raw.length === 32) {
        return raw;
      }
    } catch {
      // try next format
    }
  }

  throw new Error("Encryption key must decode to exactly 32 bytes");
}

async function getKey(): Promise<CryptoKey> {
  const raw = resolveKeyMaterial();
  return await crypto.subtle.importKey(
    "raw",
    new Uint8Array(raw).buffer,
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptPassword(plaintext: string): Promise<{ ciphertext: string; iv: string }> {
  const key = await getKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoder.encode(plaintext)
  );
  return {
    ciphertext: btoa(String.fromCharCode(...new Uint8Array(encrypted))),
    iv: btoa(String.fromCharCode(...iv)),
  };
}

export async function decryptPassword(ciphertextB64: string, ivB64: string): Promise<string> {
  const key = await getKey();
  const iv = Uint8Array.from(atob(ivB64), (c) => c.charCodeAt(0));
  const ciphertext = Uint8Array.from(atob(ciphertextB64), (c) => c.charCodeAt(0));
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    key,
    ciphertext
  );
  return decoder.decode(decrypted);
}
