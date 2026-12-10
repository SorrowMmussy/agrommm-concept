// Trusted Types (https://developer.mozilla.org/docs/Web/API/Trusted_Types_API). The page's policy
// (astro.config.ts) says `require-trusted-types-for 'script'`: the browser refuses any plain string
// written into an HTML sink (innerHTML, outerHTML, insertAdjacentHTML, …) unless a Trusted Types
// policy lets it through, and it refuses every string for a script sink.
// Our own code writes no HTML (text goes in with textContent). Leaflet does, for its buttons and its
// credit line. The one policy, "default", lets exactly those strings through, a fixed list, and refuses
// everything else: a string from anywhere else can never become HTML or a script.

/** The part of the browser's `trustedTypes` object used here (TypeScript's DOM types do not have it yet). */
interface TrustedTypesFactory {
  defaultPolicy: unknown;
  createPolicy(name: string, rules: { createHTML: (input: string) => string | null }): unknown;
}

/** The rule of the policy: a string on the list passes unchanged; anything else is refused (null). */
export const htmlGate =
  (allowed: ReadonlySet<string>) =>
  (input: string): string | null =>
    allowed.has(input) ? input : null;

/**
 * Installs the default policy, once per page, letting through exactly the strings in `allowed`.
 * Call it before the code that writes HTML is loaded. Browsers without Trusted Types skip it
 * (they also ignore the policy line).
 */
export function installHtmlPolicy(allowed: ReadonlySet<string>): void {
  const factory = (globalThis as { trustedTypes?: TrustedTypesFactory }).trustedTypes;
  if (!factory || factory.defaultPolicy) return;
  factory.createPolicy('default', { createHTML: htmlGate(allowed) });
}
