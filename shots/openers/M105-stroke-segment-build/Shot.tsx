import React, {useMemo} from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {
  AudioCueTrack,
  BrandApertureMark,
  BrandLogoSlot,
  MotionStage,
  alpha,
  clamp01,
  cubicBezier,
  fitDisplayFontSize,
  recommendPalette,
  smootherstep,
  subProgress,
  toF30,
  useMotionStage,
  useStageFrame,
} from '../../../primitives';
import {FONT_STACKS, FONT_WEIGHTS, useBrandKit, type PaletteName} from '../../../tokens';
import {buildFilamentWordPlan, GLYPH_H, type FilamentWordPlan} from './filamentGlyphs';
import {m105Meta, type M105Props} from './meta';

const SW = 28;

// ── Strict 4-beat suspense timeline in 30fps canonical units (60fps silk interpolated!) ──
const FIRST = 4;
const SPAN = 28; // sparse → dense ease-out across f30=4..32
const KEY_AT = [46, 51, 56]; // 14f breathless pause, then 1, 2, 3!
const STRIKE_DUR = 7;
const REVEAL_AT = 56; // surge begins cleanly on final leg ignition
const OUT_EASE = cubicBezier(0.22, 1, 0.36, 1);

const startOfRank = (rank: number, total: number): number => {
  const keyStart = Math.max(0, total - 3);
  if (rank >= keyStart) return KEY_AT[rank - keyStart] ?? KEY_AT[2];
  const u = keyStart <= 1 ? 0 : rank / (keyStart - 1);
  const eased = 1 - Math.pow(1 - u, 1.85);
  return Math.round(FIRST + eased * SPAN);
};

// High-voltage tungsten flicker strike sequence → rests at 0.56 dim mystery level
const strikeBrightness = (f30: number, s: number): number =>
  interpolate(
    f30,
    [s, s + 1, s + 2, s + 3, s + 4, s + 5, s + STRIKE_DUR],
    [0, 1.0, 0.14, 0.94, 0.38, 1.0, 0.56],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );

interface SignProps {
  plan: FilamentWordPlan;
  f30: number;
  reveal: number;
  surge: number;
  accentHex: string;
  warmHex: string;
  coreHex: string;
  idPrefix: string;
  isReflection?: boolean;
}

const FilamentSign: React.FC<SignProps> = ({
  plan,
  f30,
  reveal,
  surge,
  accentHex,
  warmHex,
  coreHex,
  idPrefix,
  isReflection = false,
}) => {
  const total = plan.segments.length;
  const lit = plan.segments
    .map((seg, idx) => {
      const rank = plan.order.indexOf(idx);
      const start = startOfRank(rank, total);
      if (f30 < start) return null; // unlit segments NOT rendered (no spoiler slots)
      const settled = f30 >= start + STRIKE_DUR;
      const base = settled ? 0.56 + 0.44 * reveal : strikeBrightness(f30, start);
      const power = base * (1 + 0.28 * surge);
      return {idx, d: seg.d, power};
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  // 4% electrode dark gap at both ends of every optical tube
  const dash = {
    pathLength: 1,
    strokeDasharray: '0.92 1',
    strokeDashoffset: -0.04,
  } as const;

  return (
    <svg
      viewBox={`-60 -60 ${plan.wordWidth + 120} ${GLYPH_H + 120}`}
      style={{width: '100%', height: '100%', overflow: 'visible'}}
    >
      <defs>
        <filter id={`${idPrefix}w`} x="-25%" y="-45%" width="150%" height="190%">
          <feGaussianBlur stdDeviation={isReflection ? 26 : 22} />
        </filter>
        <filter id={`${idPrefix}n`} x="-20%" y="-40%" width="140%" height="180%">
          <feGaussianBlur stdDeviation={isReflection ? 9 : 6} />
        </filter>
      </defs>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {/* Wide letter-shaped atmospheric halo surge */}
        <g filter={`url(#${idPrefix}w)`}>
          {lit.map((g) => (
            <path
              key={g.idx}
              d={g.d}
              stroke={warmHex}
              strokeWidth={SW + 48}
              opacity={Math.min(1, 0.34 * g.power + 0.38 * surge)}
              {...dash}
            />
          ))}
        </g>
        {/* Near tungsten tube aura */}
        <g filter={`url(#${idPrefix}n)`}>
          {lit.map((g) => (
            <path
              key={g.idx}
              d={g.d}
              stroke={accentHex}
              strokeWidth={SW + 14}
              opacity={Math.min(1, 0.7 * g.power)}
              {...dash}
            />
          ))}
        </g>
        {/* Physical filament glass casing */}
        {lit.map((g) => (
          <path
            key={g.idx}
            d={g.d}
            stroke={accentHex}
            strokeWidth={SW}
            opacity={Math.min(1, 0.36 + 0.64 * g.power)}
            {...dash}
          />
        ))}
        {/* White-hot core filament */}
        {lit.map((g) => (
          <path
            key={g.idx}
            d={g.d}
            stroke={coreHex}
            strokeWidth={SW * 0.34}
            opacity={Math.min(1, 0.92 * g.power)}
            {...dash}
          />
        ))}
      </g>
    </svg>
  );
};

export const M105Shot: React.FC<Partial<M105Props>> = (rawProps) => {
  const kit = useBrandKit();
  const props = {...m105Meta.defaultProps, ...rawProps};
  const activePalette = (rawProps.palette ?? kit.paletteOverride ?? props.palette) as PaletteName;
  const activeBrand = rawProps.brandName ?? kit.brandName;
  const paletteName = recommendPalette({
    explicitPalette: activePalette,
  }).paletteName;
  const {width, height, fps, durationInFrames, isPortrait, contentRect, palette: p} =
    useMotionStage(paletteName);

  const frame = useCurrentFrame();
  const stageFrame = useStageFrame();
  const isQaFrozen = frame > 0 && stageFrame === 0;
  // Convert to canonical 30fps float frame so 60fps runs silky-smooth at exact original speed
  const f30 = toF30(frame, fps);
  const bgF30 = toF30(isQaFrozen ? Math.round(durationInFrames * 0.56) : frame, fps);

  const plan = useMemo(() => buildFilamentWordPlan(props.word), [props.word]);
  const totalSegs = plan.segments.length;

  const litCount = plan.order.reduce(
    (acc, _, rank) => acc + (f30 >= startOfRank(rank, totalSegs) + 1 ? 1 : 0),
    0,
  );
  const reveal = OUT_EASE(subProgress(f30, REVEAL_AT, REVEAL_AT + 10));
  const surge = interpolate(f30, [REVEAL_AT, REVEAL_AT + 3, REVEAL_AT + 16], [0, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: OUT_EASE,
  });

  // All foreground motion settles cleanly by f30=68 (t = 0.504 on 4.5s, 2.27s in 150f Act 2!)
  const kickerT = smootherstep(subProgress(f30, REVEAL_AT + 3, REVEAL_AT + 12));
  const ambientWall = clamp01(
    0.1 + 0.45 * (litCount / Math.max(1, totalSegs)) + 0.28 * reveal + 0.26 * surge,
  );
  const breath = 0.025 * Math.sin(bgF30 * 0.04);

  const signWidth = isPortrait
    ? Math.round(contentRect.width * 0.98)
    : Math.round(Math.min(contentRect.width * 0.84, 1340));
  const signHeight = Math.round(signWidth * ((GLYPH_H + 120) / (plan.wordWidth + 120)));
  const signLeft = isPortrait
    ? Math.round(contentRect.x + (contentRect.width - signWidth) / 2)
    : Math.round((width - signWidth) / 2);
  const floorY = isPortrait ? Math.round(height * 0.54) : Math.round(height * 0.67);
  const signTop = isPortrait
    ? Math.round(floorY - signHeight * 0.94)
    : Math.round(floorY - signHeight * 0.98);

  const coreHex = '#FFF6EA';
  const pulseScale = 1 + 0.018 * surge;
  const tagFontSize = fitDisplayFontSize({
    text: props.tagline,
    maxWidth: isPortrait ? contentRect.width * 0.92 : contentRect.width * 0.52,
    baseSize: isPortrait ? 20 : 21,
    minSize: 13,
    trackingEm: isPortrait ? 0.2 : 0.28,
  });

  return (
    <MotionStage
      palette={paletteName}
      breathZoom={0.01}
      dustCount={8}
      seed={105}
      grain={0.032 * (kit.grainScale ?? 1)}
    >
      <AudioCueTrack cues={m105Meta.sfxCues} muted={props.muted} />

      <AbsoluteFill
        style={{
          background: `linear-gradient(180deg, ${p.bg[0]} 0%, ${p.bg[1]} 55%, ${p.bg[2]} 100%)`,
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage: `linear-gradient(90deg, ${alpha(p.ink, 0.024)} 1px, transparent 1px), linear-gradient(0deg, ${alpha(p.ink, 0.018)} 1px, transparent 1px)`,
            backgroundSize: isPortrait ? '180px 240px' : '240px 240px',
            maskImage:
              'linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.9) 35%, rgba(0,0,0,0.4) 70%, transparent 100%)',
            WebkitMaskImage:
              'linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.9) 35%, rgba(0,0,0,0.4) 70%, transparent 100%)',
            pointerEvents: 'none',
          }}
        />

        {/* Seamless full-bleed elliptical tungsten wall wash */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 0,
            height: floorY,
            opacity: clamp01(ambientWall + breath),
            background: `radial-gradient(ellipse ${isPortrait ? '74%' : '62%'} 78% at 50% 62%, ${alpha(p.accentWarm, 0.26)} 0%, ${alpha(p.accent, 0.12)} 42%, transparent 74%)`,
            pointerEvents: 'none',
          }}
        />

        {/* Wet Obsidian Floor below horizon line */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: floorY,
            bottom: 0,
            background: `linear-gradient(180deg, ${alpha(p.shadow, 0.58)} 0%, ${alpha(p.shadow, 0.9)} 100%)`,
            borderTop: `1px solid ${alpha(p.ink, 0.06)}`,
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: signLeft - 40,
            width: signWidth + 80,
            top: floorY - 38,
            height: 76,
            opacity: clamp01(ambientWall * 0.8 + breath),
            background: `radial-gradient(ellipse 50% 50% at 50% 50%, ${alpha(p.accent, 0.28)} 0%, transparent 72%)`,
            pointerEvents: 'none',
          }}
        />

        {/* Wet mirror reflection — tightly clipped & faded above colophon band (0px AA jitter) */}
        <div
          style={{
            position: 'absolute',
            left: signLeft,
            top: floorY,
            width: signWidth,
            height: isPortrait ? Math.round(height * 0.12) : 122,
            overflow: 'hidden',
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: floorY - (signTop + signHeight),
              width: signWidth,
              height: signHeight,
              transform: f30 >= REVEAL_AT + 16 ? 'scaleY(-1)' : `scaleY(-1) scale(${pulseScale})`,
              transformOrigin: 'center center',
              opacity: 0.24,
              filter: 'blur(6px)',
              maskImage:
                'linear-gradient(0deg, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.28) 28%, transparent 56%)',
              WebkitMaskImage:
                'linear-gradient(0deg, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.28) 28%, transparent 56%)',
            }}
          >
            <FilamentSign
              plan={plan}
              f30={f30}
              reveal={reveal}
              surge={surge}
              accentHex={p.accent}
              warmHex={p.accentWarm}
              coreHex={coreHex}
              idPrefix="m105r"
              isReflection
            />
          </div>
        </div>

        {/* Hero Monoline Filament Wordmark */}
        <div
          style={{
            position: 'absolute',
            left: signLeft,
            top: signTop,
            width: signWidth,
            height: signHeight,
            transform: f30 >= REVEAL_AT + 16 ? undefined : `scale(${pulseScale})`,
            transformOrigin: 'center center',
          }}
        >
          <FilamentSign
            plan={plan}
            f30={f30}
            reveal={reveal}
            surge={surge}
            accentHex={p.accent}
            warmHex={p.accentWarm}
            coreHex={coreHex}
            idPrefix="m105m"
          />
        </div>

        {/* Seamless soft floor reading gradient transitioning fully to opaque above colophon */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: floorY + (isPortrait ? 40 : 28),
            bottom: 0,
            background: `linear-gradient(180deg, transparent 0%, ${alpha(p.shadow, 0.58)} ${isPortrait ? 44 : 26}px, ${p.shadow} ${isPortrait ? 92 : 96}px, ${p.shadow} 100%)`,
            pointerEvents: 'none',
            zIndex: 2,
          }}
        />

        {/* Bottom Brand Colophon — high contrast & crisp clear separation below reflection */}
        <div
          style={{
            position: 'absolute',
            left: isPortrait ? contentRect.x : 0,
            right: isPortrait ? width - (contentRect.x + contentRect.width) : 0,
            top: isPortrait ? floorY + Math.round(height * 0.16) : floorY + 132,
            display: 'flex',
            flexDirection: isPortrait ? 'column' : 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: isPortrait ? 18 : 22,
            opacity: kickerT,
            zIndex: 4,
            transform:
              kickerT >= 0.999
                ? undefined
                : `translateY(${((1 - kickerT) * 16).toFixed(2)}px)`,
          }}
        >
          <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
            {kit.logoVariant === 'aperture' && !kit.logoSrc ? (
              <BrandApertureMark
                size={isPortrait ? 26 : 24}
                ringColor={p.ink}
                coreColor={p.accent}
              />
            ) : (
              <BrandLogoSlot
                size={isPortrait ? 28 : 26}
                color={p.ink}
                accentColor={p.accent}
              />
            )}
            <span
              style={{
                fontFamily: FONT_STACKS.sans,
                fontSize: isPortrait ? 26 : 24,
                fontWeight: FONT_WEIGHTS.title,
                letterSpacing: '0.06em',
                color: p.ink,
              }}
            >
              {activeBrand}
            </span>
          </div>
          {!isPortrait && (
            <span
              style={{
                width: 24,
                height: 2,
                background: p.accent,
                display: 'inline-block',
                flexShrink: 0,
              }}
            />
          )}
          <span
            style={{
              fontFamily: FONT_STACKS.mono,
              fontSize: tagFontSize,
              fontWeight: FONT_WEIGHTS.label,
              letterSpacing: isPortrait ? '0.2em' : '0.28em',
              color: alpha(p.ink, 0.84),
            }}
          >
            {props.tagline}
          </span>
        </div>
      </AbsoluteFill>
    </MotionStage>
  );
};
