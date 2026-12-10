// "Compare your harvest" on the "try it on 1 ha" page: reads the two strips, shows the difference.
// Nothing leaves the browser. The maths lives in src/lib/strip-trial.ts.
import { cropIds, type CropId } from '../data/crops';
import { fieldEconomics, pricing, trials } from '../data/example-data';
import { documentLang } from '../i18n/config';
import { t } from '../i18n/ui';
import { shortDate } from '../lib/dates';
import { formatters } from '../lib/format';
import { harvestTexts, type HarvestConfig, type HarvestOut } from '../lib/harvest-view';
import { cropFromParam } from '../lib/params';
import { costPerHa } from '../lib/pricing';
import { compareStrips, isPrice, type HarvestInput } from '../lib/strip-trial';
import { latestPerCrop } from '../lib/trials';
import { must, outputs, readConfig } from './dom';

/** Class on <html> while the card is being printed: print CSS then shows the card alone (global.css). */
const PRINT_CLASS = 'print-card';

/** A number field's value, or null when it is empty or not a number. */
const numberOrNull = (input: HTMLInputElement): number | null => (Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : null);
/** What a number field holds: null when it is empty, NaN when the text is not a number. */
const typed = (input: HTMLInputElement): number | null =>
  input.value === '' && !input.validity.badInput ? null : input.valueAsNumber;

export function initHarvest(root: HTMLElement): void {
  const config = readConfig<HarvestConfig>(root, 'harvest');
  const lang = documentLang();
  const f = formatters(lang);
  const form = must<HTMLFormElement>(root, 'form');
  const crop = must<HTMLSelectElement>(root, '#hv-crop');
  const control = must<HTMLInputElement>(root, '#hv-control');
  const treated = must<HTMLInputElement>(root, '#hv-treated');
  const controlMoisture = must<HTMLInputElement>(root, '#hv-control-moisture');
  const treatedMoisture = must<HTMLInputElement>(root, '#hv-treated-moisture');
  const price = must<HTMLInputElement>(root, '#hv-price');
  const error = must<HTMLElement>(root, '#hv-yield-error');
  const priceError = must<HTMLElement>(root, '#hv-price-error');
  const card = must<HTMLElement>(root, '[data-result]');
  const printButton = must<HTMLButtonElement>(root, '[data-print]');
  const write = outputs<HarvestOut | 'crop' | 'date'>(card);
  const examples = latestPerCrop(trials);

  const selectedCrop = (): CropId => cropFromParam(crop.value) ?? cropIds[0];
  /** Until the visitor types a yield of their own, the fields follow the example trial of the chosen crop. */
  let ownYields = false;
  // The error text waits until the visitor leaves a yield field, then follows each keystroke until it is fixed.
  let errorShown = false;
  // The same for the price.
  let priceErrorShown = false;

  function applyCropDefaults(): void {
    const id = selectedCrop();
    price.value = String(fieldEconomics[id].priceT);
    const example = examples.find((trial) => trial.crop === id);
    if (!ownYields && example) {
      control.value = String(example.control);
      treated.value = String(example.treated);
    }
  }

  function update(leftField: boolean, leftPrice = false): void {
    const id = selectedCrop();
    // An empty price counts as 0; a price above the limit cannot be used.
    const priceOk = isPrice(typed(price));
    priceErrorShown = !priceOk && (priceErrorShown || leftPrice);
    priceError.hidden = !priceErrorShown;
    if (priceErrorShown) price.setAttribute('aria-invalid', 'true');
    else price.removeAttribute('aria-invalid');
    const input: HarvestInput = {
      controlT: control.valueAsNumber,
      treatedT: treated.valueAsNumber,
      controlMoisture: numberOrNull(controlMoisture),
      treatedMoisture: numberOrNull(treatedMoisture),
      priceT: price.valueAsNumber,
      supplementPerHa: costPerHa(pricing[id]),
    };
    const result = compareStrips(input);
    errorShown = !result.valid && (errorShown || leftField);
    error.hidden = !errorShown;
    for (const field of [control, treated]) {
      if (errorShown) field.setAttribute('aria-invalid', 'true');
      else field.removeAttribute('aria-invalid');
    }
    // Without two usable yields and a usable price the last figures stay, greyed out.
    const valid = result.valid && priceOk;
    card.classList.toggle('opacity-50', !valid);
    printButton.disabled = !valid;
    if (!valid) return;
    card.dataset.sign = result.diffT > 0 ? 'gain' : result.diffT < 0 ? 'loss' : 'even';
    write({ ...harvestTexts(result, input, f, config), crop: t(lang).crops[id].name });
  }

  crop.addEventListener('change', () => {
    applyCropDefaults();
    update(false);
  });
  for (const field of [control, treated]) {
    field.addEventListener('input', () => {
      ownYields = true;
      update(false);
    });
    field.addEventListener('change', () => update(true));
  }
  for (const field of [controlMoisture, treatedMoisture, price]) field.addEventListener('input', () => update(false));
  price.addEventListener('change', () => update(false, true));
  form.addEventListener('submit', (event) => event.preventDefault());

  printButton.addEventListener('click', () => {
    document.documentElement.classList.add(PRINT_CLASS);
    window.print();
  });
  window.addEventListener('afterprint', () => document.documentElement.classList.remove(PRINT_CLASS));

  // The date line of the card shows only on paper.
  write({ date: shortDate(new Date(), lang) });
  update(false);
}
