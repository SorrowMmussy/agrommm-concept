/**
 * Where the site is served from. This is the one line to change when the site moves.
 *
 * - `github-pages` (today): GitHub Pages sends no headers of ours, so the Content-Security-Policy
 *   is a <meta> tag only, and `frame-ancestors`, HSTS, `nosniff` and `Permissions-Policy` are missing.
 * - `headers-file`: a host that reads a `_headers` file (Cloudflare Pages, Netlify). The build then
 *   writes dist/_headers with those headers (src/lib/host-headers.ts). Moving also needs the account
 *   on that host and the DNS change: see SECURITY.md.
 */
export type Host = 'github-pages' | 'headers-file';

export const host: Host = 'github-pages';
