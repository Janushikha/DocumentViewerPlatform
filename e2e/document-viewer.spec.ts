import { expect, test } from '@playwright/test';

test('opens a PDF and explains the analysis format limit', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Preview Sample Policy' }).click();
  await expect(
    page.getByRole('img', { name: 'Sample Policy, page 1' }),
  ).toBeVisible();
  await expect(
    page.getByText(
      'Classification and assistance are available for TXT, CSV, and JSON.',
    ),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Generate summary' }),
  ).toHaveCount(0);
});

test('classifies, summarizes, and answers a question about the open document', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Preview Sample Notes' }).click();
  await expect(page.getByText(/For local viewer testing only/)).toBeVisible();

  const risk = page.getByRole('region', { name: 'Document risk' });
  await risk.getByRole('button', { name: 'Classify' }).click();
  await expect(risk.getByText('low', { exact: true })).toBeVisible();

  const assistant = page.getByRole('region', { name: 'Document assistant' });
  await assistant.getByRole('button', { name: 'Generate summary' }).click();
  await expect(
    assistant.getByRole('heading', { name: 'Summary' }),
  ).toBeVisible();
  await expect(assistant.getByText('Due date: 2027-01-15.')).toBeVisible();
  await assistant
    .getByRole('textbox', { name: 'Question about this document' })
    .fill('What is the due date?');
  await assistant.getByRole('button', { name: 'Ask' }).click();
  await expect(assistant.getByText('Source line 4')).toBeVisible();
  await expect(
    assistant.getByText(
      'AI-generated content. Verify against the original document.',
    ),
  ).toBeVisible();
});

test('opens a read-only DOCX preview', async ({ page }) => {
  test.skip(
    process.env.E2E_ONLYOFFICE !== '1',
    'Requires a running ONLYOFFICE container and local JWT configuration.',
  );
  test.setTimeout(45_000);
  await page.goto('/');
  await page.getByRole('button', { name: 'Preview Sample Guide' }).click();
  await expect(page.locator('iframe')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('Loading preview...')).toBeHidden({
    timeout: 30_000,
  });
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByText('read-only', { exact: true })).toBeVisible();
});
