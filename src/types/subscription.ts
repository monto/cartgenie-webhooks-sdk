import type { ShipmentOrEmpty } from './common';

export type SubscriptionStatus =
  | 'pending'
  | 'trialing'
  | 'failed'
  | 'paused'
  | 'active'
  | 'canceled';

/**
 * Payload for `new_subscription`, `subscription_updated`, and
 * `new_subscription_charge`. Carries no subscription database id — key off
 * `order_id` + `name`.
 */
export interface SubscriptionPayload {
  name: string;
  /** Human order number of the originating order, not a database id. */
  order_id: string;
  created_at: string;
  current_period_start_at: string | null;
  current_period_end_at: string | null;
  status: SubscriptionStatus;
  is_paused: boolean;
  /** Billing interval label, e.g. `"Every 3 Months"`. */
  formatted_interval: string;
  interval_readable: string;
  customer_name: string;
  customer_email: string;
  /** First order shipment only; `[]` when there is none. */
  shipment: ShipmentOrEmpty;
  hs_code: string | null;
  country_of_origin: string | null;
  formatted_subtotal: string;
}
