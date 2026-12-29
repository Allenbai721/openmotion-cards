import {mulberry32} from '../../../primitives';

export interface FilamentSeg {
  d: string;
  key?: boolean;
}

export const GLYPH_W = 260;
export const GLYPH_H = 380;
export const GLYPH_GAP = 72;
export const GLYPH_ADV = GLYPH_W + GLYPH_GAP;

/**
 * Pure monoline geometric uppercase glyphs (260x380 box each) dissected into
 * independent tungsten filament tubes. Multi-part letters tag their most
 * diagnostic reveal strokes with `key: true` so the 3-beat mystery payoff
 * works cleanly for ANY brand word (FORM, BREW, NOVA, etc.).
 */
function buildLetterSegments(ch: string, ox: number): FilamentSeg[] {
  const x = (v: number) => v + ox;
  switch (ch) {
    case 'A':
      return [
        {d: `M ${x(28)} 358 L ${x(130)} 22`},
        {d: `M ${x(130)} 22 L ${x(232)} 358`},
        {d: `M ${x(66)} 234 L ${x(194)} 234`, key: true},
      ];
    case 'B':
      return [
        {d: `M ${x(36)} 22 L ${x(36)} 358`},
        {d: `M ${x(36)} 22 L ${x(146)} 22 C ${x(204)} 22 ${x(218)} 58 ${x(218)} 104`},
        {d: `M ${x(218)} 104 C ${x(218)} 150 ${x(196)} 186 ${x(142)} 186 L ${x(40)} 186`, key: true},
        {d: `M ${x(148)} 188 C ${x(212)} 188 ${x(232)} 224 ${x(232)} 274`},
        {d: `M ${x(232)} 274 C ${x(232)} 324 ${x(204)} 358 ${x(144)} 358 L ${x(36)} 358`},
      ];
    case 'C':
      return [
        {d: `M ${x(216)} 78 C ${x(196)} 36 ${x(164)} 22 ${x(130)} 22 C ${x(56)} 22 ${x(28)} 82 ${x(28)} 190`},
        {d: `M ${x(28)} 190 C ${x(28)} 298 ${x(56)} 358 ${x(130)} 358`},
        {d: `M ${x(130)} 358 C ${x(168)} 358 ${x(198)} 342 ${x(218)} 302`, key: true},
      ];
    case 'D':
      return [
        {d: `M ${x(36)} 22 L ${x(36)} 358`},
        {d: `M ${x(36)} 22 L ${x(122)} 22 C ${x(204)} 22 ${x(232)} 86 ${x(232)} 190`},
        {d: `M ${x(232)} 190 C ${x(232)} 294 ${x(204)} 358 ${x(122)} 358 L ${x(36)} 358`, key: true},
      ];
    case 'E':
      return [
        {d: `M ${x(42)} 22 L ${x(42)} 358`},
        {d: `M ${x(42)} 22 L ${x(226)} 22`},
        {d: `M ${x(42)} 190 L ${x(188)} 190`, key: true},
        {d: `M ${x(42)} 358 L ${x(228)} 358`},
      ];
    case 'F':
      return [
        {d: `M ${x(42)} 22 L ${x(42)} 188`},
        {d: `M ${x(42)} 192 L ${x(42)} 358`},
        {d: `M ${x(42)} 22 L ${x(228)} 22`},
        {d: `M ${x(42)} 190 L ${x(192)} 190`, key: true},
      ];
    case 'G':
      return [
        {d: `M ${x(214)} 78 C ${x(194)} 36 ${x(164)} 22 ${x(130)} 22 C ${x(56)} 22 ${x(28)} 82 ${x(28)} 190`},
        {d: `M ${x(28)} 190 C ${x(28)} 298 ${x(56)} 358 ${x(130)} 358 C ${x(188)} 358 ${x(226)} 318 ${x(228)} 224`},
        {d: `M ${x(136)} 206 L ${x(228)} 206`, key: true},
      ];
    case 'H':
      return [
        {d: `M ${x(36)} 22 L ${x(36)} 358`},
        {d: `M ${x(224)} 22 L ${x(224)} 358`},
        {d: `M ${x(36)} 190 L ${x(224)} 190`, key: true},
      ];
    case 'I':
      return [
        {d: `M ${x(130)} 22 L ${x(130)} 188`},
        {d: `M ${x(130)} 192 L ${x(130)} 358`},
        {d: `M ${x(74)} 22 L ${x(186)} 22`},
        {d: `M ${x(74)} 358 L ${x(186)} 358`},
      ];
    case 'J':
      return [
        {d: `M ${x(68)} 22 L ${x(212)} 22`},
        {d: `M ${x(172)} 22 L ${x(172)} 262 C ${x(172)} 326 ${x(142)} 358 ${x(98)} 358`},
        {d: `M ${x(98)} 358 C ${x(56)} 358 ${x(34)} 334 ${x(28)} 292`, key: true},
      ];
    case 'K':
      return [
        {d: `M ${x(40)} 22 L ${x(40)} 358`},
        {d: `M ${x(222)} 22 L ${x(44)} 196`},
        {d: `M ${x(96)} 164 L ${x(228)} 358`, key: true},
      ];
    case 'L':
      return [
        {d: `M ${x(44)} 22 L ${x(44)} 188`},
        {d: `M ${x(44)} 192 L ${x(44)} 358`},
        {d: `M ${x(44)} 358 L ${x(226)} 358`, key: true},
      ];
    case 'M':
      return [
        {d: `M ${x(24)} 358 L ${x(24)} 22`},
        {d: `M ${x(24)} 22 L ${x(130)} 226`},
        {d: `M ${x(130)} 226 L ${x(236)} 22`},
        {d: `M ${x(236)} 22 L ${x(236)} 358`},
      ];
    case 'N':
      return [
        {d: `M ${x(36)} 358 L ${x(36)} 22`},
        {d: `M ${x(36)} 22 L ${x(224)} 358`, key: true},
        {d: `M ${x(224)} 358 L ${x(224)} 22`},
      ];
    case 'O':
      return [
        {d: `M ${x(130)} 22 C ${x(52)} 22 ${x(28)} 82 ${x(28)} 190`},
        {d: `M ${x(28)} 190 C ${x(28)} 298 ${x(52)} 358 ${x(130)} 358`},
        {d: `M ${x(130)} 22 C ${x(208)} 22 ${x(232)} 82 ${x(232)} 190`},
        {d: `M ${x(232)} 190 C ${x(232)} 298 ${x(208)} 358 ${x(130)} 358`, key: true},
      ];
    case 'P':
      return [
        {d: `M ${x(36)} 22 L ${x(36)} 358`},
        {d: `M ${x(36)} 22 L ${x(142)} 22 C ${x(204)} 22 ${x(228)} 60 ${x(228)} 108`},
        {d: `M ${x(228)} 108 C ${x(228)} 160 ${x(204)} 196 ${x(142)} 196 L ${x(36)} 196`, key: true},
      ];
    case 'Q':
      return [
        {d: `M ${x(130)} 22 C ${x(52)} 22 ${x(28)} 82 ${x(28)} 190`},
        {d: `M ${x(28)} 190 C ${x(28)} 298 ${x(52)} 358 ${x(130)} 358`},
        {d: `M ${x(130)} 22 C ${x(208)} 22 ${x(232)} 82 ${x(232)} 190 C ${x(232)} 298 ${x(208)} 358 ${x(130)} 358`},
        {d: `M ${x(158)} 278 L ${x(234)} 362`, key: true},
      ];
    case 'R':
      return [
        {d: `M ${x(36)} 22 L ${x(36)} 358`},
        {d: `M ${x(36)} 22 L ${x(138)} 22 C ${x(202)} 22 ${x(226)} 58 ${x(226)} 106`},
        {d: `M ${x(226)} 106 C ${x(226)} 156 ${x(202)} 190 ${x(138)} 190 L ${x(36)} 190`},
        {d: `M ${x(146)} 190 L ${x(232)} 358`, key: true},
      ];
    case 'S':
      return [
        {d: `M ${x(218)} 86 C ${x(204)} 40 ${x(172)} 22 ${x(130)} 22 C ${x(66)} 22 ${x(36)} 56 ${x(36)} 104`},
        {d: `M ${x(36)} 104 C ${x(36)} 164 ${x(84)} 178 ${x(134)} 192 C ${x(184)} 206 ${x(228)} 224 ${x(228)} 280`},
        {d: `M ${x(228)} 280 C ${x(228)} 332 ${x(192)} 358 ${x(130)} 358 C ${x(76)} 358 ${x(44)} 336 ${x(32)} 292`, key: true},
      ];
    case 'T':
      return [
        {d: `M ${x(22)} 22 L ${x(238)} 22`, key: true},
        {d: `M ${x(130)} 22 L ${x(130)} 190`},
        {d: `M ${x(130)} 194 L ${x(130)} 358`},
      ];
    case 'U':
      return [
        {d: `M ${x(34)} 22 L ${x(34)} 256 C ${x(34)} 326 ${x(72)} 358 ${x(130)} 358`},
        {d: `M ${x(226)} 22 L ${x(226)} 256 C ${x(226)} 326 ${x(188)} 358 ${x(130)} 358`, key: true},
      ];
    case 'V':
      return [
        {d: `M ${x(26)} 22 L ${x(130)} 358`},
        {d: `M ${x(130)} 358 L ${x(234)} 22`, key: true},
      ];
    case 'W':
      return [
        {d: `M ${x(16)} 22 L ${x(74)} 358`},
        {d: `M ${x(74)} 358 L ${x(130)} 132`},
        {d: `M ${x(130)} 132 L ${x(186)} 358`, key: true},
        {d: `M ${x(186)} 358 L ${x(244)} 22`},
      ];
    case 'X':
      return [
        {d: `M ${x(30)} 22 L ${x(230)} 358`},
        {d: `M ${x(230)} 22 L ${x(30)} 358`, key: true},
      ];
    case 'Y':
      return [
        {d: `M ${x(28)} 22 L ${x(130)} 192`},
        {d: `M ${x(232)} 22 L ${x(130)} 192`, key: true},
        {d: `M ${x(130)} 192 L ${x(130)} 358`},
      ];
    case 'Z':
      return [
        {d: `M ${x(32)} 22 L ${x(228)} 22`},
        {d: `M ${x(228)} 22 L ${x(32)} 358`, key: true},
        {d: `M ${x(32)} 358 L ${x(228)} 358`},
      ];
    default:
      return [];
  }
}

export interface FilamentWordPlan {
  word: string;
  wordWidth: number;
  segments: FilamentSeg[];
  /** Ignition rank order — last 3 entries are ALWAYS key suspense payoff strokes. */
  order: number[];
}

const FORM_LEGACY_ORDER = [13, 6, 0, 8, 15, 4, 2, 9, 12, 5, 1, 10, 14, 3, 7, 11];

/** Builds a deterministic segment & ignition plan for any uppercase English word. */
export function buildFilamentWordPlan(rawWord: string): FilamentWordPlan {
  const clean = (rawWord || 'FORM').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 8) || 'FORM';
  const chars = Array.from(clean);
  const segments: FilamentSeg[] = [];
  for (let i = 0; i < chars.length; i++) {
    segments.push(...buildLetterSegments(chars[i], i * GLYPH_ADV));
  }
  const wordWidth = Math.max(GLYPH_W, (chars.length - 1) * GLYPH_ADV + GLYPH_W);

  // Preserve exact hand-tuned FORM suspense order when default word is used
  if (clean === 'FORM' && segments.length === 16) {
    return {word: clean, wordWidth, segments, order: FORM_LEGACY_ORDER};
  }

  const keyIndices: number[] = [];
  const bodyIndices: number[] = [];
  segments.forEach((seg, idx) => {
    if (seg.key) keyIndices.push(idx);
    else bodyIndices.push(idx);
  });

  // Ensure exactly 3 suspense payoff strokes whenever segment count permits
  const rand = mulberry32(clean.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 105));
  const shuffle = (arr: number[]) => {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };

  let payoff = keyIndices.slice(-3);
  const pool = [...bodyIndices, ...keyIndices.slice(0, Math.max(0, keyIndices.length - 3))];
  while (payoff.length < 3 && pool.length > 0) {
    payoff.push(pool.pop()!);
  }
  const shuffledBody = shuffle(pool);
  return {
    word: clean,
    wordWidth,
    segments,
    order: [...shuffledBody, ...payoff],
  };
}
