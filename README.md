# @cartgenie/webhooks

TypeScript SDK for receiving CartGenie store webhooks: it verifies the
delivery signature against the raw request bytes, parses the envelope, and
dispatches typed events to your handlers.

Works in Node.js ≥ 20 and in every runtime with Web Crypto and `fetch`
primitives — Deno, Bun, Cloudflare Workers, Vercel Edge. Zero runtime
dependencies.

## Install the CartGenie SDK

```bash
npm install @cartgenie/webhooks
```

## Quickstart

```ts
import { CartGenieWebhooks } from '@cartgenie/webhooks';

const cg = new CartGenieWebhooks({
  // CartGenie dashboard → Settings → Webhooks → Signing secret
  secret: process.env.CARTGENIE_WEBHOOK_SECRET!,
});

cg.on('new_order', async ({ payload }) => {
  await recordOrder(payload.order_id, payload.total, payload.currency_code);
});

cg.on('new_abandoned_cart', async ({ payload }) => {
  await sendRecoveryEmail(payload.email, payload.guid);
});
```

### Next.js (App Router)

```ts
// app/api/cartgenie-webhook/route.ts
import { createNextRouteHandler } from '@cartgenie/webhooks/next';

export const POST = createNextRouteHandler(cg);
```

### Express

```ts
import express from 'express';
import { createExpressWebhookMiddleware } from '@cartgenie/webhooks/express';

const app = express();

app.post(
  '/cartgenie-webhook',
  express.raw({ type: 'application/json' }), // required: the signature covers the raw bytes
  createExpressWebhookMiddleware(cg),
);
```

### Any Web-standard runtime (Remix, Bun, Deno, Cloudflare Workers)

```ts
import { createWebhookHandler } from '@cartgenie/webhooks/web';

const handler = createWebhookHandler(cg);

export default { fetch: handler };
```

### Without an adapter

```ts
import { parseWebhook, isKnownWebhookEvent } from '@cartgenie/webhooks';

const event = await parseWebhook({
  rawBody: await request.arrayBuffer(), // never re-serialized JSON
  signature: request.headers.get('Signature'),
  secret: process.env.CARTGENIE_WEBHOOK_SECRET!,
});

if (isKnownWebhookEvent(event) && event.type === 'inventory_updated') {
  console.log(event.payload.stock);
}
```

## Events

| `type` | Payload | Fired when |
| --- | --- | --- |
| `new_order` | `OrderPayload` | An order is placed (not paid — offline payments arrive with `payment.status: "unpaid"`) |
| `order_updated` | `OrderPayload` | Fulfillment status changes, the order is canceled, or tracking info is updated |
| `order_fulfillment_updated` | `OrderPayload` | A fulfillment is created or changed |
| `refund_issued` | `RefundIssuedPayload` | A refund is issued (`OrderPayload` plus `refund_amount`) |
| `new_customer` / `customer_updated` | `CustomerPayload` | A customer is created / updated |
| `new_subscription` / `subscription_updated` | `SubscriptionPayload` | A subscription is created / canceled, paused, resumed |
| `new_subscription_charge` | `SubscriptionPayload` | A recurring subscription charge succeeds |
| `new_discount` / `discount_updated` | `DiscountPayload` | A discount is created / updated or disabled |
| `new_category` / `category_updated` | `CategoryPayload` | A category is created / updated |
| `new_product` / `product_updated` | `ProductPayload` | A product is created / updated |
| `new_abandoned_cart` | `AbandonedCartPayload` | A cart is considered abandoned |
| `inventory_updated` | `InventoryPayload` | A variant's stock changes |

CartGenie adds event types over time. Unknown types are parsed and routed to
`onUnknown` handlers instead of failing, so older SDK versions keep working —
use `isKnownWebhookEvent()` when working with `parseWebhook()` directly.

## Delivery contract

Every delivery is an HTTPS `POST` with body
`{ "type": "<event>", "payload": { … } }` and two notable headers:

- `Content-Type: application/json`
- `Signature`: lowercase hex `HMAC-SHA256(rawBody, secret)`

The signature covers the **raw request bytes**. Never parse and re-serialize
the JSON before verifying — non-ASCII characters are `\uXXXX`-escaped on the
wire, and re-serialization changes the bytes. All adapters in this package
read the raw body correctly.

The signing secret is per store and shared by all of the store's webhook
subscriptions (dashboard → Settings → Webhooks). There is no timestamp or
nonce in the scheme, so the signature proves authenticity and integrity but
not freshness — treat replay protection as your application's concern if you
need it.

Webhook destinations must be publicly reachable HTTPS URLs with valid
certificates; CartGenie refuses to deliver to private networks or localhost.

## Reliability semantics

- **Retries are the sender's job.** CartGenie attempts each delivery up to 3
  times with exponential backoff and a 10-second response timeout. Your
  receiver never needs to ask for a retry — return HTTP 500 (the adapters do
  this when your handler throws) and the delivery is retried.
- **Respond fast.** A response slower than 10 seconds counts as a failed
  attempt. Acknowledge with 2xx quickly and do heavy work asynchronously.
- **At-least-once, no ordering.** A slow-but-successful response or a queue
  retry produces duplicate deliveries, and deliveries can arrive out of order.
  Deliveries carry no event id, so deduplicate by natural keys in the payload
  (order `order_id`/`guid`, variant `sku`, …) and key decisions off state
  fields (e.g. `fulfillment_state`), never off arrival order.
- **Unsubscribing via 410.** If your endpoint responds `410 Gone` to a
  delivery attempt, CartGenie disables that webhook subscription immediately.
- **Test deliveries.** "Send test" from the dashboard or API delivers sample
  data through the real pipeline. Test payloads approximate real ones —
  `inventory_updated.previous_stock` in particular is absent on tests.

## Payload conventions worth knowing

- Integer money fields are **hundredths of the major currency unit**
  (`114000` → `$1,140.00`); locale-formatted `formatted_*` strings ride along.
  The abandoned-cart payload carries formatted strings only.
- Some fields are machine enum values (`order.status`, `payment.status`,
  `activation_type`), others are human labels (`discount_type: "Percentage"`,
  `product.status: "Published"`). The TypeScript types encode which is which.
- Order payloads carry both `items` and `products` — historical duplicates
  kept for backward compatibility.
- `options` is a list of option rows on order/cart items but a flat string map
  on `inventory_updated`.
- PHP serializes empty maps and empty relations as `[]`: an option-less
  variant's `options`, an order without a shipment (`shipment: []`), and empty
  personalization/custom-field maps all arrive as empty arrays. `refunds` is
  the one inverse case — it is `{}` unless the order is (partially) refunded,
  then an array. The TypeScript types encode each duality.
- Bundle component quantities on order items arrive pre-multiplied by the line
  quantity.
- `availability` and `estimated_shipping_date` are always present; their
  values stay `"available"`/`null` unless the store uses pre-orders. Truly
  conditional fields (`renewal_price`, `formatted_renewal_price`,
  `previous_stock`) are optional in the types.

## API

- `new CartGenieWebhooks({ secret })` — client; `.on(type, handler)` for one
  typed event, `.onAny(handler)` for every event (known and unknown — narrow
  with `isKnownWebhookEvent`), `.onUnknown(handler)` for unrecognized types
  only, `.handle({ rawBody, signature })`. Handlers run sequentially and are
  awaited; handler errors reject `handle()`.
- `verifySignature({ rawBody, signature, secret })` → `Promise<boolean>` —
  constant-time HMAC check via Web Crypto.
- `parseWebhook({ rawBody, signature, secret })` → `Promise<WebhookEvent>` —
  throws `SignatureVerificationError` / `InvalidPayloadError`.
- `isKnownWebhookEvent(event)` — narrows `WebhookEvent` to
  `KnownWebhookEvent`.
- Adapters: `@cartgenie/webhooks/express`, `@cartgenie/webhooks/next`,
  `@cartgenie/webhooks/web`. All accept `onProcessed` / `onError` hooks; the
  web/Next adapter also accepts `maxBodyBytes` (default 5 MiB → HTTP 413),
  while the Express route is bounded by `express.raw()`'s own limit.

All payload interfaces (`OrderPayload`, `CustomerPayload`, …) are exported
from the package root.

## Not in scope (v1)

- **No receiver-side retries or queues** — the sender retries; bring your own
  queue for heavy processing.
- **No replay protection** — the signing scheme has no timestamp.
- **No idempotency store** — deliveries carry no event id; deduplicate by
  natural keys.
- **No REST API client** — webhook subscription management (create, update,
  test-send) lives in the CartGenie public API.

## Development

```bash
npm install
npm test          # vitest, includes byte-exact fixtures generated by the platform
npm run lint
npm run typecheck
npm run build     # tsup → dist (ESM + CJS + d.ts)
```

`tests/fixtures/` contains one canonical delivery per event type — raw JSON
bytes and `Signature` values produced by the CartGenie platform itself — so
signature verification and payload parsing are pinned against the real wire
format, not this package's assumptions.

## Releasing

1. Bump `version` in `package.json`.
2. `npm run lint && npm run typecheck && npm test`.
3. `npm publish` — `prepublishOnly` rebuilds `dist`, and `publishConfig.access`
   is already `public`.
4. Tag the version and create a GitHub Release.

## License

[MIT](./LICENSE)
