import { test as base } from '@playwright/test';
import { newAdmin, newVendor, newCustomer } from '../utils/data';
import { uniqueEmail, generateValidPassword } from '../utils/dataGenerator';
import { loadPermaUsers, PermaUsersFile } from '../utils/permaUserStore';

/**
 * Custom fixtures (§11). Role-authed pages come from the project `storageState`
 * (config-level), so a spec in any `admin-*` folder is already an admin. These two
 * fixtures add the data specs need:
 *   - `newUsers`   — runtime-unique payloads for registration/CRUD (Tier-2).
 *   - `permaUsers` — the PreSetup-captured Perma identity snapshot.
 */
const buildNewUser = <T extends Record<string, unknown>>(template: T) => ({
  ...template,
  email: uniqueEmail(),
  password: generateValidPassword(),
});

const buildAll = () => ({
  admin: buildNewUser(newAdmin),
  vendor: buildNewUser(newVendor),
  customer: buildNewUser(newCustomer),
});

type Fixtures = {
  newUsers: ReturnType<typeof buildAll>;
  permaUsers: PermaUsersFile;
};

export const test = base.extend<Fixtures>({
  newUsers: async ({}, use) => {
    await use(buildAll());
  },
  permaUsers: async ({}, use) => {
    await use(loadPermaUsers());
  },
});

export { expect } from '@playwright/test';
