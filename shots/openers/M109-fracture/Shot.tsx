import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {CameraMotionBlur} from '@remotion/motion-blur';
import {
  AudioCueTrack,
  BrandLogoSlot,
  MotionStage,
  alpha,
  clamp01,
  cubicBezier,
  fitDisplayFontSize,
  mix,
  mulberry32,
  recommendPalette,
  smootherstep,
  softShadow,
  subProgress,
  useMotionStage,
} from '../../../primitives';
import {
  FONT_STACKS,
  FONT_WEIGHTS,
  useBrandKit,
  type PaletteName,
  type PaletteTokens,
} from '../../../tokens';
import {m109Meta, type M109Props} from './meta';

// ── 5×5 Manhattan-ripple reassembly physics (zero interpenetration, zero jump seam) ──
const GRID = 5;
const LAND_EASE = cubicBezier(0.42, 0, 0.3, 1);

const FLY_END_T = 0.43; // disable CameraMotionBlur after tiles seat
const FLAT_HOLD_T = 0.53; // seamless switch into 100% pixel-identical flat 2D hold

interface TileSpec {
  r: number;
  c: number;
  ring: number;
  dx: number;
  dy: number;
  dz: number;
  rx: number;
  ry: number;
  rz: number;
  wob: number;
  delay: number;
}

const TILES: TileSpec[] = (() => {
  const rand = mulberry32(909);
  const out: TileSpec[] = [];
  for (let i = 0; i < GRID * GRID; i++) {
    const r = Math.floor(i / GRID);
    const c = i % GRID;
    const ring = Math.abs(r - 2) + Math.abs(c - 2); // 0 (center) .. 4 (corners)
    // Stratify Z strictly by Manhattan ring so concentric shards NEVER pierce each other
    const baseZ = 180 - ring * 210 + (rand() - 0.5) * 44;
    // Radial fan outward from center so frame 0 reads clearly as floating crystal shards
    const dirX = c - 2 + (rand() - 0.5) * 0.45;
    const dirY = r - 2 + (rand() - 0.5) * 0.45;
    out.push({
      r,
      c,
      ring,
      dx: dirX * (165 + rand() * 85),
      dy: dirY * (120 + rand() * 68),
      dz: baseZ,
      rx: (rand() - 0.5) * 190,
      ry: (rand() - 0.5) * 190,
      rz: (rand() - 0.5) * 140,
      wob: rand() < 0.5 ? -1 : 1,
      delay: ring * 0.04,
    });
  }
  return out;
})();

function buildMonolithBg(p: PaletteTokens): string {
  return [
    // Smooth wide bottom horizon bounce light
    `radial-gradient(ellipse 84% 48% at 58% 106%, ${alpha(p.accent, 0.22)} 0%, ${alpha(p.accent, 0.11)} 28%, ${alpha(p.accent, 0.035)} 58%, ${alpha(p.accent, 0)} 88%)`,
    // Smooth upper-left studio key light (zero banding)
    `radial-gradient(ellipse 74% 68% at 18% 0%, ${alpha(p.accentSecondary, 0.22)} 0%, ${alpha(p.accentSecondary, 0.09)} 34%, ${alpha(p.accentSecondary, 0.02)} 66%, ${alpha(p.accentSecondary, 0)} 100%)`,
    // Deep monolith sapphire/palette slab gradient
    `linear-gradient(162deg, ${p.surfaceElevated} 0%, ${p.heroSurface} 48%, ${p.bg[2]} 100%)`,
  ].join(', ');
}

// Pixel-exact sweeping luminous rim arc placed cleanly BELOW the headline row on BOTH aspects
const HorizonArcSvg: React.FC<{
  pw: number;
  ph: number;
  isPortrait: boolean;
  p: PaletteTokens;
  opacity: number;
}> = ({pw, ph, isPortrait, p, opacity}) => {
  if (opacity <= 0.004) return null;
  const r = isPortrait ? 1120 : 1650;
  const cx = pw * (isPortrait ? 0.56 : 0.58);
  // Peak of circle sits cleanly below Row 2 headline (16:9: y=506 vs headline bottom ~418; 9:16: y=676 vs headline bottom ~568)
  const peakY = isPortrait ? 676 : 506;
  const cy = peakY + r;
  return (
    <svg
      width={pw}
      height={ph}
      style={{position: 'absolute', inset: 0, pointerEvents: 'none', opacity}}
    >
      <defs>
        <filter id="m109-arc-glow" x="-10%" y="-20%" width="120%" height="140%">
          <feGaussianBlur stdDeviation="12" />
        </filter>
      </defs>
      {/* Wide soft optical glow */}
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke={p.accent}
        strokeOpacity={0.42}
        strokeWidth={18}
        filter="url(#m109-arc-glow)"
      />
      {/* Crisp specular horizon rim */}
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke={p.beamColor}
        strokeOpacity={0.78}
        strokeWidth={2.2}
      />
    </svg>
  );
};

// Unified typography overlay sitting cleanly ABOVE the monolith so NO letters are ever sliced by seams
const MonolithTypography: React.FC<{
  pw: number;
  ph: number;
  isPortrait: boolean;
  p: PaletteTokens;
  props: M109Props;
  displayBrand: string;
  typeT: number;
}> = ({pw, ph, isPortrait, p, props, displayBrand, typeT}) => {
  const th = ph / GRID;
  const maxHeadlineW = pw - (isPortrait ? 96 : 160);
  const headlineSize = fitDisplayFontSize({
    text: props.headline,
    maxWidth: maxHeadlineW,
    baseSize: isPortrait ? 82 : 98,
    minSize: 44,
    trackingEm: -0.03,
  });

  const headLift = typeT >= 1 ? undefined : `translateY(${((1 - typeT) * 26).toFixed(2)}px)`;
  const subT = smootherstep(subProgress(typeT, 0.22, 1));

  return (
    <div style={{position: 'absolute', inset: 0, pointerEvents: 'none', opacity: typeT}}>
      {/* Corner brand header inside Row 0 */}
      <div
        style={{
          position: 'absolute',
          left: isPortrait ? 44 : 56,
          right: isPortrait ? 44 : 56,
          top: th * 0.45,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontFamily: FONT_STACKS.mono,
          fontSize: isPortrait ? 16 : 15,
          fontWeight: FONT_WEIGHTS.label,
          letterSpacing: '0.16em',
          color: p.heroInkMuted,
          opacity: subT,
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
          <BrandLogoSlot size={18} color={p.heroInk} accentColor={p.accent} />
          <span>{displayBrand.toUpperCase()}</span>
        </div>
        <span style={{color: p.accentSecondary}}>09 / 14</span>
      </div>

      {/* Eyebrow centered inside Row 1 */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: th * 1.44,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
          opacity: subT,
        }}
      >
        <div style={{width: 28, height: 1, background: p.accent}} />
        <span
          style={{
            fontFamily: FONT_STACKS.mono,
            fontSize: isPortrait ? 19 : 18,
            fontWeight: FONT_WEIGHTS.label,
            letterSpacing: '0.28em',
            color: p.accentSecondary,
          }}
        >
          {props.eyebrow}
        </span>
        <div style={{width: 28, height: 1, background: p.accent}} />
      </div>

      {/* Hero Headline seated squarely on deep sapphire mid-band */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: th * 2.5 - headlineSize * 0.62,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '0 40px',
          boxSizing: 'border-box',
          transform: headLift,
        }}
      >
        <span
          style={{
            fontFamily: FONT_STACKS.sans,
            fontSize: headlineSize,
            fontWeight: FONT_WEIGHTS.display,
            color: p.heroInk,
            letterSpacing: '-0.035em',
            lineHeight: 1.06,
            textAlign: 'center',
            whiteSpace: 'nowrap',
            textShadow: `0 12px 32px ${alpha(p.shadow, 0.55)}`,
          }}
        >
          {props.headline}
        </span>
      </div>

      {/* Edition colophon inside Row 3 below the luminous horizon arc */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: isPortrait ? th * 3.55 : th * 3.74,
          textAlign: 'center',
          fontFamily: FONT_STACKS.mono,
          fontSize: isPortrait ? 17 : 16,
          fontWeight: FONT_WEIGHTS.body,
          letterSpacing: '0.2em',
          color: p.heroInkMuted,
          opacity: subT,
        }}
      >
        {props.editionLabel}
      </div>
    </div>
  );
};

const EtchedGrid: React.FC<{pw: number; ph: number; p: PaletteTokens; opacity: number}> = ({
  pw,
  ph,
  p,
  opacity,
}) => {
  if (opacity <= 0.002) return null;
  const tw = pw / GRID;
  const th = ph / GRID;
  return (
    <svg
      width={pw}
      height={ph}
      style={{position: 'absolute', inset: 0, pointerEvents: 'none', opacity}}
    >
      {[1, 2, 3, 4].map((idx) => (
        <React.Fragment key={idx}>
          <line
            x1={idx * tw}
            y1={0}
            x2={idx * tw}
            y2={ph}
            stroke={p.beamColor}
            strokeWidth={1}
          />
          <line
            x1={0}
            y1={idx * th}
            x2={pw}
            y2={idx * th}
            stroke={p.beamColor}
            strokeWidth={1}
          />
        </React.Fragment>
      ))}
    </svg>
  );
};

// Reads useCurrentFrame() directly so CameraMotionBlur samples true sub-frames
const FractureScene: React.FC<{
  pw: number;
  ph: number;
  isPortrait: boolean;
  p: PaletteTokens;
  props: M109Props;
  displayBrand: string;
}> = ({pw, ph, isPortrait, p, props, displayBrand}) => {
  const frame = useCurrentFrame();
  const stage = useMotionStage();
  const duration = Math.max(1, stage.durationInFrames - 1);
  const t = clamp01(frame / duration);
  const total30 = (duration * 30) / Math.max(1, stage.fps);

  const tw = pw / GRID;
  const th = ph / GRID;
  const posterBg = buildMonolithBg(p);
  const left = (stage.width - pw) / 2;
  const top = isPortrait ? 310 : (stage.height - ph) / 2;

  const typeT = smootherstep(subProgress(t, 0.36, 0.51));
  const wholeGlow = smootherstep(subProgress(t, 0.2, 0.5));
  const arcOp = smootherstep(subProgress(t, 0.32, FLAT_HOLD_T));
  // Smooth continuous interpolation so t=0.529 -> t=0.530 is 100% pixel-identical (ZERO jump!)
  const closeBlend = smootherstep(subProgress(t, 0.42, FLAT_HOLD_T));
  const seam = mix(3.5, 0, closeBlend);
  const innerRadius = mix(8, 0, closeBlend);
  const etchedOp = mix(0, 0.085, smootherstep(subProgress(t, 0.45, FLAT_HOLD_T)));

  // Ultra-smooth 8-stop wide backlight behind monolith (zero 8-bit contour rings)
  const backlight = (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        background: `radial-gradient(ellipse 76% 72% at 50% 50%, ${alpha(p.accent, 0.18)} 0%, ${alpha(p.accent, 0.13)} 16%, ${alpha(p.accent, 0.08)} 34%, ${alpha(p.accent, 0.04)} 52%, ${alpha(p.accent, 0.015)} 70%, ${alpha(p.accent, 0.004)} 86%, ${alpha(p.accent, 0)} 100%)`,
        opacity: t >= FLAT_HOLD_T ? 1 : 0.28 + 0.72 * wholeGlow,
        pointerEvents: 'none',
      }}
    />
  );

  // Seamless native 2D monolith hold once all 25 tiles lock flush
  if (t >= FLAT_HOLD_T) {
    return (
      <AbsoluteFill style={{overflow: 'hidden'}}>
        {backlight}
        <div
          style={{
            position: 'absolute',
            left,
            top,
            width: pw,
            height: ph,
            borderRadius: 20,
            overflow: 'hidden',
            background: posterBg,
            boxShadow: `inset 0 1px 0 ${alpha(p.beamColor, 0.28)}, inset 0 0 0 1px ${alpha(p.ink, 0.14)}, ${softShadow(36, p.shadow, 1.35)}`,
          }}
        >
          <HorizonArcSvg pw={pw} ph={ph} isPortrait={isPortrait} p={p} opacity={1} />
          <EtchedGrid pw={pw} ph={ph} p={p} opacity={0.085} />
          <MonolithTypography
            pw={pw}
            ph={ph}
            isPortrait={isPortrait}
            p={p}
            props={props}
            displayBrand={displayBrand}
            typeT={1}
          />
        </div>
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      {backlight}

      <div style={{position: 'absolute', inset: 0, perspective: 1700, overflow: 'hidden'}}>
        <div
          style={{
            position: 'absolute',
            left,
            top,
            width: pw,
            height: ph,
            transformStyle: 'preserve-3d',
            borderRadius: 20,
            boxShadow:
              closeBlend > 0.05
                ? `inset 0 1px 0 ${alpha(p.beamColor, 0.28 * closeBlend)}, inset 0 0 0 1px ${alpha(p.ink, 0.14 * closeBlend)}, ${softShadow(36 * closeBlend, p.shadow, 1.35 * closeBlend)}`
                : undefined,
          }}
        >
          {TILES.map((tl, i) => {
            const land = tl.delay + 0.25;
            const tin = LAND_EASE(subProgress(t, tl.delay, land));
            const inv = 1 - tin;
            // Mechanical click-lock wobble after seating
            const since = (t - land) * total30;
            const settle =
              since > 0 && since < 10
                ? Math.exp(-since / 2.7) * Math.sin(since * 0.85)
                : 0;
            const rx = tl.rx * inv + tl.wob * 2.2 * settle;
            const ry = tl.ry * inv;
            const rz = tl.rz * inv;
            const tx = tl.dx * inv;
            const ty = tl.dy * inv;
            const tz = tl.dz * inv - 8 * Math.abs(settle);
            const facing = Math.abs(
              Math.cos((rx * Math.PI) / 180) * Math.cos((ry * Math.PI) / 180),
            );
            const shade = (1 - facing) * 0.52;
            // Start shards visibly glowing (0.58) so frame 0 opens with a dramatic floating constellation
            const tileOp = Math.min(1, 0.58 + tin * 0.42);
            const isOuterTopLeft = tl.r === 0 && tl.c === 0;
            const isOuterTopRight = tl.r === 0 && tl.c === GRID - 1;
            const isOuterBotLeft = tl.r === GRID - 1 && tl.c === 0;
            const isOuterBotRight = tl.r === GRID - 1 && tl.c === GRID - 1;
            const cornerR = (outer: boolean) => (outer ? mix(8, 20, closeBlend) : innerRadius);

            return (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  left: tl.c * tw + seam / 2,
                  top: tl.r * th + seam / 2,
                  width: tw - seam,
                  height: th - seam,
                  borderTopLeftRadius: cornerR(isOuterTopLeft),
                  borderTopRightRadius: cornerR(isOuterTopRight),
                  borderBottomLeftRadius: cornerR(isOuterBotLeft),
                  borderBottomRightRadius: cornerR(isOuterBotRight),
                  overflow: 'hidden',
                  opacity: tileOp,
                  transform: `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, ${tz.toFixed(2)}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`,
                  // Crisp beveled glass specular rim while in flight, fading smoothly as slab fuses
                  boxShadow:
                    closeBlend < 0.99
                      ? `inset 0 1px 0 ${alpha(p.beamColor, 0.42 * (1 - closeBlend))}, inset 0 0 0 1px ${alpha(p.accentSecondary, 0.24 * (1 - closeBlend))}`
                      : undefined,
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    left: -tl.c * tw - seam / 2,
                    top: -tl.r * th - seam / 2,
                    width: pw,
                    height: ph,
                    background: posterBg,
                  }}
                />
                {shade > 0.005 && (
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      background: alpha(p.shadow, shade),
                    }}
                  />
                )}
              </div>
            );
          })}

          {/* Sweeping luminous rim arc fading in cleanly below headline */}
          <HorizonArcSvg pw={pw} ph={ph} isPortrait={isPortrait} p={p} opacity={arcOp} />

          {/* Continuous etched grid fading in right on top of fused slab */}
          <EtchedGrid pw={pw} ph={ph} p={p} opacity={etchedOp} />

          {/* Unified unbroken typography rising cleanly above the monolith */}
          <MonolithTypography
            pw={pw}
            ph={ph}
            isPortrait={isPortrait}
            p={p}
            props={props}
            displayBrand={displayBrand}
            typeT={typeT}
          />
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const M109Shot: React.FC<Partial<M109Props>> = (rawProps) => {
  const props = m109Meta.schema.parse(rawProps);
  const kit = useBrandKit();
  const frame = useCurrentFrame();

  const resolvedPalette: PaletteName = (
    rawProps.palette ??
    kit.paletteOverride ??
    recommendPalette({
      categoryDir: 'openers',
      copyText: `${props.eyebrow} ${props.headline}`,
      explicitPalette: props.palette as PaletteName,
    }).paletteName
  ) as PaletteName;

  const stage = useMotionStage(resolvedPalette);
  const p = stage.palette;
  const displayBrand = rawProps.brandName ?? kit.brandName ?? props.brandName;
  const t = clamp01(frame / Math.max(1, stage.durationInFrames - 1));

  const pw = stage.isPortrait ? 880 : 1360;
  const ph = stage.isPortrait ? 1060 : 760;
  const flying = t < FLY_END_T;

  return (
    <MotionStage palette={resolvedPalette} grain={0.05}>
      <AudioCueTrack cues={m109Meta.sfxCues} muted={props.muted} />
      {flying ? (
        <CameraMotionBlur shutterAngle={110} samples={12}>
          <FractureScene
            pw={pw}
            ph={ph}
            isPortrait={stage.isPortrait}
            p={p}
            props={props}
            displayBrand={displayBrand}
          />
        </CameraMotionBlur>
      ) : (
        <FractureScene
          pw={pw}
          ph={ph}
          isPortrait={stage.isPortrait}
          p={p}
          props={props}
          displayBrand={displayBrand}
        />
      )}
    </MotionStage>
  );
};
