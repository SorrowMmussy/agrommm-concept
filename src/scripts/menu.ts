// The header's two disclosures: the menu button below 1280 px, and the "Tools" list on wide screens.

/** Menu button: shows and hides the page links. */
function initMenuButton(): void {
  const toggle = document.querySelector<HTMLButtonElement>('[data-menu-toggle]');
  const panel = document.querySelector<HTMLElement>('[data-mobile-nav]');
  if (!toggle || !panel) return;

  const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';
  const setOpen = (open: boolean) => {
    const label = (open ? toggle.dataset.labelClose : toggle.dataset.labelOpen) ?? '';
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
    panel.hidden = !open;
  };

  toggle.addEventListener('click', () => setOpen(!isOpen()));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen()) {
      setOpen(false);
      toggle.focus();
    }
  });
  panel.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setOpen(false)));
}

/**
 * A menu group: a button that opens a short list of links under it.
 * Closes on Escape (focus goes back to the button), on a click elsewhere, and when focus leaves the group.
 */
function initNavGroup(group: HTMLElement): void {
  const button = group.querySelector<HTMLButtonElement>('button[aria-controls]');
  const panel = button ? document.getElementById(button.getAttribute('aria-controls') ?? '') : null;
  if (!button || !panel) return;

  const isOpen = () => button.getAttribute('aria-expanded') === 'true';
  const setOpen = (open: boolean) => {
    button.setAttribute('aria-expanded', String(open));
    panel.hidden = !open;
  };

  button.addEventListener('click', () => setOpen(!isOpen()));
  group.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen()) {
      setOpen(false);
      button.focus();
    } else if (event.key === 'ArrowDown' && event.target === button) {
      event.preventDefault();
      setOpen(true);
      panel.querySelector<HTMLAnchorElement>('a')?.focus();
    }
  });
  group.addEventListener('focusout', (event) => {
    if (event.relatedTarget instanceof Node && !group.contains(event.relatedTarget)) setOpen(false);
  });
  document.addEventListener('pointerdown', (event) => {
    if (isOpen() && event.target instanceof Node && !group.contains(event.target)) setOpen(false);
  });
}

export function initMenu(): void {
  initMenuButton();
  document.querySelectorAll<HTMLElement>('[data-nav-group]').forEach(initNavGroup);
}
