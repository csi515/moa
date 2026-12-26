/**
 * 슈퍼 어드민 가입자·사업장 활동성 관제 유틸 단위 테스트
 */
import assert from 'node:assert/strict';
import { classifyTenantActivityTier } from '@/services/admin/adminTenantService';
import {
  formatDateTimeKo,
  formatRelativeTimeKo,
  formatRoleLabelKo,
} from './components/adminDateUtils';

console.log('[test:admin-user-visibility] starting test suite...');

// 1. 사업장 활동성 티어 분류 검증
{
  const now = new Date('2026-12-26T12:00:00Z');
  assert.equal(
    classifyTenantActivityTier('2026-12-26T10:00:00Z', null, now),
    'today',
    '24시간 이내 활동은 today'
  );
  assert.equal(
    classifyTenantActivityTier(null, '2026-12-22T12:00:00Z', now),
    'week',
    '7일 이내 로그인은 week'
  );
  assert.equal(
    classifyTenantActivityTier('2026-11-01T12:00:00Z', '2026-11-05T12:00:00Z', now),
    'quiet',
    '7일 초과 미활동은 quiet'
  );
  assert.equal(classifyTenantActivityTier(null, null, now), 'none', '기록 없으면 none');
}

// 2. 역할 라벨 및 날짜 포맷 검증
{
  assert.equal(formatRoleLabelKo('owner'), '원장/대표');
  assert.equal(formatRoleLabelKo('staff'), '직원/강사');
  assert.equal(formatRoleLabelKo('parent'), '학부모');
  assert.equal(formatRoleLabelKo('customer'), '고객/회원');
  assert.equal(formatRelativeTimeKo(null), '기록 없음');
  assert.equal(formatDateTimeKo(null), '-');
}

console.log('[test:admin-user-visibility] ALL TESTS PASSED!');
