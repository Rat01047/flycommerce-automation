import { config as dotenvConfig } from 'dotenv';

dotenvConfig();

/**
 * Urls — per-role marketplace URLs read VERBATIM from `.env` (no base+slug derivation).
 *
 * FlyCommerce admin/vendor/customer URLs changed and no longer follow a clean
 * single-base + fixed-slug pattern, so each role URL is supplied directly (§3/§12a).
 * The Cloud app (`FLYCOMMERCE_URL`) is separate and only needed for the bootstrap path.
 */
export const Urls = {
  adminUrl: process.env.ADMIN_URL ?? '', // React admin dashboard
  vendorUrl: process.env.VENDOR_URL ?? '', // React vendor dashboard
  customerUrl: process.env.CUSTOMER_URL ?? '', // WordPress storefront (customer + guest)
  storeUrl: process.env.CUSTOMER_URL ?? '', // alias — storefront root
  cloudUrl: process.env.FLYCOMMERCE_URL ?? 'https://app.flycommerce.com', // provisioning app (bootstrap only)
} as const;
