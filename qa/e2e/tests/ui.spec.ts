import { test, expect } from '@playwright/test';
import { USUARIOS, loginUI } from '../fixtures/auth';

test('CT-UI-01 [mobile]: formulário de login e dashboard são utilizáveis em mobile', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await loginUI(page, USUARIOS.sindico);

  await expect(page.getByRole('heading', { name: /dashboard geral/i })).toBeVisible();

  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth > document.documentElement.clientWidth;
  });
  expect(overflow).toBeFalsy();
});
