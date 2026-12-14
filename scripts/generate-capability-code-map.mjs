/**
 * src/capabilities/* 매니페스트 및 실제 파일 구조를 스캔해
 * AI/개발자가 1-hop으로 진입점을 찾을 수 있는 docs/CAPABILITY_CODE_MAP.md를 생성한다.
 *
 * 실행: npm run docs:code-map
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const capsDir = join(root, 'src/capabilities');
const outFile = join(root, 'docs/CAPABILITY_CODE_MAP.md');

function toPosix(p) {
  return relative(root, p).replace(/\\/g, '/');
}

function walkFiles(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, out);
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function extractDisplayName(manifestPath) {
  if (!existsSync(manifestPath)) return '';
  const src = readFileSync(manifestPath, 'utf8');
  const m = src.match(/displayName:\s*['"]([^'"]+)['"]/);
  return m ? m[1] : '';
}

function formatCell(paths, limit = 3) {
  if (paths.length === 0) return '-';
  const shown = paths.slice(0, limit).map((p) => `\`${p}\``);
  return paths.length > limit ? `${shown.join(', ')} (+${paths.length - limit})` : shown.join(', ');
}

const capIds = readdirSync(capsDir)
  .filter((name) => !name.startsWith('_') && !name.startsWith('.') && statSync(join(capsDir, name)).isDirectory())
  .sort();

const rows = [];
for (const id of capIds) {
  const dir = join(capsDir, id);
  const displayName = extractDisplayName(join(dir, 'manifest.ts')) || id;
  const files = walkFiles(dir).map(toPosix);

  const uiFiles = files
    .filter((f) => /(View|Page|Hub)\.tsx$/.test(f) || /\/(ui|components)\//.test(f))
    .filter((f) => !f.endsWith('.test.ts') && !f.endsWith('.test.tsx'))
    .map((f) => f.replace(`src/capabilities/${id}/`, ''));

  const logicFiles = files
    .filter((f) => /\/(domain|services|application|infrastructure)\//.test(f))
    .filter((f) => !f.endsWith('.test.ts') && !f.endsWith('.test.tsx'))
    .map((f) => f.replace(`src/capabilities/${id}/`, ''));

  const testFiles = files
    .filter((f) => /\.test\.(ts|tsx)$/.test(f))
    .map((f) => f.replace(`src/capabilities/${id}/`, ''));

  rows.push(
    `| \`${id}\` | ${displayName} | ${formatCell(uiFiles, 2)} | ${formatCell(logicFiles, 2)} | ${formatCell(testFiles, 2)} |`
  );
}

const md = [
  '# Capability Code Map (자동 생성)',
  '',
  '> `npm run docs:code-map` (`scripts/generate-capability-code-map.mjs`)으로 생성됩니다.',
  `> 총 **${capIds.length}개** Capability 디렉터리의 UI · 도메인/서비스 · 테스트 진입점을 1-hop으로 안내합니다. (경로 접두어: \`src/capabilities/<id>/\`)`,
  '',
  '| Capability ID | 표시명 | 주요 UI (`ui/` · `components/`) | 도메인 · 서비스 | 테스트 |',
  '| :--- | :--- | :--- | :--- | :--- |',
  ...rows,
  '',
].join('\n');

writeFileSync(outFile, md, 'utf8');
console.log(`generate-capability-code-map: wrote ${capIds.length} entries to ${toPosix(outFile)}`);
