// The licence texts that are not in third-party-licenses.json, which the
// build writes (vite.config.ts): the app's own, the fonts', and Workbox's.
// Only the Licences window loads this module, when it opens, so the texts
// are not part of the page's own code. The built site still keeps a copy
// for offline use, as it does of every file.
import appText from '../../LICENSE?raw';
import fredokaText from './fonts/OFL-Fredoka.txt?raw';
import openDyslexicText from './fonts/OFL-OpenDyslexic.txt?raw';
import quicksandText from './fonts/OFL-Quicksand.txt?raw';

export interface LicenceText {
  // What the licence is for, and which licence it is, as the window shows it.
  readonly title: string;
  readonly text: string;
}

export const APP_LICENCE: LicenceText = { title: 'MIT License', text: appText };

export const FONT_LICENCES: readonly LicenceText[] = [
  { title: 'Fredoka: SIL Open Font License 1.1', text: fredokaText },
  { title: 'Quicksand: SIL Open Font License 1.1', text: quicksandText },
  { title: 'OpenDyslexic: SIL Open Font License 1.1', text: openDyslexicText },
];

// Workbox's version and licence text, read by vite.config.ts when the site
// is built (WORKBOX_LICENCE there says why).
declare const __WORKBOX_LICENCE__: { readonly version: string; readonly text: string };

// Named once: the build puts the whole value in every place the name is.
const workbox = __WORKBOX_LICENCE__;

export const WORKBOX_LICENCE: LicenceText = {
  title: `workbox ${workbox.version}: MIT`,
  text: workbox.text,
};
