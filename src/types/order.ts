import type {
  Address,
  ItemAvailability,
  MaybeEmptyMap,
  MoneyHundredths,
  ShipmentOrEmpty,
} from './common';

export type OrderStatus =
  | 'pending'
  | 'unfulfilled'
  | 'partially_fulfilled'
  | 'fulfilled'
  | 'canceled';

export type OrderPaymentStatus =
  | 'unpaid'
  | 'paid'
  | 'refunded'
  | 'partially_refunded'
  | 'disputed'
  | 'dispute_lost'
  | 'dispute_won';

export type FulfillmentState = 'unfulfilled' | 'partial' | 'fulfilled';

export type WeightUnit = 'oz' | 'lbs' | 'g' | 'kg';

export interface OrderPayment {
  label: string | null;
  status: OrderPaymentStatus;
  method: string | null;
  transaction_id: string | null;
  /** Gateway-dependent keys spread from the billing payment info (e.g. `gateway_type`, `display`). */
  [key: string]: unknown;
}

export interface OrderItemOption {
  name: string;
  value: string;
  slug?: string;
  value_slug?: string;
}

export interface OrderItemDownload {
  name: string;
  url: string;
}

export interface OrderItemBundleComponent {
  live_product_variant_id: number;
  /** Total units for the line: per-bundle quantity × line quantity, pre-multiplied — do not multiply again. */
  quantity: number;
  name: string;
  /** Empty string when the component has no SKU. */
  sku: string;
  option_values: unknown[];
  image_url: string | null;
  fulfilled_quantity: number;
  remaining_quantity: number;
}

export interface OrderItem {
  sku: string | null;
  quantity: number;
  price: MoneyHundredths;
  name: string;
  slug: string;
  url: string;
  image_url: string | null;
  subtotal: MoneyHundredths;
  options: OrderItemOption[];
  weight: number | null;
  weight_unit: WeightUnit;
  height: number | null;
  width: number | null;
  length: number | null;
  downloads: OrderItemDownload[];
  has_subscription: boolean;
  /** Always present; the value is `"available"` unless the store uses the pre-orders feature. */
  availability: ItemAvailability;
  /** Always present; non-null only for pre-order items. */
  estimated_shipping_date: string | null;
  /** `[]` for non-bundle lines; fulfilled/remaining values stay 0 unless the store uses bundle partial fulfillment. */
  bundle_components: OrderItemBundleComponent[];
  fulfilled_quantity: number;
  remaining_fulfillment_quantity: number;
  /** Switch on this machine state, never on the human `fulfillment_status` string. */
  fulfillment_state: FulfillmentState;
  fulfillment_status: string;
  formatted_price: string;
  shippable: boolean;
  hs_code: string | null;
  country_of_origin: string | null;
  formatted_options: string;
  personalization_fields: MaybeEmptyMap<string>;
}

export interface OrderFulfillmentItemComponent {
  live_product_variant_id: number;
  name: string;
  quantity: number;
}

export interface OrderFulfillmentItem {
  order_item_id: number;
  name: string;
  quantity: number;
  /** Present only on bundle parent lines. */
  components?: OrderFulfillmentItemComponent[];
}

export interface OrderFulfillment {
  id: number;
  provider: string | null;
  tracking_number: string | null;
  tracking_url: string | null;
  fulfilled_at: string | null;
  items: OrderFulfillmentItem[];
}

export interface OrderRefund {
  status: string;
  comment: string | null;
  amount: MoneyHundredths;
  quantity: number;
  updated_at: string;
}

export interface OrderDiscount {
  code: string | null;
  type: string;
  value: number | string;
  discounted_amount: number | string;
}

export interface OrderDetails {
  custom_fields: MaybeEmptyMap<unknown>;
  checkout_type: string;
}

/**
 * Payload for `new_order`, `order_updated`, and `order_fulfillment_updated`.
 * `new_order` fires when the order is placed, not when it is paid — offline
 * payment methods emit it with `payment.status` still `"unpaid"`.
 */
export interface OrderPayload {
  /** Human order number (also used to address the order in the public API), not a database id. */
  order_id: string;
  name: string | null;
  guid: string;
  status: OrderStatus;
  currency_code: string;
  coupon_code: string | null;
  customer_email: string | null;
  customer_name: string | null;
  /** The checkout choice recorded for this order, when available. */
  accepts_email_marketing?: boolean;
  /** `[]` when the order has no shipment; tracking fields are null once fulfillments exist. */
  shipment: ShipmentOrEmpty;
  fulfillments: OrderFulfillment[];
  billing: Address | null;
  payment: OrderPayment;
  details: OrderDetails;
  items: OrderItem[];
  /** Deprecated duplicate of `items`, kept for backward compatibility with existing integrations. */
  products: OrderItem[];
  subtotal: MoneyHundredths;
  formatted_subtotal: string;
  total: MoneyHundredths;
  formatted_total: string;
  discount_total: MoneyHundredths;
  formatted_discount_total: string;
  shipping_total: MoneyHundredths;
  formatted_shipping_total: string;
  shipping_method_label: string | null;
  tax_total: MoneyHundredths;
  formatted_tax_total: string;
  created_at: string;
  placed_at: string | null;
  fulfilled_at: string | null;
  disputed_at: string | null;
  /** `{}` unless `payment.status` is `refunded` or `partially_refunded`, then an array of refunds. */
  refunds: OrderRefund[] | Record<string, never>;
  discounts: OrderDiscount[];
}

export interface RefundIssuedPayload extends OrderPayload {
  /** Formatted money string in the store's locale, e.g. `"$100.00"`. */
  refund_amount: string;
}
