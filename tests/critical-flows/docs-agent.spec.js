const { randomUUID } = require('node:crypto');

const { expect, test } = require('@playwright/test');

const ready = (page) => page.getByRole('button', { name: 'Upvote Message' });
const input = (page) => page.getByRole('textbox', { name: 'How do I get started?' });
const path = '/docs/get-started/why-neon';
const inkeep = (url) =>
  /(^|\.)inkeep\.(com|ai|dev)$/.test(url.hostname) ||
  /(?:@inkeep|inkeep_cxkit|inkeep-cxkit|\/inkeep\/css\/)/i.test(decodeURIComponent(url.pathname));

// These tests send synthetic questions only to an explicitly enabled local or preview deployment.
test.describe('Neon Docs chat', () => {
  test.skip(process.env.TEST_NEON_DOCS_CHAT !== '1', 'Requires the enabled Docs preview');
  test.beforeEach(async ({ baseURL }) => {
    if (!baseURL || /(^|\.)neon\.(com|tech)$/.test(new URL(baseURL).hostname)) {
      throw Error('Use a local or preview website with an isolated Function');
    }
  });

  test('shares a frozen answer, forks a follow-up, records feedback and clears', async ({
    page,
    browser,
    baseURL,
    context,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Cross-context clipboard permissions require Chromium');
    test.setTimeout(180000);
    const rejected = [];
    const observe = async (ctx) => {
      await ctx.route(inkeep, async (route) => {
        rejected.push(new URL(route.request().url()).hostname);
        await route.abort();
      });
    };
    await observe(context);
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: baseURL });
    await page.goto(path + '?chatId=conv_old', { waitUntil: 'domcontentloaded' });
    const box = input(page);
    await expect(box).toBeFocused();
    const branch = 'preview-' + randomUUID().slice(0, 8);
    await box.fill(
      `My development branch is named ${branch}. Where do I find its connection string?`
    );
    await box.press('Shift+Enter');
    await expect(box).toHaveValue(/\n$/);
    await box.press('Enter');
    await expect(ready(page)).toBeVisible({ timeout: 75000 });
    await ready(page).click();
    await expect(page.getByRole('status')).toHaveText('Feedback saved');
    await page.getByRole('button', { name: 'Copy Message' }).click();
    await expect(page.getByRole('status')).toHaveText('Message copied');
    await page.getByRole('button', { name: 'Share' }).click();
    await expect(page.getByRole('status')).toHaveText('Link copied');
    const link = new URL(await page.evaluate(() => navigator.clipboard.readText()));
    expect(link.origin).toBe(new URL(baseURL).origin);
    expect([...link.searchParams.keys()]).toEqual(['conversationId']);
    expect(link.searchParams.get('conversationId')).toMatch(/^snapshot_[a-f0-9-]{36}$/);
    const reader = await browser.newContext({ baseURL });
    try {
      await observe(reader);
      const tab = await reader.newPage();
      await tab.goto(link.href, { waitUntil: 'domcontentloaded' });
      await expect(ready(tab)).toHaveCount(1);
      await tab.getByRole('button', { name: 'Downvote Message' }).click();
      await expect(tab.getByRole('status')).toHaveText('Feedback saved');
      const followup =
        'Which exact development branch name did I give you earlier? Just reply with the name.';
      await input(tab).fill(followup);
      await input(tab).press('Enter');
      await expect(ready(tab)).toHaveCount(2, { timeout: 75000 });
      const transcript = await tab.getByRole('log').innerText();
      expect(transcript.split(followup)[1]).toContain(branch);
      await tab.goto(link.href, { waitUntil: 'domcontentloaded' });
      await expect(ready(tab)).toHaveCount(1);
      await page.getByRole('button', { name: 'Clear' }).click();
      await expect(ready(page)).toHaveCount(0);
      await page.getByRole('button', { name: 'Get help' }).click();
      await expect(page.getByRole('menuitem', { name: 'Neon Support' })).toBeVisible();
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      await expect(box).toBeHidden();
      await page.getByRole('button', { name: 'Ask AI about Neon' }).first().click();
      await expect(box).toBeVisible();
      await expect(ready(page)).toHaveCount(0);
      expect(rejected).toEqual([]);
    } finally {
      await reader.close();
    }
  });

  test('stops an answer and can send a follow-up in that chat', async ({ page }) => {
    test.setTimeout(150000);
    const unexpected = [];
    await page.route(inkeep, (route) => {
      unexpected.push(new URL(route.request().url()).hostname);
      return route.abort();
    });
    await page.goto(path + '?chatId=conv_old', { waitUntil: 'domcontentloaded' });
    await input(page).fill('How do I connect a Python app to Neon?');
    await input(page).press('Enter');
    const stopped = page.waitForResponse((res) => res.url().endsWith('/api/docs-chat/stop'));
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    expect((await stopped).ok()).toBe(true);
    await expect(ready(page)).toHaveCount(1, { timeout: 75000 });
    await input(page).fill('Where do I find the connection details?');
    await input(page).press('Enter');
    await expect(ready(page)).toHaveCount(2, { timeout: 75000 });
    expect(unexpected).toEqual([]);
  });

  test('retries an interrupted stream using the same submission and renders images as text', async ({
    page,
  }) => {
    const ids = [];
    const unexpected = [];
    await page.route(
      (url) => inkeep(url) || url.hostname === 'chat-image.example',
      (route) => {
        unexpected.push(new URL(route.request().url()).hostname);
        return route.abort();
      }
    );
    await page.route('**/api/docs-chat/send', (route) => {
      ids.push(route.request().postDataJSON().messageId);
      const frame = (event, data) => 'event: ' + event + '\ndata: ' + JSON.stringify(data) + '\n\n';
      const replyId = '12345678-aaaa-4000-8000-123456789abc';
      const body =
        frame('meta', { replyId }) +
        frame('text', { text: '![Diagram](https://chat-image.example/diagram.png)' }) +
        (ids.length > 1 ? frame('done', { replyId }) : '');
      return route.fulfill({ contentType: 'text/event-stream', body });
    });
    await page.goto(path + '?chatId=conv_old', { waitUntil: 'domcontentloaded' });
    await input(page).fill('Show the diagram');
    await input(page).press('Enter');
    await page.getByRole('button', { name: 'Retry sending message' }).click();
    await expect(ready(page)).toBeVisible();
    await expect(page.getByRole('log')).toContainText('Diagram');
    expect(ids).toHaveLength(2);
    expect(ids[0]).toBe(ids[1]);
    expect(unexpected).toEqual([]);
  });
});
