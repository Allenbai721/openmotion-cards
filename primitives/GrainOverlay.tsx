import React from 'react';
import {getInputProps, useCurrentFrame, useVideoConfig} from 'remotion';
import {hash01, hexToRgb} from './physics';

const grainCache = new Map<string, string>();

const buildGrainTile = (variant: number, tile: number, freq: number): string => {
  const key = `${variant}|${tile}|${freq}`;
  const hit = grainCache.get(key);
  if (hit) return hit;
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='${tile}' height='${tile}'>` +
    `<filter id='g' x='0' y='0' width='100%' height='100%' color-interpolation-filters='sRGB'>` +
    `<feTurbulence type='fractalNoise' baseFrequency='${freq}' numOctaves='2' seed='${variant * 19 + 5}' stitchTiles='stitch'/>` +
    `<feColorMatrix type='matrix' values='0.33 0.33 0.33 0 0 0.33 0.33 0.33 0 0 0.33 0.33 0.33 0 0 0 0 0 0 1'/>` +
    `<feComponentTransfer><feFuncR type='linear' slope='2.2' intercept='-0.6'/><feFuncG type='linear' slope='2.2' intercept='-0.6'/>` +
    `<feFuncB type='linear' slope='2.2' intercept='-0.6'/></feComponentTransfer></filter>` +
    `<rect width='100%' height='100%' filter='url(#g)'/></svg>`;
  const url = `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
  grainCache.set(key, url);
  return url;
};

/**
 * 6-tile cached deterministic film grain.
 * Drawn at reduced opacity and stepped gently so H.264 bitrate goes to typography edges
 * rather than boiling noise. Freezes automatically during `qa:jitter`.
 */
export const GrainOverlay: React.FC<{
  opacity?: number;
  stepAt30?: number;
  freq?: number;
  blend?: React.CSSProperties['mixBlendMode'];
  frameOverride?: number;
  style?: React.CSSProperties;
}> = ({opacity = 0.024, stepAt30 = 4, freq = 0.8, blend = 'overlay', frameOverride, style}) => {
  const rawFrame = useCurrentFrame();
  const {fps} = useVideoConfig();
  let freeze = false;
  try {
    freeze = (getInputProps() as {qaFreezeStage?: boolean})?.qaFreezeStage === true;
  } catch {
    freeze = false;
  }
  const frame = freeze ? 0 : (frameOverride ?? rawFrame);
  const f30 = (frame * 30) / Math.max(1, fps);
  const k = Math.floor(f30 / Math.max(1, stepAt30));
  const tile = 256;
  const ox = Math.floor(hash01(k * 3.1 + 1) * tile);
  const oy = Math.floor(hash01(k * 7.3 + 2) * tile);
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        opacity: opacity * 0.55,
        mixBlendMode: blend,
        backgroundImage: buildGrainTile(k % 6, tile, freq),
        backgroundSize: `${tile}px ${tile}px`,
        backgroundPosition: `${ox}px ${oy}px`,
        ...style,
      }}
    />
  );
};

export const Vignette: React.FC<{
  strength?: number;
  inner?: number;
  color?: string;
  cx?: number;
  cy?: number;
  style?: React.CSSProperties;
}> = ({strength = 0.24, inner = 0.52, color = '#1A1E1C', cx = 0.5, cy = 0.48, style}) => {
  const rgb = hexToRgb(color);
  const mid = inner + (1 - inner) * 0.55;
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        background:
          `radial-gradient(ellipse 74% 74% at ${cx * 100}% ${cy * 100}%, rgba(${rgb},0) ${inner * 100}%, ` +
          `rgba(${rgb},${(strength * 0.34).toFixed(3)}) ${(mid * 100).toFixed(1)}%, rgba(${rgb},${strength.toFixed(3)}) 100%), ` +
          `radial-gradient(ellipse 100% 100% at ${cx * 100}% ${cy * 100}%, rgba(${rgb},0) 60%, rgba(${rgb},${(strength * 0.55).toFixed(3)}) 100%)`,
        ...style,
      }}
    />
  );
};

/**
 * Single clipped diagonal specular sheen sweep (default 20deg tilt).
 */
export const SheenSweep: React.FC<{
  progress: number;
  angle?: number;
  color?: string;
  opacity?: number;
}> = ({progress, angle = 110, color = '#FFFFFF', opacity = 0.22}) => {
  if (progress <= 0 || progress >= 1) return null;
  const x = -35 + progress * 170;
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        background: `linear-gradient(${angle}deg, transparent ${x - 16}%, ${color} ${x}%, transparent ${x + 16}%)`,
        opacity: opacity * Math.sin(progress * Math.PI),
        mixBlendMode: 'screen',
      }}
    />
  );
};
