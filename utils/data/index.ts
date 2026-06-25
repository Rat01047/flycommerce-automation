/**
 * Re-export the new-user profile templates (§12d).
 * Runtime email + password are injected by the fixtures via utils/dataGenerator.ts.
 */
import newAdmin from './newAdmin.json';
import newVendor from './newVendor.json';
import newCustomer from './newCustomer.json';

export { newAdmin, newVendor, newCustomer };
