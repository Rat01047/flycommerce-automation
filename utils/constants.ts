/**
 * Shared constants — routes, timeouts, roles, toast text. No magic strings in specs.
 */

export const Routes = {
  login: '/login',
  adminLogin: '/admin/login',
  vendorLogin: '/vendor/login',
  customerAccount: '/customers/account',
  shop: '/shop',
  storeList: '/store-list',
  cloudStores: '/cloud/stores',
} as const;

export const Timeouts = {
  short: 10_000,
  medium: 30_000,
  long: 60_000,
  provisioning: 180_000, // marketplace creation ("Hold tight…") is slow (§14)
} as const;

export const Roles = {
  Admin: 'admin',
  Vendor: 'vendor',
  Customer: 'customer',
  Flycommerce: 'flycommerce',
} as const;

export type Role = (typeof Roles)[keyof typeof Roles];

export const Toast = {
  brandCreated: 'Brand created successfully.',
  brandDeleted: 'Brand deleted successfully.',
  categoryCreated: 'Category created successfully.',
  collectionCreated: 'Collection created successfully.',
} as const;
