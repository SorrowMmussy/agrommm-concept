// Testimonial carousel: a scroll-snap track with previous / next buttons and a "2 of 4" status.
import { nearestIndex, wrapIndex } from '../lib/carousel';
import { fill } from '../lib/format';
import { prefersReducedMotion } from './dom';

const SCROLL_SETTLE_MS = 80;

function initCarousel(root: HTMLElement): void {
  const track = root.querySelector<HTMLElement>('[data-track]');
  if (!track) return;
  const slides = Array.from(track.children) as HTMLElement[];
  const status = root.querySelector<HTMLElement>('[data-status]');
  const template = root.dataset.statusTemplate ?? '{n} / {total}';
  let index = 0;

  const offsets = () => slides.map((slide) => slide.offsetLeft - track.offsetLeft);
  const show = () => {
    if (status) status.textContent = fill(template, { n: index + 1, total: slides.length });
  };
  const go = (to: number) => {
    index = wrapIndex(to, slides.length);
    track.scrollTo({ left: offsets()[index], behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    show();
  };

  root.querySelector('[data-prev]')?.addEventListener('click', () => go(index - 1));
  root.querySelector('[data-next]')?.addEventListener('click', () => go(index + 1));

  // Swiping or scrolling the track by hand also moves the status.
  let settle: number | undefined;
  track.addEventListener('scroll', () => {
    window.clearTimeout(settle);
    settle = window.setTimeout(() => {
      index = nearestIndex(offsets(), track.scrollLeft);
      show();
    }, SCROLL_SETTLE_MS);
  }, { passive: true });

  show();
}

export function initCarousels(): void {
  document.querySelectorAll<HTMLElement>('[data-carousel]').forEach(initCarousel);
}
