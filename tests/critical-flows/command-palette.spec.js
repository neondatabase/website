const { expect, test } = require('@playwright/test');

const { COMMAND_PALETTE_CONTRACT: CONTRACT } = require('./contracts');
const { expectHealthyPage, expectReactHandlerReady, openCriticalPage } = require('./helpers');

// The palette's site-wide triggers only exist when the server was built or
// started with the flag on, e.g.
//   NEXT_PUBLIC_SITE_COMMAND_PALETTE=true npx playwright test command-palette
test.skip(
  process.env[CONTRACT.flag] !== 'true',
  `${CONTRACT.flag} is not "true", so the site-wide palette is off`
);

// Answer every search from the contract, so no run depends on neon-agent.
// Returns the list of queries the page sent.
async function mockSiteSearch(page) {
  const queries = [];
  await page.route('**/api/search', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.fallback();
      return;
    }
    const body = route.request().postDataJSON() ?? {};
    queries.push(body.query);
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ hits: CONTRACT.mockHits }),
    });
  });
  return queries;
}

// The modal is a lazy chunk; on a cold dev server its first compile can take
// longer than the default 10s expect timeout.
const FIRST_OPEN_TIMEOUT = 30000;

function paletteDialog(page) {
  return page.getByRole('dialog', { name: CONTRACT.dialogName });
}

function visibleTrigger(page) {
  // Docs-style variants wrap their button, so pick the focusable element either way.
  return page
    .locator(
      'button[data-test="command-palette-trigger"]:visible, [data-test="command-palette-trigger"] button:visible'
    )
    .first();
}

async function openFromTrigger(page) {
  const trigger = visibleTrigger(page);
  await expect(trigger).toBeVisible();
  await expect(trigger).toHaveAttribute('aria-keyshortcuts', /Meta\+K/);
  await expectReactHandlerReady(trigger, 'onClick');
  await trigger.click();
  await expect(paletteDialog(page)).toBeVisible({ timeout: FIRST_OPEN_TIMEOUT });
  return trigger;
}

async function focusInput(page, hasTouch) {
  const input = paletteDialog(page).getByRole('combobox');
  await expect(input).toBeVisible();
  // Headless UI skips initial focus on touch devices so the keyboard stays closed.
  if (hasTouch) {
    await input.tap();
  } else {
    await expect(input).toBeFocused();
  }
  return input;
}

test.describe('site-wide command palette', () => {
  test(`[${CONTRACT.id}] the shortcut opens Search Neon on the homepage`, async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'Phones have no keyboard shortcut');
    await mockSiteSearch(page);
    const applicationErrors = await openCriticalPage(page, CONTRACT.homePath);
    await expectReactHandlerReady(visibleTrigger(page), 'onClick');

    await page.keyboard.press('ControlOrMeta+k');

    await expect(paletteDialog(page)).toBeVisible({ timeout: FIRST_OPEN_TIMEOUT });
    await expect(paletteDialog(page).getByRole('combobox')).toBeFocused();

    await page.keyboard.press('ControlOrMeta+k');
    await expect(paletteDialog(page)).toBeHidden();
    await expectHealthyPage(applicationErrors);
  });

  test(`[${CONTRACT.id}-EMPTY] the empty state lists the products without searching`, async ({
    page,
    hasTouch,
  }) => {
    const queries = await mockSiteSearch(page);
    const applicationErrors = await openCriticalPage(page, CONTRACT.homePath);

    await openFromTrigger(page);
    await focusInput(page, hasTouch);

    const products = paletteDialog(page).locator(
      `[data-test="command-palette-group"][data-group="${CONTRACT.emptyStateGroup}"]`
    );
    await expect(products).toBeVisible();
    await expect(
      products.locator('[data-test="command-palette-item"]', {
        hasText: CONTRACT.emptyStateProduct,
      })
    ).toHaveCount(1);
    expect(queries).toEqual([]);
    await expectHealthyPage(applicationErrors);
  });

  test(`[${CONTRACT.id}-MATCH] a product query shows the local product first and opens it`, async ({
    page,
    hasTouch,
  }) => {
    const queries = await mockSiteSearch(page);
    const applicationErrors = await openCriticalPage(page, CONTRACT.homePath);

    await openFromTrigger(page);
    const input = await focusInput(page, hasTouch);
    await page.keyboard.type(CONTRACT.query);
    await expect(input).toHaveValue(CONTRACT.query);

    const items = paletteDialog(page).locator('[data-test="command-palette-item"]');
    await expect(items.first()).toContainText(CONTRACT.emptyStateProduct);
    // Server hits arrive below the local group, grouped by category.
    await expect(
      paletteDialog(page).locator('[data-test="command-palette-group"][data-group="docs"]')
    ).toContainText(CONTRACT.mockHits[0].title);
    expect(queries).toContain(CONTRACT.query);

    if (hasTouch) {
      await items.first().tap();
    } else {
      await expect(input).toHaveAttribute('aria-activedescendant', /.+/);
      await page.keyboard.press('Enter');
    }
    await expect(page).toHaveURL(new RegExp(`${CONTRACT.expectedHref}(?:[?#]|$)`));
    await expectHealthyPage(applicationErrors);
  });

  test(`[${CONTRACT.id}-FOCUS] Escape closes the palette and returns focus to the trigger`, async ({
    page,
    hasTouch,
  }) => {
    test.skip(hasTouch, 'Touch devices close the sheet with its close control');
    await mockSiteSearch(page);
    const applicationErrors = await openCriticalPage(page, CONTRACT.homePath);

    const trigger = await openFromTrigger(page);
    const input = await focusInput(page, hasTouch);
    await page.keyboard.type(CONTRACT.query);

    // The first Escape clears the query, the second closes.
    await page.keyboard.press('Escape');
    await expect(input).toHaveValue('');
    await expect(paletteDialog(page)).toBeVisible();
    await page.keyboard.press('Escape');

    await expect(paletteDialog(page)).toBeHidden();
    await expect(trigger).toBeFocused();
    await expectHealthyPage(applicationErrors);
  });

  test(`[${CONTRACT.id}-DOCS] docs pages open exactly one palette`, async ({ page, isMobile }) => {
    await mockSiteSearch(page);
    const applicationErrors = await openCriticalPage(page, CONTRACT.docsPath);

    if (isMobile) {
      await openFromTrigger(page);
    } else {
      // Docs mount a trigger in the header and another in the mobile menu.
      await expectReactHandlerReady(
        page.locator('[data-test="docs-search-trigger"]:visible').first(),
        'onClick'
      );
      await page.keyboard.press('ControlOrMeta+k');
    }

    await expect(paletteDialog(page)).toBeVisible({ timeout: FIRST_OPEN_TIMEOUT });
    await expect(page.getByRole('dialog', { name: CONTRACT.dialogName })).toHaveCount(1);
    await expect(page.locator('[data-test="docs-search-input"]')).toHaveCount(1);
    await expectHealthyPage(applicationErrors);
  });

  test(`[${CONTRACT.id}-THEME] Switch theme only shows where the page can switch`, async ({
    page,
    hasTouch,
    isMobile,
  }) => {
    await mockSiteSearch(page);
    const applicationErrors = await openCriticalPage(page, CONTRACT.homePath);
    const themeItem = paletteDialog(page).locator('[data-test="command-palette-item"]', {
      hasText: 'Switch theme',
    });

    // Marketing pages force dark, so the action would only flip the theme saved for docs.
    await openFromTrigger(page);
    await focusInput(page, hasTouch);
    await expect(
      paletteDialog(page).locator('[data-test="command-palette-group"][data-group="actions"]')
    ).toBeVisible();
    await expect(themeItem).toHaveCount(0);

    await page.keyboard.press('Escape');
    await expect(paletteDialog(page)).toBeHidden();
    await page.goto(CONTRACT.docsPath);
    if (isMobile) {
      await openFromTrigger(page);
    } else {
      await expectReactHandlerReady(
        page.locator('[data-test="docs-search-trigger"]:visible').first(),
        'onClick'
      );
      await page.keyboard.press('ControlOrMeta+k');
      await expect(paletteDialog(page)).toBeVisible({ timeout: FIRST_OPEN_TIMEOUT });
    }
    await focusInput(page, hasTouch);
    await expect(themeItem).toHaveCount(1);
    await expectHealthyPage(applicationErrors);
  });

  test(`[${CONTRACT.id}-MOBILE] phones get a full-screen sheet with a 16px input`, async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, 'The sheet layout applies below the sm breakpoint');
    await mockSiteSearch(page);
    const applicationErrors = await openCriticalPage(page, CONTRACT.homePath);

    await openFromTrigger(page);
    const input = paletteDialog(page).getByRole('combobox');
    await expect(input).toBeVisible();

    const viewport = page.viewportSize();
    // The panel is the input's nearest ancestor that spans the results too.
    const panel = await input.evaluateHandle((node) => {
      let current = node.parentElement;
      while (
        current &&
        !current.querySelector('[role="listbox"], [data-test="command-palette-group"]')
      ) {
        current = current.parentElement;
      }
      return current ?? node;
    });
    const box = await panel.asElement().boundingBox();
    expect(box).not.toBeNull();
    expect(box.x).toBeLessThanOrEqual(1);
    expect(box.y).toBeLessThanOrEqual(1);
    expect(box.width).toBeGreaterThanOrEqual(viewport.width - 2);
    expect(box.height).toBeGreaterThanOrEqual(viewport.height - 2);

    const inputBox = await input.boundingBox();
    expect(inputBox.y).toBeLessThan(viewport.height / 4);
    // iOS Safari zooms in on focus for inputs under 16px.
    const fontSize = await input.evaluate((node) => parseFloat(getComputedStyle(node).fontSize));
    expect(fontSize).toBeGreaterThanOrEqual(16);
    await expectHealthyPage(applicationErrors);
  });
});
