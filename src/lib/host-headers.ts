/**
 * The response headers a <meta> tag cannot set, as a `_headers` file (the format Cloudflare Pages
 * and Netlify read). Written into dist/ by the build only when the host can send headers
 * (src/data/host.ts). The page's own Content-Security-Policy stays in its <meta> tag (it holds
 * the script hashes of each page); the header policy below adds what only a header can do.
 * A browser enforces both policies.
 */
export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  // No other site may show these pages in a frame (clickjacking). X-Frame-Options for old browsers.
  'Content-Security-Policy': "frame-ancestors 'none'",
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  // Location only for the forecast's "Use my location", on this site; nothing else.
  'Permissions-Policy': 'geolocation=(self), camera=(), microphone=(), payment=(), usb=()',
  'Strict-Transport-Security': 'max-age=31536000',
  'Cross-Origin-Opener-Policy': 'same-origin',
};

/** The `_headers` file: every path gets the headers above. */
export function headersFile(headers: Readonly<Record<string, string>> = SECURITY_HEADERS): string {
  const lines = Object.entries(headers).map(([name, value]) => {
    if (/[\r\n]/.test(name + value)) throw new Error(`A header cannot hold a line break: ${name}`);
    return `  ${name}: ${value}`;
  });
  return ['# Written by the build (src/lib/host-headers.ts). Do not edit.', '/*', ...lines, ''].join('\n');
}
