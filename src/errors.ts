export class CartGenieWebhookError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'CartGenieWebhookError';
  }
}

/**
 * The `Signature` header is missing, malformed, or does not match the HMAC of
 * the raw request body. Respond with HTTP 401; never process the payload.
 */
export class SignatureVerificationError extends CartGenieWebhookError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'SignatureVerificationError';
  }
}

/**
 * The request body passed signature verification but is not a valid CartGenie
 * webhook envelope (`{ "type": string, "payload": object }`).
 */
export class InvalidPayloadError extends CartGenieWebhookError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'InvalidPayloadError';
  }
}
