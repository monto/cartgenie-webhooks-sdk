import { createHmac } from 'node:crypto';

export const TEST_SECRET = 'test-secret';

export function hmacHex(body: string | Uint8Array, secret: string): string {
  return createHmac('sha256', secret).update(body).digest('hex');
}

export interface SignedEnvelope {
  body: string;
  signature: string;
}

export function signedEnvelope(type: string, payload: unknown, secret = TEST_SECRET): SignedEnvelope {
  const body = JSON.stringify({ type, payload });

  return { body, signature: hmacHex(body, secret) };
}
