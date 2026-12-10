// Small DOM helpers shared by the page scripts.

/** An element that must exist. A missing one is a bug in the page, so fail loudly. */
export function must<T extends Element>(root: ParentNode, selector: string): T {
  const el = root.querySelector<T>(selector);
  if (!el) throw new Error(`Missing element: ${selector}`);
  return el;
}

/** Read the JSON the page put in a data attribute (written by our own build, see the matching view). */
export function readConfig<T>(el: HTMLElement, name: string): T {
  const raw = el.dataset[name];
  if (!raw) throw new Error(`Missing data-${name}`);
  return JSON.parse(raw) as T;
}

/**
 * Writer for the `[data-out="key"]` slots inside `root`. Text only: values are
 * set with textContent, never as HTML.
 */
export function outputs<K extends string>(root: ParentNode): (values: Partial<Record<K, string>>) => void {
  const slots = new Map<string, HTMLElement[]>();
  root.querySelectorAll<HTMLElement>('[data-out]').forEach((el) => {
    const key = el.dataset.out ?? '';
    slots.set(key, [...(slots.get(key) ?? []), el]);
  });
  return (values) => {
    for (const [key, text] of Object.entries<string | undefined>(values)) {
      if (text !== undefined) slots.get(key)?.forEach((el) => (el.textContent = text));
    }
  };
}

/** The checked radio of a group, by name, without building a selector from data. */
export const checkedValue = (radios: Iterable<HTMLInputElement>): string | null => {
  for (const radio of radios) if (radio.checked) return radio.value;
  return null;
};

export const prefersReducedMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
