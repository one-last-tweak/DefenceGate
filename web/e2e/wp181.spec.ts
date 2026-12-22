import { expect, test } from '@playwright/test';
import { visit } from './helpers';

/**
 * WP-181 (owner, 22 Dec 2026): every list draws its titles in one colour, the ink of the text, never the green of a text link. Tender titles
 * start with what is bought, not with the country (the title rule itself: lib/wp130.check.ts). The demo data has no digest issue, so /digest is not in the list.
 */
test('list titles have the colour of the text, on every list', async ({ page }) => {
  for (const path of ['/tenders', '/funding', '/buyers', '/suppliers', '/changes']) {
    await visit(page, path, { title: /.+/, h1: /.+/ });
    const s = await page.evaluate(() => {
      const links = [...document.querySelectorAll('main a')].filter((a) => /^\/(tenders|funding|buyers|suppliers)\/[^/?]+$/.test(a.getAttribute('href') ?? '')
        && parseFloat(getComputedStyle(a).fontSize) >= 18);
      return { n: links.length, other: links.filter((a) => getComputedStyle(a).color !== getComputedStyle(document.body).color).map((a) => (a.textContent ?? '').slice(0, 60)) };
    });
    expect(s.n, `${path}: titles`).toBeGreaterThan(0);
    expect(s.other, `${path}: titles in another colour`).toEqual([]);
  }
});
