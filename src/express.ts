import { InvalidPayloadError, SignatureVerificationError } from './errors';
import type { CartGenieWebhooks } from './client';
import type { WebhookEvent } from './event-map';

/**
 * Structural subset of an Express request — the SDK does not depend on
 * Express. `body` must be the raw `Buffer` produced by
 * `express.raw({ type: 'application/json' })`; JSON-parsing middleware breaks
 * signature verification because CartGenie signs the raw bytes.
 * `express.raw()` also enforces its own body-size limit (100 kb by default).
 */
export interface WebhookRequestLike {
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

export interface WebhookResponseLike {
  status(code: number): { json(body: unknown): unknown };
}

export interface CreateExpressWebhookMiddlewareOptions {
  /**
   * Called when a handler registered on the client throws (the response is
   * still HTTP 500, so CartGenie retries), or when the route is misconfigured
   * (JSON request without a raw Buffer body). Errors thrown by this callback
   * itself are swallowed.
   */
  onError?: (error: unknown, req: WebhookRequestLike) => void | Promise<void>;
  /**
   * Called after a delivery is verified, parsed, and dispatched. Failures
   * here are reported to `onError` but do not change the 200 response.
   */
  onProcessed?: (event: WebhookEvent) => void | Promise<void>;
}

function headerValue(req: WebhookRequestLike, name: string): string | undefined {
  const value = req.headers[name] ?? req.headers[name.charAt(0).toUpperCase() + name.slice(1)];

  return Array.isArray(value) ? value[0] : value;
}

/**
 * Express middleware for a CartGenie webhook route:
 *
 * ```ts
 * app.post(
 *   '/cartgenie-webhook',
 *   express.raw({ type: 'application/json' }),
 *   createExpressWebhookMiddleware(cg),
 * );
 * ```
 */
export function createExpressWebhookMiddleware(
  client: CartGenieWebhooks,
  options: CreateExpressWebhookMiddlewareOptions = {},
): (req: WebhookRequestLike, res: WebhookResponseLike) => Promise<void> {
  const reportError = async (error: unknown, req: WebhookRequestLike): Promise<void> => {
    try {
      await options.onError?.(error, req);
    } catch {
      // Observer failures must never affect the HTTP response.
    }
  };

  return async (req: WebhookRequestLike, res: WebhookResponseLike): Promise<void> => {
    const body = req.body;

    if (!(body instanceof Uint8Array)) {
      const contentType = headerValue(req, 'content-type') ?? '';

      if (!contentType.toLowerCase().includes('application/json')) {
        // Real CartGenie deliveries always send application/json; anything
        // else never had a raw body captured and is not a configuration bug.
        res.status(415).json({ message: 'Unsupported content type.' });

        return;
      }

      await reportError(
        new TypeError(
          'Expected req.body to be a raw Buffer. Mount the webhook route with express.raw({ type: "application/json" }).',
        ),
        req,
      );
      res.status(500).json({ message: 'Webhook receiver misconfigured: raw body required.' });

      return;
    }

    const signature = headerValue(req, 'signature');
    let event: WebhookEvent;

    try {
      event = await client.handle({ rawBody: body, signature });
    } catch (error) {
      if (error instanceof SignatureVerificationError) {
        res.status(401).json({ message: error.message });

        return;
      }

      if (error instanceof InvalidPayloadError) {
        res.status(400).json({ message: error.message });

        return;
      }

      await reportError(error, req);
      res.status(500).json({ message: 'Webhook handler failed.' });

      return;
    }

    try {
      await options.onProcessed?.(event);
    } catch (error) {
      await reportError(error, req);
    }

    res.status(200).json({ received: true });
  };
}
