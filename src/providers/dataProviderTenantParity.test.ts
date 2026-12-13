/**
 * dataProvider 테넌트 컬럼 매핑 및 비테넌트 하위 테이블 제외 회귀 테스트
 * 실행: npx tsx src/providers/dataProviderTenantParity.test.ts
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { TENANT_COLUMN_MAP, isTenantScopedResource } from './dataProvider';

function loadMigrationSql(): string {
  const dir = join(process.cwd(), 'supabase', 'migrations');
  const files = readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  return files.map((f) => readFileSync(join(dir, f), 'utf8')).join('\n');
}

function main() {
  // 1. tenant_id 기반 테이블이 TENANT_COLUMN_MAP에 정확히 매핑되는지 검증
  assert.equal(TENANT_COLUMN_MAP.booking_waitlists, 'tenant_id');
  assert.equal(TENANT_COLUMN_MAP.shuttle_routes, 'tenant_id');
  assert.equal(TENANT_COLUMN_MAP.shuttle_registrations, 'tenant_id');

  // 2. 테넌트 컬럼이 없는 하위 테이블(shuttle_stops)은 테넌트 스코프에서 제외되어야 함
  assert.equal(isTenantScopedResource('shuttle_stops'), false);

  // 3. 실제 마이그레이션 SQL과 교차 검증
  const sql = loadMigrationSql();
  for (const table of ['booking_waitlists', 'shuttle_routes', 'shuttle_registrations']) {
    const createRegex = new RegExp(
      `CREATE TABLE(?:\\s+IF NOT EXISTS)?\\s+(?:core\\.|public\\.)?${table}\\b([\\s\\S]*?\\);)`,
      'i'
    );
    const match = sql.match(createRegex);
    assert.ok(match, `${table} CREATE TABLE 마이그레이션이 존재해야 합니다.`);
    assert.match(match[1], /\btenant_id\b/i, `${table} 테이블은 tenant_id 컬럼을 사용합니다.`);
  }

  console.log('dataProviderTenantParity.test.ts: all assertions passed');
}

main();
