/** The preview banner remembers that it was dismissed. Shared by the layout and src/scripts/banner.ts. */
export const BANNER_STORAGE_KEY = 'agrommm-banner';
export const BANNER_DISMISSED_VALUE = 'off';
export const BANNER_DISMISSED_CLASS = 'banner-dismissed';

/**
 * Script that hides the banner before first paint when it was dismissed
 * earlier. It is inlined in <head>; the layout adds its hash to the CSP.
 * Built from constants only: never add request data to it.
 */
export const bannerBootScript =
  `try{if(localStorage.getItem(${JSON.stringify(BANNER_STORAGE_KEY)})===${JSON.stringify(BANNER_DISMISSED_VALUE)})` +
  `document.documentElement.classList.add(${JSON.stringify(BANNER_DISMISSED_CLASS)})}catch{}`;
