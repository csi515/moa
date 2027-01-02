/**
 * XSS 이스케이프, PostgREST 필터 정제, Edge Function 보안 불변성 회귀 테스트
 * 실행: npx tsx src/shared/utils/securitySanitizers.test.ts
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { escapeXml } from './escapeXml';
import { sanitizePostgrestLike } from './postgrestFilter';
import { renderCareReportSvgCard } from '@/capabilities/daily_care_report/domain/dailyCareReportEngine';
import { renderEntryPassSvgTicket } from '@/capabilities/entry_pass_ticket/domain/entryPassTicketEngine';
import { generateCertificateSvg } from '@/capabilities/level_assessment/domain/levelAssessmentEngine';

function main() {
  // 1. escapeXml 기본 및 XSS 페이로드 차단 검증
  assert.equal(
    escapeXml(`<script>alert("xss")</script>'&`),
    '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;&#39;&amp;'
  );

  const svgCare = renderCareReportSvgCard({
    id: '1',
    subjectId: 's1',
    subjectName: '민수</text><script>alert(1)</script>',
    logDate: '2026-12-13',
    conditionRating: 5,
    mealStatus: 'all',
    pottyStatus: 'normal',
    napMinutes: 30,
    medicationGiven: false,
    summaryComment: '<foreignObject onload="alert(2)">',
    status: 'draft',
  });
  assert.equal(svgCare.includes('<script>'), false);
  assert.equal(svgCare.includes('<foreignObject'), false);

  const svgTicket = renderEntryPassSvgTicket({
    id: 't1',
    ticketNumber: 'T-1<script>',
    customerName: '홍길동"</text><svg onload=alert(1)>',
    ticketType: 'adult',
    validDate: '2026-12-13',
    issuedAt: '2026-12-13T10:00:00Z',
    status: 'active',
  });
  assert.equal(svgTicket.includes('<script>'), false);
  assert.equal(svgTicket.includes('<svg onload'), false);

  const svgCert = generateCertificateSvg({
    studentName: '김철수<script>',
    targetLevel: '체르니 100',
    certificateNumber: 'CERT-1',
    issueDate: '2026-12-13',
    organizationName: '모아피아노',
  });
  assert.equal(svgCert.includes('<script>'), false);

  // 2. sanitizePostgrestLike 필터 인젝션 차단 검증
  assert.equal(
    sanitizePostgrestLike('홍길동,id.neq.0000(test)%_\\'),
    '홍길동 id.neq.0000 test \\%\\_\\\\'
  );
  const sanitized = sanitizePostgrestLike('a,b(c)%_\\');
  assert.equal(sanitized.includes(','), false);
  assert.equal(sanitized.includes('('), false);
  assert.equal(sanitized.includes(')'), false);
  assert.equal(sanitized, 'a b c \\%\\_\\\\');

  // 3. Edge Function 보안 불변성 정적 검증
  const sendPushSrc = readFileSync(
    join(process.cwd(), 'supabase/functions/send-app-push/index.ts'),
    'utf8'
  );
  assert.match(sendPushSrc, /auth\.getUser\(\)/, 'send-app-push는 JWT 검증을 포함해야 함');
  assert.match(sendPushSrc, /is_org_member/, 'send-app-push는 조직 멤버십 검증을 포함해야 함');

  const cronSrc = readFileSync(
    join(process.cwd(), 'supabase/functions/daily-lifecycle-batch/index.ts'),
    'utf8'
  );
  assert.match(
    cronSrc,
    /!expected\s*\|\|\s*req\.headers\.get\(['"]x-cron-secret['"]\)\s*!==\s*expected/,
    'daily-lifecycle-batch는 시크릿 미설정 시 Fail-Closed여야 함'
  );

  const tossSrc = readFileSync(
    join(process.cwd(), 'supabase/functions/auth-toss/index.ts'),
    'utf8'
  );
  assert.match(tossSrc, /ALLOW_MOCK_TOSS_AUTH/, 'auth-toss mock 분기는 환경 플래그 가드가 필요함');
  assert.match(tossSrc, /TOSS_WEBHOOK_SECRET/, 'auth-toss unlink는 웹훅 시크릿 검증이 필요함');

  console.log('securitySanitizers.test.ts: all assertions passed');
}

main();
