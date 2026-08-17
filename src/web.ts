import { InvalidPayloadError, SignatureVerificationError } from './errors';
import type { CartGenieWebhooks } from './client';
import type { WebhookEvent } from './event-map';

export interface CreateWebhookHandlerOptions {
  /**
   * Maximum accepted request body size in bytes; larger requests are rejected
   * with HTTP 413 before signature verification. Real CartGenie deliveries
   * are small JSON documents — the default of 5 MiB is generous.
   */
  maxBodyBytes?: number;
  /**
   * Called when a handler registered on the client throws. The response is
   * still HTTP 500, which makes CartGenie retry the delivery. Errors thrown
   * by this callback itself are swallowed.
   */
  onError?: (error: unknown, request: Request) => void | Promise<void>;
  /**
   * Called after a delivery is verified, parsed, and dispatched. Failures
   * here are reported to `onError` but do not change the 200 response — the
   * delivery was already processed.
   */
  onProcessed?: (event: WebhookEvent) => void | Promise<void>;
}

const DEFAULT_MAX_BODY_BYTES = 5 * 1024 * 1024;

const BODY_TOO_LARGE = Symbol('bodyTooLarge');

async function readBodyBounded(
  request: Request,
  maxBytes: number,
): Promise<Uint8Array | typeof BODY_TOO_LARGE> {
  const declared = Number(request.headers.get('content-length'));

  if (Number.isFinite(declared) && declared > maxBytes) {
    return BODY_TOO_LARGE;
  }

  if (!request.body) {
    return new Uint8Array(0);
  }

  const chunks: Uint8Array[] = [];
  let total = 0;
  const reader = request.body.getReader();

  for (;;) {
    const { done, value } = await reader.read();

    if (done) {
      break;
    }

    total += value.byteLength;

    if (total > maxBytes) {
      await reader.cancel();

      return BODY_TOO_LARGE;
    }

    chunks.push(value);
  }

  const body = new Uint8Array(total);
  let offset = 0;

  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return body;
}

/**
 * Wraps a {@link CartGenieWebhooks} client in a Web-standard `Request` →
 * `Response` handler, usable in any runtime with `fetch` primitives: Next.js
 * App Router, Remix, Deno, Bun, and edge runtimes such as Cloudflare Workers.
 *
 * Responses: `200` processed, `401` bad signature, `400` malformed envelope,
 * `405` non-POST, `413` body over `maxBodyBytes`, `500` a registered handler
 * threw (CartGenie retries).
 */
export function createWebhookHandler(
  client: CartGenieWebhooks,
  options: CreateWebhookHandlerOptions = {},
): (request: Request) => Promise<Response> {
  const maxBodyBytes = options.maxBodyBytes ?? DEFAULT_MAX_BODY_BYTES;

  const reportError = async (error: unknown, request: Request): Promise<void> => {
    try {
      await options.onError?.(error, request);
    } catch {
      // Observer failures must never affect the HTTP response.
    }
  };

  return async (request: Request): Promise<Response> => {
    if (request.method !== 'POST') {
      return Response.json({ message: 'Method not allowed.' }, { status: 405 });
    }

    const rawBody = await readBodyBounded(request, maxBodyBytes);

    if (rawBody === BODY_TOO_LARGE) {
      return Response.json({ message: 'Request body too large.' }, { status: 413 });
    }

    const signature = request.headers.get('Signature');
    let event: WebhookEvent;

    try {
      event = await client.handle({ rawBody, signature });
    } catch (error) {
      if (error instanceof SignatureVerificationError) {
        return Response.json({ message: error.message }, { status: 401 });
      }

      if (error instanceof InvalidPayloadError) {
        return Response.json({ message: error.message }, { status: 400 });
      }

      await reportError(error, request);

      return Response.json({ message: 'Webhook handler failed.' }, { status: 500 });
    }

    try {
      await options.onProcessed?.(event);
    } catch (error) {
      await reportError(error, request);
    }

    return Response.json({ received: true }, { status: 200 });
  };
}
