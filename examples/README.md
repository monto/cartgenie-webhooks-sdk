# Examples

## Express

```bash
CARTGENIE_WEBHOOK_SECRET=your-store-secret npm run example:express
```

Starts a receiver on `http://localhost:8787/cartgenie-webhook`. The route is
mounted with `express.raw({ type: 'application/json' })` — CartGenie signs the
raw request bytes, so the webhook route must never go through `express.json()`.

## Next.js (App Router)

Copy `nextjs-route.ts` into your app as
`app/api/cartgenie-webhook/route.ts` and set `CARTGENIE_WEBHOOK_SECRET` in your
environment. App Router route handlers receive Web-standard `Request` objects,
which is exactly what the adapter consumes — no body-parser configuration is
needed.

## Any other runtime

`createWebhookHandler` from `@cartgenie/webhooks/web` accepts a Web-standard
`Request` and returns a `Response`, so it plugs directly into Remix actions,
Bun.serve, Deno.serve, and Cloudflare Workers fetch handlers.
