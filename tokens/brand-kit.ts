import React, {createContext, useContext} from 'react';
import type {PaletteName} from './index';

export type BrandLogoVariant = 'aperture' | 'reserve-star-r' | 'custom';
export type BrandFontStyle = 'editorial' | 'geometric' | 'mono';

/**
 * Global skin / brand identity hub decoupling motion grammar from brand look.
 * Wrap any shot card in <BrandKitProvider value={...}> to
 * re-skin brand name, logo slot, palette override, typography mood, and colophon.
 */
export interface BrandKit {
  brandName: string;
  brandShort: string;
  tagline: string;
  editionLabel: string;
  producedByText: string;
  logoVariant: BrandLogoVariant;
  /** Optional PNG/SVG data URI or staticFile path for an official client logo. */
  logoSrc?: string;
  paletteOverride?: PaletteName;
  accentOverride?: string;
  fontStyle?: BrandFontStyle;
  grainScale?: number;
}

export const DEFAULT_BRAND_KIT: BrandKit = {
  brandName: 'OpenMotion-Cards',
  brandShort: 'OpenMotion',
  tagline: 'DESIGNED FOR MOTION. CRAFTED IN VECTOR.',
  editionLabel: 'ARCHIVE EDITION · 60 FPS',
  producedByText: '由 OpenMotion-Cards 出品',
  logoVariant: 'aperture',
  fontStyle: 'editorial',
  grainScale: 1,
};

export const STARBUCKS_RESERVE_BRAND_KIT: BrandKit = {
  brandName: 'STARBUCKS RESERVE',
  brandShort: 'STARBUCKS',
  tagline: 'ROASTED IN SMALL LOTS. POURED WITH CRAFT.',
  editionLabel: 'ROASTERY ATELIER · LOT 01',
  producedByText: '由 OpenMotion-Cards 出品',
  logoVariant: 'reserve-star-r',
  paletteOverride: 'starbucks-reserve',
  accentOverride: '#C8924A',
  fontStyle: 'editorial',
  grainScale: 1.05,
};

const BrandKitContext = createContext<BrandKit>(DEFAULT_BRAND_KIT);

export const BrandKitProvider: React.FC<{
  value: Partial<BrandKit>;
  children: React.ReactNode;
}> = ({value, children}) => {
  const merged: BrandKit = {...DEFAULT_BRAND_KIT, ...value};
  return React.createElement(BrandKitContext.Provider, {value: merged}, children);
};

export function useBrandKit(): BrandKit {
  return useContext(BrandKitContext);
}
