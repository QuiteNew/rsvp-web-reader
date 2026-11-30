// The help page (help.html): its styles, and the app's theme and font on it.
// The theme is set once by the script in help.html's head, before the page
// is drawn, as on the app's page. This sets it again, puts the font on, and
// follows both from then on: a change of the system's light or dark choice
// while the page is open, and a change made in the app in another tab.
//
// It only reads the two settings it needs, the same way the script in the
// head does: the saved appearance_mode as it is, and the font switch only
// when it is a real true (chooseFontSet). The app's full reading of the
// settings is not needed here, and would bring most of its rules into this
// small page.
import { chooseFontSet } from './core/fontChoice';
import { isDarkTheme } from './core/theme';
import { SETTINGS_KEY } from './store/schema';
import './ui/global.css';
import './help.css';

const DARK_QUERY = '(prefers-color-scheme: dark)';

// The two settings, as saved. Nothing saved, or something that is not
// JSON, reads as light and the standard fonts.
function saved(): { readonly mode: string; readonly dyslexiaFont: unknown } {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(SETTINGS_KEY) ?? '{}');
    if (typeof parsed === 'object' && parsed !== null) {
      const { appearance_mode: mode, dyslexia_font_enabled: dyslexiaFont } = parsed as Record<
        string,
        unknown
      >;
      return { mode: typeof mode === 'string' ? mode : 'light', dyslexiaFont };
    }
  } catch {
    // No storage, or not JSON.
  }
  return { mode: 'light', dyslexiaFont: false };
}

function showSettings(): void {
  const { mode, dyslexiaFont } = saved();
  const prefersDark =
    typeof window.matchMedia === 'function' && window.matchMedia(DARK_QUERY).matches;
  const root = document.documentElement;
  root.dataset.theme = isDarkTheme(mode, prefersDark) ? 'dark' : 'light';
  root.dataset.font = chooseFontSet(dyslexiaFont);
}

showSettings();
if (typeof window.matchMedia === 'function') {
  window.matchMedia(DARK_QUERY).addEventListener('change', showSettings);
}
// The browser tells the other tabs of the site when local storage changes.
window.addEventListener('storage', (event) => {
  if (event.key === SETTINGS_KEY || event.key === null) showSettings();
});
