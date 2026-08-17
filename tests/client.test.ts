import { describe, expect, it } from 'vitest';
import { CartGenieWebhooks, SignatureVerificationError } from '../src/index';
import { TEST_SECRET, signedEnvelope } from './helpers';

function makeClient(): CartGenieWebhooks {
  return new CartGenieWebhooks({ secret: TEST_SECRET });
}

describe('CartGenieWebhooks', () => {
  it('requires a non-empty secret', () => {
    expect(() => new CartGenieWebhooks({ secret: '' })).toThrow(TypeError);
  });

  it('dispatches to the matching typed handler', async () => {
    const cg = makeClient();
    const seen: string[] = [];

    cg.on('new_product', ({ payload }) => {
      seen.push(`product:${payload.id}`);
    });
    cg.on('new_customer', () => {
      seen.push('customer');
    });

    const { body, signature } = signedEnvelope('new_product', { id: 5 });
    await cg.handle({ rawBody: body, signature });

    expect(seen).toEqual(['product:5']);
  });

  it('runs per-event handlers before onAny handlers, in registration order', async () => {
    const cg = makeClient();
    const order: string[] = [];

    cg.onAny(() => {
      order.push('any');
    });
    cg.on('new_product', () => {
      order.push('first');
    });
    cg.on('new_product', () => {
      order.push('second');
    });

    const { body, signature } = signedEnvelope('new_product', { id: 1 });
    await cg.handle({ rawBody: body, signature });

    expect(order).toEqual(['first', 'second', 'any']);
  });

  it('awaits async handlers', async () => {
    const cg = makeClient();
    let finished = false;

    cg.on('new_product', async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      finished = true;
    });

    const { body, signature } = signedEnvelope('new_product', { id: 1 });
    await cg.handle({ rawBody: body, signature });

    expect(finished).toBe(true);
  });

  it('routes unknown events to onUnknown, then onAny', async () => {
    const cg = makeClient();
    const seen: string[] = [];

    cg.onAny((event) => {
      seen.push(`any:${event.type}`);
    });
    cg.onUnknown((event) => {
      seen.push(`unknown:${event.type}`);
    });

    const { body, signature } = signedEnvelope('brand_new_event', {});
    const event = await cg.handle({ rawBody: body, signature });

    expect(seen).toEqual(['unknown:brand_new_event', 'any:brand_new_event']);
    expect(event.type).toBe('brand_new_event');
  });

  it('re-runs handlers on duplicate deliveries — the SDK does not deduplicate', async () => {
    const cg = makeClient();
    let runs = 0;

    cg.on('new_product', () => {
      runs += 1;
    });

    const { body, signature } = signedEnvelope('new_product', { id: 1 });
    await cg.handle({ rawBody: body, signature });
    await cg.handle({ rawBody: body, signature });

    expect(runs).toBe(2);
  });

  it('propagates errors thrown by onAny and onUnknown handlers', async () => {
    const anyClient = makeClient();
    anyClient.onAny(() => {
      throw new Error('any boom');
    });
    const known = signedEnvelope('new_product', { id: 1 });

    await expect(
      anyClient.handle({ rawBody: known.body, signature: known.signature }),
    ).rejects.toThrow('any boom');

    const unknownClient = makeClient();
    unknownClient.onUnknown(() => {
      throw new Error('unknown boom');
    });
    const unknown = signedEnvelope('future_event', {});

    await expect(
      unknownClient.handle({ rawBody: unknown.body, signature: unknown.signature }),
    ).rejects.toThrow('unknown boom');
  });

  it('propagates handler errors', async () => {
    const cg = makeClient();

    cg.on('new_product', () => {
      throw new Error('boom');
    });

    const { body, signature } = signedEnvelope('new_product', { id: 1 });

    await expect(cg.handle({ rawBody: body, signature })).rejects.toThrow('boom');
  });

  it('rejects invalid signatures before any handler runs', async () => {
    const cg = makeClient();
    let called = false;

    cg.onAny(() => {
      called = true;
    });

    const { body } = signedEnvelope('new_product', { id: 1 });

    await expect(cg.handle({ rawBody: body, signature: 'a'.repeat(64) })).rejects.toBeInstanceOf(
      SignatureVerificationError,
    );
    expect(called).toBe(false);
  });

  it('returns the parsed event', async () => {
    const cg = makeClient();
    const { body, signature } = signedEnvelope('new_product', { id: 9 });

    const event = await cg.handle({ rawBody: body, signature });

    expect(event).toEqual({ type: 'new_product', payload: { id: 9 } });
  });
});
