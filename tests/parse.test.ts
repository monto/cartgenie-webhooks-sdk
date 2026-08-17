import { describe, expect, it } from 'vitest';
import {
  InvalidPayloadError,
  SignatureVerificationError,
  isKnownWebhookEvent,
  parseWebhook,
} from '../src/index';
import { TEST_SECRET, hmacHex, signedEnvelope } from './helpers';

describe('parseWebhook', () => {
  it('parses a known event', async () => {
    const { body, signature } = signedEnvelope('new_product', { id: 1, name: 'Product' });

    const event = await parseWebhook({ rawBody: body, signature, secret: TEST_SECRET });

    expect(event.type).toBe('new_product');
    expect(event.payload).toEqual({ id: 1, name: 'Product' });
    expect(isKnownWebhookEvent(event)).toBe(true);
  });

  it('returns unknown event types instead of throwing', async () => {
    const { body, signature } = signedEnvelope('order_archived', { future: true });

    const event = await parseWebhook({ rawBody: body, signature, secret: TEST_SECRET });

    expect(event.type).toBe('order_archived');
    expect(isKnownWebhookEvent(event)).toBe(false);
  });

  it('rejects a missing signature', async () => {
    const { body } = signedEnvelope('new_product', {});

    for (const signature of [null, undefined, '']) {
      await expect(
        parseWebhook({ rawBody: body, signature, secret: TEST_SECRET }),
      ).rejects.toBeInstanceOf(SignatureVerificationError);
    }
  });

  it('rejects a wrong signature', async () => {
    const { body } = signedEnvelope('new_product', {});

    await expect(
      parseWebhook({ rawBody: body, signature: hmacHex(body, 'other'), secret: TEST_SECRET }),
    ).rejects.toBeInstanceOf(SignatureVerificationError);
  });

  it('rejects signed non-JSON bodies', async () => {
    const body = 'not json';

    await expect(
      parseWebhook({ rawBody: body, signature: hmacHex(body, TEST_SECRET), secret: TEST_SECRET }),
    ).rejects.toBeInstanceOf(InvalidPayloadError);
  });

  it('rejects signed envelopes that are not objects', async () => {
    for (const body of ['[1,2]', '"text"', 'null', '42']) {
      await expect(
        parseWebhook({ rawBody: body, signature: hmacHex(body, TEST_SECRET), secret: TEST_SECRET }),
      ).rejects.toBeInstanceOf(InvalidPayloadError);
    }
  });

  it('rejects envelopes without a usable type', async () => {
    for (const envelope of [{ payload: {} }, { type: '', payload: {} }, { type: 7, payload: {} }]) {
      const body = JSON.stringify(envelope);

      await expect(
        parseWebhook({ rawBody: body, signature: hmacHex(body, TEST_SECRET), secret: TEST_SECRET }),
      ).rejects.toBeInstanceOf(InvalidPayloadError);
    }
  });

  it('rejects envelopes without a payload field', async () => {
    const body = JSON.stringify({ type: 'new_product' });

    await expect(
      parseWebhook({ rawBody: body, signature: hmacHex(body, TEST_SECRET), secret: TEST_SECRET }),
    ).rejects.toBeInstanceOf(InvalidPayloadError);
  });

  it('accepts an explicit null payload', async () => {
    const { body, signature } = signedEnvelope('mystery_event', null);

    const event = await parseWebhook({ rawBody: body, signature, secret: TEST_SECRET });

    expect(event.payload).toBeNull();
  });

  it('parses a known event with an empty payload object', async () => {
    const { body, signature } = signedEnvelope('new_product', {});

    const event = await parseWebhook({ rawBody: body, signature, secret: TEST_SECRET });

    expect(event.type).toBe('new_product');
    expect(event.payload).toEqual({});
    expect(isKnownWebhookEvent(event)).toBe(true);
  });

  it('handles a ~1 MB body through verify and parse', async () => {
    const items = Array.from({ length: 5000 }, (_, index) => ({
      sku: `SKU-${index}`,
      name: `Item ${index} with a reasonably long descriptive name`,
      quantity: index % 7,
    }));
    const { body, signature } = signedEnvelope('new_order', { items });

    expect(body.length).toBeGreaterThan(400_000);

    const event = await parseWebhook({ rawBody: body, signature, secret: TEST_SECRET });

    expect(event.type).toBe('new_order');
  });
});
