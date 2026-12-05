import { expect, test } from '@playwright/test';

const ADMIN_CODE = 'e2e-admin-access-code-123456';

test('member onboarding, admin assignment, group chat, and prayer flow', async ({ page, browser }) => {
  const runId = Date.now().toString(36);
  const groupName = `E2E Brotherhood ${runId}`;
  const prayerBody = `Please pray for courage and provision ${runId}.`;
  const messageBody = `Welcome brother ${runId}.`;

  await page.goto('/');
  await expect(page.getByRole('heading', { name: /you are not alone/i })).toBeVisible();
  await expect(page.getByText(/call or text 988 now/i)).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  for (const theme of ['dark', 'sanctuary', 'holiday', 'light']) {
    await page.getByLabel('Theme').selectOption(theme);
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  }
  await page.getByLabel('Theme').selectOption('sanctuary');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'sanctuary');
  await page.getByLabel('Theme').selectOption('light');

  await page.getByRole('button', { name: 'Request to join' }).click();
  await page.getByLabel('First name').fill('E2E');
  await page.getByLabel('Last initial').fill('T');
  await page.getByLabel('City').fill('Lake Worth');
  await page.getByLabel(/^Age/).fill('38');
  await page.getByLabel(/Confidential prayer request/).fill('Please pray for a stable start.');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Create my profile' }).click();

  await expect(page.getByRole('heading', { name: /save your access now/i })).toBeVisible();
  const credentials = page.locator('.credential-box strong');
  await expect(credentials).toHaveCount(2);
  const memberId = (await credentials.nth(0).textContent())?.trim();
  if (!memberId) throw new Error('Member ID was not rendered');
  expect(memberId).toMatch(/^TEN15-M-\d{6}$/);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('.app-shell')).toBeVisible();
  await expect(page.getByText(/request is being reviewed/i)).toBeVisible();

  const adminContext = await browser.newContext({ baseURL: 'http://127.0.0.1:8891' });
  const adminPage = await adminContext.newPage();
  await adminPage.goto('/');
  await adminPage.getByRole('button', { name: 'Leader/admin access' }).click();
  await adminPage.getByLabel('Admin access code').fill(ADMIN_CODE);
  await adminPage.getByRole('button', { name: 'Sign in' }).click();
  await expect(adminPage.getByRole('heading', { name: 'New men' })).toBeVisible();

  const groupForm = adminPage.locator('form', { hasText: 'Create a group' });
  await groupForm.getByLabel('Name', { exact: true }).fill(groupName);
  await groupForm.getByLabel('City').fill('Lake Worth');
  await groupForm.getByLabel('Region', { exact: true }).fill('South Florida');
  await groupForm.getByLabel('Facilitator name').fill('E2E Facilitator');
  await groupForm.getByRole('button', { name: 'Create group' }).click();

  const intakeRow = adminPage.locator('.intake-row', { hasText: memberId });
  await expect(intakeRow).toBeVisible();
  const groupValue = await intakeRow.locator('option', { hasText: groupName }).getAttribute('value');
  expect(groupValue).toBeTruthy();
  await intakeRow.locator('select').selectOption(groupValue as string);
  await intakeRow.getByRole('button', { name: 'Approve' }).click();
  await expect(adminPage.locator('.intake-row', { hasText: memberId }).locator('.status-approved')).toBeVisible();
  await adminContext.close();

  await page.reload();
  await page.getByRole('button', { name: 'group' }).click();
  await expect(page.getByRole('heading', { name: groupName })).toBeVisible();
  await page.getByPlaceholder('Write to your brothers').fill(messageBody);
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.locator('.message', { hasText: messageBody })).toBeVisible();

  await page.getByRole('button', { name: 'prayer' }).click();
  await page.getByLabel('Prayer request').fill(prayerBody);
  await page.getByRole('button', { name: 'Submit prayer request' }).click();
  const prayerCard = page.locator('.prayer-card', { hasText: prayerBody });
  await expect(prayerCard).toBeVisible();
  await prayerCard.getByPlaceholder('Add an update or praise report').fill('God provided encouragement today.');
  await prayerCard.getByRole('checkbox').check();
  await prayerCard.getByRole('button', { name: 'Add' }).click();
  await expect(prayerCard.getByText(/Praise: God provided encouragement today/)).toBeVisible();
});

test('marketing theme handoff is consumed and persisted by the app', async ({ page }) => {
  await page.goto('/?theme=holiday');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'holiday');
  expect(new URL(page.url()).searchParams.get('theme')).toBeNull();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'holiday');
});
