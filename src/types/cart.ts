import type { Address, ItemAvailability } from './common';

export interface CartItemOption {
  name: string;
  value: string;
  slug?: string;
  value_slug?: string;
}

export interface CartItem {
  name: string;
  slug: string;
  url: string;
  quantity: number;
  image_url: string | null;
  formatted_price: string;
  formatted_subtotal: string;
  /**
   * List of option rows — unlike `inventory_updated`, which flattens options
   * to a string map. May include a synthetic `"Renews at"` row for
   * subscription items with a different renewal price.
   */
  options: CartItemOption[];
  /**
   * List of one-key objects (`[{"field-slug": "value"}]`) — unlike order
   * items, where personalization fields arrive as a flat map.
   */
  personalization_fields: ReadonlyArray<Record<string, string>>;
  hs_code: string | null;
  country_of_origin: string | null;
  /** Always present; the value is `"available"` unless the store uses the pre-orders feature. */
  availability: ItemAvailability;
  estimated_shipping_date: string | null;
}

/**
 * Payload for `new_abandoned_cart`. Money arrives as formatted strings only —
 * there are no integer money fields on the cart payload.
 */
export interface AbandonedCartPayload {
  guid: string;
  email: string | null;
  created_at: string;
  items: CartItem[];
  formatted_subtotal: string;
  currency_code: string;
  has_shipping: boolean;
  shipping_method: { id: number; label: string } | null;
  taxes_included_in_prices: boolean;
  formatted_shipping_total: string;
  formatted_total: string;
  formatted_discount_total: string;
  formatted_tax_total: string;
  coupon_code: string | null;
  billing_address: Address | null;
  shipping_address: Address | null;
  meta: Record<string, unknown> | null;
}
