import { describe, expect, it } from 'vitest';
import { isEmail, validateForm, type FormRules } from '../../src/lib/forms';

const rules: FormRules = { required: ['name', 'message'], either: ['phone', 'email'], email: ['email'] };

describe('isEmail', () => {
  it('accepts ordinary addresses', () => {
    for (const ok of ['jonas@ukis.lt', 'a.b+c@sub.example.com', ' padded@farm.lt ']) expect(isEmail(ok), ok).toBe(true);
  });
  it('rejects what is clearly not one', () => {
    for (const bad of ['', 'jonas', 'jonas@', '@ukis.lt', 'jonas@ukis', 'jo nas@ukis.lt', 'jonas@ukis.l']) expect(isEmail(bad), bad).toBe(false);
  });
});

describe('validateForm', () => {
  it('passes a complete form', () => {
    expect(validateForm({ name: 'Jonas', message: '120 ha', phone: '+370 600 00000', email: '' }, rules)).toEqual([]);
    expect(validateForm({ name: 'Jonas', message: '120 ha', phone: '', email: 'jonas@ukis.lt' }, rules)).toEqual([]);
  });

  it('reports empty required fields, in the order of the form', () => {
    expect(validateForm({ name: ' ', message: '', phone: '1', email: '' }, rules)).toEqual([
      { field: 'name', error: 'required' },
      { field: 'message', error: 'required' },
    ]);
  });

  it('asks for a phone or an email when both are empty, on the first of them', () => {
    expect(validateForm({ name: 'J', message: 'm', phone: '', email: '  ' }, rules)).toEqual([{ field: 'phone', error: 'either' }]);
  });

  it('checks the email only when one was typed', () => {
    expect(validateForm({ name: 'J', message: 'm', phone: '1', email: 'not-an-email' }, rules)).toEqual([{ field: 'email', error: 'email' }]);
  });

  it('treats missing fields as empty', () => {
    expect(validateForm({}, rules).map((e) => e.field)).toEqual(['name', 'message', 'phone']);
  });

  it('gives one error per field', () => {
    const strict: FormRules = { required: ['email'], email: ['email'] };
    expect(validateForm({ email: '' }, strict)).toEqual([{ field: 'email', error: 'required' }]);
    expect(validateForm({ email: 'x' }, strict)).toEqual([{ field: 'email', error: 'email' }]);
  });
});
