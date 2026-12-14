import assert from 'node:assert/strict';
import {
  resolveAttendanceEnabledForBackfill,
  resolveAttendanceFeatureEnabled,
  withAttendanceModuleEnabled,
} from './attendanceFeatureFlag';
import type { AcademySettings } from '@/core/organizations/settingsTypes';

assert.equal(resolveAttendanceFeatureEnabled(true, false), true);
assert.equal(resolveAttendanceFeatureEnabled(false, true), false);
assert.equal(resolveAttendanceFeatureEnabled(undefined, true), true);

const base = { name: '테스트' } as AcademySettings;
const enabled = withAttendanceModuleEnabled(base, true);
assert.equal(enabled.features?.attendance?.enabled, true);

const backfill = resolveAttendanceEnabledForBackfill({
  settings: base,
  hasPinOrSessionData: true,
});
assert.equal(backfill.changed, true);
assert.equal(backfill.enabled, true);

const alreadySet = resolveAttendanceEnabledForBackfill({
  settings: enabled,
  hasPinOrSessionData: false,
});
assert.equal(alreadySet.changed, false);
assert.equal(alreadySet.enabled, true);

console.log('attendanceFeatureFlag.test.ts: ok');
