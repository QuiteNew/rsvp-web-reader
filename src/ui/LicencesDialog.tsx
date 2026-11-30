import { useEffect, useState } from 'react';

import { APP_NAME } from '../core/appInfo';
import { Dialog } from './Dialog';
import styles from './Dialog.module.css';
import type { LicenceText } from './licenceTexts';

// Where the build writes the licences of the libraries built into the site
// (build.license in vite.config.ts), next to index.html.
export const LIBRARY_LICENCES_FILE = 'third-party-licenses.json';

interface LicencesDialogProps {
  readonly onClose: () => void;
}

// The texts kept in the app's own code, loaded when the window opens.
interface OwnTexts {
  readonly app: LicenceText;
  readonly fonts: readonly LicenceText[];
  readonly workbox: LicenceText;
}

type Loading<T> =
  | { readonly state: 'loading' }
  | { readonly state: 'ready'; readonly value: T }
  | { readonly state: 'failed' };

/**
 * The libraries in the file the build writes, as titles and texts. Vite
 * writes a list of { name, version, identifier, text }, where identifier
 * is the licence's short name and text the package's licence file. Either
 * can be missing. Anything that is not such a list gives null.
 */
export function libraryLicences(data: unknown): LicenceText[] | null {
  if (!Array.isArray(data)) return null;
  const list: LicenceText[] = [];
  for (const entry of data as unknown[]) {
    if (typeof entry !== 'object' || entry === null) return null;
    const { name, version, identifier, text } = entry as Record<string, unknown>;
    if (typeof name !== 'string') return null;
    const named = typeof version === 'string' ? `${name} ${version}` : name;
    list.push({
      title: typeof identifier === 'string' ? `${named}: ${identifier}` : named,
      text: typeof text === 'string' ? text : 'No licence file came with this package.',
    });
  }
  return list;
}

async function loadLibraries(): Promise<LicenceText[]> {
  const response = await fetch(`${import.meta.env.BASE_URL}${LIBRARY_LICENCES_FILE}`);
  if (!response.ok) throw new Error(`${LIBRARY_LICENCES_FILE}: ${response.status}`);
  const list = libraryLicences(await response.json());
  if (list === null) throw new Error(`${LIBRARY_LICENCES_FILE} is not a list of licences`);
  return list;
}

// One licence: its title, and the full text when opened.
function Licence({ licence }: { readonly licence: LicenceText }) {
  return (
    <details className={styles.licence}>
      <summary>{licence.title}</summary>
      <pre className={styles.licenceText}>{licence.text}</pre>
    </details>
  );
}

// The licences of the app, of the fonts it brings, and of the code by
// others built into it, each in full. Opened from the Data tab in Settings.
// The texts load when the window opens. The libraries come from the file
// the build writes, which `npm run dev` does not have, so there the window
// says it could not load them.
export function LicencesDialog({ onClose }: LicencesDialogProps) {
  const [own, setOwn] = useState<Loading<OwnTexts>>({ state: 'loading' });
  const [libraries, setLibraries] = useState<Loading<LicenceText[]>>({ state: 'loading' });

  useEffect(() => {
    // Set to false when the window closes, so an answer that comes later is
    // dropped.
    let open = true;
    import('./licenceTexts').then(
      (texts) => {
        if (open) {
          const value = {
            app: texts.APP_LICENCE,
            fonts: texts.FONT_LICENCES,
            workbox: texts.WORKBOX_LICENCE,
          };
          setOwn({ state: 'ready', value });
        }
      },
      () => {
        if (open) setOwn({ state: 'failed' });
      },
    );
    loadLibraries().then(
      (value) => {
        if (open) setLibraries({ state: 'ready', value });
      },
      () => {
        if (open) setLibraries({ state: 'failed' });
      },
    );
    return () => {
      open = false;
    };
  }, []);

  const quiet = `${styles.note} ${styles.quiet}`;
  const notLoaded = <p className={quiet}>These could not be loaded.</p>;
  const loading = <p className={quiet}>Loading…</p>;

  return (
    <Dialog title="Licences" onClose={onClose} wide>
      <p className={styles.note}>
        {APP_NAME} is released under the MIT License. It brings fonts and code made by others, each
        under its own licence. Open one to read it in full.
      </p>

      <h3 className={styles.heading}>{APP_NAME}</h3>
      {own.state === 'loading' && loading}
      {own.state === 'failed' && notLoaded}
      {own.state === 'ready' && <Licence licence={own.value.app} />}

      <h3 className={styles.heading}>Fonts</h3>
      {own.state === 'loading' && loading}
      {own.state === 'failed' && notLoaded}
      {own.state === 'ready' &&
        own.value.fonts.map((licence) => <Licence key={licence.title} licence={licence} />)}

      <h3 className={styles.heading}>Code by others</h3>
      {libraries.state === 'loading' && loading}
      {libraries.state === 'failed' && notLoaded}
      {libraries.state === 'ready' &&
        libraries.value.map((licence) => <Licence key={licence.title} licence={licence} />)}
      {own.state === 'ready' && <Licence licence={own.value.workbox} />}
    </Dialog>
  );
}
