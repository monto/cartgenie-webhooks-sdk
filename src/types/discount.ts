/** Human label, not a machine enum value. */
export type DiscountTarget = 'All' | 'Products' | 'Product Variants' | 'Categories' | 'Shipping';

/** Human label, not a machine enum value. */
export type DiscountType = 'Percentage' | 'Flat' | 'Free' | 'Shipping';

export type DiscountActivationType = 'automatic' | 'manual';

/** Payload for `new_discount` and `discount_updated`. Carries no database id. */
export interface DiscountPayload {
  name: string;
  notes: string | null;
  times_used: number;
  disabled_at: string | null;
  discount_target: DiscountTarget;
  discount_type: DiscountType;
  formatted_discount_value: string;
  starts_at: string | null;
  ends_at: string | null;
  max_uses: number | null;
  max_uses_per_customer: number | null;
  /** Empty string when the discount has no minimum. */
  formatted_min_value: string;
  formatted_max_value: string;
  min_quantity: number | null;
  created_at: string;
  /** `null` when `activation_type` is `"automatic"`, otherwise the first coupon code. */
  code: string | null;
  activation_type: DiscountActivationType;
  coupon_name: string | null;
}
