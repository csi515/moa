import { test, expect } from '@playwright/test';
import { setupE2EMocks } from './mocks/supabaseMocks';
import { LoginPage } from './pages';

test.describe('피아노 원장 상용화 E2E 동선 · 빈 상태 · 장부 마감 검증', () => {
  test('원장 로그인 후 출결 허브 · 수납/장부/정산 · 월 마감 잠금과 빈 상태 CTA가 정상 동작한다', async ({
    page,
  }) => {
    let lockedClosing: Record<string, unknown> | null = null;

    await setupE2EMocks(page, {
      userId: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
      userEmail: 'piano.lifecycle@moa.ac',
      userName: '피아노원장',
      orgId: '99999999-8888-7777-6666-555555555555',
      orgName: '모아 피아노 라이프사이클학원',
      orgCreated: true,
      role: 'owner',
    });

    await page.route('**/rest/v1/monthly_ledger_closings*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(lockedClosing),
      });
    });

    await page.route('**/rest/v1/rpc/close_monthly_ledger*', async (route) => {
      const payload = JSON.parse(route.request().postData() || '{}');
      lockedClosing = {
        id: 'closing-mock-1',
        organization_id: payload.p_organization_id,
        closing_month: payload.p_closing_month,
        total_income: payload.p_total_income ?? 0,
        total_expense: payload.p_total_expense ?? 0,
        net_profit: (payload.p_total_income ?? 0) - (payload.p_total_expense ?? 0),
        is_locked: true,
        locked_at: new Date().toISOString(),
        locked_by: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
        note: null,
      };
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(lockedClosing),
      });
    });

    const dismissWizardIfOpen = async () => {
      const dismissBtn = page.getByTestId('onboarding-dismiss');
      try {
        await dismissBtn.waitFor({ state: 'visible', timeout: 10000 });
      } catch {
        return;
      }
      await dismissBtn.click();
      await expect(page.getByTestId('onboarding-wizard')).toBeHidden({ timeout: 5000 });
    };

    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.expectVisible();
    await loginPage.loginWithEmail('piano.lifecycle@moa.ac', 'Password123!');
    await page.waitForURL(/\/workspace/, { timeout: 15000 });
    await expect(page.getByRole('complementary').getByRole('button', { name: '출결' })).toBeVisible({
      timeout: 20000,
    });
    await dismissWizardIfOpen();

    // 1. 출결 허브: 일일 출결 ↔ 오늘 수업·일지 전환 및 빈 상태 원생/학생 등록 CTA 확인
    await page.getByRole('complementary').getByRole('button', { name: '출결' }).click();
    await expect(page.getByRole('tab', { name: '오늘 수업·일지' })).toBeVisible({
      timeout: 20000,
    });
    await expect(page.getByRole('button', { name: /(학생|원생) 등록하러 가기/ })).toBeVisible();
    await page.getByRole('tab', { name: '오늘 수업·일지' }).click();
    await expect(page.getByText(/오늘 예정된 수업이 없습니다|반·일정 관리로 이동/).first()).toBeVisible({
      timeout: 15000,
    });

    // 2. 수납 관리 → 빈 상태 CTA 및 회차권 관리 바로가기 확인
    await page.getByRole('complementary').getByRole('button', { name: '수납 관리' }).click();
    await expect(page.getByRole('button', { name: '회차권 관리' })).toBeVisible({ timeout: 20000 });
    await expect(page.getByRole('button', { name: /(학생|원생) 등록하러 가기/ })).toBeVisible();
    await page.getByRole('button', { name: '회차권 관리' }).click();
    await expect(page.getByRole('heading', { name: /회차권 관리/ })).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole('button', { name: /(학생|원생) 등록하러 가기/ })).toBeVisible();

    // 3. 학원 장부 허브: 수입·지출 장부 / 강사 정산 / 재무 요약 세그먼트 전환 및 월 마감 확정/잠금 검증
    await page.getByRole('complementary').getByRole('button', { name: '학원 장부' }).click();
    await expect(page.getByRole('tab', { name: '수입·지출 장부' })).toBeVisible({ timeout: 20000 });
    await expect(page.getByRole('tab', { name: '강사 정산' })).toBeVisible();
    await expect(page.getByRole('tab', { name: '재무 요약' })).toBeVisible();
    await page.getByRole('tab', { name: '수입·지출 장부' }).click();
    await expect(page.getByRole('button', { name: '월 마감 확정' })).toBeVisible({ timeout: 15000 });

    await page.getByRole('button', { name: '월 마감 확정' }).click();
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 10000 });
    await page.getByRole('dialog').getByRole('button', { name: '월 마감 확정' }).click();
    await expect(page.getByRole('button', { name: '마감 해제' })).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/월 장부가 마감 잠금되어/).first()).toBeVisible();
    await expect(page.getByRole('button', { name: '수입 등록' })).toBeDisabled();

    await page.getByRole('tab', { name: '강사 정산' }).click();
    await expect(page.getByText(/정산 확정 ≠ 지출 등록/).first()).toBeVisible({ timeout: 15000 });

    await page.getByRole('tab', { name: '재무 요약' }).click();
    await expect(page.getByRole('heading', { name: /학원 장부/ }).first()).toBeVisible({ timeout: 15000 });
  });
});
