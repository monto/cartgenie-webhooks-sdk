// Drop this file into a Next.js app at app/api/cartgenie-webhook/route.ts
// and replace the relative imports with the published package:
//   import { CartGenieWebhooks } from '@cartgenie/webhooks';
//   import { createNextRouteHandler } from '@cartgenie/webhooks/next';
import { CartGenieWebhooks } from '../src/index';
import { createNextRouteHandler } from '../src/next';

const cg = new CartGenieWebhooks({ secret: process.env.CARTGENIE_WEBHOOK_SECRET as string });

cg.on('new_order', async ({ payload }) => {
  console.log(`New order ${payload.order_id}: ${payload.formatted_total}`);
});

cg.on('inventory_updated', async ({ payload }) => {
  console.log(`Stock for ${payload.sku ?? payload.product_name} is now ${payload.stock}`);
});

export const POST = createNextRouteHandler(cg);
