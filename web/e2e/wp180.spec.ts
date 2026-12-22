/** WP-180 (owner's choice B, 22 Dec 2026): in every form a question stands over or beside its answers, never under them. */
import { expect, test, type Page } from '@playwright/test';
import { visit } from './helpers';

/** The groups whose legend starts lower than their answers, and the fields whose label starts lower than the field. */
const upsideDown = (page: Page) => page.evaluate(() => {
  const top = (e: Element) => e.getBoundingClientRect().top;
  const pairs = [
    ...[...document.querySelectorAll('main fieldset')].map((f) => [f.querySelector(':scope > legend'), f.querySelector(':scope > .dg-opts')]),
    ...[...document.querySelectorAll('main .dg-field')].map((f) => [f.querySelector('.dg-label'), f.querySelector('input, select, textarea')]),
  ].filter(([q, a]) => q?.getClientRects().length && a?.getClientRects().length) as Element[][];
  // a label shorter than the field beside it is centred on it at most
  return { checked: pairs.length, wrong: pairs.filter(([q, a]) => top(q) > top(a) + a.getBoundingClientRect().height / 2).map(([q]) => q.textContent) };
});

test('the readiness check: every question of the five steps stands over or beside its answers', async ({ page }) => {
  await visit(page, '/readiness', { title: /readiness/i, h1: 'Readiness check' });
  await page.waitForLoadState('networkidle');
  const form = page.locator('main form.joined-stack');
  let checked = 0;
  for (let step = 1; step <= 5; step++) {
    await expect(page.locator('main').getByText(`Step ${step} of 5`, { exact: false }).first()).toBeVisible();
    const found = await upsideDown(page);
    expect(found.wrong, `step ${step}`).toEqual([]);
    checked += found.checked;
    if (step === 5) break;
    for (const s of await form.locator('select').all()) if (!(await s.inputValue())) await s.selectOption({ index: 1 });
    const open = form.locator('fieldset:has(input[type=radio]):not(:has(input[type=radio]:checked))');
    while (await open.count()) await open.first().locator('input[type=radio]').first().check({ force: true });
    await page.getByRole('button', { name: 'Next', exact: true }).click();
  }
  expect(checked).toBeGreaterThan(15);
});

for (const path of ['/readiness/supplier', '/tenders', '/funding', '/suppliers', '/buyers', '/changes', '/calendar', '/digest']) {
  test(`${path}: every question stands over or beside its answers`, async ({ page }) => {
    await visit(page, path, { title: /.+/, h1: /.+/ });
    expect((await upsideDown(page)).wrong).toEqual([]);
  });
}
