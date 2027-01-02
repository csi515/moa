import assert from 'node:assert/strict';
import { FEE_PAYMENT_STATE_META, resolveFeePaymentState } from './feePaymentState';

assert.equal(resolveFeePaymentState({ ledgerPaid: true, feePaidManual: false }), 'ledger_paid');
assert.equal(resolveFeePaymentState({ ledgerPaid: true, feePaidManual: true }), 'ledger_paid');
assert.equal(resolveFeePaymentState({ ledgerPaid: false, feePaidManual: true }), 'manual_paid');
assert.equal(resolveFeePaymentState({ ledgerPaid: false, feePaidManual: false }), 'unpaid');

assert.equal(FEE_PAYMENT_STATE_META.ledger_paid.label, '원장 확인');
assert.equal(FEE_PAYMENT_STATE_META.manual_paid.label, '수동 확인');
assert.equal(FEE_PAYMENT_STATE_META.unpaid.label, '미납');

console.log('feePaymentState.test.ts: ok');
