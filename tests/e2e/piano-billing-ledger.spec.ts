import { test, expect } from '@playwright/test';
import { setupE2EMocks } from './mocks/supabaseMocks';
import { LoginPage } from './pages';

test.describe('피아노 수납 관리 · 학원 장부 E2E 검증', () => {
  test('원장 로그인 후 /workspace/tuition 및 /workspace/ledger 화면이 정상 렌더링된다', async ({
    page,
  }) => {
    await setupE2EMocks(page, {
      userId: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
      userEmail: 'piano.ledger@moa.ac',
      userName: '피아노원장',
      orgId: '99999999-8888-7777-6666-555555555555',
      orgName: '모아 피아노 아카데미',
      orgCreated: true,
      role: 'owner',
    });

    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.expectVisible();
    await loginPage.loginWithEmail('piano.ledger@moa.ac', 'Password123!');

    await page.waitForURL(/\/(onboarding\/org|workspace)/, { timeout: 15000 });

    await page.goto('/workspace/tuition');
    await page.waitForLoadState('domcontentloaded');
    await expect(page.getByText(/Something went wrong|Unhandled|Application error/i)).toHaveCount(0);
    await expect(page.getByText(/수납|미납|청구|사업장/i).first()).toBeVisible({ timeout: 10000 });

    await page.goto('/workspace/ledger');
    await page.waitForLoadState('domcontentloaded');
    await expect(page.getByText(/Something went wrong|Unhandled|Application error/i)).toHaveCount(0);
    await expect(page.getByText(/장부|수입|지출|사업장/i).first()).toBeVisible({ timeout: 10000 });
  });
});
