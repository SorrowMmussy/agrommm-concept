// Small site behaviours: banner, mobile menu, reveal, carousel, demo forms, lazy charts.

// Preview banner
document.querySelector<HTMLButtonElement>('[data-dismiss-banner]')?.addEventListener('click', () => {
  document.documentElement.classList.add('banner-dismissed');
  try { localStorage.setItem('agrommm-banner', 'off'); } catch {}
  document.getElementById('main')?.focus();
});

// Mobile menu
const toggle = document.querySelector<HTMLButtonElement>('[data-menu-toggle]');
const panel = document.querySelector<HTMLElement>('[data-mobile-nav]');
if (toggle && panel) {
  const set = (open: boolean) => {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', (open ? toggle.dataset.labelClose : toggle.dataset.labelOpen) ?? '');
    panel.classList.toggle('hidden', !open);
  };
  toggle.addEventListener('click', () => set(toggle.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') { set(false); toggle.focus(); }
  });
  panel.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => set(false)));
}

// Reveal on scroll
const reveal = document.querySelectorAll<HTMLElement>('[data-reveal]');
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px' });
  reveal.forEach((el) => io.observe(el));
} else reveal.forEach((el) => el.classList.add('is-visible'));

// Testimonial carousel (scroll-snap track + buttons)
document.querySelectorAll<HTMLElement>('[data-carousel]').forEach((root) => {
  const track = root.querySelector<HTMLElement>('[data-track]')!;
  const slides = Array.from(track.children) as HTMLElement[];
  const status = root.querySelector<HTMLElement>('[data-status]');
  const of = root.dataset.of ?? '/';
  let index = 0;
  const update = () => { if (status) status.textContent = `${index + 1} ${of} ${slides.length}`; };
  const go = (i: number) => {
    index = (i + slides.length) % slides.length;
    track.scrollTo({ left: slides[index].offsetLeft - track.offsetLeft, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    update();
  };
  root.querySelector('[data-prev]')?.addEventListener('click', () => go(index - 1));
  root.querySelector('[data-next]')?.addEventListener('click', () => go(index + 1));
  let t: number | undefined;
  track.addEventListener('scroll', () => {
    clearTimeout(t);
    t = window.setTimeout(() => {
      const x = track.scrollLeft;
      let best = 0;
      slides.forEach((s, i) => { if (Math.abs(s.offsetLeft - track.offsetLeft - x) < Math.abs(slides[best].offsetLeft - track.offsetLeft - x)) best = i; });
      index = best; update();
    }, 80);
  });
  update();
});

// Demo forms: validate, then show a success message. Nothing is sent.
document.querySelectorAll<HTMLFormElement>('form[data-demo-form]').forEach((form) => {
  const params = new URLSearchParams(location.search);
  for (const [k, v] of params) {
    const el = form.elements.namedItem(k);
    if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) el.value = v;
  }
  const showError = (el: HTMLElement, msg: string) => {
    el.setAttribute('aria-invalid', 'true');
    const err = document.getElementById(`${el.id}-error`);
    if (err) { err.textContent = msg; err.hidden = false; }
  };
  const clear = (el: HTMLElement) => {
    el.removeAttribute('aria-invalid');
    const err = document.getElementById(`${el.id}-error`);
    if (err) { err.textContent = ''; err.hidden = true; }
  };
  form.addEventListener('input', (e) => { const el = e.target as HTMLElement; if (el.getAttribute('aria-invalid')) clear(el); });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let first: HTMLElement | null = null;
    form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-required]').forEach((el) => {
      clear(el);
      if (!el.value.trim()) { showError(el, form.dataset.msgRequired ?? ''); first ??= el; }
    });
    const either = form.dataset.either?.split(',');
    if (either) {
      const els = either.map((n) => form.elements.namedItem(n) as HTMLInputElement);
      if (els.every((el) => !el.value.trim())) { showError(els[0], form.dataset.msgEither ?? ''); first ??= els[0]; }
    }
    if (first) { (first as HTMLElement).focus(); return; }
    const success = form.parentElement?.querySelector<HTMLElement>('[data-success]');
    form.hidden = true;
    if (success) { success.hidden = false; success.focus(); }
  });
});

// Charts: load Chart.js only when a chart scrolls into view.
const charts = document.querySelectorAll<HTMLCanvasElement>('canvas[data-chart]');
if (charts.length) {
  const io = new IntersectionObserver(async (entries) => {
    const visible = entries.filter((e) => e.isIntersecting).map((e) => e.target as HTMLCanvasElement);
    if (!visible.length) return;
    const { renderChart } = await import('./charts');
    visible.forEach((c) => { io.unobserve(c); renderChart(c); });
  }, { rootMargin: '200px' });
  charts.forEach((c) => io.observe(c));
}
