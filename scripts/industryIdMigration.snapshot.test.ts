/**
 * 업종 id 비교 → 매니페스트 필드 이전 회귀 테스트(LoyaltyStampView).
 * 실행: npm run test:industry-id-migration
 */
import assert from 'node:assert/strict';
import { installIndustryPlugins } from '@/core/industry/pluginHost';
import { INDUSTRY_DEFINITIONS } from '@/core/industry/definitions';
import type { IndustryPluginManifest } from '@/core/industry/pluginTypes';
import { resolveLoyaltyStampTemplate } from '@/capabilities/loyalty_stamp/domain/loyaltyStampTemplate';
import { pianoPluginManifest } from '@/industries/piano/plugin';
import { pilatesPluginManifest } from '@/industries/pilates/plugin';
import { gymPluginManifest } from '@/industries/gym/plugin';
import { daycarePluginManifest } from '@/industries/daycare/plugin';
import { skinPluginManifest } from '@/industries/skin/plugin';
import { retailPluginManifest } from '@/industries/retail/plugin';
import { bathPluginManifest } from '@/industries/bath/plugin';

const manifests: IndustryPluginManifest[] = [
  pianoPluginManifest,
  pilatesPluginManifest,
  gymPluginManifest,
  daycarePluginManifest,
  skinPluginManifest,
  retailPluginManifest,
  bathPluginManifest,
];
installIndustryPlugins(manifests);

const inputs: Array<string | null> = Array.from(
  new Set<string>([
    ...manifests.flatMap((m) => [m.id, ...(m.aliases ?? [])]),
    ...Object.keys(INDUSTRY_DEFINITIONS),
    '',
    '   ',
    'unknown_industry_xyz',
  ])
);
inputs.push(null);

assert.equal(resolveLoyaltyStampTemplate('piano'), 'ACADEMY_PRAISE');
assert.equal(resolveLoyaltyStampTemplate('daycare'), 'ACADEMY_PRAISE');
assert.equal(resolveLoyaltyStampTemplate('pilates'), 'FITNESS_BEAUTY');
assert.equal(resolveLoyaltyStampTemplate('retail'), 'RETAIL_CAFE');
for (const input of inputs) {
  assert.equal(typeof resolveLoyaltyStampTemplate(input), 'string');
}
console.log('industryIdMigration.snapshot.test.ts: ok');
