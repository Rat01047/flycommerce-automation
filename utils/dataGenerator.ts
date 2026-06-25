import { faker } from '@faker-js/faker';

/**
 * Tier-2 special credentials — generated so reruns/shards never collide (§12c).
 * Pairs with the Tier-1 fixed fixtures in utils/seedData.ts.
 */

/** A valid password: ≥1 upper, lower, digit, special; length 12. */
export const generateValidPassword = (): string => {
  const upper = faker.string.alpha({ length: 3, casing: 'upper' });
  const lower = faker.string.alpha({ length: 4, casing: 'lower' });
  const digits = faker.string.numeric(3);
  const special = faker.helpers.arrayElement(['!', '@', '#', '$', '%', '&', '*']);
  return faker.helpers.shuffle([...upper, ...lower, ...digits, special]).join('');
};

/**
 * A unique, temp-mail-addressable email. Uses the `@flywp.pro` domain so the
 * temp-mail gateway can receive the verification email (§6).
 */
export const uniqueEmail = (tag = 'qa'): string =>
  `flycommerce.${tag}.${Date.now()}.${faker.string.alphanumeric(5).toLowerCase()}@flywp.pro`;

/** A unique entity name for CRUD specs, e.g. 'qa-product-a1b2c3'. */
export const uniqueName = (kind: string): string => `qa-${kind}-${faker.string.alphanumeric(6).toLowerCase()}`;
