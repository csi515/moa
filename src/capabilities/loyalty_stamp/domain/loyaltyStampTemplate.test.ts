import assert from 'node:assert/strict';
import { resolveLoyaltyStampTemplate } from './loyaltyStampTemplate';

const tpl = resolveLoyaltyStampTemplate('unknown_industry_for_test');
assert.equal(typeof tpl, 'string');

console.log('loyaltyStampTemplate.test.ts: ok');
