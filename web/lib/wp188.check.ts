/**
 * Self-check of WP-188's cache sweep (web/gate.cjs): API answers not written for the given time are deleted, newer ones and
 * folders stay, and a missing folder is not an error. Not part of the app. Run with `npm run check` (scripts/run-checks.mjs), from web/.
 */
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { sweep } = require(join(process.cwd(), 'gate.cjs')) as { sweep: (dir: string, maxAgeMs: number) => Promise<number> };

(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dgsweep-'));
  try {
    const old = new Date(Date.now() - 7 * 3600_000);
    for (const name of ['old', 'new']) writeFileSync(join(dir, name), '{}');
    mkdirSync(join(dir, 'folder'));
    utimesSync(join(dir, 'old'), old, old);
    utimesSync(join(dir, 'folder'), old, old);
    assert.equal(await sweep(dir, 6 * 3600_000), 1);
    assert.deepEqual(['old', 'new', 'folder'].map((n) => existsSync(join(dir, n))), [false, true, true]);
    assert.equal(await sweep(join(dir, 'missing'), 0), 0);
    console.log('wp188 self-check passed');
  } finally { rmSync(dir, { recursive: true, force: true }); }
})().catch((e) => { console.error(e); process.exit(1); });
