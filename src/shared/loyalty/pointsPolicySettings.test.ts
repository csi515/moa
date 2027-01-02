import assert from 'node:assert/strict';
import {
  computeRewardPoints,
  normalizePointsPolicySettings,
  readPointsPolicySettings,
  validatePointsPolicySettings,
} from './pointsPolicySettings';

assert.equal(computeRewardPoints(55000, 10), 5500);
assert.equal(computeRewardPoints(10000, 1), 100);
assert.equal(computeRewardPoints(9999, 1), 99);
assert.equal(computeRewardPoints(0, 5), 0);

assert.equal(validatePointsPolicySettings({ earnRatePercent: 5 }), null);
assert.ok(validatePointsPolicySettings({ earnRatePercent: -1 }));
assert.ok(validatePointsPolicySettings({ earnRatePercent: 101 }));
assert.ok(validatePointsPolicySettings({ earnRatePercent: 1.25 }));

const normalized = normalizePointsPolicySettings({
  enabled: false,
  earnEnabled: true,
  earnRatePercent: 2.34,
});
assert.equal(normalized.earnEnabled, false);
assert.equal(normalized.earnRatePercent, 2.3);

const parsed = readPointsPolicySettings({
  features: { points: { enabled: true, earnEnabled: true, earnRatePercent: 5 } },
});
assert.equal(parsed.enabled, true);
assert.equal(parsed.earnRatePercent, 5);

console.log('pointsPolicySettings.test.ts: ok');
