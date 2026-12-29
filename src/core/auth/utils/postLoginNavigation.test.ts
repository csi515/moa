import assert from 'node:assert/strict';
import {
  readLoginReturnPath,
  resolvePostLoginPath,
} from './postLoginNavigation';

function params(query: string) {
  return new URLSearchParams(query);
}

assert.equal(readLoginReturnPath(params('returnUrl=%2Finvite%2Fstaff%2Fabc')), '/invite/staff/abc');
assert.equal(readLoginReturnPath(params('to=%2Fadmin%2Ftenants')), '/admin/tenants');
assert.equal(readLoginReturnPath(params('to=https://evil.example')), null);
assert.equal(readLoginReturnPath(params('to=//evil.example')), null);
assert.equal(readLoginReturnPath(params('')), null);

assert.equal(
  resolvePostLoginPath({
    returnPath: '/admin/tenants',
    redirectTo: '/',
  }),
  '/admin/tenants'
);
assert.equal(
  resolvePostLoginPath({
    returnPath: null,
    redirectTo: '/',
  }),
  '/onboarding/org'
);
assert.equal(
  resolvePostLoginPath({
    returnPath: null,
    redirectTo: '/workspace/approvals',
  }),
  '/workspace/approvals'
);

console.log('postLoginNavigation.test.ts: ok');
