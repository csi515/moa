import assert from 'node:assert/strict';
import {
  consumeRequestedSettingsSegment,
  requestSettingsSegment,
} from './SettingsSubpageShell';

// 1. 초기 상태에서 소비 시 null 반환
assert.equal(consumeRequestedSettingsSegment(), null);

// 2. 세그먼트 예약 후 1회 소비 시 해당 세그먼트 반환, 재소비 시 null 초기화
requestSettingsSegment('lessons');
assert.equal(consumeRequestedSettingsSegment(), 'lessons');
assert.equal(consumeRequestedSettingsSegment(), null);

// 3. 권한·정책 세그먼트도 동일하게 1회 소비 후 초기화
requestSettingsSegment('policies');
assert.equal(consumeRequestedSettingsSegment(), 'policies');
assert.equal(consumeRequestedSettingsSegment(), null);

console.log('settingsSubpageNavigation.test.ts: ok');
