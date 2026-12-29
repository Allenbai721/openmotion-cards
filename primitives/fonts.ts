import {loadFont} from '@remotion/fonts';
import {staticFile} from 'remotion';
import {
  OM_DISPLAY_SANS_FAMILY,
  OM_MONO_FAMILY,
  OM_SANS_FAMILY,
  OM_SERIF_FAMILY,
} from '../tokens';

/**
 * Registers the complete offline, SIL OFL commercial-safe variable font suite
 * before the first frame renders (wrapped in delayRender by @remotion/fonts):
 *   - OM Display Sans : Plus Jakarta Sans (normal + italic)
 *   - OM Sans SC      : Noto Sans SC (CJK fallback, 100–900 real weights)
 *   - OM Serif        : Newsreader optical-size serif (normal + italic)
 *   - OM Mono         : JetBrains Mono (precision engineering & colophon)
 */
let registered = false;

export function ensureOmFonts(): void {
  if (registered || typeof document === 'undefined') return;
  registered = true;

  const jobs = [
    loadFont({
      family: OM_SANS_FAMILY,
      url: staticFile('fonts/NotoSansSC-VF.ttf'),
      weight: '100 900',
      display: 'block',
    }),
    loadFont({
      family: OM_DISPLAY_SANS_FAMILY,
      url: staticFile('fonts/PlusJakartaSans-VF.woff2'),
      weight: '200 800',
      style: 'normal',
      display: 'block',
    }),
    loadFont({
      family: OM_DISPLAY_SANS_FAMILY,
      url: staticFile('fonts/PlusJakartaSans-Italic-VF.woff2'),
      weight: '200 800',
      style: 'italic',
      display: 'block',
    }),
    loadFont({
      family: OM_SERIF_FAMILY,
      url: staticFile('fonts/Newsreader-VF.woff2'),
      weight: '200 800',
      style: 'normal',
      display: 'block',
    }),
    loadFont({
      family: OM_SERIF_FAMILY,
      url: staticFile('fonts/Newsreader-Italic-VF.woff2'),
      weight: '200 800',
      style: 'italic',
      display: 'block',
    }),
    loadFont({
      family: OM_MONO_FAMILY,
      url: staticFile('fonts/JetBrainsMono-VF.woff2'),
      weight: '100 800',
      style: 'normal',
      display: 'block',
    }),
  ];

  Promise.all(jobs).catch((err) => {
    console.error('[openmotion-cards] Failed to load offline commercial fonts', err);
  });
}

ensureOmFonts();
