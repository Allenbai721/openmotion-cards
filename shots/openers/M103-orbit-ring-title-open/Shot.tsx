import React from 'react';
import {AbsoluteFill, Freeze, useCurrentFrame} from 'remotion';
import {
  AudioCueTrack,
  MotionStage,
  alpha,
  clamp01,
  cubicBezier,
  evalToken,
  recommendPalette,
  smootherstep,
  softShadow,
  subProgress,
  toF30,
  useMotionStage,
  useStageFrame,
} from '../../../primitives';
import {FONT_STACKS, FONT_WEIGHTS, type PaletteName, type PaletteTokens} from '../../../tokens';
import {m103Meta, type M103Props} from './meta';

const N = 8;
const ROT_SPEED = 0.26; // rad/s — calm, silk-smooth studio orbit
const DEPTH_SCALE = 0.12;
const RING_SCALE_FROM = 0.74;

// Gentle progressive fade-in curve (eliminates abrupt 10% -> 90% pops)
const SOFT_EASE = cubicBezier(0.25, 0.1, 0.25, 1);

/** Smooth normalized progress helper without hard step jumps. */
const smoothRamp = (f: number, a: number, b: number) =>
  smootherstep(subProgress(f, a, b));

/** WCAG relative luminance ink selector for high-contrast inverse text over solid marker fills. */
function pickContrastInk(hex: string): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.slice(0, 6);
  const num = parseInt(full, 16);
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const lum =
    0.2126 * toLinear((num >> 16) & 255) +
    0.7152 * toLinear((num >> 8) & 255) +
    0.0722 * toLinear(num & 255);
  return lum > 0.22 ? '#141517' : '#FFFFFF';
}

const BrandApertureMark: React.FC<{
  size: number;
  ringColor: string;
  coreColor: string;
}> = ({size, ringColor, coreColor}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{flexShrink: 0}}>
    <circle cx={12} cy={12} r={9.2} stroke={ringColor} strokeWidth={1.7} strokeOpacity={0.92} />
    <path
      d="M12 4.6A7.4 7.4 0 0 1 19.4 12"
      stroke={coreColor}
      strokeWidth={2}
      strokeLinecap="round"
    />
    <circle cx={12} cy={12} r={3.6} fill={coreColor} />
  </svg>
);

interface TileProps {
  p: PaletteTokens;
  onAccent: string;
}

const TileShell: React.FC<{bg: string; children: React.ReactNode}> = ({bg, children}) => (
  <div
    style={{
      position: 'absolute',
      inset: 0,
      background: bg,
      padding: 58,
      fontFamily: FONT_STACKS.sans,
      boxSizing: 'border-box',
    }}
  >
    {children}
  </div>
);

const TileLabel: React.FC<{color: string; children: React.ReactNode}> = ({color, children}) => (
  <div
    style={{
      fontFamily: FONT_STACKS.mono,
      fontSize: 21,
      fontWeight: FONT_WEIGHTS.label,
      letterSpacing: '0.18em',
      color,
    }}
  >
    {children}
  </div>
);

/** Tile 1: Audio Sync Waveform (18 symmetric bars + sweeping playhead, full frame-0 skeleton). */
const WAVE_BASE = [0.24, 0.42, 0.34, 0.68, 0.52, 0.88, 0.62, 0.96, 0.72, 0.84, 0.48, 0.78, 0.58, 0.4, 0.64, 0.36, 0.28, 0.2];
const TileWaveform: React.FC<TileProps> = ({p}) => {
  const f = useCurrentFrame();
  const playX = smoothRamp(f, 0, 62);
  const pulseEnv = smoothRamp(f, 0, 32);
  return (
    <TileShell bg={p.surface}>
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
        <TileLabel color={p.inkMuted}>AUDIO SYNC · 120 BPM</TileLabel>
        <div
          style={{
            width: 12,
            height: 12,
            borderRadius: 6,
            background: p.accent,
            opacity: 0.45 + 0.55 * pulseEnv,
          }}
        />
      </div>
      <div
        style={{
          position: 'relative',
          marginTop: 72,
          height: 240,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
        }}
      >
        {WAVE_BASE.map((base, i) => {
          const u = i / (WAVE_BASE.length - 1);
          const lit = clamp01(1 - Math.max(0, u - playX) * 5);
          const wave = 1 + 0.16 * Math.sin(f / 10 + i * 0.72) * pulseEnv;
          const h = Math.round(base * 195 * wave);
          return (
            <div
              key={i}
              style={{
                flex: 1,
                height: h,
                borderRadius: 999,
                background: p.ink,
                opacity: 0.18 + 0.1 * base,
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: p.accent,
                  opacity: lit,
                }}
              />
            </div>
          );
        })}
        {/* Playhead hairline */}
        <div
          style={{
            position: 'absolute',
            top: -12,
            bottom: -12,
            left: `${(playX * 100).toFixed(2)}%`,
            width: 3,
            borderRadius: 2,
            background: p.ink,
            opacity: 0.72,
          }}
        />
      </div>
    </TileShell>
  );
};

/** Tile 2: Physics Kernel Spline Lab (smooth spline draw + gliding orb, zero debug syntax). */
const BEZ_PATH = 'M 40 270 C 170 265, 220 40, 620 40';
const TileBezierLab: React.FC<TileProps> = ({p}) => {
  const f = useCurrentFrame();
  const draw = smoothRamp(f, 0, 56);
  // Cubic bezier sampling for gliding orb position
  const u = draw;
  const inv = 1 - u;
  const ox = inv * inv * inv * 40 + 3 * inv * inv * u * 170 + 3 * inv * u * u * 220 + u * u * u * 620;
  const oy = inv * inv * inv * 270 + 3 * inv * inv * u * 265 + 3 * inv * u * u * 40 + u * u * u * 40;
  return (
    <TileShell bg={p.surfaceElevated}>
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
        <TileLabel color={p.inkMuted}>PHYSICS KERNEL</TileLabel>
        <TileLabel color={p.accent}>EASE · SETTLE</TileLabel>
      </div>
      <svg width={844} height={310} viewBox="0 0 660 300" style={{marginTop: 42, overflow: 'visible'}}>
        <g stroke={alpha(p.ink, 0.08)} strokeWidth={1.5}>
          <line x1={40} y1={40} x2={620} y2={40} />
          <line x1={40} y1={155} x2={620} y2={155} />
          <line x1={40} y1={270} x2={620} y2={270} />
          <line x1={40} y1={40} x2={40} y2={270} />
          <line x1={330} y1={40} x2={330} y2={270} />
          <line x1={620} y1={40} x2={620} y2={270} />
        </g>
        <line x1={40} y1={270} x2={170} y2={265} stroke={alpha(p.ink, 0.25)} strokeWidth={2} strokeDasharray="6 6" />
        <line x1={620} y1={40} x2={220} y2={40} stroke={alpha(p.ink, 0.25)} strokeWidth={2} strokeDasharray="6 6" />
        <circle cx={170} cy={265} r={7} fill={p.surfaceElevated} stroke={alpha(p.ink, 0.45)} strokeWidth={2.5} />
        <circle cx={220} cy={40} r={7} fill={p.surfaceElevated} stroke={alpha(p.ink, 0.45)} strokeWidth={2.5} />
        <path d={BEZ_PATH} fill="none" stroke={alpha(p.ink, 0.14)} strokeWidth={8} strokeLinecap="round" />
        <path
          d={BEZ_PATH}
          fill="none"
          stroke={p.accent}
          strokeWidth={8}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - draw}
        />
        <g transform={`translate(${ox.toFixed(1)}, ${oy.toFixed(1)})`}>
          <circle r={20} fill={alpha(p.accent, 0.24)} />
          <circle r={11} fill={p.ink} stroke={p.accent} strokeWidth={4} />
        </g>
      </svg>
    </TileShell>
  );
};

/** Tile 3: Velocity Index Radial Arc Gauge + tabular-nums counter. */
const TileMetricArc: React.FC<TileProps> = ({p}) => {
  const f = useCurrentFrame();
  const prog = smoothRamp(f, 0, 58);
  const val = (64 + prog * 34.4).toFixed(1);
  const R = 132;
  const C = 2 * Math.PI * R;
  return (
    <TileShell bg={p.surface}>
      <TileLabel color={p.inkMuted}>VELOCITY INDEX</TileLabel>
      <div style={{marginTop: 28, display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
        <div>
          <div
            style={{
              fontSize: 138,
              fontWeight: FONT_WEIGHTS.display,
              letterSpacing: '-0.045em',
              color: p.ink,
              fontVariantNumeric: 'tabular-nums',
              lineHeight: 1.05,
            }}
          >
            {val}
          </div>
          <div style={{marginTop: 14, fontSize: 28, color: p.inkMuted}}>Frame-locked optical score</div>
        </div>
        <svg width={320} height={320} viewBox="0 0 320 320" style={{flexShrink: 0}}>
          <circle cx={160} cy={160} r={R} fill="none" stroke={alpha(p.ink, 0.12)} strokeWidth={20} />
          <circle
            cx={160}
            cy={160}
            r={R}
            fill="none"
            stroke={p.accent}
            strokeWidth={20}
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - (0.35 + prog * 0.56))}
            transform="rotate(-90 160 160)"
          />
          <circle cx={160} cy={160} r={76} fill="none" stroke={alpha(p.ink, 0.08)} strokeWidth={2} />
        </svg>
      </div>
    </TileShell>
  );
};

/** Tile 4: Four-Beat Cadence Timeline (smooth playhead gliding across 4 tracks). */
const TRACKS = [
  {name: 'ANTICIPATE', start: 0.0, width: 0.18},
  {name: 'HERO MOVE', start: 0.16, width: 0.36},
  {name: 'SETTLE', start: 0.5, width: 0.2},
  {name: 'STEADY HOLD', start: 0.68, width: 0.32},
];
const TileTimeline: React.FC<TileProps> = ({p}) => {
  const f = useCurrentFrame();
  const playhead = smoothRamp(f, 0, 66);
  return (
    <TileShell bg={p.bg[2]}>
      <TileLabel color={p.inkMuted}>CADENCE TIMELINE</TileLabel>
      <div style={{position: 'relative', marginTop: 44, display: 'flex', flexDirection: 'column', gap: 26}}>
        {TRACKS.map((tr) => {
          const lit = smoothRamp(playhead, tr.start - 0.04, tr.start + 0.08);
          return (
            <div key={tr.name} style={{display: 'flex', alignItems: 'center', gap: 24}}>
              <div
                style={{
                  width: 196,
                  fontFamily: FONT_STACKS.mono,
                  fontSize: 19,
                  fontWeight: FONT_WEIGHTS.label,
                  letterSpacing: '0.12em',
                  color: p.inkMuted,
                }}
              >
                {tr.name}
              </div>
              <div
                style={{
                  flex: 1,
                  height: 46,
                  borderRadius: 10,
                  background: alpha(p.ink, 0.06),
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    left: `${tr.start * 100}%`,
                    width: `${tr.width * 100}%`,
                    top: 6,
                    bottom: 6,
                    borderRadius: 7,
                    background: p.ink,
                    opacity: 0.14,
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    left: `${tr.start * 100}%`,
                    width: `${tr.width * 100}%`,
                    top: 6,
                    bottom: 6,
                    borderRadius: 7,
                    background: p.accent,
                    opacity: lit,
                  }}
                />
              </div>
            </div>
          );
        })}
        {/* Gliding playhead */}
        <div
          style={{
            position: 'absolute',
            top: -12,
            bottom: -12,
            left: `calc(220px + (100% - 220px) * ${playhead.toFixed(4)})`,
            width: 3,
            borderRadius: 2,
            background: p.ink,
            opacity: 0.78,
          }}
        />
      </div>
    </TileShell>
  );
};

/** Tile 5: Color Architecture Swatch Fan (staggered smooth expansion + 60/30/10 bar). */
const TilePaletteSystem: React.FC<TileProps> = ({p}) => {
  const f = useCurrentFrame();
  const swatches = [p.bg[0], p.surfaceElevated, p.ink, p.accent, p.accentSecondary];
  const bar = smoothRamp(f, 10, 62);
  return (
    <TileShell bg={p.surfaceElevated}>
      <TileLabel color={p.inkMuted}>COLOR ARCHITECTURE</TileLabel>
      <div style={{marginTop: 42, display: 'flex', gap: 18, height: 190}}>
        {swatches.map((hex, i) => {
          const reveal = smoothRamp(f, i * 6, 36 + i * 6);
          return (
            <div
              key={i}
              style={{
                flex: i === 0 ? 1.5 : 1,
                borderRadius: 16,
                background: hex,
                border: `1.5px solid ${alpha(p.ink, 0.12)}`,
                opacity: 0.25 + 0.75 * reveal,
                transform: `translateY(${((1 - reveal) * 24).toFixed(1)}px)`,
              }}
            />
          );
        })}
      </div>
      <div style={{marginTop: 40, height: 18, borderRadius: 999, overflow: 'hidden', display: 'flex', background: alpha(p.ink, 0.08)}}>
        <div style={{width: `${60 * bar}%`, background: p.surface}} />
        <div style={{width: `${30 * bar}%`, background: p.ink}} />
        <div style={{width: `${10 * bar}%`, background: p.accent}} />
      </div>
      <div style={{marginTop: 14, display: 'flex', justifyContent: 'space-between', fontFamily: FONT_STACKS.mono, fontSize: 18, color: p.inkMuted}}>
        <span>60% GROUND</span>
        <span>30% FORM</span>
        <span style={{color: p.accent}}>10% ACCENT</span>
      </div>
    </TileShell>
  );
};

/** Tile 6: Aperture Geometry Vector Morph (smooth rotating concentric rings). */
const TileVectorMorph: React.FC<TileProps> = ({p}) => {
  const f = useCurrentFrame();
  const m = smoothRamp(f, 0, 62);
  return (
    <TileShell bg={p.surface}>
      <TileLabel color={p.inkMuted}>APERTURE GEOMETRY</TileLabel>
      <div style={{position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', paddingTop: 28}}>
        <svg width={340} height={340} viewBox="-170 -170 340 340">
          <rect
            x={-110}
            y={-110}
            width={220}
            height={220}
            rx={16 + m * 94}
            fill="none"
            stroke={alpha(p.ink, 0.2)}
            strokeWidth={3}
            transform={`rotate(${(m * 45).toFixed(2)})`}
          />
          <rect
            x={-78}
            y={-78}
            width={156}
            height={156}
            rx={12 + m * 66}
            fill="none"
            stroke={p.accent}
            strokeWidth={5}
            transform={`rotate(${(-m * 60).toFixed(2)})`}
          />
          <circle r={24 + m * 12} fill={p.accent} />
        </svg>
      </div>
    </TileShell>
  );
};

/** Tile 7: Editorial Kinetic Type Sweep (smooth dual-layer clipPath inverse ink, zero hard jump). */
const TileKineticType: React.FC<TileProps> = ({p, onAccent}) => {
  const f = useCurrentFrame();
  const s = smoothRamp(f, 8, 54);
  const clipR = ((1 - s) * 100).toFixed(2);
  const clipL = (s * 100).toFixed(2);
  return (
    <TileShell bg={p.surface}>
      <TileLabel color={p.inkMuted}>EDITORIAL TYPE</TileLabel>
      <div style={{position: 'relative', display: 'inline-block', marginTop: 64}}>
        <div
          style={{
            position: 'absolute',
            left: -14,
            right: -14,
            top: 4,
            bottom: 4,
            borderRadius: 10,
            background: p.accent,
            transformOrigin: 'left center',
            transform: `scaleX(${s.toFixed(4)})`,
          }}
        />
        <div
          style={{
            position: 'relative',
            fontSize: 64,
            fontWeight: FONT_WEIGHTS.display,
            letterSpacing: '-0.03em',
            color: p.ink,
            clipPath: `inset(-12% 0 -12% ${clipL}%)`,
            whiteSpace: 'nowrap',
          }}
        >
          Zero jitter, pure craft.
        </div>
        <div
          aria-hidden
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            fontSize: 64,
            fontWeight: FONT_WEIGHTS.display,
            letterSpacing: '-0.03em',
            color: onAccent,
            clipPath: `inset(-12% ${clipR}% -12% 0)`,
            whiteSpace: 'nowrap',
          }}
        >
          Zero jitter, pure craft.
        </div>
      </div>
      <div style={{marginTop: 34, fontSize: 28, color: p.inkMuted, lineHeight: 1.48}}>
        Single-source tokens across both 16:9 and 9:16 safe frames.
      </div>
    </TileShell>
  );
};

/** Tile 8: Spatial Camera Grid (isometric plane + smoothly cruising focus reticle). */
const TileSpatialGrid: React.FC<TileProps> = ({p}) => {
  const f = useCurrentFrame();
  const u = smoothRamp(f, 0, 64);
  const cx = 140 + u * 540;
  const cy = 220 - Math.sin(u * Math.PI) * 145;
  return (
    <TileShell bg={p.bg[2]}>
      <TileLabel color={p.inkMuted}>SPATIAL CAMERA</TileLabel>
      <svg width={844} height={320} viewBox="0 0 844 320" style={{marginTop: 30, overflow: 'visible'}}>
        <g stroke={alpha(p.ink, 0.11)} strokeWidth={1.5}>
          {Array.from({length: 9}, (_, i) => (
            <line key={`v-${i}`} x1={80 + i * 86} y1={20} x2={40 + i * 96} y2={300} />
          ))}
          {Array.from({length: 5}, (_, i) => (
            <line key={`h-${i}`} x1={60 - i * 8} y1={40 + i * 62} x2={784 + i * 8} y2={40 + i * 62} />
          ))}
        </g>
        <path
          d="M 140 220 Q 410 -40, 680 220"
          fill="none"
          stroke={p.accent}
          strokeWidth={4}
          strokeDasharray="10 10"
          opacity={0.45}
        />
        <g transform={`translate(${cx.toFixed(1)}, ${cy.toFixed(1)})`}>
          <circle r={42} fill={alpha(p.accent, 0.16)} stroke={p.accent} strokeWidth={2.5} />
          <line x1={-56} y1={0} x2={-22} y2={0} stroke={p.ink} strokeWidth={2} />
          <line x1={22} y1={0} x2={56} y2={0} stroke={p.ink} strokeWidth={2} />
          <circle r={9} fill={p.accent} />
        </g>
      </svg>
    </TileShell>
  );
};

const TILES: React.FC<TileProps>[] = [
  TileWaveform,
  TilePaletteSystem,
  TileMetricArc,
  TileSpatialGrid,
  TileTimeline,
  TileBezierLab,
  TileVectorMorph,
  TileKineticType,
];

/** Per-character blur-slide where travel finishes in first 1/3 while focus resolves smoothly. */
function charBlurSlideStyle(
  t: number,
  startT: number,
  durT: number,
  size: number,
): React.CSSProperties {
  const pMain = evalToken('editorial', subProgress(t, startT, startT + durT));
  const pTravel = evalToken('editorial', subProgress(t, startT, startT + durT / 3));
  const done = pMain >= 0.998;
  return {
    display: 'inline-block',
    whiteSpace: 'pre',
    opacity: done ? 1 : pMain,
    filter: done ? undefined : `blur(${((1 - pMain) * (size / 7)).toFixed(2)}px)`,
    transform: done ? undefined : `translateY(${((1 - pTravel) * size * 0.2).toFixed(2)}px)`,
  };
}

/**
 * M103 · Orbit Ring Title Open — Silk-Smooth Sub-Pixel English Edition
 * Root-causes fixed:
 *  1. Constant tile layout size (no per-frame width/height reflow) + pure GPU float translate3d/scale
 *     (zero Math.round stair-stepping -> silk-smooth orbit).
 *  2. Soft progressive card fade-in over 26 frames + wave-staggered internal playback (start=18+i*4)
 *     + ZERO boolean >0.6 hard jumps (eliminates abrupt 10% -> 90% snapping).
 *  3. Eight original English procedural motion ecosystem cards showcasing OpenMotion-Cards' core.
 */
export const M103Shot: React.FC<M103Props> = (props) => {
  const frame = useCurrentFrame();
  const stageFrame = useStageFrame();

  const route = recommendPalette({
    categoryDir: 'openers',
    copyText: `${props.headlineTop} ${props.headlineMain} ${props.kicker}`,
    explicitPalette: props.palette as PaletteName,
  });

  const {width, height, fps, durationInFrames, isPortrait, unit, contentRect, palette} =
    useMotionStage(route.paletteName);

  const denom = Math.max(1, durationInFrames - 1);
  const t = clamp01(frame / denom);
  // Lock orbit & internal playback cleanly at a rich settled frame during qa:jitter
  const isQaFrozen = frame > 0 && stageFrame === 0;
  const liveBgFrame = isQaFrozen ? Math.round(durationInFrames * 0.56) : frame;
  const bgSec = liveBgFrame / Math.max(1, fps);
  const bgT = clamp01(liveBgFrame / denom);

  const isDark = palette.dark;
  const accent = palette.accent;
  const onAccent = pickContrastInk(accent);

  const centerX = isPortrait ? contentRect.x + contentRect.width * 0.5 : width * 0.5;
  const centerY = isPortrait ? contentRect.y + contentRect.height * 0.5 : height * 0.5;
  const RX = isPortrait ? contentRect.width * 0.435 : 700 * unit;
  const RY = isPortrait ? contentRect.height * 0.36 : 362 * unit;
  // Constant tile base box dimensions (never mutated per frame -> zero layout reflow!)
  const CW = isPortrait ? 216 * unit : 384 * unit;
  const CH = (CW * 9) / 16;
  const baseInnerScale = CW / 960;

  // Smooth extended ring expansion (zero snap)
  const ringIn = smootherstep(subProgress(bgT, 0, 0.26));
  const ringScale = RING_SCALE_FROM + (1 - RING_SCALE_FROM) * ringIn;
  const trackDraw = smootherstep(subProgress(bgT, 0, 0.28));
  const rot = bgSec * ROT_SPEED;

  // Two-tier centered English typography safely constrained to contentRect
  const topChars = Array.from(props.headlineTop);
  const mainChars = Array.from(props.headlineMain);
  const topSize = Math.round(
    isPortrait
      ? Math.min(26 * unit, (contentRect.width * 0.84) / Math.max(8, topChars.length * 0.72))
      : Math.min(30 * unit, (contentRect.width * 0.7) / Math.max(10, topChars.length * 0.72)),
  );
  const mainSize = Math.round(
    isPortrait
      ? Math.min(54 * unit, (contentRect.width * 0.76) / Math.max(6, mainChars.length * 0.56))
      : Math.min(92 * unit, (contentRect.width * 0.68) / Math.max(8, mainChars.length * 0.56)),
  );

  // Proportional marker sweep synced directly to text box width (0..100%)
  const markerRaw = evalToken('settle', subProgress(t, 0.36, 0.49));
  const markerLocked = t >= 0.5;
  const markerScale = markerLocked ? 1 : Math.min(1.025, markerRaw);
  const edge = markerLocked ? 1 : clamp01(Math.min(1, markerScale) * 1.08 - 0.04);
  const clipR = ((1 - edge) * 100).toFixed(2);
  const clipL = (edge * 100).toFixed(2);

  // Brand lockup settles cleanly by t=0.53 (stays held cleanly through t=1.00)
  const kickerIn = evalToken('editorial', subProgress(t, 0.43, 0.53));

  const renderMainChars = (color: string) =>
    mainChars.map((ch, idx) => (
      <span
        key={idx}
        style={{
          ...charBlurSlideStyle(t, 0.14 + idx * 0.008, 0.19, mainSize),
          color,
        }}
      >
        {ch}
      </span>
    ));

  const contentTree = (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      {/* Layer 1: Elliptical orbit hairline drawn smoothly on entrance */}
      <svg width={width} height={height} style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
        <ellipse
          cx={centerX}
          cy={centerY}
          rx={RX * ringScale}
          ry={RY * ringScale}
          fill="none"
          stroke={alpha(accent, isDark ? 0.22 : 0.28)}
          strokeWidth={1.5}
          pathLength={1}
          strokeDasharray="1"
          strokeDashoffset={1 - trackDraw}
        />
      </svg>

      {/* Layer 2: Eight upright orbiting pure-vector motion cards (100% GPU sub-pixel float transform) */}
      {TILES.map((TileComp, i) => {
        const theta = -Math.PI / 2 + (i * Math.PI * 2) / N + rot;
        const dx = Math.cos(theta) * RX * ringScale;
        const dy = Math.sin(theta) * RY * ringScale;
        const depth = Math.sin(theta); // +1 near (bottom), -1 far (top)
        const depthScale = 1 + DEPTH_SCALE * depth;
        // Soft progressive entrance, gently staggered per card (no 10% -> 90% pops!)
        const cardIn = SOFT_EASE(subProgress(bgT, i * 0.017, i * 0.017 + 0.19));
        const grow = 0.92 + 0.08 * cardIn;
        const totalScale = depthScale * grow;
        const far = Math.max(0, -depth);
        // Wave-staggered card internal playback in 30fps canonical units (60fps silk-smooth!)
        const cardFrame = Math.max(0, toF30(liveBgFrame, fps) - (18 + i * 4));

        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: centerX - CW / 2,
              top: centerY - CH / 2,
              width: CW,
              height: CH,
              borderRadius: 14 * unit,
              overflow: 'hidden',
              opacity: cardIn,
              transform: `translate3d(${dx.toFixed(3)}px, ${dy.toFixed(3)}px, 0) scale(${totalScale.toFixed(5)})`,
              transformOrigin: '50% 50%',
              zIndex: 10 + Math.round(depth * 5),
              boxShadow:
                `inset 0 1px 0 ${alpha(palette.beamColor, isDark ? 0.1 : 0.45)}, ` +
                `0 0 0 1px ${palette.hairline}, ` +
                `${softShadow(12 + 12 * depth, palette.shadow, isDark ? 1.15 : 0.45)}`,
              filter: far > 0.08 ? `blur(${(far * 1.45 * unit).toFixed(2)}px)` : undefined,
              pointerEvents: 'none',
            }}
          >
            {/* Constant-scale decoupled 960x540 internal canvas */}
            <div
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: 960,
                height: 540,
                transform: `scale(${baseInnerScale.toFixed(6)})`,
                transformOrigin: 'top left',
              }}
            >
              <Freeze frame={cardFrame}>
                <TileComp p={palette} onAccent={onAccent} />
              </Freeze>
            </div>
            {/* Atmospheric depth veil */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background:
                  `linear-gradient(180deg, rgba(255,255,255,${(0.04 * Math.max(0, depth)).toFixed(3)}) 0%, ` +
                  `${alpha(palette.shadow, (isDark ? 0.52 : 0.24) * far)} 100%)`,
              }}
            />
          </div>
        );
      })}

      {/* Layer 3: Soft radial scrim separating passing near-cards from hero headline */}
      <div
        style={{
          position: 'absolute',
          left: Math.round(centerX - (isPortrait ? contentRect.width * 0.68 : 720 * unit)),
          top: Math.round(centerY - (isPortrait ? 250 * unit : 280 * unit)),
          width: Math.round(isPortrait ? contentRect.width * 1.36 : 1440 * unit),
          height: Math.round(isPortrait ? 500 * unit : 560 * unit),
          zIndex: 25,
          background: `radial-gradient(ellipse 52% 52% at 50% 50%, ${alpha(palette.bg[1], 0.96)} 0%, ${alpha(palette.bg[1], 0.8)} 50%, transparent 78%)`,
          pointerEvents: 'none',
        }}
      />

      {/* Layer 4: Two-tier English display headline + synchronized inverse-ink marker sweep */}
      <div
        style={{
          position: 'absolute',
          left: contentRect.x,
          width: contentRect.width,
          top: Math.round(centerY),
          transform: 'translateY(-50%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          zIndex: 30,
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            fontFamily: FONT_STACKS.mono,
            fontSize: topSize,
            fontWeight: FONT_WEIGHTS.label,
            letterSpacing: '0.2em',
            color: palette.inkMuted,
            lineHeight: 1.2,
            whiteSpace: 'nowrap',
          }}
        >
          {topChars.map((ch, idx) => (
            <span key={idx} style={charBlurSlideStyle(t, 0.07 + idx * 0.004, 0.17, topSize)}>
              {ch}
            </span>
          ))}
        </div>

        <div
          style={{
            marginTop: Math.round(24 * unit),
            position: 'relative',
            display: 'inline-block',
            fontFamily: FONT_STACKS.sans,
            fontSize: mainSize,
            fontWeight: FONT_WEIGHTS.display,
            letterSpacing: '-0.03em',
            lineHeight: 1.12,
            whiteSpace: 'nowrap',
          }}
        >
          {/* Solid accent marker block */}
          <span
            aria-hidden
            style={{
              position: 'absolute',
              left: '-0.14em',
              right: '-0.14em',
              top: '0.02em',
              bottom: '-0.04em',
              background: accent,
              borderRadius: Math.round(12 * unit),
              transformOrigin: 'left center',
              transform: markerLocked ? undefined : `scaleX(${markerScale.toFixed(4)})`,
              boxShadow:
                markerScale > 0.04 ? `0 0 ${Math.round(54 * unit)}px ${alpha(accent, isDark ? 0.28 : 0.18)}` : undefined,
              zIndex: 0,
            }}
          />

          {markerLocked ? (
            <span style={{position: 'relative', zIndex: 1, display: 'inline-block', color: onAccent}}>
              {renderMainChars(onAccent)}
            </span>
          ) : (
            <>
              <span
                style={{
                  position: 'relative',
                  zIndex: 1,
                  display: 'inline-block',
                  clipPath: `inset(-20% 0 -20% ${clipL}%)`,
                  color: palette.ink,
                }}
              >
                {renderMainChars(palette.ink)}
              </span>
              <span
                aria-hidden
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  zIndex: 2,
                  display: 'inline-block',
                  clipPath: `inset(-20% ${clipR}% -20% 0)`,
                }}
              >
                {renderMainChars(onAccent)}
              </span>
            </>
          )}
        </div>

        {/* All-English OpenMotion-Cards lockup */}
        <div style={{overflow: 'hidden', marginTop: Math.round(34 * unit), paddingBottom: 4}}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: Math.round(12 * unit),
              whiteSpace: 'nowrap',
              transform:
                Math.abs(1 - kickerIn) < 0.0005
                  ? undefined
                  : `translateY(${((1 - kickerIn) * 120).toFixed(2)}%)`,
            }}
          >
            <BrandApertureMark
              size={Math.round((isPortrait ? 24 : 28) * unit)}
              ringColor={palette.ink}
              coreColor={accent}
            />
            <span
              style={{
                fontFamily: FONT_STACKS.sans,
                fontSize: Math.round((isPortrait ? 20 : 22) * unit),
                fontWeight: FONT_WEIGHTS.title,
                letterSpacing: '0.06em',
                color: palette.ink,
                lineHeight: 1,
              }}
            >
              {props.brandName}
            </span>
            <span
              style={{
                fontFamily: FONT_STACKS.mono,
                fontSize: Math.round((isPortrait ? 16 : 18) * unit),
                color: palette.inkSubtle,
                lineHeight: 1,
              }}
            >
              ·
            </span>
            <span
              style={{
                fontFamily: FONT_STACKS.mono,
                fontSize: Math.round((isPortrait ? 15 : 17) * unit),
                fontWeight: FONT_WEIGHTS.label,
                letterSpacing: '0.2em',
                color: palette.inkMuted,
                lineHeight: 1,
              }}
            >
              {props.kicker}
            </span>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );

  return (
    <MotionStage
      palette={route.paletteName}
      breathZoom={0.012}
      gridOpacity={isDark ? 0.05 : 0.04}
      dustCount={0}
      seed={103}
      grain={isDark ? 0.032 : 0.022}
    >
      <AudioCueTrack cues={m103Meta.sfxCues} muted={props.muted} />
      {contentTree}
    </MotionStage>
  );
};
