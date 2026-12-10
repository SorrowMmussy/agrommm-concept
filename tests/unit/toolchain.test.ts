import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const root = new URL('../../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), 'utf8');
const pkg = JSON.parse(read('package.json')) as {
  engines: { node: string };
  devDependencies: Record<string, string>;
};
const lock = JSON.parse(read('package-lock.json')) as { packages: Record<string, { engines?: { node: string } }> };
/** First whole number in a version range: `>=26.0.0` → 26, `^26.6.11` → 26. */
const major = (range: string): number => Number(/\d+/.exec(range)?.[0]);

describe('Node version', () => {
  // The types describe one Node major. If they ran ahead of the Node that builds the site, code could
  // use an API that is not there; if they lagged, they would hide the newer one. CI uses .nvmrc.
  it('is the same major in engines, .nvmrc and @types/node', () => {
    const ci = major(read('.nvmrc'));
    expect(major(pkg.engines.node)).toBe(ci);
    expect(major(pkg.devDependencies['@types/node'])).toBe(ci);
  });
  it('is the same in package.json and the lockfile', () => {
    expect(lock.packages['']?.engines?.node).toBe(pkg.engines.node);
  });
  it('is met by the Node running the tests', () => {
    expect(major(process.versions.node)).toBeGreaterThanOrEqual(major(pkg.engines.node));
  });
});
