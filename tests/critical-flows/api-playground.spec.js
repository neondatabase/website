const { test, expect } = require('@playwright/test');

const { expectHealthyPage, openCriticalPage } = require('./helpers');

test.use({
  video: 'on',
  screenshot: 'on',
});

test.describe('API Reference Interactive Playground', () => {
  test('toggles Try It mode, updates live snippets, and runs a mocked API request', async ({
    page,
  }) => {
    await page.route('https://console.neon.tech/api/v2/projects**', async (route) => {
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        headers: {
          'x-request-id': 'req_playwright_demo_01',
        },
        body: JSON.stringify({
          project: {
            id: 'proj-demo-1234',
            name: 'acme-staging-db',
            region_id: 'aws-us-east-1',
          },
        }),
      });
    });

    const applicationErrors = await openCriticalPage(
      page,
      '/docs/reference/api/projects/create-project'
    );

    await expect(page.getByRole('button', { name: 'Docs' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await expect(page.getByRole('button', { name: 'Try It' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    await page.screenshot({ path: 'test-results/api-playground-docs-mode.png' });

    await page.getByRole('button', { name: 'Try It' }).click();
    await expect(page.getByRole('button', { name: 'Try It' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await expect(page.getByPlaceholder(/Paste Neon API key/i)).toBeVisible();

    const nameInput = page.getByPlaceholder('Enter name').first();
    await nameInput.fill('acme-staging-db');

    await expect(page.locator('pre', { hasText: 'acme-staging-db' }).first()).toBeVisible();
    await page.screenshot({ path: 'test-results/api-playground-try-it.png' });

    await page.getByPlaceholder(/Paste Neon API key/i).fill('napi_demo_token');
    await page.getByRole('button', { name: 'Send Request' }).click();
    await page.getByRole('button', { name: 'Confirm POST request' }).click();

    await expect(page.getByText('201 Created')).toBeVisible();
    await expect(page.getByText('proj-demo-1234')).toBeVisible();
    await page.screenshot({ path: 'test-results/api-playground-response.png' });

    await expectHealthyPage(applicationErrors);
  });
});
