/**
 * Every webhook event type CartGenie can deliver, verbatim from the platform's
 * `StoreWebhookType` enum. The value arrives as the top-level `type` field of
 * the webhook envelope.
 */
export const WEBHOOK_EVENTS = [
  'new_order',
  'order_updated',
  'order_fulfillment_updated',
  'new_customer',
  'customer_updated',
  'new_subscription',
  'subscription_updated',
  'new_subscription_charge',
  'new_discount',
  'discount_updated',
  'new_category',
  'category_updated',
  'new_product',
  'product_updated',
  'new_abandoned_cart',
  'refund_issued',
  'inventory_updated',
] as const;

export type CartGenieWebhookEventType = (typeof WEBHOOK_EVENTS)[number];
