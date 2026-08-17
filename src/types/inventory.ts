import type { MaybeEmptyMap, MoneyHundredths } from './common';

export interface InventoryBundleComponent {
  live_product_variant_id: number;
  /** Per-bundle component quantity (not multiplied by any order line). */
  quantity: number;
  name: string;
  /** Empty string when the component has no SKU. */
  sku: string;
  option_values: unknown[];
  image_url: string | null;
}

/**
 * Payload for `inventory_updated`, describing one live product variant after a
 * stock change. Carries no variant database id — key off `sku`. A single
 * physical stock change can fan out into several deliveries when the variant
 * is a component of bundles.
 */
export interface InventoryPayload {
  product_name: string;
  url: string;
  shippable: boolean;
  hs_code: string | null;
  country_of_origin: string | null;
  formatted_price: string;
  formatted_compare_at_price: string | null;
  image_url: string | null;
  stock: number;
  reserved_stock: number;
  sku: string | null;
  /** Flat option map (`{"Size": "Small"}`) — unlike order/cart items, which use option-row lists. `[]` for option-less variants. */
  options: MaybeEmptyMap<string>;
  /** Empty for non-bundle variants. */
  bundle_components: InventoryBundleComponent[];
  /** Present only for subscription variants whose renewal price differs from the initial price. */
  renewal_price?: MoneyHundredths;
  formatted_renewal_price?: string;
  /** Stock before the change. Absent on test deliveries (dashboard / API "send test"). */
  previous_stock?: number;
}
