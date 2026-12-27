/**
 * useThrottle Unit Tests
 *
 * 실행: npx tsx src/shared/hooks/useThrottle.test.ts
 */

import assert from 'node:assert/strict';
import { createThrottle, rafThrottle } from './useThrottle';

async function testCreateThrottle() {
  let calls: string[] = [];
  const throttled = createThrottle((label: string) => {
    calls.push(label);
  }, 60);

  // 1. 첫 호출은 즉시(leading) 실행되어야 함
  throttled('first');
  assert.deepEqual(calls, ['first'], '첫 호출은 leading으로 즉시 실행되어야 함');

  // 2. 간격 내 연속 호출은 억제되고 마지막 인자만 trailing으로 예약되어야 함
  throttled('second');
  throttled('third');
  throttled('last');
  assert.deepEqual(calls, ['first'], '간격 내 추가 호출은 즉시 실행되지 않아야 함');

  await new Promise((resolve) => setTimeout(resolve, 90));
  assert.deepEqual(calls, ['first', 'last'], '간격 종료 시 마지막 인자 1회만 trailing 실행되어야 함');

  // 3. 다음 간격 경과 후 cancel() 호출 시 대기 중인 trailing 호출이 취소되어야 함
  await new Promise((resolve) => setTimeout(resolve, 75));
  throttled('next-leading');
  throttled('should-cancel');
  throttled.cancel();
  await new Promise((resolve) => setTimeout(resolve, 80));
  assert.deepEqual(calls, ['first', 'last', 'next-leading'], 'cancel() 후에는 trailing이 실행되지 않아야 함');
}

async function testRafThrottle() {
  const seen: number[] = [];
  const runner = rafThrottle((n: number) => {
    seen.push(n);
  });

  runner(1);
  runner(2);
  runner(3);

  await new Promise((resolve) => setTimeout(resolve, 25));
  assert.deepEqual(seen, [3], '동일 프레임 내 연속 호출은 마지막 인자 1회로 병합되어야 함');
}

async function runAll() {
  console.log('Running useThrottle unit tests...');
  await testCreateThrottle();
  await testRafThrottle();
  console.log('useThrottle.test.ts: ok (all throttle tests passed)');
}

runAll();
