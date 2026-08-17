import type { MoneyHundredths } from './common';

/** Human label from the platform's product status enum, not a machine value. */
export type ProductStatus =
  | 'Draft'
  | 'Published'
  | 'Scheduled'
  | 'Archived'
  | 'Sync Error'
  | 'Queued'
  | 'Imported'
  | 'Deleted';

/** Human label; same set as {@link ProductStatus} except `'Deleted'`, which only products use. */
export type CategoryStatus =
  | 'Draft'
  | 'Published'
  | 'Scheduled'
  | 'Archived'
  | 'Sync Error'
  | 'Queued'
  | 'Imported';

/** Payload for `new_category` and `category_updated`. Carries no database id or URL. */
export interface CategoryPayload {
  name: string;
  slug: string;
  status: CategoryStatus;
  published_at: string | null;
  created_at: string;
  updated_at: string | null;
  description: string | null;
  meta_description: string | null;
}

/**
 * Payload for `new_product` and `product_updated`. Does not include variants;
 * per-variant stock changes arrive as `inventory_updated`.
 */
export interface ProductPayload {
  id: number;
  name: string;
  slug: string;
  status: ProductStatus;
  /** Default variant price. */
  price: MoneyHundredths;
  hs_code: string | null;
  country_of_origin: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string | null;
  url: string;
}
