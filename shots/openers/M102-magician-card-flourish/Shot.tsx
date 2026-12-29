import React, {useId} from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame} from 'remotion';
import {
  AudioCueTrack,
  BrandApertureMark,
  BrandLogoSlot,
  MotionStage,
  TrueShutterBlur,
  alpha,
  clamp01,
  evalToken,
  fitDisplayFontSize,
  recommendPalette,
  softShadow,
  subProgress,
  useMotionStage,
  useStageFrame,
} from '../../../primitives';
import {FONT_STACKS, FONT_WEIGHTS, useBrandKit, type PaletteName} from '../../../tokens';
import {m102Meta, type M102Props} from './meta';

const BASE_W = 380;
const BASE_H = 540;
const DIAG = Math.hypot(BASE_W, BASE_H);
const AX = BASE_W / DIAG;
const AY = BASE_H / DIAG;
const TURNS = 13;

const T_TAKEOFF = 0.065;
const T_FLASH_END = 0.098;
const T_LAND = 0.38;
const T_SHEEN_START = 0.4;
const T_SHEEN_END = 0.52;

const clampOpt = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/**
 * Pure-function ballistic trajectory:
 * - slow-in 14% -> burst takeoff -> cubic ease-out decelerating arc
 * - 13 full diagonal revolutions with 2.4-power angular decay -> exact front-facing lock
 * - true perspective scale = F / (F + z)
 */
function evalFlight(
  t: number,
  landingCx: number,
  landingCy: number,
  finalScale: number,
  arcDx: number,
  arcDy: number,
) {
  const tEff = clamp01((t - T_TAKEOFF) / (T_LAND - T_TAKEOFF));
  const spinP =
    tEff < 0.4
      ? tEff * 1.55
      : 0.62 + 0.38 * (1 - Math.pow(1 - (tEff - 0.4) / 0.6, 2.4));
  const theta = TURNS * 360 * Math.min(1, spinP);

  const tp =
    tEff < 0.14
      ? 0.06 * Math.pow(tEff / 0.14, 2)
      : 0.06 + 0.94 * (1 - Math.pow(1 - (tEff - 0.14) / 0.86, 3));

  const arc = Math.sin(tp * Math.PI);
  const cx = landingCx + arc * arcDx;
  const cy = landingCy - arc * arcDy;

  const FOCAL = 900;
  const z = 4200 * (1 - tp);
  const scale = finalScale * (FOCAL / (FOCAL + z));

  return {tEff, theta, cx, cy, scale};
}

/**
 * Spawn Starburst + shockwave ring (strictly OUTSIDE TrueShutterBlur so fine needles never streak).
 */
const SpawnStarburst: React.FC<{
  t: number;
  cx: number;
  cy: number;
  accentHex: string;
  secondaryHex: string;
  beamHex: string;
  unit: number;
}> = ({t, cx, cy, accentHex, secondaryHex, beamHex, unit}) => {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const shockActive = t >= 0.056 && t <= 0.14;
  const shockP = subProgress(t, 0.056, 0.14);
  const gradId = `m102-needle-${uid}`;

  const renderStar = () => {
    if (t > T_FLASH_END) return null;
    const u = clamp01(t / T_FLASH_END);
    const grow = interpolate(u, [0, 0.24], [0.6, 1], {
      ...clampOpt,
      easing: Easing.out(Easing.quad),
    });
    const shrink = interpolate(u, [0.5, 0.72, 1], [1, 0.34, 0.04], {
      ...clampOpt,
      easing: Easing.in(Easing.quad),
    });
    const s = grow * shrink;
    const flicker = 0.95 + 0.05 * Math.sin(u * 24) * Math.cos(u * 11 + 1.2);
    const opacity = interpolate(u, [0, 0.14, 0.54, 1], [0.9, 1, 1, 0], clampOpt) * flicker;
    const rot = interpolate(u, [0, 1], [0, 90], {
      ...clampOpt,
      easing: Easing.inOut(Easing.quad),
    });

    const needle = (deg: number, len: number, w0: number) => (
      <g key={`${deg}-${len}-${w0}`} transform={`rotate(${deg})`}>
        <path d={`M 0 ${-w0 / 2} L ${len} 0 L 0 ${w0 / 2} Z`} fill={`url(#${gradId})`} />
        <path d={`M 0 ${-w0 / 2} L ${len} 0 L 0 ${w0 / 2} Z`} fill={`url(#${gradId})`} transform="scale(-1,1)" />
      </g>
    );

    const starScale = unit * s;
    return (
      <div
        style={{
          position: 'absolute',
          left: Math.round(cx),
          top: Math.round(cy),
          width: 0,
          height: 0,
          transform: `scale(${starScale.toFixed(4)})`,
          opacity,
          pointerEvents: 'none',
        }}
      >
        {/* Tiny hot optical core (never a solid ball) */}
        <div
          style={{
            position: 'absolute',
            left: -13,
            top: -13,
            width: 26,
            height: 26,
            borderRadius: 13,
            background: `radial-gradient(circle, #FFFFFF 0%, ${alpha(beamHex, 0.94)} 42%, ${alpha(accentHex, 0)} 82%)`,
            filter: 'blur(0.8px)',
          }}
        />
        {/* Saturated sapphire halo */}
        <div
          style={{
            position: 'absolute',
            left: -86,
            top: -86,
            width: 172,
            height: 172,
            borderRadius: 86,
            background: `radial-gradient(circle, ${alpha(secondaryHex, 0.72)} 0%, ${alpha(accentHex, 0.38)} 46%, ${alpha(accentHex, 0)} 76%)`,
            filter: 'blur(4.5px)',
          }}
        />
        {/* 10 counter-rotating short radial spikes */}
        <svg
          width={280}
          height={280}
          viewBox="-140 -140 280 280"
          style={{
            position: 'absolute',
            left: -140,
            top: -140,
            transform: `rotate(${(-rot * 0.6).toFixed(2)}deg)`,
          }}
        >
          {[15, 52, 88, 123, 160, 197, 231, 268, 305, 341].map((deg, i) => {
            const ln = 50 + ((i * 37) % 3) * 19;
            return (
              <g key={deg} transform={`rotate(${deg})`} opacity={0.86}>
                <path d={`M 8 -1.2 L ${ln} 0 L 8 1.2 Z`} fill={alpha(secondaryHex, 0.92)} />
              </g>
            );
          })}
        </svg>
        {/* 3200x3200 viewBox prevents needle clipping during rotation */}
        <svg
          width={3200}
          height={3200}
          viewBox="-1600 -1600 3200 3200"
          style={{
            position: 'absolute',
            left: -1600,
            top: -1600,
            transform: `rotate(${rot.toFixed(2)}deg)`,
          }}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#FFFFFF" stopOpacity="1" />
              <stop offset="0.06" stopColor={beamHex} stopOpacity="0.96" />
              <stop offset="0.28" stopColor={secondaryHex} stopOpacity="0.92" />
              <stop offset="0.62" stopColor={accentHex} stopOpacity="0.62" />
              <stop offset="0.88" stopColor={accentHex} stopOpacity="0.24" />
              <stop offset="1" stopColor={accentHex} stopOpacity="0" />
            </linearGradient>
          </defs>
          <g filter="blur(7.5px)" opacity={0.82}>{needle(-38, 840, 29)}</g>
          <g filter="blur(1.8px)">{needle(-38, 855, 8.8)}</g>
          {needle(-38, 830, 3.2)}
          <g filter="blur(5.5px)" opacity={0.78}>{needle(52, 422, 21)}</g>
          <g filter="blur(1.5px)">{needle(52, 430, 7)}</g>
          {needle(52, 418, 2.8)}
        </svg>
      </div>
    );
  };

  return (
    <>
      {shockActive && (
        <div
          style={{
            position: 'absolute',
            left: Math.round(cx - 180 * unit),
            top: Math.round(cy - 180 * unit),
            width: Math.round(360 * unit),
            height: Math.round(360 * unit),
            borderRadius: '50%',
            border: `1.5px solid ${alpha(secondaryHex, (1 - shockP) * 0.85)}`,
            transform: `scale(${(0.18 + shockP * 1.45).toFixed(4)})`,
            opacity: (1 - shockP) * 0.9,
            pointerEvents: 'none',
          }}
        />
      )}
      {renderStar()}
    </>
  );
};

/**
 * M102 · Magician Card Flourish — Midnight Sapphire Obsidian Optical Pass
 * Replaces the stark white card with a deep sapphire metallic obsidian pass featuring an
 * articulated 36-tick optical dial that performs a watch-grade magnetic lock-in right after landing.
 */
export const M102Shot: React.FC<M102Props> = (props) => {
  const kit = useBrandKit();
  const frame = useCurrentFrame();
  const stageFrame = useStageFrame();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');

  const route = recommendPalette({
    categoryDir: 'openers',
    copyText: `${props.eyebrow} ${props.headlineLine1} ${props.headlineLine2} sapphire midnight conjure`,
    preferredTier: 3,
    preferDark: true,
    explicitPalette: props.palette as PaletteName,
  });

  const {height, fps, durationInFrames, isPortrait, unit, contentRect, palette} =
    useMotionStage(route.paletteName);

  const denom = Math.max(1, durationInFrames - 1);
  const t = clamp01(frame / denom);
  const isQaFrozen = frame > 0 && stageFrame === 0;
  const liveBgFrame = isQaFrozen ? Math.round(durationInFrames * 0.56) : frame;
  const bgF30 = (liveBgFrame * 30) / Math.max(1, fps);

  const accent = palette.accent; // #3B82F6 electric sapphire blue
  const ice = palette.accentSecondary; // #7DD3FC crisp icy blue highlight
  const beam = palette.beamColor; // #DCEBFF specular ice white-blue
  const ink = palette.ink; // #F4F8FF
  const inkMuted = palette.inkMuted; // #97AED9

  const cardFinalH = isPortrait
    ? Math.round(Math.min(contentRect.height * 0.5, contentRect.width * 0.58 * (BASE_H / BASE_W)))
    : Math.round(contentRect.height * 0.88);
  const finalScale = cardFinalH / BASE_H;
  const cardFinalW = Math.round(BASE_W * finalScale);
  const cardRadius = Math.round(24 * finalScale);

  const landingCx = isPortrait
    ? Math.round(contentRect.x + contentRect.width * 0.5)
    : Math.round(contentRect.x + contentRect.width * 0.25);
  const landingCy = isPortrait
    ? Math.round(contentRect.y + Math.round(cardFinalH * 0.54))
    : Math.round(height * 0.5);

  const arcDx = isPortrait ? 180 * unit : 440 * unit;
  const arcDy = isPortrait ? 140 * unit : 210 * unit;

  const flight = evalFlight(t, landingCx, landingCy, finalScale, arcDx, arcDy);
  const moving = t >= T_TAKEOFF && t < T_LAND;
  const landed = t >= T_LAND;
  const facingBack = Math.cos((flight.theta * Math.PI) / 180) < 0;
  const sinTheta = Math.sin((flight.theta * Math.PI) / 180);

  // Stage illumination: dimmed during flash, blooms smoothly into sapphire stage at land
  const lit = evalToken('editorial', subProgress(t, T_LAND - 0.04, T_LAND + 0.14));
  const bgLit = isQaFrozen ? 1 : Math.max(0.28, lit);
  const backBreath = 1 + 0.05 * Math.sin(bgF30 / 22);

  // Watch-grade magnetic vernier dial lock-in (rotates 18° -> 0° over 0.38..0.46, then strictly 0)
  const dialLock = evalToken('apple', subProgress(t, T_LAND, 0.46));
  const dialDeg = landed ? (t >= 0.46 ? 0 : (1 - dialLock) * 18) : (flight.theta * 0.18) % 360;

  // Landing silhouette impulse ring
  const pulseP = subProgress(t, T_LAND, T_LAND + 0.12);
  const pulseOn = t >= T_LAND && t <= T_LAND + 0.12;

  // One-shot diagonal sheen sweep across landed obsidian sapphire card
  const sheenOn = t >= T_SHEEN_START && t <= T_SHEEN_END;
  const sheenP = evalToken('cinema', subProgress(t, T_SHEEN_START, T_SHEEN_END));

  // Right / bottom all-English copy (strictly locked by t=0.535, stays held cleanly to t=1.00)
  const ruleIn = evalToken('snappy', subProgress(t, 0.39, 0.46));
  const eyebrowIn = evalToken('editorial', subProgress(t, 0.39, 0.47));
  const line1In = evalToken('settle', subProgress(t, 0.4, 0.5));
  const line2In = evalToken('settle', subProgress(t, 0.42, 0.515));
  const laserLineIn = evalToken('snappy', subProgress(t, 0.43, 0.52));
  const subIn = evalToken('editorial', subProgress(t, 0.45, 0.53));
  const lockupIn = evalToken('editorial', subProgress(t, 0.46, 0.535));

  const haloGradId = `m102-halo-${uid}`;
  const rayGradId = `m102-ray-${uid}`;
  const dialArcId = `m102-darc-${uid}`;

  const isReserveSkin = route.paletteName === 'starbucks-reserve';
  const cardBgGrad = isReserveSkin
    ? `linear-gradient(162deg, ${palette.surfaceElevated} 0%, ${palette.surface} 48%, ${palette.bg[2]} 100%)`
    : 'linear-gradient(162deg, #162B61 0%, #0D193D 46%, #060C22 100%)';
  const cardBackGrad = isReserveSkin
    ? `linear-gradient(160deg, ${palette.surfaceElevated} 0%, ${palette.heroSurface} 52%, ${palette.bg[2]} 100%)`
    : 'linear-gradient(160deg, #172B60 0%, #0B1536 52%, #050A1B 100%)';

  // Deep metallic card face (seamless harmony with stage palette)
  const renderCardFace = () => (
    <div
      style={{
        width: BASE_W,
        height: BASE_H,
        borderRadius: 24,
        boxSizing: 'border-box',
        padding: '24px 26px 22px',
        position: 'relative',
        overflow: 'hidden',
        fontFamily: FONT_STACKS.sans,
        color: ink,
        background: cardBgGrad,
        boxShadow:
          `inset 0 0 0 1px ${alpha(ice, isReserveSkin ? 0.34 : 0.24)}, ` +
          `inset 0 1px 0 ${alpha(beam, 0.28)}, ` +
          `inset 0 -24px 48px ${alpha(palette.shadow, 0.65)}`,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Ultra-fine dark precision dot-matrix etching */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: `radial-gradient(${alpha(ice, 0.12)} 1px, transparent 1px)`,
          backgroundSize: '18px 18px',
          WebkitMaskImage: 'radial-gradient(ellipse 90% 75% at 50% 42%, #000 0%, transparent 82%)',
          maskImage: 'radial-gradient(ellipse 90% 75% at 50% 42%, #000 0%, transparent 82%)',
          pointerEvents: 'none',
        }}
      />

      {/* Cool sapphire/cyan conic holographic shimmer locked flat once theta freezes */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          opacity: 0.26,
          background: `conic-gradient(from ${((flight.theta * 0.9) % 360).toFixed(1)}deg at 50% 41%, transparent, ${alpha(isReserveSkin ? palette.accentWarm : ice, 0.42)}, transparent, ${alpha(isReserveSkin ? palette.accent : accent, 0.36)}, transparent)`,
          WebkitMaskImage: 'radial-gradient(ellipse 74% 48% at 50% 41%, #000 0%, transparent 78%)',
          maskImage: 'radial-gradient(ellipse 74% 48% at 50% 41%, #000 0%, transparent 78%)',
          pointerEvents: 'none',
        }}
      />

      {/* Top brand bar + minimalist engraved tag */}
      <div style={{display: 'flex', alignItems: 'center', gap: 8, position: 'relative'}}>
        {kit.logoVariant === 'aperture' && !kit.logoSrc ? (
          <BrandApertureMark size={21} ringColor={beam} coreColor={ice} />
        ) : (
          <BrandLogoSlot size={21} color={beam} accentColor={accent} />
        )}
        <span
          style={{
            fontSize: 12.5,
            fontWeight: FONT_WEIGHTS.title,
            letterSpacing: '0.07em',
            color: beam,
          }}
        >
          {props.brandName}
        </span>
        <span
          style={{
            marginLeft: 'auto',
            fontFamily: FONT_STACKS.mono,
            fontSize: 10.5,
            letterSpacing: '0.14em',
            color: alpha(ink, 0.68),
          }}
        >
          {isReserveSkin ? 'NO. 01' : 'EDITION 01'}
        </span>
      </div>

      {/* Center Precision Optical Vernier Dial Emblem (with magnetic landing lock-in!) */}
      <div style={{flex: 1, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        <svg viewBox="-165 -145 330 290" width={328} height={288} style={{position: 'absolute'}}>
          <defs>
            <radialGradient id={haloGradId}>
              <stop offset="0" stopColor={accent} stopOpacity="0.58" />
              <stop offset="0.55" stopColor={accent} stopOpacity="0.16" />
              <stop offset="1" stopColor={accent} stopOpacity="0" />
            </radialGradient>
            <linearGradient id={rayGradId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor={ice} stopOpacity="0.95" />
              <stop offset="1" stopColor={accent} stopOpacity="0" />
            </linearGradient>
            <linearGradient id={dialArcId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={ice} stopOpacity="0.9" />
              <stop offset="1" stopColor={accent} stopOpacity="0.1" />
            </linearGradient>
          </defs>

          <circle r={126} fill={`url(#${haloGradId})`} />

          {/* Static concentric outer orbital hairlines (strictly outside core aperture) */}
          {[72, 102, 128].map((r, i) => (
            <circle
              key={r}
              r={r}
              fill="none"
              stroke={alpha(ice, 0.24 - i * 0.055)}
              strokeWidth={i === 1 ? 1.1 : 0.8}
            />
          ))}

          {/* Four crisp starburst fossil needles starting outside the aperture opening */}
          {[-38, 52, 142, 232].map((deg, i) => (
            <path
              key={deg}
              transform={`rotate(${deg})`}
              d={`M 68 -0.95 L ${i % 2 ? 114 : 158} 0 L 68 0.95 Z`}
              fill={`url(#${rayGradId})`}
            />
          ))}

          {/* Articulated 36-tick optical dial ring + asymmetric vernier arcs */}
          <g transform={Math.abs(dialDeg) < 0.01 ? undefined : `rotate(${dialDeg.toFixed(2)})`}>
            {Array.from({length: 36}, (_, idx) => {
              const major = idx % 9 === 0;
              return (
                <line
                  key={idx}
                  x1={0}
                  y1={major ? -94 : -97}
                  x2={0}
                  y2={-102}
                  stroke={alpha(major ? '#FFFFFF' : ice, major ? 0.72 : 0.28)}
                  strokeWidth={major ? 1.4 : 0.8}
                  transform={`rotate(${idx * 10})`}
                />
              );
            })}
            <path
              d="M -78 -34 A 85 85 0 0 1 60 -60"
              fill="none"
              stroke={`url(#${dialArcId})`}
              strokeWidth={2.2}
              strokeLinecap="round"
            />
            <path
              d="M 78 34 A 85 85 0 0 1 -60 60"
              fill="none"
              stroke={`url(#${dialArcId})`}
              strokeWidth={1.6}
              strokeLinecap="round"
            />
          </g>
        </svg>

        {/* Crystalline optical aperture OR Reserve Star-R emblem core */}
        <div style={{position: 'relative', width: 96, height: 108, display: 'grid', placeItems: 'center'}}>
          {kit.logoVariant === 'aperture' && !kit.logoSrc ? (
            <BrandApertureMark size={86} ringColor={beam} coreColor={accent} />
          ) : (
            <BrandLogoSlot size={92} color={beam} accentColor={accent} />
          )}
        </div>
      </div>

      {/* Editorial English Title Block (bold/light weight contrast) */}
      <div style={{position: 'relative'}}>
        <div
          style={{
            fontFamily: FONT_STACKS.mono,
            fontSize: 10.5,
            fontWeight: FONT_WEIGHTS.title,
            letterSpacing: '0.22em',
            color: isReserveSkin ? accent : ice,
            marginBottom: 8,
          }}
        >
          {props.cardBadge}
        </div>
        <div
          style={{
            fontFamily: isReserveSkin ? FONT_STACKS.serif : FONT_STACKS.sans,
            fontSize: fitDisplayFontSize({
              text: props.cardTitle,
              maxWidth: BASE_W - 56,
              baseSize: isReserveSkin ? 60 : 58,
              minSize: 34,
              trackingEm: -0.03,
            }),
            fontWeight: isReserveSkin ? 600 : FONT_WEIGHTS.display,
            letterSpacing: '-0.03em',
            lineHeight: 0.96,
            color: ink,
          }}
        >
          {props.cardTitle}
        </div>
        <div
          style={{
            fontSize: 28,
            fontWeight: 300,
            letterSpacing: '-0.015em',
            marginTop: 6,
            color: alpha(beam, 0.78),
          }}
        >
          {props.cardSubtitle}
        </div>
      </div>

      {/* Ticket stub footer */}
      <div
        style={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          marginTop: 20,
          paddingTop: 13,
          borderTop: `1px dashed ${alpha(ice, 0.24)}`,
          fontFamily: FONT_STACKS.mono,
          fontSize: 10.5,
          letterSpacing: '0.09em',
          color: inkMuted,
        }}
      >
        <span>{props.ticketLeft}</span>
        <span style={{marginLeft: 'auto'}}>{props.ticketRight}</span>
      </div>
    </div>
  );

  const renderCardBack = () => (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        borderRadius: 24,
        overflow: 'hidden',
        background: cardBackGrad,
        boxShadow: `inset 0 0 0 1px ${alpha(ice, 0.3)}, inset 0 1px 0 ${alpha(beam, 0.2)}`,
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            `repeating-linear-gradient(45deg, ${alpha(accent, 0.16)} 0 1px, transparent 1px 14px), ` +
            `repeating-linear-gradient(-45deg, ${alpha(accent, 0.16)} 0 1px, transparent 1px 14px)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 22,
          borderRadius: 14,
          border: `1px solid ${alpha(ice, 0.32)}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {kit.logoVariant === 'aperture' && !kit.logoSrc ? (
          <BrandApertureMark size={108} ringColor={beam} coreColor={accent} />
        ) : (
          <BrandLogoSlot size={116} color={beam} accentColor={accent} />
        )}
      </div>
    </div>
  );

  const renderCardLayer = () => {
    if (t < T_TAKEOFF) return null;

    if (landed) {
      return (
        <div
          style={{
            position: 'absolute',
            left: Math.round(landingCx - cardFinalW / 2),
            top: Math.round(landingCy - cardFinalH / 2),
            width: cardFinalW,
            height: cardFinalH,
            borderRadius: cardRadius,
            boxShadow:
              `${softShadow(40, palette.shadow, 1.55)}, ` +
              `0 0 0 1px ${alpha(ice, 0.28)}, ` +
              `0 0 ${Math.round(80 * unit)}px ${alpha(accent, 0.28)}`,
            overflow: 'hidden',
          }}
        >
          <div style={{width: BASE_W, height: BASE_H, zoom: finalScale}}>
            {renderCardFace()}
          </div>

          {sheenOn && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                borderRadius: cardRadius,
                overflow: 'hidden',
                pointerEvents: 'none',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  top: '-45%',
                  bottom: '-45%',
                  left: `${(-68 + sheenP * 212).toFixed(2)}%`,
                  width: '34%',
                  transform: 'rotate(16deg)',
                  background: `linear-gradient(100deg, transparent 0%, ${alpha(ice, 0.14)} 34%, ${alpha('#FFFFFF', 0.44)} 50%, ${alpha(ice, 0.14)} 66%, transparent 100%)`,
                }}
              />
            </div>
          )}
        </div>
      );
    }

    return (
      <div
        style={{
          position: 'absolute',
          left: flight.cx - cardFinalW / 2,
          top: flight.cy - cardFinalH / 2,
          width: cardFinalW,
          height: cardFinalH,
          transform: `scale(${(flight.scale / finalScale).toFixed(4)})`,
          transformOrigin: '50% 50%',
        }}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            position: 'relative',
            borderRadius: cardRadius,
            transform: `perspective(${Math.round(1300 * finalScale)}px) rotate3d(${AX.toFixed(4)}, ${AY.toFixed(4)}, 0, ${flight.theta.toFixed(2)}deg)`,
            transformOrigin: '50% 50%',
            boxShadow: `0 0 ${Math.round(72 * unit)}px ${alpha(accent, 0.65)}, 0 0 0 1px ${alpha(ice, 0.48)}`,
          }}
        >
          <div style={{position: 'absolute', inset: 0, zoom: finalScale}}>
            {facingBack ? renderCardBack() : renderCardFace()}
          </div>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: cardRadius,
              pointerEvents: 'none',
              background: `linear-gradient(${(115 + sinTheta * 30).toFixed(1)}deg, transparent 28%, ${alpha(ice, 0.12 + 0.2 * Math.abs(sinTheta))} 50%, transparent 72%)`,
            }}
          />
        </div>
      </div>
    );
  };

  const headlineSize = Math.round((isPortrait ? 84 : 108) * unit);
  const copyStyle: React.CSSProperties = isPortrait
    ? {
        position: 'absolute',
        left: contentRect.x,
        width: contentRect.width,
        top: Math.round(landingCy + cardFinalH / 2 + 52 * unit),
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
      }
    : {
        position: 'absolute',
        left: Math.round(landingCx + cardFinalW / 2 + 88 * unit),
        width: Math.max(260, contentRect.x + contentRect.width - (landingCx + cardFinalW / 2 + 88 * unit)),
        top: '50%',
        transform: 'translateY(-50%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        textAlign: 'left',
      };

  const contentTree = (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      {/* Layer 1: Midnight sapphire backlight bloom behind hero card */}
      <div
        style={{
          position: 'absolute',
          left: Math.round(landingCx - 580 * unit),
          top: Math.round(landingCy - 540 * unit),
          width: Math.round(1160 * unit),
          height: Math.round(1080 * unit),
          opacity: bgLit * 0.94 * (isQaFrozen ? 1 : backBreath),
          background: `radial-gradient(ellipse 50% 50% at 50% 50%, ${alpha(accent, 0.36)} 0%, ${alpha(accent, 0.11)} 42%, transparent 72%)`,
          pointerEvents: 'none',
        }}
      />

      {bgLit < 0.999 && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            background: palette.shadow,
            opacity: (1 - bgLit) * 0.58,
          }}
        />
      )}

      {/* Layer 2: Multi-subframe shutter-blurred flying card */}
      <TrueShutterBlur shutterAngle={150} samples={7} active={moving}>
        {renderCardLayer()}
      </TrueShutterBlur>

      {/* Layer 3: Landing silhouette impulse ring */}
      {pulseOn && (
        <div
          style={{
            position: 'absolute',
            left: Math.round(landingCx - cardFinalW / 2),
            top: Math.round(landingCy - cardFinalH / 2),
            width: cardFinalW,
            height: cardFinalH,
            borderRadius: cardRadius,
            transform: `scale(${(1 + pulseP * 0.13).toFixed(4)})`,
            opacity: (1 - pulseP) * 0.9,
            pointerEvents: 'none',
            boxShadow: `0 0 0 ${(2.4 - pulseP * 1.4).toFixed(2)}px ${alpha(ice, 0.92)}, 0 0 38px ${alpha(accent, 0.72)}, inset 0 0 32px ${alpha(accent, 0.28)}`,
          }}
        />
      )}

      {/* Layer 4: Pure English sapphire editorial copy (ZERO brown marker stroke) */}
      {t >= 0.36 && (
        <div style={{...copyStyle, pointerEvents: 'none'}}>
          {/* Eyebrow */}
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: Math.round(14 * unit),
              marginBottom: Math.round(24 * unit),
            }}
          >
            {!isPortrait && (
              <div
                style={{
                  width: Math.round(48 * unit * ruleIn),
                  height: 2,
                  borderRadius: 2,
                  background: accent,
                  boxShadow: `0 0 12px ${alpha(accent, 0.85)}`,
                }}
              />
            )}
            <div style={{overflow: 'hidden', paddingBottom: 3}}>
              <div
                style={{
                  fontFamily: FONT_STACKS.mono,
                  fontSize: Math.round((isPortrait ? 18 : 19) * unit),
                  fontWeight: FONT_WEIGHTS.title,
                  letterSpacing: '0.26em',
                  color: ice,
                  transform:
                    Math.abs(1 - eyebrowIn) < 0.0005
                      ? undefined
                      : `translateY(${((1 - eyebrowIn) * 120).toFixed(2)}%)`,
                }}
              >
                {props.eyebrow}
              </div>
            </div>
          </div>

          {/* Line 1 */}
          <div style={{overflow: 'hidden', paddingTop: 2, paddingBottom: 6}}>
            <div
              style={{
                fontFamily: FONT_STACKS.sans,
                fontSize: headlineSize,
                fontWeight: FONT_WEIGHTS.display,
                lineHeight: 0.96,
                letterSpacing: '-0.04em',
                color: ink,
                transform:
                  Math.abs(1 - line1In) < 0.0005
                    ? undefined
                    : `translateY(${((1 - line1In) * 116).toFixed(2)}%)`,
              }}
            >
              {props.headlineLine1}
            </div>
          </div>

          {/* Line 2 with restrained icy-blue optical laser hairline */}
          <div style={{position: 'relative', display: 'inline-block', marginTop: Math.round(4 * unit)}}>
            <div style={{overflow: 'hidden', paddingTop: 2, paddingBottom: 10}}>
              <div
                style={{
                  fontFamily: isReserveSkin ? FONT_STACKS.serif : FONT_STACKS.sans,
                  fontSize: headlineSize,
                  fontWeight: isReserveSkin ? 500 : FONT_WEIGHTS.display,
                  fontStyle: isReserveSkin ? 'italic' : 'normal',
                  lineHeight: 0.98,
                  letterSpacing: isReserveSkin ? '-0.02em' : '-0.04em',
                  color: isReserveSkin ? palette.accentWarm : '#E6F0FF',
                  transform:
                    Math.abs(1 - line2In) < 0.0005
                      ? undefined
                      : `translateY(${((1 - line2In) * 116).toFixed(2)}%)`,
                }}
              >
                {props.headlineLine2}
              </div>
            </div>
            <div
              style={{
                height: Math.max(2, Math.round(3 * unit)),
                marginTop: Math.round(6 * unit),
                width: `${(laserLineIn * 100).toFixed(2)}%`,
                borderRadius: 2,
                background: isReserveSkin
                  ? `linear-gradient(90deg, ${accent} 0%, ${palette.accentWarm} 68%, transparent 100%)`
                  : `linear-gradient(90deg, ${accent} 0%, ${ice} 75%, transparent 100%)`,
                boxShadow: `0 0 ${Math.round(16 * unit)}px ${alpha(accent, 0.72)}`,
              }}
            />
          </div>

          {/* Subline */}
          {props.subline.trim().length > 0 && (
            <div style={{overflow: 'hidden', marginTop: Math.round(28 * unit), paddingBottom: 4}}>
              <div
                style={{
                  fontFamily: FONT_STACKS.sans,
                  fontSize: Math.round((isPortrait ? 24 : 26) * unit),
                  fontWeight: 400,
                  lineHeight: 1.45,
                  letterSpacing: '-0.01em',
                  color: inkMuted,
                  maxWidth: Math.round((isPortrait ? 720 : 540) * unit),
                  transform:
                    Math.abs(1 - subIn) < 0.0005
                      ? undefined
                      : `translateY(${((1 - subIn) * 120).toFixed(2)}%)`,
                }}
              >
                {props.subline}
              </div>
            </div>
          )}

          {/* Subtle OpenMotion-Cards lockup */}
          <div style={{overflow: 'hidden', marginTop: Math.round(30 * unit), paddingBottom: 3}}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: Math.round(9 * unit),
                fontFamily: FONT_STACKS.sans,
                fontSize: Math.round((isPortrait ? 18 : 17) * unit),
                fontWeight: FONT_WEIGHTS.label,
                letterSpacing: '0.08em',
                color: alpha(beam, 0.78),
                transform:
                  Math.abs(1 - lockupIn) < 0.0005
                    ? undefined
                    : `translateY(${((1 - lockupIn) * 120).toFixed(2)}%)`,
              }}
            >
              {kit.logoVariant === 'aperture' && !kit.logoSrc ? (
                <BrandApertureMark
                  size={Math.round((isPortrait ? 19 : 18) * unit)}
                  ringColor={beam}
                  coreColor={accent}
                />
              ) : (
                <BrandLogoSlot
                  size={Math.round((isPortrait ? 21 : 20) * unit)}
                  color={beam}
                  accentColor={accent}
                />
              )}
              <span>{props.brandName}</span>
            </div>
          </div>
        </div>
      )}

      {/* Layer 5: Spawn Starburst strictly outside motion blur */}
      <SpawnStarburst
        t={t}
        cx={landingCx}
        cy={landingCy}
        accentHex={accent}
        secondaryHex={isReserveSkin ? palette.accentWarm : ice}
        beamHex={beam}
        unit={unit}
      />
    </AbsoluteFill>
  );

  return (
    <MotionStage
      palette={route.paletteName}
      breathZoom={0.012}
      gridOpacity={0.04}
      dustCount={isPortrait ? 10 : 18}
      seed={102}
      grain={0.032}
    >
      <AudioCueTrack cues={m102Meta.sfxCues} muted={props.muted} />
      {contentTree}
    </MotionStage>
  );
};
