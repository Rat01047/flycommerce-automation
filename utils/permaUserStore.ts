import * as fs from 'fs';
import * as path from 'path';

/**
 * Read/write the single nested `utils/data/permaUsers.json` (§12e).
 *
 * Written once per run by `_preSetup.setup.ts` (one role at a time, no write race);
 * read by CRUD/journey specs via the `permaUsers` fixture. Git-ignored — captured live.
 */
export type PermaRole = 'admin' | 'vendor' | 'customer' | 'flycommerce';

export type PermaUser = Record<string, unknown>;
export type PermaUsersFile = Partial<Record<PermaRole, PermaUser>>;

const FILE = path.join(__dirname, 'data', 'permaUsers.json');

/** Merge one role's captured data into the single nested JSON (called by PreSetup). */
export const savePermaUser = (role: PermaRole, data: PermaUser): void => {
  const current: PermaUsersFile = fs.existsSync(FILE)
    ? (JSON.parse(fs.readFileSync(FILE, 'utf-8')) as PermaUsersFile)
    : {};
  current[role] = { ...(current[role] ?? {}), ...data };
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(current, null, 2));
};

/** Load all captured Perma users; returns `{}` if PreSetup has not run yet. */
export const loadPermaUsers = (): PermaUsersFile =>
  fs.existsSync(FILE) ? (JSON.parse(fs.readFileSync(FILE, 'utf-8')) as PermaUsersFile) : {};

export const getPermaUser = (role: PermaRole): PermaUser | undefined => loadPermaUsers()[role];
