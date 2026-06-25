import { config as dotenvConfig } from 'dotenv';

dotenvConfig();

/**
 * Typed readers for login credentials from `.env` (§12b).
 *   - Perma users: the marketplace Admin + admin-provisioned journey Vendor/Customer.
 *   - FlyCommerce: the Cloud-app account that provisions marketplaces (bootstrap path only).
 */
export type Credentials = { email: string; password: string };

export const PermaAdmin: Credentials = {
  email: process.env.PERMA_ADMIN_EMAIL ?? '',
  password: process.env.PERMA_ADMIN_PASSWORD ?? '',
};

export const PermaVendor: Credentials = {
  email: process.env.PERMA_VENDOR_EMAIL ?? '',
  password: process.env.PERMA_VENDOR_PASSWORD ?? '',
};

export const PermaCustomer: Credentials = {
  email: process.env.PERMA_CUSTOMER_EMAIL ?? '',
  password: process.env.PERMA_CUSTOMER_PASSWORD ?? '',
};

export const FlycommerceApp: Credentials = {
  email: process.env.FLYCOMMERCE_EMAIL ?? '',
  password: process.env.FLYCOMMERCE_PASSWORD ?? '',
};
