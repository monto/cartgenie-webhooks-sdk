import { rawBodyToBytes, type RawBody } from './raw-body';

export interface VerifySignatureInput {
  /** Raw request body bytes exactly as received. */
  rawBody: RawBody;
  /** Value of the `Signature` header: 64 hex characters (HMAC-SHA256 digest). */
  signature: string;
  /** The store's webhook signing secret (CartGenie dashboard → Settings → Webhooks). */
  secret: string;
}

const HEX_SIGNATURE_PATTERN = /^[0-9a-f]{64}$/;

const encoder = new TextEncoder();

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);

  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  }

  return bytes;
}

/**
 * Verifies the `Signature` header against the raw request body.
 *
 * CartGenie signs every delivery with `HMAC-SHA256(rawBody, secret)` and sends
 * the lowercase hex digest in the `Signature` header. Verification uses
 * WebCrypto's `crypto.subtle.verify`, which compares digests in constant time
 * and is available in Node.js ≥ 20, Deno, Bun, and edge runtimes such as
 * Cloudflare Workers.
 *
 * Returns `false` for malformed signatures instead of throwing; throws only on
 * misconfiguration (empty secret).
 */
export async function verifySignature(input: VerifySignatureInput): Promise<boolean> {
  const { rawBody, signature, secret } = input;

  if (typeof secret !== 'string' || secret.length === 0) {
    throw new TypeError('verifySignature requires a non-empty signing secret.');
  }

  if (typeof signature !== 'string') {
    return false;
  }

  const normalized = signature.trim().toLowerCase();

  if (!HEX_SIGNATURE_PATTERN.test(normalized)) {
    return false;
  }

  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  );

  return crypto.subtle.verify('HMAC', key, hexToBytes(normalized), rawBodyToBytes(rawBody));
}
