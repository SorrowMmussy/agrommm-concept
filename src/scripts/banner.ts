// Preview banner: dismiss it and remember that (the layout's inline script reads the same key).
import { BANNER_DISMISSED_CLASS, BANNER_DISMISSED_VALUE, BANNER_STORAGE_KEY } from '../lib/banner';

export function initBanner(): void {
  document.querySelector<HTMLButtonElement>('[data-dismiss-banner]')?.addEventListener('click', () => {
    document.documentElement.classList.add(BANNER_DISMISSED_CLASS);
    try {
      localStorage.setItem(BANNER_STORAGE_KEY, BANNER_DISMISSED_VALUE);
    } catch {
      // Storage can be blocked (private mode): the banner is then hidden for this page view only.
    }
    document.getElementById('main')?.focus();
  });
}
