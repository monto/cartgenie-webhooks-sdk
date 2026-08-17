import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import {
  CartGenieWebhooks,
  WEBHOOK_EVENTS,
  isKnownWebhookEvent,
  parseWebhook,
  verifySignature,
  type KnownWebhookEvent,
} from '../src/index';

interface ManifestFixture {
  event: string;
  file: string;
  signature: string;
  body_sha256: string;
  body_base64: string;
}

interface Manifest {
  signature_header: string;
  secret: string;
  fixtures: ManifestFixture[];
}

const manifest: Manifest = JSON.parse(
  await readFile(new URL('./fixtures/manifest.json', import.meta.url), 'utf8'),
);

async function fixtureBytes(fixture: ManifestFixture): Promise<Uint8Array> {
  const bytes = await readFile(new URL(`./fixtures/${fixture.file}`, import.meta.url));

  return new Uint8Array(bytes);
}

describe('CartFlow compatibility fixtures', () => {
  it('covers every webhook event type exactly once', () => {
    expect(manifest.signature_header).toBe('Signature');
    expect(manifest.fixtures.map((fixture) => fixture.event).sort()).toEqual(
      [...WEBHOOK_EVENTS].sort(),
    );
  });

  it.each(manifest.fixtures.map((fixture) => [fixture.event, fixture] as const))(
    'verifies and parses the PHP-generated %s delivery byte-for-byte',
    async (_event, fixture) => {
      const bytes = await fixtureBytes(fixture);

      // Guard against fixtures being reformatted after generation.
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(fixture.body_sha256);
      expect(new Uint8Array(Buffer.from(fixture.body_base64, 'base64'))).toEqual(bytes);

      await expect(
        verifySignature({ rawBody: bytes, signature: fixture.signature, secret: manifest.secret }),
      ).resolves.toBe(true);

      const tampered = new Uint8Array(bytes);
      tampered[bytes.length - 3] = tampered[bytes.length - 3] === 0x31 ? 0x32 : 0x31;

      await expect(
        verifySignature({
          rawBody: tampered,
          signature: fixture.signature,
          secret: manifest.secret,
        }),
      ).resolves.toBe(false);

      const event = await parseWebhook({
        rawBody: bytes,
        signature: fixture.signature,
        secret: manifest.secret,
      });

      expect(event.type).toBe(fixture.event);
      expect(isKnownWebhookEvent(event)).toBe(true);
    },
  );

  it('dispatches all seventeen fixtures through the client as known events', async () => {
    const cg = new CartGenieWebhooks({ secret: manifest.secret });
    const known: string[] = [];
    const unknown: string[] = [];

    cg.onAny((event) => {
      known.push(event.type);
    });
    cg.onUnknown((event) => {
      unknown.push(event.type);
    });

    for (const fixture of manifest.fixtures) {
      await cg.handle({ rawBody: await fixtureBytes(fixture), signature: fixture.signature });
    }

    expect(known.sort()).toEqual([...WEBHOOK_EVENTS].sort());
    expect(unknown).toEqual([]);
  });

  it('exposes typed fields on representative fixtures', async () => {
    const cg = new CartGenieWebhooks({ secret: manifest.secret });
    const events = new Map<string, KnownWebhookEvent>();

    cg.onAny((event) => {
      if (isKnownWebhookEvent(event)) {
        events.set(event.type, event);
      }
    });

    for (const fixture of manifest.fixtures) {
      await cg.handle({ rawBody: await fixtureBytes(fixture), signature: fixture.signature });
    }

    for (const event of events.values()) {
      switch (event.type) {
        case 'new_order': {
          expect(event.payload.order_id).toBe('12345');
          expect(event.payload.guid).toBe('S1FME23OJJE4PWLK5');
          expect(event.payload.payment.status).toBe('paid');
          expect(event.payload.items).toHaveLength(2);
          expect(event.payload.items[0]?.fulfillment_state).toBe('unfulfilled');
          expect(event.payload.subtotal).toBe(114000);
          expect(event.payload.products).toHaveLength(2);
          break;
        }
        case 'order_fulfillment_updated': {
          const fulfillment = event.payload.fulfillments[0];
          expect(fulfillment?.provider).toBe('USPS');
          expect(fulfillment?.tracking_number).toBe('12345678');
          expect(fulfillment?.items[0]?.order_item_id).toBe(1);
          expect(fulfillment?.items[0]?.quantity).toBe(1);
          break;
        }
        case 'refund_issued': {
          expect(event.payload.refund_amount).toBe('$100.00');
          expect(event.payload.formatted_total).toBe('$1,312.25');
          expect(event.payload.refunds).toEqual({});
          break;
        }
        case 'new_customer': {
          expect(event.payload.customer_email).toBe('john@user.com');
          expect(event.payload.billing_address?.country).toBe('us');
          expect(event.payload.billing_address?.region).toBe('us-ca');
          break;
        }
        case 'new_subscription': {
          expect(event.payload.status).toBe('active');
          expect(event.payload.interval_readable).toBe('Every 1 month');
          break;
        }
        case 'new_discount': {
          expect(event.payload.discount_type).toBe('Percentage');
          expect(event.payload.discount_target).toBe('All');
          expect(event.payload.activation_type).toBe('manual');
          break;
        }
        case 'new_category': {
          expect(event.payload.status).toBe('Published');
          expect(event.payload.slug).toBe('mugs');
          break;
        }
        case 'new_product': {
          expect(event.payload.id).toBe(1234);
          expect(event.payload.price).toBe(2500);
          break;
        }
        case 'new_abandoned_cart': {
          expect(event.payload.guid).toBe('LKJD2345KKMWN36OPS');
          expect(event.payload.items[0]?.quantity).toBe(3);
          break;
        }
        case 'inventory_updated': {
          expect(event.payload.stock).toBe(100);
          expect(event.payload.options).toEqual({
            Flavor: 'Lemon',
            Size: 'Small',
            Shape: 'Square',
          });
          break;
        }
        default:
          break;
      }
    }
  });
});
