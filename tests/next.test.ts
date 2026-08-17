import { describe, expect, it } from 'vitest';
import { CartGenieWebhooks } from '../src/index';
import { createNextRouteHandler } from '../src/next';
import { TEST_SECRET, signedEnvelope } from './helpers';

describe('createNextRouteHandler', () => {
  it('processes a valid signed request', async () => {
    const cg = new CartGenieWebhooks({ secret: TEST_SECRET });
    const seen: string[] = [];

    cg.on('new_product', ({ payload }) => {
      seen.push(`product:${payload.id}`);
    });

    const POST = createNextRouteHandler(cg);
    const { body, signature } = signedEnvelope('new_product', { id: 11 });

    const response = await POST(
      new Request('https://app.example/api/cartgenie-webhook', {
        method: 'POST',
        headers: { signature, 'content-type': 'application/json' },
        body,
      }),
    );

    expect(response.status).toBe(200);
    expect(seen).toEqual(['product:11']);
  });
});
