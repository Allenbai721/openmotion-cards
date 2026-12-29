import physicsJson from './physics.json';
import timingJson from './timing.json';
import paletteJson from './palette.json';
import colorRulesJson from './color-rules.json';

export type PhysicsTokenId = keyof typeof physicsJson;
export type PaletteName = keyof typeof paletteJson;
export type ColorTierCount = 2 | 3 | 4 | 5;

export interface BezierTokenDef {
  id: string;
  label: string;
  type: 'bezier';
  bezier: [number, number, number, number];
  token: string;
  desc: string;
}

export interface SpringTokenDef {
  id: string;
  label: string;
  type: 'spring';
  stiffness: number;
  damping: number;
  token: string;
  desc: string;
}

export type PhysicsTokenDef = BezierTokenDef | SpringTokenDef;

export interface PaletteTokens {
  name: string;
  label: string;
  tierCount: ColorTierCount;
  ratioRule: string;
  dark: boolean;
  bg: [string, string, string];
  surface: string;
  surfaceElevated: string;
  heroSurface: string;
  heroInk: string;
  heroInkMuted: string;
  ink: string;
  inkMuted: string;
  inkSubtle: string;
  accent: string;
  accentSecondary: string;
  accentWarm: string;
  beamColor: string;
  series: string[];
  hairline: string;
  shadow: string;
  bestFor: string[];
  toneKeywords: string[];
}

export const PHYSICS = physicsJson as Record<PhysicsTokenId, PhysicsTokenDef>;
export const TIMING = timingJson;
export const PALETTES = paletteJson as Record<PaletteName, PaletteTokens>;
export const PALETTE_NAMES = Object.keys(paletteJson) as PaletteName[];
export const COLOR_RULES = colorRulesJson;

/**
 * Offline, SIL OFL commercial-safe variable font families registered by primitives/fonts.ts.
 * Zero OS fallback drift, legally safe for commercial ads.
 */
export const OM_DISPLAY_SANS_FAMILY = 'OM Display Sans';
export const OM_SANS_FAMILY = 'OM Sans SC';
export const OM_SERIF_FAMILY = 'OM Serif';
export const OM_MONO_FAMILY = 'OM Mono';

export const FONT_STACKS = {
  sans: `"${OM_DISPLAY_SANS_FAMILY}", "${OM_SANS_FAMILY}", "Noto Sans SC", "PingFang SC", system-ui, sans-serif`,
  serif: `"${OM_SERIF_FAMILY}", "Iowan Old Style", "Songti SC", "Georgia", serif`,
  mono: `"${OM_MONO_FAMILY}", "JetBrains Mono", "SF Mono", "${OM_SANS_FAMILY}", monospace`,
} as const;

export * from './brand-kit';

/** Weight scale: display 760, title 700, label 600, body 450. 900 is banned (looks swollen in CJK). */
export const FONT_WEIGHTS = {
  display: 760,
  title: 700,
  label: 600,
  body: 450,
} as const;
