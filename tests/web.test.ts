import { describe, expect, it } from 'vitest';
import { CartGenieWebhooks } from '../src/index';
import { createWebhookHandler } from '../src/web';
import { TEST_SECRET, signedEnvelope } from './helpers';

function makeRequest(body: string, signature?: string, method = 'POST'): Request {
  const headers = new Headers({ 'content-type': 'application/json' });

  if (signature !== undefined) {
    headers.set('Signature', signature);
  }

  return new Request('https://receiver.example/cartgenie-webhook', {
    method,
    headers,
    body: method === 'POST' ? body : undefined,
  });
}

describe('createWebhookHandler (web)', () => {
  it('responds 200 and dispatches on a valid delivery', async () => {
    const cg = new CartGenieWebhooks({ secret: TEST_SECRET });
    const seen: string[] = [];

    cg.on('new_product', ({ payload }) => {
      seen.push(`product:${payload.id}`);
    });

    const handler = createWebhookHandler(cg);
    const { body, signature } = signedEnvelope('new_product', { id: 3 });

    const response = await handler(makeRequest(body, signature));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ received: true });
    expect(seen).toEqual(['product:3']);
  });

  it('reads the Signature header case-insensitively', async () => {
    const cg = new CartGenieWebhooks({ secret: TEST_SECRET });
    const handler = createWebhookHandler(cg);
    const { body, signature } = signedEnvelope('new_product', { id: 1 });

    const request = new Request('https://receiver.example/hook', {
      method: 'POST',
      headers: { signature },
      body,
    });

    const response = await handler(request);

    expect(response.status).toBe(200);
  });

  it('responds 405 to non-POST requests', async () => {
    const cg = new CartGenieWebhooks({ secret: TEST_SECRET });
    const handler = createWebhookHandler(cg);

    const response = await handler(makeRequest('', undefined, 'GET'));

    expect(response.status).toBe(405);
  });

  it('responds 401 on a missing or invalid signature', async () => {
    const cg = new CartGenieWebhooks({ secret: TEST_SECRET });
    const handler = createWebhookHandler(cg);
    const { body } = signedEnvelope('new_product', { id: 1 });

    expect((await handler(makeRequest(body))).status).toBe(401);
    expect((await handler(makeRequest(body, 'a'.repeat(64)))).status).toBe(401);
  });

  it('responds 400 on a signed but malformed envelope', async () => {
    const cg = new CartGenieWebhooks({ secret: TEST_SECRET });
    const handler = createWebhookHandler(cg);
    const { body, signature } = signedEnvelope('', {});

    const response = await handler(makeRequest(body, signature));

    expect(response.status).toBe(400);
  });

  it('responds 500 and reports when a registered handler throws', async () => {
    const cg = new CartGenieWebhooks({ secret: TEST_SECRET });
    const failure = new Error('handler exploded');

    cg.on('new_product', () => {
      throw failure;
    });

    const errors: unknown[] = [];
    const handler = createWebhookHandler(cg, {
      onError: (error) => {
        errors.push(error);
      },
    });
    const { body, signature } = signedEnvelope('new_product', { id: 1 });

    const response = await handler(makeRequest(body, signature));

    expect(response.status).toBe(500);
    expect(errors).toEqual([failure]);
  });

  it('invokes onProcessed with the parsed event', async () => {
    const cg = new CartGenieWebhooks({ secret: TEST_SECRET });
    const processed: string[] = [];

    const handler = createWebhookHandler(cg, {
      onProcessed: (event) => {
        processed.push(event.type);
      },
    });
    const { body, signature } = signedEnvelope('new_product', { id: 1 });

    await handler(makeRequest(body, signature));

    expect(processed).toEqual(['new_product']);
  });

  it('still responds 200 when onProcessed throws after successful dispatch', async () => {
    const cg = new CartGenieWebhooks({ secret: TEST_SECRET });
    const errors: unknown[] = [];

    const handler = createWebhookHandler(cg, {
      onProcessed: () => {
        throw new Error('observer boom');
      },
      onError: (error) => {
        errors.push(error);
      },
    });
    const { body, signature } = signedEnvelope('new_product', { id: 1 });

    const response = await handler(makeRequest(body, signature));

    expect(response.status).toBe(200);
    expect(errors).toHaveLength(1);
  });

  it('does not invoke onError on 401 responses', async () => {
    const cg = new CartGenieWebhooks({ secret: TEST_SECRET });
    const errors: unknown[] = [];
    const handler = createWebhookHandler(cg, {
      onError: (error) => {
        errors.push(error);
      },
    });
    const { body } = signedEnvelope('new_product', { id: 1 });

    await handler(makeRequest(body, 'a'.repeat(64)));

    expect(errors).toEqual([]);
  });

  it('rejects bodies over maxBodyBytes with 413 before verification', async () => {
    const cg = new CartGenieWebhooks({ secret: TEST_SECRET });
    let handled = false;

    cg.onAny(() => {
      handled = true;
    });

    const handler = createWebhookHandler(cg, { maxBodyBytes: 32 });
    const { body, signature } = signedEnvelope('new_product', { id: 1 });

    const response = await handler(makeRequest(body, signature));

    expect(response.status).toBe(413);
    expect(handled).toBe(false);
  });

  it('accepts bodies under maxBodyBytes', async () => {
    const cg = new CartGenieWebhooks({ secret: TEST_SECRET });
    const handler = createWebhookHandler(cg, { maxBodyBytes: 4096 });
    const { body, signature } = signedEnvelope('new_product', { id: 1 });

    const response = await handler(makeRequest(body, signature));

    expect(response.status).toBe(200);
  });
});
