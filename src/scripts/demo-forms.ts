// Demo forms: check the fields, then show the thank-you message. Nothing is sent anywhere.
// A real form needs a backend that repeats these checks: see SECURITY.md.
import { validateForm, type FormError, type FormRules } from '../lib/forms';
import { readPrefill } from '../lib/params';

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const isControl = (el: unknown): el is Control =>
  el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement;

const list = (value: string | undefined): string[] => (value ? value.split(',').filter(Boolean) : []);

function initDemoForm(form: HTMLFormElement): void {
  const rules: FormRules = {
    required: list(form.dataset.required),
    either: list(form.dataset.either),
    email: list(form.dataset.email),
  };
  const messages: Record<FormError, string> = {
    required: form.dataset.msgRequired ?? '',
    either: form.dataset.msgEither ?? '',
    email: form.dataset.msgEmail ?? '',
  };
  const control = (name: string): Control | null => {
    const el = form.elements.namedItem(name);
    return isControl(el) ? el : null;
  };
  const errorSlot = (el: Control) => document.getElementById(`${el.id}-error`);
  const showError = (el: Control, message: string) => {
    el.setAttribute('aria-invalid', 'true');
    const slot = errorSlot(el);
    if (slot) {
      slot.textContent = message;
      slot.hidden = false;
    }
  };
  const clearError = (el: Control) => {
    el.removeAttribute('aria-invalid');
    const slot = errorSlot(el);
    if (slot) {
      slot.textContent = '';
      slot.hidden = true;
    }
  };

  // Links from the calculators carry ?crop=…&ha=…: only those two, and only whitelisted values.
  const prefill = readPrefill(location.search);
  const crop = control('crop');
  const area = control('ha');
  if (crop && prefill.crop) crop.value = prefill.crop;
  if (area && prefill.ha !== null) area.value = String(prefill.ha);

  form.addEventListener('input', (event) => {
    if (isControl(event.target) && event.target.hasAttribute('aria-invalid')) clearError(event.target);
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const controls = Array.from(form.elements).filter(isControl);
    controls.forEach(clearError);
    const values = Object.fromEntries(controls.filter((el) => el.name).map((el) => [el.name, el.value]));
    const errors = validateForm(values, rules);
    errors.forEach(({ field, error }) => {
      const el = control(field);
      if (el) showError(el, messages[error]);
    });
    if (errors.length) {
      control(errors[0].field)?.focus();
      return;
    }
    const success = form.parentElement?.querySelector<HTMLElement>('[data-success]');
    form.hidden = true;
    if (success) {
      success.hidden = false;
      success.focus();
    }
  });
}

export function initDemoForms(): void {
  document.querySelectorAll<HTMLFormElement>('form[data-demo-form]').forEach(initDemoForm);
}
