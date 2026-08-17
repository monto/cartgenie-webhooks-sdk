/**
 * Integer money value in hundredths of the major currency unit:
 * `114000` renders as `$1,140.00`. This is the CartGenie platform convention
 * for all integer money fields; human-readable `formatted_*` strings (in the
 * store's locale, possibly containing non-breaking spaces) always ride along.
 */
export type MoneyHundredths = number;

/**
 * PHP serializes empty associative arrays as `[]` and populated ones as
 * objects, so map-like payload fields arrive as either shape.
 */
export type MaybeEmptyMap<V> = Record<string, V> | readonly never[];

export interface Address {
  name: string | null;
  email: string | null;
  phone: string | null;
  /** Lowercase ISO-2 country id when set, e.g. `"us"`. */
  country: string | null;
  /** Flow-dependent: may be a bare region code (`"CA"`) or a machine id (`"us-ca"`). */
  state: string | null;
  /** Stable machine id, e.g. `"us-ca"` — prefer this over `state`. */
  region: string | null;
  region_name: string | null;
  city: string | null;
  address_line_one: string | null;
  address_line_two: string | null;
  postal_code: string | null;
  validation_result: unknown;
}

export interface Shipment {
  tracking_url: string | null;
  tracking_number: string | null;
  provider: string | null;
  address: Address | null;
}

/** `shipment` serializes as `[]` (PHP empty array) when there is no shipment row, e.g. digital-only orders. */
export type ShipmentOrEmpty = Shipment | readonly never[];

export type ItemAvailability = 'available' | 'pre_order';
