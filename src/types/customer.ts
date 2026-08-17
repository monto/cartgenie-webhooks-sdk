import type { Address } from './common';

/** Payload for `new_customer` and `customer_updated`. Carries no database id. */
export interface CustomerPayload {
  customer_name: string | null;
  customer_email: string;
  billing_address: Address | null;
  shipping_address: Address | null;
  created_at: string;
  updated_at: string;
}
