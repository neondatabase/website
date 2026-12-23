const { test, expect } = require('@playwright/test');

const { expectHealthyPage, openCriticalPage } = require('./helpers');

test.use({
  video: 'on',
  screenshot: 'on',
});

test.describe('CLI Reference Interactive Command Builder', () => {
  test('opens command builder on /docs/cli/branches and updates neon command live', async ({
    page,
  }) => {
    const applicationErrors = await openCriticalPage(page, '/docs/cli/branches');

    const buildButton = page.getByRole('button', { name: 'Build command' }).first();
    await expect(buildButton).toBeVisible();
    await page.screenshot({ path: 'test-results/cli-builder-collapsed.png' });

    await buildButton.click();
    const output = page.locator('[data-testid="cli-builder-output"]').first();
    await expect(output).toBeVisible();

    const projectIdInput = page.getByPlaceholder(/Enter project-id|nearest \.neon/i).first();
    await projectIdInput.fill('solitary-leaf-288182');

    await expect(output).toContainText('--project-id solitary-leaf-288182');
    await page.getByRole('button', { name: 'npx neonctl' }).first().click();
    await expect(output).toContainText('npx neonctl branches');

    await page.screenshot({ path: 'test-results/cli-builder-open.png' });

    await expectHealthyPage(applicationErrors);
  });
});
