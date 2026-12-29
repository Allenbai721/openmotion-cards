/**
 * Extreme-copy stress protection utility.
 * Estimates visual em-width for CJK full-width glyphs, uppercase/lowercase Latin,
 * digits, spaces, and punctuation, scaling font size smoothly so short words,
 * long taglines, and mixed CN/EN headlines never overflow safe zones.
 */
export interface FitDisplayOptions {
  text: string;
  maxWidth: number;
  baseSize: number;
  minSize?: number;
  trackingEm?: number;
  /** Average em-width for uppercase Latin letters (serif/sans usually 0.62–0.72). */
  latinUpperEm?: number;
  /** Average em-width for lowercase Latin letters. */
  latinLowerEm?: number;
  /** Average em-width for CJK full-width characters. */
  cjkEm?: number;
}

const CJK_RE = /[\u2E80-\u9FFF\uF900-\uFAFF\u3000-\u303F\uFF00-\uFFEF]/;

export function estimateTextEmWidth(
  text: string,
  opts: Pick<FitDisplayOptions, 'trackingEm' | 'latinUpperEm' | 'latinLowerEm' | 'cjkEm'> = {},
): number {
  const chars = Array.from(text);
  if (chars.length === 0) return 0;
  const trackingEm = opts.trackingEm ?? 0;
  const upperEm = opts.latinUpperEm ?? 0.68;
  const lowerEm = opts.latinLowerEm ?? 0.54;
  const cjkEm = opts.cjkEm ?? 1.02;

  let width = 0;
  for (const ch of chars) {
    if (CJK_RE.test(ch)) width += cjkEm;
    else if (ch === ' ') width += 0.3;
    else if (/[ilI1.,:;'|!]/.test(ch)) width += 0.28;
    else if (/[MWmw]/.test(ch)) width += 0.92;
    else if (ch >= 'A' && ch <= 'Z') width += upperEm;
    else width += lowerEm;
  }
  width += Math.max(0, chars.length - 1) * trackingEm;
  return width;
}

export function fitDisplayFontSize(opts: FitDisplayOptions): number {
  const {text, maxWidth, baseSize, minSize = 24} = opts;
  if (!text || maxWidth <= 0) return baseSize;
  const emW = estimateTextEmWidth(text, opts);
  if (emW <= 0) return baseSize;
  const needed = emW * baseSize;
  if (needed <= maxWidth) return Math.round(baseSize);
  const scaled = (maxWidth / emW) * 0.985;
  return Math.round(Math.max(minSize, Math.min(baseSize, scaled)));
}
