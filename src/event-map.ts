import { WEBHOOK_EVENTS, type CartGenieWebhookEventType } from './events';
import type {
  AbandonedCartPayload,
  CategoryPayload,
  CustomerPayload,
  DiscountPayload,
  InventoryPayload,
  OrderPayload,
  ProductPayload,
  RefundIssuedPayload,
  SubscriptionPayload,
} from './types/index';

export interface EventPayloadMap {
  new_order: OrderPayload;
  order_updated: OrderPayload;
  order_fulfillment_updated: OrderPayload;
  new_customer: CustomerPayload;
  customer_updated: CustomerPayload;
  new_subscription: SubscriptionPayload;
  subscription_updated: SubscriptionPayload;
  new_subscription_charge: SubscriptionPayload;
  new_discount: DiscountPayload;
  discount_updated: DiscountPayload;
  new_category: CategoryPayload;
  category_updated: CategoryPayload;
  new_product: ProductPayload;
  product_updated: ProductPayload;
  new_abandoned_cart: AbandonedCartPayload;
  refund_issued: RefundIssuedPayload;
  inventory_updated: InventoryPayload;
}

/** A webhook whose `type` is one of the event types this SDK version knows. */
export type KnownWebhookEvent = {
  [K in CartGenieWebhookEventType]: { type: K; payload: EventPayloadMap[K] };
}[CartGenieWebhookEventType];

/**
 * A webhook whose `type` this SDK version does not know. CartGenie adds event
 * types over time; unknown events parse successfully instead of throwing so
 * older SDK versions keep working.
 */
export interface UnknownWebhookEvent {
  type: string;
  payload: unknown;
}

export type WebhookEvent = KnownWebhookEvent | UnknownWebhookEvent;

const KNOWN_EVENT_TYPES: ReadonlySet<string> = new Set(WEBHOOK_EVENTS);

export function isKnownWebhookEvent(event: WebhookEvent): event is KnownWebhookEvent {
  return KNOWN_EVENT_TYPES.has(event.type);
}
