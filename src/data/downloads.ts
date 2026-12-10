/** File names of the PDFs in public/downloads/. Shared by the pages and scripts/make-downloads.mjs. */
import type { Lang } from '../i18n/config';

export const DOWNLOADS_DIR = '/downloads';

export const downloadFiles = {
  resultSheet: (lang: Lang) => `agrommm-result-sheet-${lang}.pdf`,
  technicalSheet: (lang: Lang) => `agrommm-technical-sheet-${lang}.pdf`,
  trialGuide: (lang: Lang) => `agrommm-strip-trial-guide-${lang}.pdf`,
  certificate: () => 'agrommm-certificate-placeholder.pdf',
} as const;

export type DownloadKey = keyof typeof downloadFiles;

export const downloadHref = (key: DownloadKey, lang: Lang): string =>
  `${DOWNLOADS_DIR}/${downloadFiles[key](lang)}`;

/** Licence texts of the fonts, icons and libraries the site ships (built by scripts/make-notices.mjs). */
export const NOTICES_HREF = '/third-party-notices.txt';
