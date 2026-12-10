// Price calculator: reads the crop and the area, shows the quote. The maths lives in src/lib/pricing.ts.
import { cropIds, type CropId } from '../data/crops';
import { pricing, volumeDiscounts } from '../data/example-data';
import { documentLang } from '../i18n/config';
import { quoteTexts, type CalcConfig, type CalcOut } from '../lib/calculator-view';
import { formatters } from '../lib/format';
import { cropFromParam, quoteHref, readPrefill } from '../lib/params';
import { isAreaInRange, quote } from '../lib/pricing';
import { checkedValue, must, outputs, readConfig } from './dom';

export function initCalculator(root: HTMLElement): void {
  const config = readConfig<CalcConfig>(root, 'calc');
  const f = formatters(documentLang());
  const form = must<HTMLFormElement>(root, 'form');
  const area = must<HTMLInputElement>(root, '#ha');
  const error = must<HTMLElement>(root, '#ha-error');
  const result = must<HTMLElement>(root, '[data-result]');
  const quoteLink = must<HTMLAnchorElement>(root, '[data-quote]');
  const radios = Array.from(root.querySelectorAll<HTMLInputElement>('input[name="crop"]'));
  const write = outputs<CalcOut>(result);

  const selectedCrop = (): CropId => cropFromParam(checkedValue(radios)) ?? cropIds[0];

  // Links from the crop pages carry ?crop=…: whitelisted in src/lib/params.ts.
  const prefill = readPrefill(location.search);
  if (prefill.crop) radios.forEach((radio) => (radio.checked = radio.value === prefill.crop));
  if (prefill.ha !== null) area.value = String(prefill.ha);

  // The error text waits until the visitor leaves the field, then follows each keystroke until it is fixed.
  let errorShown = false;

  function update(leftField: boolean): void {
    const crop = selectedCrop();
    const hectares = area.valueAsNumber;
    const valid = isAreaInRange(hectares);
    errorShown = !valid && (errorShown || leftField);
    error.hidden = !errorShown;
    if (errorShown) area.setAttribute('aria-invalid', 'true');
    else area.removeAttribute('aria-invalid');
    // With an area we cannot use, the last figures stay but are greyed out.
    result.classList.toggle('opacity-50', !valid);
    quoteLink.href = quoteHref(config.askHref, crop, valid ? hectares : null);
    if (!valid) return;
    write(quoteTexts(quote(hectares, pricing[crop], volumeDiscounts), pricing[crop], f, config));
  }

  /** After a change by the visitor the address holds the same crop and area, so the link can be shared. */
  function onEdit(leftField: boolean): void {
    update(leftField);
    const hectares = area.valueAsNumber;
    if (isAreaInRange(hectares)) history.replaceState(null, '', quoteHref(location.pathname, selectedCrop(), hectares));
  }

  form.addEventListener('submit', (event) => event.preventDefault());
  form.addEventListener('input', () => onEdit(false));
  form.addEventListener('change', () => onEdit(true));
  update(false);
}
