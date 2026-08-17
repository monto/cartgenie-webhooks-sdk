/**
 * The webhook request body, exactly as received on the wire. CartGenie signs
 * the raw bytes, so the body must never be re-serialized before verification —
 * pass the buffer from `request.arrayBuffer()`, `express.raw()`, or the
 * unmodified text.
 */
export type RawBody = string | Uint8Array | ArrayBuffer;

const encoder = new TextEncoder();

export function rawBodyToBytes(rawBody: RawBody): Uint8Array {
  if (typeof rawBody === 'string') {
    return encoder.encode(rawBody);
  }

  if (rawBody instanceof Uint8Array) {
    return rawBody;
  }

  return new Uint8Array(rawBody);
}

export function rawBodyToText(rawBody: RawBody): string {
  if (typeof rawBody === 'string') {
    return rawBody;
  }

  return new TextDecoder().decode(rawBodyToBytes(rawBody));
}
