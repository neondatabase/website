const { expect, test } = require('@playwright/test');

const {
  HEADER_LINK_CONTRACTS,
  HOME_AGENT_PROMPT_CONTRACT,
  PRICING_LINK_CONTRACTS,
} = require('./contracts');
const {
  expectAnalyticsEvents,
  expectClipboardText,
  expectHealthyPage,
  expectReactHandlerReady,
  installAnalyticsMock,
  installClipboardMock,
  openCriticalPage,
} = require('./helpers');

async function expectContractLink(page, contract) {
  const link = page.getByTestId(contract.testId);

  await expect(link, `${contract.id}: ${contract.name} is missing`).toBeVisible();
  await expect(link).toHaveAttribute('href', contract.expectedHref);
}

test.describe('critical acquisition journeys', () => {
  test('[TC-ACQ-002..005, TC-ACQ-009] homepage entry points work', async ({ isMobile, page }) => {
    await installAnalyticsMock(page);
    await installClipboardMock(page);
    const applicationErrors = await openCriticalPage(page, '/');

    await test.step(`${HOME_AGENT_PROMPT_CONTRACT.id}: ${HOME_AGENT_PROMPT_CONTRACT.name}`, async () => {
      const copyButton = page.getByTestId(HOME_AGENT_PROMPT_CONTRACT.testId);

      await expect(copyButton, `${HOME_AGENT_PROMPT_CONTRACT.name} is missing`).toBeVisible();
      // The accessible name must contain the visible label (WCAG 2.5.3).
      await expect(copyButton).toHaveAccessibleName('Copy prompt');
      await expectReactHandlerReady(copyButton, 'onClick');
      await copyButton.click();
      await expectClipboardText(page, HOME_AGENT_PROMPT_CONTRACT.expectedText);
      await expect(copyButton).toHaveAccessibleName('Prompt copied');
      await expectAnalyticsEvents(page, [HOME_AGENT_PROMPT_CONTRACT.expectedEvent]);
    });

    const headerContracts = isMobile ? HEADER_LINK_CONTRACTS.mobile : HEADER_LINK_CONTRACTS.desktop;

    if (isMobile) {
      const menuToggle = page.getByTestId('mobile-menu-toggle');
      await expect(menuToggle).toBeVisible();
      await menuToggle.click();
      await expect(menuToggle).toHaveAttribute('aria-label', 'Close menu');
    }

    for (const contract of headerContracts) {
      await test.step(`${contract.id}: ${contract.name}`, async () => {
        await expectContractLink(page, contract);
      });
    }

    if (isMobile) {
      const menuToggle = page.getByTestId('mobile-menu-toggle');
      await menuToggle.click();
      await expect(menuToggle).toHaveAttribute('aria-label', 'Open menu');
    }

    await expectHealthyPage(applicationErrors);
  });

  test('[TC-ACQ-006..008] pricing plans preserve signup and billing destinations', async ({
    page,
  }) => {
    const applicationErrors = await openCriticalPage(page, '/pricing');

    await expect(page.getByRole('heading', { level: 1, name: 'Neon pricing' })).toBeVisible();

    for (const contract of PRICING_LINK_CONTRACTS) {
      await test.step(`${contract.id}: ${contract.name}`, async () => {
        await expectContractLink(page, contract);
      });
    }

    await expectHealthyPage(applicationErrors);
  });
});
