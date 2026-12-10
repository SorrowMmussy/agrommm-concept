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

  function update(): void {
    const crop = selectedCrop();
    const hectares = area.valueAsNumber;
    const valid = isAreaInRange(hectares);
    error.hidden = valid;
    if (valid) area.removeAttribute('aria-invalid');
    else area.setAttribute('aria-invalid', 'true');
    // With an area we cannot use, the last figures stay but are greyed out.
    result.classList.toggle('opacity-50', !valid);
    quoteLink.href = quoteHref(config.askHref, crop, valid ? hectares : null);
    if (!valid) return;
    write(quoteTexts(quote(hectares, pricing[crop], volumeDiscounts), pricing[crop], f, config));
  }

  form.addEventListener('submit', (event) => event.preventDefault());
  form.addEventListener('input', update);
  form.addEventListener('change', update);
  update();
}
