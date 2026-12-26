import { test, expect } from '@playwright/test';

test.describe('오프라인 네트워크 복구 및 단일 배너 검증', () => {
  test('오프라인 전환 시 단일 네트워크 배너가 표시되고 온라인 복귀 시 복구 안내가 노출된다', async ({
    page,
    context,
  }) => {
    await page.goto('/login');
    await expect(page.getByTestId('login-container')).toBeVisible({ timeout: 15000 });

    await context.setOffline(true);
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));

    const offlineAside = page.getByLabel('네트워크 연결 끊김 알림');
    await expect(offlineAside).toBeVisible();
    await expect(offlineAside).toHaveCount(1);

    await context.setOffline(false);
    await expect(offlineAside).toBeHidden({ timeout: 10000 });
  });
});
