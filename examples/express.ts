import express from 'express';
import { CartGenieWebhooks } from '../src/index';
import { createExpressWebhookMiddleware } from '../src/express';

const secret = process.env.CARTGENIE_WEBHOOK_SECRET;

if (!secret) {
  throw new Error('Set CARTGENIE_WEBHOOK_SECRET before starting the example server.');
}

const cg = new CartGenieWebhooks({ secret });

cg.on('new_order', ({ payload }) => {
  console.log(`New order ${payload.order_id}: ${payload.formatted_total}`);
});

cg.on('new_abandoned_cart', ({ payload }) => {
  console.log(`Abandoned cart ${payload.guid} (${payload.email ?? 'no email'})`);
});

cg.onAny((event) => {
  console.log(`Received ${event.type}`);
});

cg.onUnknown((event) => {
  console.log(`Received unknown event type ${event.type} — SDK update available?`);
});

const app = express();

app.post(
  '/cartgenie-webhook',
  express.raw({ type: 'application/json' }),
  createExpressWebhookMiddleware(cg, {
    onError: (error) => console.error('Webhook handler failed:', error),
  }),
);

const port = Number(process.env.PORT ?? 8787);

app.listen(port, () => {
  console.log(`CartGenie webhook receiver listening on http://localhost:${port}/cartgenie-webhook`);
});
