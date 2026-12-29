import React from 'react';
import {AbsoluteFill, getInputProps, useCurrentFrame, useVideoConfig} from 'remotion';
import {PALETTES, TIMING, type PaletteName, type PaletteTokens} from '../tokens';
import {alpha, clamp01, hash01} from './physics';
import {GrainOverlay} from './GrainOverlay';

export interface SafeInset {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface MotionStageInfo {
  width: number;
  height: number;
  fps: number;
  durationInFrames: number;
  isPortrait: boolean;
  unit: number;
  safeInset: SafeInset;
  contentRect: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  palette: PaletteTokens;
}

/**
 * Dual-aspect responsive stage hook reading safe zones from tokens/timing.json.
 */
export function useMotionStage(
  paletteName: PaletteName = 'editorial-sage',
): MotionStageInfo {
  const {width, height, fps, durationInFrames} = useVideoConfig();
  const isPortrait = height > width;
  const unit = Math.min(width, height) / 1080;

  const safeInset: SafeInset = isPortrait
    ? {
        top: Math.round(TIMING.aspects['9x16'].safeInset.top * (height / 1920)),
        bottom: Math.round(TIMING.aspects['9x16'].safeInset.bottom * (height / 1920)),
        left: Math.round(TIMING.aspects['9x16'].safeInset.left * (width / 1080)),
        right: Math.round(TIMING.aspects['9x16'].safeInset.right * (width / 1080)),
      }
    : {
        top: Math.round(height * TIMING.aspects['16x9'].safeRatio),
        bottom: Math.round(height * TIMING.aspects['16x9'].safeRatio),
        left: Math.round(width * TIMING.aspects['16x9'].safeRatio),
        right: Math.round(width * TIMING.aspects['16x9'].safeRatio),
      };

  const palette = PALETTES[paletteName] ?? PALETTES['editorial-sage'];

  return {
    width,
    height,
    fps,
    durationInFrames,
    isPortrait,
    unit,
    safeInset,
    contentRect: {
      x: safeInset.left,
      y: safeInset.top,
      width: Math.max(1, width - safeInset.left - safeInset.right),
      height: Math.max(1, height - safeInset.top - safeInset.bottom),
    },
    palette,
  };
}

/**
 * QA hook: `npm run qa:jitter` renders with inputProps {qaFreezeStage: true} so the
 * atmospheric background stops moving. Any pixel that still changes during the hold
 * window is then, by definition, foreground jitter.
 */
export function useStageFrame(): number {
  const frame = useCurrentFrame();
  let freeze = false;
  try {
    freeze = (getInputProps() as {qaFreezeStage?: boolean})?.qaFreezeStage === true;
  } catch {
    freeze = false;
  }
  return freeze ? 0 : frame;
}

export interface MotionStageProps {
  palette?: PaletteName;
  transparent?: boolean;
  breathZoom?: number;
  gridOpacity?: number;
  dustCount?: number;
  seed?: number;
  parallaxOffset?: {x: number; y: number};
  /** Film grain strength. Drawn UNDER the content so it never shimmers on type. */
  grain?: number;
  children: React.ReactNode;
}

/**
 * Atmospheric stage — v2 (jitter-free):
 *   Background group (moves): graded backdrop, drifting ambient lights, radial grid,
 *                             film grain and dust — breath zoom + drift live ONLY here.
 *   Content layer (static):   children are rendered with NO transform at all, so settled
 *                             typography is pixel-locked. (v1 wrapped children in a
 *                             continuous sub-pixel drift + scale, which made every
 *                             "settled" headline shimmer.)
 */
export const MotionStage: React.FC<MotionStageProps> = ({
  palette = 'editorial-sage',
  transparent = false,
  breathZoom = 0.024,
  gridOpacity,
  dustCount = 16,
  seed = 11,
  parallaxOffset = {x: 0, y: 0},
  grain,
  children,
}) => {
  const frame = useStageFrame();
  const {width, height, fps, durationInFrames, isPortrait, unit, palette: p} =
    useMotionStage(palette);

  const u = clamp01(frame / Math.max(1, durationInFrames - 1));
  const f30 = (frame * 30) / Math.max(1, fps);
  const maxZoom = isPortrait ? breathZoom * 0.72 : breathZoom;
  const sc = 1 + maxZoom * (u * 0.72 + 0.28 * (0.5 - 0.5 * Math.cos(u * Math.PI)));

  const driftX = Math.sin((f30 + seed * 31) / 74) * 4 * unit;
  const driftY = Math.cos((f30 + seed * 47) / 92) * 3 * unit;

  const lx1 = 22 + Math.sin((f30 + seed * 17) / 62) * 11;
  const ly1 = 20 + Math.cos((f30 + seed * 29) / 71) * 9;
  const lx2 = 78 + Math.cos((f30 + seed * 37) / 67) * 12;
  const ly2 = 78 + Math.sin((f30 + seed * 13) / 77) * 9;

  const gOpacity = gridOpacity ?? (p.dark ? 0.12 : 0.08);
  const gridStep = Math.round(76 * unit);
  const grainOpacity = grain ?? (p.dark ? 0.05 : 0.035);

  return (
    <AbsoluteFill
      style={{
        overflow: 'hidden',
        background: transparent
          ? 'transparent'
          : `linear-gradient(180deg, ${p.bg[0]} 0%, ${p.bg[1]} 54%, ${p.bg[2]} 100%)`,
      }}
    >
      {!transparent && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            transform: `translate(${driftX.toFixed(2)}px, ${driftY.toFixed(2)}px) scale(${sc.toFixed(5)})`,
            transformOrigin: '50% 50%',
          }}
        >
          <div
            style={{
              position: 'absolute',
              inset: -Math.round(40 * unit),
              background:
                `radial-gradient(ellipse 56% 52% at ${lx1.toFixed(2)}% ${ly1.toFixed(2)}%, ${alpha(p.accent, p.dark ? 0.2 : 0.08)} 0%, ${alpha(p.accent, 0)} 72%), ` +
                `radial-gradient(ellipse 48% 48% at ${lx2.toFixed(2)}% ${ly2.toFixed(2)}%, ${alpha(p.accentSecondary, p.dark ? 0.14 : 0.06)} 0%, ${alpha(p.accentSecondary, 0)} 70%)`,
            }}
          />
          {gOpacity > 0 && (
            <div
              style={{
                position: 'absolute',
                inset: -gridStep,
                opacity: gOpacity,
                backgroundImage:
                  `linear-gradient(${p.hairline} 1px, transparent 1px), ` +
                  `linear-gradient(90deg, ${p.hairline} 1px, transparent 1px)`,
                backgroundSize: `${gridStep}px ${gridStep}px`,
                transform: `translate(${(driftX * 0.45 + parallaxOffset.x * 0.3).toFixed(2)}px, ${(driftY * 0.45 + parallaxOffset.y * 0.3).toFixed(2)}px)`,
                WebkitMaskImage:
                  'radial-gradient(ellipse 78% 72% at 50% 50%, #000 18%, transparent 92%)',
                maskImage:
                  'radial-gradient(ellipse 78% 72% at 50% 50%, #000 18%, transparent 92%)',
              }}
            />
          )}
        </AbsoluteFill>
      )}

      {!transparent && grainOpacity > 0 && (
        <GrainOverlay
          frameOverride={frame}
          opacity={grainOpacity}
          blend={p.dark ? 'soft-light' : 'overlay'}
        />
      )}

      {!transparent && dustCount > 0 && (
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}
        >
          {Array.from({length: dustCount}, (_, i) => {
            const bx = hash01(seed * 97 + i * 3.13) * width;
            const by = hash01(seed * 101 + i * 5.71) * height;
            const vx = (0.18 + hash01(seed * 107 + i * 2.17) * 0.5) * unit;
            const vy = (0.14 + hash01(seed * 113 + i * 4.29) * 0.42) * unit;
            const r = (1.2 + hash01(seed * 127 + i * 6.41) * 1.8) * unit;
            const ph = hash01(seed * 131 + i * 9.07) * Math.PI * 2;
            const x = (((bx + f30 * vx * (i % 2 === 0 ? 1 : -1)) % width) + width) % width;
            const y = (((by - f30 * vy) % height) + height) % height;
            const op =
              (p.dark ? 0.12 : 0.06) +
              (p.dark ? 0.16 : 0.08) * (0.5 + 0.5 * Math.sin(f30 / 20 + ph));
            const col = i % 3 === 0 ? p.accentSecondary : i % 3 === 1 ? p.accent : p.inkSubtle;
            return (
              <circle
                key={i}
                cx={x.toFixed(1)}
                cy={y.toFixed(1)}
                r={r.toFixed(2)}
                fill={col}
                opacity={op.toFixed(3)}
              />
            );
          })}
        </svg>
      )}

      {/* Content layer: zero drift, zero scale. Settled type stays pixel-locked. */}
      <AbsoluteFill>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};
