// Behaviour every page shares. Loaded once by the layout.
import { initBanner } from './banner';
import { initCarousels } from './carousel';
import { initLazyCharts } from './charts-lazy';
import { initDemoForms } from './demo-forms';
import { initMenu } from './menu';

initBanner();
initMenu();
initCarousels();
initDemoForms();
initLazyCharts();
