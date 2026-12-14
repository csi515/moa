/**
 * Capability domain/*.ts 파일에 1:1 *.test.ts가 존재하는지 정적 검증한다.
 * 실행: npm run check:domain-tests
 */
import { existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const capsDir = join(root, 'src/capabilities');

const missing = [];
let total = 0;

for (const cap of readdirSync(capsDir).sort()) {
  if (cap.startsWith('_') || cap.startsWith('.')) continue;
  const domDir = join(capsDir, cap, 'domain');
  if (!existsSync(domDir) || !statSync(domDir).isDirectory()) continue;
  for (const f of readdirSync(domDir)) {
    if (
      !f.endsWith('.ts') ||
      f.endsWith('.test.ts') ||
      f.endsWith('types.ts') ||
      f.endsWith('Types.ts') ||
      f === 'index.ts'
    ) {
      continue;
    }
    total += 1;
    const testPath = join(domDir, f.replace(/\.ts$/, '.test.ts'));
    if (!existsSync(testPath)) {
      missing.push(`src/capabilities/${cap}/domain/${f}`);
    }
  }
}

if (missing.length > 0) {
  console.error('❌ [DOMAIN-TEST-GUARD] 1:1 단위 테스트(*.test.ts)가 누락된 domain 파일:');
  for (const m of missing) console.error(`  - ${m}`);
  process.exit(1);
}

console.log(`check-domain-test-coverage: ok (${total}/${total} domain files have 1:1 tests)`);
