import { describe, expectTypeOf, it } from 'vitest';
import {
  CartGenieWebhooks,
  isKnownWebhookEvent,
  type CartGenieWebhookEventType,
  type CartItem,
  type EventPayloadMap,
  type InventoryPayload,
  type KnownWebhookEvent,
  type MaybeEmptyMap,
  type OrderPayload,
  type OrderRefund,
  type RefundIssuedPayload,
  type Shipment,
  type UnknownWebhookEvent,
  type WebhookEvent,
} from '../src/index';

describe('type-level contracts', () => {
  it('maps every event type to a payload and nothing else', () => {
    expectTypeOf<keyof EventPayloadMap>().toEqualTypeOf<CartGenieWebhookEventType>();
    expectTypeOf<KnownWebhookEvent['type']>().toEqualTypeOf<CartGenieWebhookEventType>();
  });

  it('narrows handler payloads per event', () => {
    const cg = new CartGenieWebhooks({ secret: 'secret' });

    cg.on('new_order', (event) => {
      expectTypeOf(event.type).toEqualTypeOf<'new_order'>();
      expectTypeOf(event.payload).toEqualTypeOf<OrderPayload>();
      expectTypeOf(event.payload.accepts_email_marketing).toEqualTypeOf<boolean | undefined>();
    });

    cg.on('refund_issued', (event) => {
      expectTypeOf(event.payload).toEqualTypeOf<RefundIssuedPayload>();
      expectTypeOf(event.payload.refund_amount).toEqualTypeOf<string>();
    });

    cg.on('inventory_updated', (event) => {
      expectTypeOf(event.payload).toEqualTypeOf<InventoryPayload>();
      expectTypeOf(event.payload.previous_stock).toEqualTypeOf<number | undefined>();
    });
  });

  it('narrows the wide union through isKnownWebhookEvent', () => {
    const event = { type: 'new_order', payload: {} } as WebhookEvent;

    if (isKnownWebhookEvent(event)) {
      expectTypeOf(event).toEqualTypeOf<KnownWebhookEvent>();

      if (event.type === 'new_abandoned_cart') {
        expectTypeOf(event.payload.guid).toEqualTypeOf<string>();
      }
    } else {
      expectTypeOf(event).toEqualTypeOf<UnknownWebhookEvent>();
      expectTypeOf(event.payload).toEqualTypeOf<unknown>();
    }
  });

  it('keeps unknown handlers untyped and known handlers typed', () => {
    const cg = new CartGenieWebhooks({ secret: 'secret' });

    cg.onAny((event) => {
      expectTypeOf(event).toEqualTypeOf<WebhookEvent>();
    });

    cg.onUnknown((event) => {
      expectTypeOf(event).toEqualTypeOf<UnknownWebhookEvent>();
    });
  });

  it('encodes the PHP empty-array dualities', () => {
    expectTypeOf<OrderPayload['shipment']>().toEqualTypeOf<Shipment | readonly never[]>();
    expectTypeOf<OrderPayload['refunds']>().toEqualTypeOf<OrderRefund[] | Record<string, never>>();
    expectTypeOf<InventoryPayload['options']>().toEqualTypeOf<MaybeEmptyMap<string>>();
    expectTypeOf<CartItem['personalization_fields']>().toEqualTypeOf<
      ReadonlyArray<Record<string, string>>
    >();

    // Both faces of MaybeEmptyMap are assignable.
    expectTypeOf<readonly never[]>().toMatchTypeOf<MaybeEmptyMap<string>>();
    expectTypeOf<Record<string, string>>().toMatchTypeOf<MaybeEmptyMap<string>>();
  });
});
