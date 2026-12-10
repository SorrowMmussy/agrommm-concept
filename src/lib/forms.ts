/**
 * Validation rules of the demo forms. The forms send nothing: a real backend
 * must repeat these checks on the server (see SECURITY.md).
 */
export type FormError = 'required' | 'either' | 'email';

export interface FormRules {
  /** Fields that must not be empty. */
  required: readonly string[];
  /** At least one of these must be filled in (phone or email). */
  either?: readonly string[];
  /** Fields that must look like an email address when filled in. */
  email?: readonly string[];
}

export interface FieldError {
  field: string;
  error: FormError;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const isEmail = (value: string): boolean => EMAIL.test(value.trim());

const filled = (values: Record<string, string>, name: string): boolean => (values[name] ?? '').trim() !== '';

/** Errors of a form, at most one per field, in the order of the rules. */
export function validateForm(values: Record<string, string>, rules: FormRules): FieldError[] {
  const errors = new Map<string, FormError>();
  for (const name of rules.required) if (!filled(values, name)) errors.set(name, 'required');
  if (rules.either?.length && !rules.either.some((name) => filled(values, name))) {
    errors.set(rules.either[0], 'either');
  }
  for (const name of rules.email ?? []) {
    if (filled(values, name) && !isEmail(values[name])) errors.set(name, 'email');
  }
  return [...errors].map(([field, error]) => ({ field, error }));
}
