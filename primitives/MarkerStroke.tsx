import React, {useId, useMemo} from 'react';
import {clamp01, mulberry32} from './physics';

/**
 * Procedural tapered marker brush stroke ported & generalized from
 * video-shotcraft/demos/typography/marker-underline-title/MarkerUnderlineTitle.tsx:
 *   - organic centerline wave + deterministic micro-wobble (mulberry32)
 *   - tapered entry, fuller belly, tapered exit (never a flat rectangle)
 *   - SVG dry-brush feTurbulence displacement + micro-flying-white texture
 */
export function buildMarkerPolygon(
  width: number,
  thickness: number,
  seed = 77,
  slant = 0,
): string {
  const rand = mulberry32(seed);
  const N = 42;
  const top: string[] = [];
  const bot: string[] = [];
  const wob = Array.from({length: N + 1}, () => rand() - 0.5);
  const midBase = thickness * 0.85;

  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const x = t * width;
    const mid =
      midBase -
      t * slant +
      Math.sin(t * Math.PI * 1.5 + 0.35) * (thickness * 0.08) +
      wob[i] * (thickness * 0.06);
    const entryTaper = Math.max(0, 0.07 - t) * (thickness * 3.2);
    const exitTaper = Math.max(0, t - 0.86) * (thickness * 2.4);
    const belly = Math.sin(t * Math.PI) * (thickness * 0.22);
    const w = Math.max(
      thickness * 0.18,
      thickness * 0.82 + belly - entryTaper - exitTaper + wob[i] * (thickness * 0.11),
    );
    top.push(`${x.toFixed(1)},${(mid - w / 2).toFixed(1)}`);
    bot.push(`${x.toFixed(1)},${(mid + w / 2).toFixed(1)}`);
  }
  return `M${top.join('L')}L${bot.reverse().join('L')}Z`;
}

export interface MarkerStrokeProps {
  width: number;
  thickness?: number;
  progress: number;
  color: string;
  opacity?: number;
  seed?: number;
  slant?: number;
  blend?: React.CSSProperties['mixBlendMode'];
  roughness?: number;
  style?: React.CSSProperties;
}

export const MarkerStroke: React.FC<MarkerStrokeProps> = ({
  width,
  thickness = 22,
  progress,
  color,
  opacity = 0.88,
  seed = 77,
  slant = 2,
  blend = 'normal',
  roughness = 1.5,
  style,
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const revealId = `om-mk-rev-${uid}`;
  const dryId = `om-mk-dry-${uid}`;
  const p = clamp01(progress);
  const svgH = Math.ceil(thickness * 1.8);

  const pathD = useMemo(
    () => buildMarkerPolygon(width, thickness, seed, slant),
    [width, thickness, seed, slant],
  );

  if (p <= 0.001) return null;

  return (
    <svg
      width={width}
      height={svgH}
      viewBox={`0 0 ${width} ${svgH}`}
      style={{
        overflow: 'visible',
        pointerEvents: 'none',
        mixBlendMode: blend,
        ...style,
      }}
    >
      <defs>
        <clipPath id={revealId}>
          <rect x={-4} y={-svgH * 0.5} width={p * (width + 12)} height={svgH * 2} />
        </clipPath>
        {roughness > 0 && (
          <filter
            id={dryId}
            x="-5%"
            y="-45%"
            width="110%"
            height="190%"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.08 0.45"
              numOctaves={2}
              seed={seed}
              result="warp"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="warp"
              scale={roughness}
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        )}
      </defs>
      <g clipPath={`url(#${revealId})`}>
        <path
          d={pathD}
          fill={color}
          fillOpacity={opacity}
          filter={roughness > 0 ? `url(#${dryId})` : undefined}
        />
      </g>
    </svg>
  );
};
