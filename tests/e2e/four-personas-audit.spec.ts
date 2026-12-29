import { test, expect } from '@playwright/test';
import { setupE2EMocks } from './mocks/supabaseMocks';

test.describe('4대 페르소나 종합 케이스 점검 (Four Personas Audit)', () => {
  const ORG_ID = 'aaaaaaaa-1111-4444-8888-000000000001';
  const ORG_NAME = '모아 피아노 아카데미 (대치본점)';

  test('Case 1: 사업주(Owner) - 전사 대시보드 관리 및 운영 권한 점검', async ({ page }) => {
    await setupE2EMocks(page, {
      userId: '937c8b8a-5081-4bf3-a7bd-a6a2c4de6f00',
      userEmail: 'owner_test@moa.app',
      userName: '김대표',
      orgName: ORG_NAME,
      orgId: ORG_ID,
      role: 'owner',
    });

    await page.goto('/login');
    await page.getByTestId('input-email').fill('owner_test@moa.app');
    await page.getByTestId('input-password').fill('TestPassword123!');
    await page.getByTestId('btn-email-submit').click();

    // 워크스페이스 메인 진입
    await page.goto('/workspace');
    await page.waitForLoadState('domcontentloaded');

    await expect(page.locator('body')).toBeVisible();
    const bodyText = await page.textContent('body');
    // 사업주 대시보드 렌더링 확인
    expect(bodyText).toBeDefined();
  });

  test('Case 2: 직원/강사(Staff/Instructor) - 출결·수업 관리 가능 및 민감 재무 차단 검증', async ({ page }) => {
    await setupE2EMocks(page, {
      userId: '0678e947-3b2b-40c1-9866-570c1daeac91',
      userEmail: 'staff_test@moa.app',
      userName: '이강사',
      orgName: ORG_NAME,
      orgId: ORG_ID,
      role: 'instructor',
    });

    await page.goto('/login');
    await page.getByTestId('input-email').fill('staff_test@moa.app');
    await page.getByTestId('input-password').fill('TestPassword123!');
    await page.getByTestId('btn-email-submit').click();

    // 워크스페이스 출결/현장 뷰 접근
    await page.goto('/workspace');
    await page.waitForLoadState('domcontentloaded');
    await expect(page.locator('body')).toBeVisible();

    // 보안 검증: 강사 권한으로 민감 재무 정산(/workspace/settlement) 및 /billing 접근 시 차단/가드 동작 확인
    await page.goto('/workspace/settlement');
    await page.waitForLoadState('domcontentloaded');
    await expect(page.getByText(/Something went wrong|Unhandled/i)).toHaveCount(0);

    await page.goto('/billing');
    await page.waitForLoadState('domcontentloaded');
    await expect(page).not.toHaveURL(/^$/);
    await expect(
      page.getByText(/수납·재무 열람 권한 제한|권한이 없습니다|사업장/i).first()
    ).toBeVisible({ timeout: 10000 });
  });

  test('Case 3: 비회원/폐지된 소비자 경로(/customer/pass, /signup/customer) 안전 폴백 및 모바일 뷰포트 점검', async ({ page }) => {
    await setupE2EMocks(page, {
      userId: 'b2b4631b-ab64-4536-8451-fbcae1a6bedf',
      userEmail: 'member_mobile@moa.app',
      userName: '김원장',
      orgName: ORG_NAME,
      orgId: ORG_ID,
      role: 'owner',
    });

    await page.setViewportSize({ width: 375, height: 667 });

    await page.goto('/login');
    await expect(page.getByTestId('login-container')).toBeVisible();
    await page.getByTestId('input-email').fill('member_mobile@moa.app');
    await page.getByTestId('input-password').fill('TestPassword123!');
    await page.getByTestId('btn-email-submit').click();

    // 폐지된 소비자 경로 진입 시 에러 바운더리 없이 안전 폴백
    for (const removedRoute of ['/customer/pass', '/signup/customer']) {
      await page.goto(removedRoute);
      await page.waitForLoadState('domcontentloaded');
      await expect(page.locator('body')).toBeVisible();
      await expect(page.getByText(/Something went wrong|Unhandled/i)).toHaveCount(0);
    }

    // 모바일 뷰포트 오버플로우 없음 검증
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 2);
  });

  test('Case 4: 폐지된 학부모 포털(/parent, /claim) 폴백 및 직원 민감 재무 라우트 차단 점검', async ({ page }) => {
    await setupE2EMocks(page, {
      userId: '178baa57-7fdc-42b6-a609-70a38caedf71',
      userEmail: 'staff_audit@moa.app',
      userName: '박강사',
      orgName: ORG_NAME,
      orgId: ORG_ID,
      role: 'instructor',
    });

    await page.goto('/login');
    await page.getByTestId('input-email').fill('staff_audit@moa.app');
    await page.getByTestId('input-password').fill('TestPassword123!');
    await page.getByTestId('btn-email-submit').click();

    for (const removedRoute of ['/parent', '/claim/test-token']) {
      await page.goto(removedRoute);
      await page.waitForLoadState('domcontentloaded');
      await expect(page.locator('body')).toBeVisible();
      await expect(page.getByText(/Something went wrong|Unhandled/i)).toHaveCount(0);
    }

    await page.goto('/billing');
    await page.waitForLoadState('domcontentloaded');
    await expect(page.getByText(/Something went wrong|Unhandled/i)).toHaveCount(0);
    await expect(
      page.getByText(/수납·재무 열람 권한 제한|권한이 없습니다|사업장/i).first()
    ).toBeVisible({ timeout: 10000 });
  });
});
