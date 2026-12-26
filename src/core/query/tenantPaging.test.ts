import assert from 'node:assert/strict';
import { computePageRange, slicePagedFallback } from './useTenantEntities';

// 1. 페이지 범위 계산 (1-based page -> 0-based inclusive range)
assert.deepEqual(computePageRange(1, 50), { page: 1, pageSize: 50, from: 0, to: 49 });
assert.deepEqual(computePageRange(3, 20), { page: 3, pageSize: 20, from: 40, to: 59 });
assert.deepEqual(computePageRange(0, 500), { page: 1, pageSize: 200, from: 0, to: 199 });

// 2. 오프라인 폴백 슬라이싱 검증
const sample = Array.from({ length: 55 }, (_, i) => i + 1);
const p2 = slicePagedFallback(sample, 2, 20);
assert.equal(p2.totalCount, 55);
assert.equal(p2.totalPages, 3);
assert.equal(p2.rows.length, 20);
assert.equal(p2.rows[0], 21);
assert.equal(p2.rows[19], 40);

const p3 = slicePagedFallback(sample, 3, 20);
assert.equal(p3.rows.length, 15);
assert.equal(p3.rows[0], 41);
assert.equal(p3.rows[14], 55);

console.log('tenantPaging.test.ts: ok');
