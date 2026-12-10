import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * The actions the repository allows (GitHub › Settings › Actions › General: "Allow
 * SorrowMmussy, and select non-SorrowMmussy, actions and reusable workflows" with
 * "Allow actions created by GitHub" and the pattern below; "Require actions to be pinned to a
 * full-length commit SHA" on). A workflow that uses anything else would be stopped by GitHub:
 * add it here and in the setting together (SECURITY.md, "Supply chain").
 */
const ALLOWED = [/^actions\/[\w.-]+$/, /^github\/[\w.-]+$/, /^dependabot\/fetch-metadata$/];

const dir = new URL('../../.github/workflows/', import.meta.url);
const workflows = readdirSync(dir).filter((file) => /\.ya?ml$/.test(file));
const uses = workflows.flatMap((file) =>
  [...readFileSync(new URL(file, dir), 'utf8').matchAll(/^\s*(?:-\s*)?uses:\s*(\S+)(.*)$/gm)].map((match) => ({
    file,
    action: match[1],
    comment: match[2],
  })),
);

describe('GitHub Actions in the workflows', () => {
  it('are found', () => {
    expect(workflows.length).toBeGreaterThan(0);
    expect(uses.length).toBeGreaterThan(0);
  });

  it('are pinned to a full commit SHA, with the tag in a comment for Dependabot', () => {
    for (const { file, action, comment } of uses) {
      expect(action, file).toMatch(/^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/);
      expect(comment, `${file}: ${action}`).toMatch(/#\s*v\d/);
    }
  });

  it('come only from the owners the repository allows', () => {
    for (const { file, action } of uses) {
      const name = action.split('@')[0];
      expect(ALLOWED.some((pattern) => pattern.test(name)), `${file}: ${name}`).toBe(true);
    }
  });
});
