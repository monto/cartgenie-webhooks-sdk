import { InvalidPayloadError, SignatureVerificationError } from './errors';
import { rawBodyToText, type RawBody } from './raw-body';
import { verifySignature } from './verify';
import type { WebhookEvent } from './event-map';

export interface ParseWebhookInput {
  /** Raw request body bytes exactly as received — never re-serialized JSON. */
  rawBody: RawBody;
  /** Value of the `Signature` header (`null`/`undefined` when the header is absent). */
  signature: string | null | undefined;
  /** The store's webhook signing secret. */
  secret: string;
}

/**
 * Verifies the signature, then parses the raw body into a typed webhook event.
 *
 * Throws {@link SignatureVerificationError} when the signature is missing or
 * does not match, and {@link InvalidPayloadError} when the verified body is
 * not a CartGenie webhook envelope. Events with an unrecognized `type` are
 * returned as {@link UnknownWebhookEvent} rather than rejected — use
 * `isKnownWebhookEvent` to narrow.
 */
export async function parseWebhook(input: ParseWebhookInput): Promise<WebhookEvent> {
  const { rawBody, signature, secret } = input;

  if (signature == null || signature === '') {
    throw new SignatureVerificationError('Missing Signature header.');
  }

  if (!(await verifySignature({ rawBody, signature, secret }))) {
    throw new SignatureVerificationError('Signature does not match the request body.');
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(rawBodyToText(rawBody));
  } catch (error) {
    throw new InvalidPayloadError('Request body is not valid JSON.', { cause: error });
  }

  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new InvalidPayloadError('Webhook envelope must be a JSON object.');
  }

  // Own-property checks so Object.prototype pollution in the host app can
  // never satisfy or supply envelope fields.
  const envelope = parsed as { type?: unknown; payload?: unknown };

  if (
    !Object.hasOwn(parsed, 'type') ||
    typeof envelope.type !== 'string' ||
    envelope.type === ''
  ) {
    throw new InvalidPayloadError('Webhook envelope is missing the "type" field.');
  }

  if (!Object.hasOwn(parsed, 'payload')) {
    throw new InvalidPayloadError('Webhook envelope is missing the "payload" field.');
  }

  return { type: envelope.type, payload: envelope.payload };
}
