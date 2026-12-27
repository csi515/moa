import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { evaluateProductionEnvMisconfigured } from '@/lib/supabase/client';
import { isExtendedBusinessCacheKey } from '@/services/adapters/clearBusinessCaches';
import { isStaleChunkError, VITE_PRELOAD_FLAG } from '@/shared/pwa/vitePreloadErrorRecovery';
import {
  _resetMemoryQueueForTesting,
  enqueueAttendance,
  getPendingAttendanceQueue,
  hasPendingOfflineAttendance,
} from '@/capabilities/attendance/offline/attendanceOfflineQueue';
import {
  registerOfflineAttendanceFlushHandler,
  registerOfflineAttendancePendingChecker,
  registerPromptListener,
  requestSignOut,
  setTestAuthSignOutHandler,
} from '@/core/auth/services/signOutCoordinator';
import { evictTenantMemoryCache } from '@/core/query/tenantQueryKeys';

function installMemoryLocalStorage() {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, String(v)),
      removeItem: (k: string) => store.delete(k),
      clear: () => store.clear(),
      key: (i: number) => [...store.keys()][i] ?? null,
      get length() {
        return store.size;
      },
    },
    configurable: true,
  });
  return store;
}

function listTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...listTsFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

async function runTests() {
  // 1. Env Fail-Closed logic
  assert.equal(
    evaluateProductionEnvMisconfigured({ PROD: true }),
    true,
    'PROD without Supabase env must fail closed'
  );
  assert.equal(
    evaluateProductionEnvMisconfigured({ PROD: true, VITE_E2E: '1' }),
    false,
    'PROD with VITE_E2E=1 is explicitly allowed for local E2E'
  );
  assert.equal(
    evaluateProductionEnvMisconfigured({
      PROD: true,
      VITE_SUPABASE_URL: 'https://example.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'anon-key',
    }),
    false,
    'PROD with Supabase env must pass'
  );
  assert.equal(
    evaluateProductionEnvMisconfigured({ PROD: false }),
    false,
    'DEV without Supabase env stays in local fallback mode'
  );

  // 2. Service Worker & stale chunk invariants
  const swSource = fs.readFileSync(path.resolve(process.cwd(), 'public/sw.js'), 'utf8');
  assert.ok(swSource.includes('isCacheableStaticResponse'), 'SW must validate MIME before caching');
  assert.ok(swSource.includes("contentType.includes('text/html')"), 'SW must never cache HTML fallback under /assets/*');
  assert.ok(swSource.includes("contentType.includes('javascript')"), 'SW must check JS MIME for module chunks');
  assert.ok(swSource.includes('startsWith(CACHE_PREFIX)'), 'SW activate must purge old prefixed caches');

  assert.equal(
    isStaleChunkError(new Error('Importing a module script failed.')),
    true,
    'Safari stale chunk message must be handled'
  );
  const reloadShim = fs.readFileSync(
    path.resolve(process.cwd(), 'src/shared/pwa/reloadOnStaleChunk.ts'),
    'utf8'
  );
  assert.ok(
    reloadShim.includes('handlePreloadError') && !reloadShim.includes('moa.staleChunkReload'),
    'reloadOnStaleChunk must delegate cleanly to vitePreloadErrorRecovery'
  );
  assert.equal(VITE_PRELOAD_FLAG, 'moa.vitePreloadRecovery');

  // 3. Business cache cleanup keys
  assert.equal(isExtendedBusinessCacheKey('ledger_simple_org1_2026-12-27'), true);
  assert.equal(isExtendedBusinessCacheKey('moa_billing_invoices_org1'), true);
  assert.equal(isExtendedBusinessCacheKey('moa_current_location_id'), true);
  assert.equal(isExtendedBusinessCacheKey('moa_admin_audit_logs'), true);
  assert.equal(isExtendedBusinessCacheKey('moa.pwa.dismissUntil'), false);

  // 4. Sign-out guard protects unsynced offline attendance queue
  installMemoryLocalStorage();
  _resetMemoryQueueForTesting();
  registerOfflineAttendancePendingChecker(() => hasPendingOfflineAttendance());
  setTestAuthSignOutHandler(async () => undefined);
  let prompted = false;
  registerPromptListener((p) => {
    if (p) prompted = true;
  });
  await enqueueAttendance({
    organizationId: 'org-test',
    customerId: 'pending_pin_customer',
    pin: '1234',
    timestamp: '2026-12-27T10:00:00.000Z',
    status: 'present',
  });
  registerOfflineAttendanceFlushHandler(async () => {
    // flush fails / stays queued offline
  });
  const blockedResult = await requestSignOut();
  assert.equal(blockedResult, 'blocked', 'Sign-out must block when offline attendance queue remains unsynced');
  assert.equal(prompted, true, 'Prompt must notify user of unsynced queue');

  // Force sign-out clears the queue and completes
  const forcedResult = await requestSignOut({ force: true });
  assert.equal(forcedResult, 'signed_out');
  assert.equal((await getPendingAttendanceQueue()).length, 0, 'Force sign-out must purge offline attendance queue');
  registerOfflineAttendanceFlushHandler(null);
  registerOfflineAttendancePendingChecker(null);
  registerPromptListener(() => {});

  // 5. All invalidateTenantQueries calls must pass domain + orgId (never single arg)
  const srcFiles = listTsFiles(path.resolve(process.cwd(), 'src'));
  for (const file of srcFiles) {
    if (file.endsWith('tenantQueryKeys.ts') || file.endsWith('.test.ts')) continue;
    const text = fs.readFileSync(file, 'utf8');
    const calls = [...text.matchAll(/invalidateTenantQueries\(([^)]*)\)/g)];
    for (const match of calls) {
      const args = match[1].trim();
      assert.ok(
        args.includes(','),
        `invalidateTenantQueries must pass (domain, organizationId) in ${path.relative(process.cwd(), file)}: found "${match[0]}"`
      );
    }
  }

  // 6. Kiosk mock data removed, RecoveryPasswordPage strict recovery, SuperAdminTenantsPage UUID audit
  const kioskPage = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/kiosk/KioskAttendancePage.tsx'), 'utf8');
  assert.ok(!kioskPage.includes('김민수') && !kioskPage.includes('async () => undefined'), 'KioskAttendancePage must not use mock visitors or no-op flush');

  const recoveryPage = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/auth/RecoveryPasswordPage.tsx'), 'utf8');
  assert.ok(!recoveryPage.includes("event === 'SIGNED_IN'"), 'RecoveryPasswordPage must not trust generic SIGNED_IN');
  assert.ok(recoveryPage.includes('hasRecoveryUrlSignal'), 'RecoveryPasswordPage must verify recovery signal');

  const superAdminPage = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/admin/SuperAdminTenantsPage.tsx'), 'utf8');
  assert.ok(!superAdminPage.includes("user?.email || 'admin'"), 'SuperAdminTenantsPage must not pass user.email as adminId UUID');

  // 7. evictTenantMemoryCache awaits cancelQueries before resolving
  const ret = evictTenantMemoryCache();
  assert.ok(ret instanceof Promise, 'evictTenantMemoryCache must return a Promise');
  await ret;

  console.log('phase2-state-resilience tests passed!');
}

void runTests();
