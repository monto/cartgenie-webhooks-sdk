import { isKnownWebhookEvent, type EventPayloadMap, type KnownWebhookEvent, type UnknownWebhookEvent, type WebhookEvent } from './event-map';
import { parseWebhook } from './parse';
import type { CartGenieWebhookEventType } from './events';
import type { RawBody } from './raw-body';

export type WebhookEventOf<K extends CartGenieWebhookEventType> = {
  type: K;
  payload: EventPayloadMap[K];
};

export type WebhookEventHandler<K extends CartGenieWebhookEventType> = (
  event: WebhookEventOf<K>,
) => void | Promise<void>;

export type AnyWebhookEventHandler = (event: WebhookEvent) => void | Promise<void>;

export type UnknownWebhookEventHandler = (event: UnknownWebhookEvent) => void | Promise<void>;

export interface CartGenieWebhooksOptions {
  /** The store's webhook signing secret (CartGenie dashboard → Settings → Webhooks). */
  secret: string;
}

export interface HandleWebhookInput {
  /** Raw request body bytes exactly as received. */
  rawBody: RawBody;
  /** Value of the `Signature` header. */
  signature: string | null | undefined;
}

/**
 * Verifies, parses, and dispatches CartGenie webhook deliveries to typed,
 * per-event handlers.
 *
 * ```ts
 * const cg = new CartGenieWebhooks({ secret: process.env.CARTGENIE_WEBHOOK_SECRET! });
 *
 * cg.on('new_order', async ({ payload }) => {
 *   await recordOrder(payload.order_id, payload.total);
 * });
 * ```
 */
export class CartGenieWebhooks {
  private readonly secret: string;

  private readonly handlers = new Map<string, Array<(event: KnownWebhookEvent) => void | Promise<void>>>();

  private readonly anyHandlers: AnyWebhookEventHandler[] = [];

  private readonly unknownHandlers: UnknownWebhookEventHandler[] = [];

  constructor(options: CartGenieWebhooksOptions) {
    if (typeof options.secret !== 'string' || options.secret.length === 0) {
      throw new TypeError('CartGenieWebhooks requires a non-empty signing secret.');
    }

    this.secret = options.secret;
  }

  /** Registers a handler for one known event type. */
  on<K extends CartGenieWebhookEventType>(event: K, handler: WebhookEventHandler<K>): this {
    const list = this.handlers.get(event) ?? [];
    // Safe narrow: the handler is only ever invoked with events whose `type` equals `event`.
    list.push(handler as (event: KnownWebhookEvent) => void | Promise<void>);
    this.handlers.set(event, list);

    return this;
  }

  /**
   * Registers a handler that receives every event — known and unknown — after
   * the per-event / onUnknown handlers. Use `isKnownWebhookEvent` to narrow.
   */
  onAny(handler: AnyWebhookEventHandler): this {
    this.anyHandlers.push(handler);

    return this;
  }

  /** Registers a handler for events this SDK version does not recognize. */
  onUnknown(handler: UnknownWebhookEventHandler): this {
    this.unknownHandlers.push(handler);

    return this;
  }

  /**
   * Verifies and parses one delivery, then runs the matching handlers
   * sequentially, awaiting each. Handler errors propagate to the caller —
   * adapters translate them into HTTP 500 so CartGenie retries the delivery.
   */
  async handle(input: HandleWebhookInput): Promise<WebhookEvent> {
    const event = await parseWebhook({ ...input, secret: this.secret });

    if (isKnownWebhookEvent(event)) {
      for (const handler of this.handlers.get(event.type) ?? []) {
        await handler(event);
      }
    } else {
      for (const handler of this.unknownHandlers) {
        await handler(event);
      }
    }

    for (const handler of this.anyHandlers) {
      await handler(event);
    }

    return event;
  }
}
