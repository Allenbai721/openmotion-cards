import React from 'react';
import type {PhysicsTokenId} from '../tokens';
import {clamp01, evalToken, subProgress} from './physics';

export interface MaskTextRevealProps {
  text: string;
  progress: number;
  by?: 'line' | 'word' | 'char';
  tokenId?: PhysicsTokenId;
  staggerSpan?: number;
  rotateDeg?: number;
  scaleFrom?: number;
  align?: React.CSSProperties['textAlign'];
  style?: React.CSSProperties;
  lineStyle?: React.CSSProperties;
}

/**
 * Baseline Mask Rise primitive:
 * wraps each line/word/glyph in an overflow-hidden baseline clip so nothing
 * enters with a flat opacity fade.
 */
export const BaselineMaskText: React.FC<MaskTextRevealProps> = ({
  text,
  progress,
  by = 'line',
  tokenId = 'editorial',
  staggerSpan = 0.34,
  rotateDeg = 0,
  scaleFrom = 1,
  align = 'left',
  style,
  lineStyle,
}) => {
  const units =
    by === 'line'
      ? text.split('\n')
      : by === 'word'
        ? text.split(/(\s+)/)
        : Array.from(text);

  const visibleCount = units.filter((u) => by === 'line' || !/^\s+$/.test(u)).length;
  let k = 0;

  return (
    <div style={{textAlign: align, ...style}}>
      {units.map((unit, i) => {
        if (by !== 'line' && /^\s+$/.test(unit)) {
          return <span key={i}>{unit}</span>;
        }
        const idx = k++;
        const maxStart = Math.max(0, Math.min(0.65, staggerSpan));
        const itemDur = Math.max(0.25, 1 - maxStart);
        const start = visibleCount <= 1 ? 0 : (idx / (visibleCount - 1)) * maxStart;
        const p = evalToken(tokenId, subProgress(clamp01(progress), start, start + itemDur));
        const yPct = (1 - p) * 114;
        const rot = (1 - p) * rotateDeg;
        const sc = scaleFrom + (1 - scaleFrom) * p;
        return (
          <span
            key={i}
            style={{
              display: by === 'line' ? 'block' : 'inline-block',
              overflow: 'hidden',
              paddingBottom: by === 'line' ? '0.08em' : '0.06em',
              marginBottom: by === 'line' ? '-0.08em' : '-0.06em',
              verticalAlign: 'top',
              ...lineStyle,
            }}
          >
            <span
              style={{
                display: by === 'line' ? 'block' : 'inline-block',
                transform: `translate3d(0, ${yPct.toFixed(2)}%, 0) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(4)})`,
                transformOrigin: '0% 100%',
                willChange: 'transform',
              }}
            >
              {unit || '\u00A0'}
            </span>
          </span>
        );
      })}
    </div>
  );
};

export type MaskMode = 'wipe' | 'aperture' | 'split-axis';

export interface MaskRevealProps {
  mode: MaskMode;
  progress: number;
  tokenId?: PhysicsTokenId;
  slantPct?: number;
  accentLineColor?: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
}

/**
 * Container-level geometric mask reveal:
 * - wipe: slanted polygon wipe + subtle -6% inner counter-parallax
 * - aperture: two-stage keyhole vertical-then-horizontal inset expand
 * - split-axis: top/bottom 50% opposing horizontal slide with crisp seam flash
 */
export const MaskReveal: React.FC<MaskRevealProps> = ({
  mode,
  progress,
  tokenId = 'editorial',
  slantPct = 8,
  accentLineColor = '#C86D51',
  children,
  style,
}) => {
  const p = evalToken(tokenId, clamp01(progress));

  if (mode === 'wipe') {
    const edge = p * (100 + slantPct);
    const clip = `polygon(0% 0%, ${edge.toFixed(2)}% 0%, ${(edge - slantPct).toFixed(2)}% 100%, 0% 100%)`;
    const innerShift = (1 - p) * -6;
    return (
      <div style={{position: 'relative', overflow: 'hidden', clipPath: clip, ...style}}>
        <div
          style={{
            width: '100%',
            height: '100%',
            transform: `translateX(${innerShift.toFixed(2)}%)`,
          }}
        >
          {children}
        </div>
      </div>
    );
  }

  if (mode === 'aperture') {
    const vertP = evalToken('snappy', subProgress(clamp01(progress), 0, 0.42));
    const horizP = evalToken(tokenId, subProgress(clamp01(progress), 0.3, 1));
    const insetY = (1 - vertP) * 48;
    const insetX = (1 - horizP) * 46;
    return (
      <div
        style={{
          position: 'relative',
          clipPath: `inset(${insetY.toFixed(2)}% ${insetX.toFixed(2)}% ${insetY.toFixed(2)}% ${insetX.toFixed(2)}% round 16px)`,
          ...style,
        }}
      >
        {children}
      </div>
    );
  }

  // split-axis
  const slide = (1 - p) * 18;
  const seamFlash = Math.exp(-Math.pow((progress - 0.88) * 16, 2));
  return (
    <div style={{position: 'relative', overflow: 'hidden', ...style}}>
      <div
        style={{
          clipPath: 'inset(0% 0% 50% 0%)',
          transform: `translateX(${(-slide).toFixed(2)}%)`,
        }}
      >
        {children}
      </div>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          clipPath: 'inset(50% 0% 0% 0%)',
          transform: `translateX(${slide.toFixed(2)}%)`,
        }}
      >
        {children}
      </div>
      {seamFlash > 0.04 && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: '50%',
            height: 2,
            background: accentLineColor,
            opacity: seamFlash * 0.9,
            pointerEvents: 'none',
          }}
        />
      )}
    </div>
  );
};
