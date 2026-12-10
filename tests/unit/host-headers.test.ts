import { describe, expect, it } from 'vitest';
import { headersFile, SECURITY_HEADERS } from '../../src/lib/host-headers';

describe('the _headers file for a host that can send headers', () => {
  const file = headersFile();

  it('applies every header to every path', () => {
    const lines = file.split('\n');
    expect(lines).toContain('/*');
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) expect(lines).toContain(`  ${name}: ${value}`);
  });

  it('adds what a <meta> policy cannot: no framing, nosniff, HSTS', () => {
    expect(file).toMatch(/Content-Security-Policy: frame-ancestors 'none'/);
    expect(file).toMatch(/X-Content-Type-Options: nosniff/);
    expect(file).toMatch(/Strict-Transport-Security: max-age=\d{8,}/);
  });

  it('allows the location only to the site itself (the forecast)', () => {
    expect(SECURITY_HEADERS['Permissions-Policy']).toMatch(/geolocation=\(self\)/);
  });

  it('keeps the referrer policy of the pages', () => {
    expect(SECURITY_HEADERS['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
  });

  it('refuses a header with a line break', () => {
    expect(() => headersFile({ 'X-Test': 'a\nSet-Cookie: x=1' })).toThrow();
  });
});
