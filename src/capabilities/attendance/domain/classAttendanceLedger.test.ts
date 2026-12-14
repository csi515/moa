import assert from 'node:assert/strict';
import { CLASS_ATTENDANCE_LEDGER } from './classAttendanceLedger';

assert.equal(CLASS_ATTENDANCE_LEDGER.model, 'attendance');
assert.equal(CLASS_ATTENDANCE_LEDGER.owns, 'class_attendance_state');
assert.ok(CLASS_ATTENDANCE_LEDGER.doesNotOwn.includes('pin_check_in_state'));

console.log('classAttendanceLedger.test.ts: ok');
