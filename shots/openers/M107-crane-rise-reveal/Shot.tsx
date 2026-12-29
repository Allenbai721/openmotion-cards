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
  evalToken,
  fitDisplayFontSize,
  mix,
  recommendPalette,
  smootherstep,
  softShadow,
  subProgress,
  toF30,
  useMotionStage,
} from '../../../primitives';
import {
  FONT_STACKS,
  FONT_WEIGHTS,
  useBrandKit,
  type PaletteName,
  type PaletteTokens,
} from '../../../tokens';
import {m107Meta, type M107Props} from './meta';

// ── Single coupled 3D crane-arm easing curve ──
const CRANE_EASE = cubicBezier(0.2, 0, 0.25, 1);

// ── Canonical 30fps timeline (total 135f = 4.5s @ 60fps 270f; 100% locked by f30 = 70) ──
const HOLD_END = 11;
const MOVE_END = 56;
const BLUR_START = 14;
const BLUR_END = 28; // brief optical blur only on peak acceleration
const FLIP_START = 56;
const SETTLE_END = 70; // t = 0.518 (< 0.54 hold gate)

const ramp = (f: number, a: number, b: number, ease = smootherstep) =>
  ease(subProgress(f, a, b));

interface QueueRow {
  id: string;
  from: string;
  to: string;
  card: string;
  eta: string;
  status: 'rendering' | 'review' | 'shipped' | 'queued';
  prog: number;
  frames: string;
}

const LANDSCAPE_ROWS: QueueRow[] = [
  {id: 'OM-0101', from: 'Dawn', to: 'Wordmark', card: 'letterspace-materialize', eta: '09:12', status: 'shipped', prog: 1, frames: '240'},
  {id: 'OM-0102', from: 'Spark', to: 'Pass', card: 'magician-card-flourish', eta: '09:28', status: 'shipped', prog: 1, frames: '252'},
  {id: 'OM-0103', from: 'Orbit', to: 'Hero', card: 'orbit-ring-title-open', eta: '09:44', status: 'rendering', prog: 0.78, frames: '270'},
  {id: 'OM-0104', from: 'Desk', to: 'Timeline', card: 'overhead-camera-moves', eta: '10:05', status: 'review', prog: 0.56, frames: '264'},
  {id: 'OM-0105', from: 'Arc', to: 'Glyph', card: 'stroke-segment-build', eta: '10:22', status: 'shipped', prog: 1, frames: '270'},
  {id: 'OM-0106', from: 'Cotton', to: 'Press', card: 'brand-ink-open', eta: '10:40', status: 'queued', prog: 0.18, frames: '228'},
  {id: 'OM-0107', from: 'Macro', to: 'System', card: 'crane-rise-reveal', eta: '11:00', status: 'rendering', prog: 0.91, frames: '270'},
  {id: 'OM-0108', from: 'Stream', to: 'Signal', card: 'dataviz-landscape-open', eta: '11:18', status: 'review', prog: 0.44, frames: '270'},
  {id: 'OM-0109', from: 'Shards', to: 'Monolith', card: 'fracture-reassemble', eta: '11:36', status: 'rendering', prog: 0.68, frames: '252'},
  {id: 'OM-0110', from: 'Grid', to: 'Color', card: 'icon-field-colorize', eta: '11:55', status: 'queued', prog: 0.14, frames: '240'},
];
const LANDSCAPE_TRACK = 6;

const PORTRAIT_ROWS: QueueRow[] = LANDSCAPE_ROWS.slice(2, 10);
const PORTRAIT_TRACK = 4; // OM-0107

interface CamGeom {
  w: number;
  h: number;
  wx: number;
  wy: number;
  ww: number;
  wh: number;
  pad: number;
  barH: number;
  headY: number;
  theadY: number;
  row0: number;
  rowH: number;
  rows: QueueRow[];
  track: number;
  s0: number;
  fx0: number;
  fy0Offset: number;
}

const LANDSCAPE_GEOM: CamGeom = {
  w: 1920,
  h: 1080,
  wx: 120,
  wy: 90,
  ww: 1680,
  wh: 900,
  pad: 48,
  barH: 72,
  headY: 162,
  theadY: 344,
  row0: 386,
  rowH: 56,
  rows: LANDSCAPE_ROWS,
  track: LANDSCAPE_TRACK,
  s0: 1.56,
  fx0: 600,
  fy0Offset: 10,
};

const PORTRAIT_GEOM: CamGeom = {
  w: 1080,
  h: 1920,
  wx: 64,
  wy: 204,
  ww: 952,
  wh: 1332,
  pad: 44,
  barH: 76,
  headY: 280,
  theadY: 636,
  row0: 684,
  rowH: 98,
  rows: PORTRAIT_ROWS,
  track: PORTRAIT_TRACK,
  s0: 1.38,
  fx0: 370,
  fy0Offset: 10,
};

const rowTopOf = (g: CamGeom, i: number) => g.row0 + i * g.rowH;

function camAt(g: CamGeom, f30: number) {
  const breath = ramp(f30, 0, HOLD_END, smootherstep);
  const raw = clamp01((f30 - HOLD_END) / (MOVE_END - HOLD_END));
  const e = f30 >= MOVE_END ? 1 : CRANE_EASE(raw);
  const s0 = g.s0 * (1 + 0.015 * breath);
  const s = mix(s0, 1, e);
  const cx = g.w / 2;
  const cy = g.h / 2;
  const trackCenterY = rowTopOf(g, g.track) + g.rowH / 2 + g.fy0Offset;
  const fx = mix(g.fx0, cx, e);
  const fy = mix(trackCenterY, cy, e);
  const visTop = fy - cy / s;
  return {
    s,
    e,
    tx: cx - fx * s,
    ty: cy - fy * s,
    visTop,
  };
}

function computeRowTriggers(g: CamGeom): number[] {
  const startTop = camAt(g, HOLD_END).visTop;
  return g.rows.map((_, i) => {
    const top = rowTopOf(g, i);
    if (startTop <= top) return -1;
    for (let f = HOLD_END; f <= MOVE_END; f += 0.5) {
      if (camAt(g, f).visTop <= top + 4) return f;
    }
    return MOVE_END;
  });
}

const LANDSCAPE_TRIGS = computeRowTriggers(LANDSCAPE_GEOM);
const PORTRAIT_TRIGS = computeRowTriggers(PORTRAIT_GEOM);

function statusStyle(kind: QueueRow['status'], p: PaletteTokens) {
  if (kind === 'shipped') {
    return {label: 'Shipped', fg: p.accentSecondary, bg: alpha(p.accentSecondary, 0.13)};
  }
  if (kind === 'rendering') {
    return {label: 'Rendering', fg: p.accent, bg: alpha(p.accent, 0.11)};
  }
  if (kind === 'review') {
    return {label: 'In review', fg: p.accentWarm, bg: alpha(p.accentWarm, 0.12)};
  }
  return {label: 'Queued', fg: p.inkMuted, bg: alpha(p.ink, 0.06)};
}

const StatusPill: React.FC<{
  kind: QueueRow['status'];
  p: PaletteTokens;
  scale?: number;
  check?: number;
  fontSize?: number;
  height?: number;
}> = ({kind, p, scale = 1, check = 0, fontSize = 16, height = 30}) => {
  const s = statusStyle(kind, p);
  const useTransform = Math.abs(scale - 1) > 0.001;
  return (
    <div
      style={{
        height,
        padding: `0 ${Math.round(height * 0.44)}px 0 ${Math.round(height * 0.34)}px`,
        borderRadius: Math.round(height / 2),
        background: s.bg,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 7,
        transform: useTransform ? `scale(${scale.toFixed(4)})` : undefined,
        transformOrigin: '0% 50%',
        whiteSpace: 'nowrap',
      }}
    >
      {kind === 'shipped' && check > 0.01 ? (
        <svg width={14} height={14} viewBox="0 0 14 14" style={{flexShrink: 0}}>
          <path
            d="M2.4 7.3 L5.6 10.2 L11.6 3.7"
            fill="none"
            stroke={s.fg}
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={Math.max(0, 1 - check)}
          />
        </svg>
      ) : (
        <div
          style={{
            width: 7,
            height: 7,
            borderRadius: 4,
            background: s.fg,
            flexShrink: 0,
          }}
        />
      )}
      <span
        style={{
          fontFamily: FONT_STACKS.sans,
          fontSize,
          fontWeight: FONT_WEIGHTS.label,
          color: s.fg,
          letterSpacing: '-0.005em',
        }}
      >
        {s.label}
      </span>
    </div>
  );
};

// Parallax dot grid behind the hardware studio window
const DOT_COORDS = (() => {
  const out: {x: number; y: number}[] = [];
  for (let y = -400; y <= 2300; y += 56) {
    for (let x = -600; x <= 2600; x += 56) out.push({x, y});
  }
  return out;
})();

const BackDots: React.FC<{g: CamGeom; f30: number; p: PaletteTokens}> = ({g, f30, p}) => {
  const {s, e, tx, ty} = camAt(g, f30);
  const cx = g.w / 2;
  const cy = g.h / 2;
  const k = 0.35;
  const sp = 1 + (s - 1) * k;
  const px = cx + (tx + cx * s - cx) * k - cx * sp;
  const py = cy + (ty + cy * s - cy) * k - cy * sp;
  const locked = e >= 1;
  return (
    <svg width={g.w} height={g.h} style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
      <g transform={locked ? undefined : `translate(${px.toFixed(2)} ${py.toFixed(2)}) scale(${sp.toFixed(4)})`}>
        {DOT_COORDS.map((d, i) => (
          <circle key={i} cx={d.x} cy={d.y} r={1.6} fill={alpha(p.ink, 0.11)} />
        ))}
      </g>
    </svg>
  );
};

const CameraLayer: React.FC<{
  g: CamGeom;
  f30: number;
  children: React.ReactNode;
}> = ({g, f30, children}) => {
  const {s, e, tx, ty} = camAt(g, f30);
  const locked = e >= 1;
  // Separate 3D crane-arm pitch (centered origin, zero horizontal edge drift) from pan/zoom
  const rx = (1 - e) * 13;
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: g.w,
        height: g.h,
        perspective: locked ? undefined : '2000px',
        perspectiveOrigin: locked ? undefined : '50% 48%',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: g.w,
          height: g.h,
          transformOrigin: '50% 50%',
          transform: locked ? undefined : `rotateX(${rx.toFixed(2)}deg)`,
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: g.w,
            height: g.h,
            transformOrigin: '0 0',
            transform: locked
              ? undefined
              : `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) scale(${s.toFixed(5)})`,
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
};

const ConsoleWorld: React.FC<{
  g: CamGeom;
  isPortrait: boolean;
  f30: number;
  p: PaletteTokens;
  props: M107Props;
  displayBrand: string;
}> = ({g, isPortrait, f30, p, props, displayBrand}) => {
  const elev = mix(6, 32, ramp(f30, HOLD_END + 10, MOVE_END, smootherstep));
  const kpiT = clamp01((f30 - (HOLD_END + 2)) / (MOVE_END - HOLD_END));
  const kpiVal = Math.round(props.kpiTarget * (f30 >= MOVE_END + 2 ? 1 : evalToken('snappy', kpiT)));
  const kpiText = kpiVal.toLocaleString('en-US');

  const headOn = ramp(f30, HOLD_END + 12, MOVE_END - 8, smootherstep);
  const cx = g.wx + g.pad;
  const contentW = g.ww - g.pad * 2;
  const titleSize = fitDisplayFontSize({
    text: props.title,
    maxWidth: isPortrait ? contentW : 640,
    baseSize: isPortrait ? 68 : 60,
    minSize: 38,
    trackingEm: -0.03,
  });

  const COL = {id: 0, cut: 170, card: 510, eta: 820, status: 956, prog: 1152, frames: 1480};

  return (
    <div style={{position: 'absolute', inset: 0}}>
      {/* Main studio window slab with porcelain top bevel sheen */}
      <div
        style={{
          position: 'absolute',
          left: g.wx,
          top: g.wy,
          width: g.ww,
          height: g.wh,
          borderRadius: 28,
          background: `linear-gradient(175deg, ${p.surface} 0%, ${p.surface} 62%, ${alpha(p.surfaceElevated, 0.96)} 100%)`,
          boxShadow: `inset 0 1px 0 rgba(255,255,255,0.92), inset 0 0 0 1px ${p.hairline}, ${softShadow(elev, p.shadow, 1.1)}, 0 ${Math.round(elev * 2)}px ${Math.round(elev * 4)}px -${Math.round(elev)}px ${alpha(p.shadow, 0.16)}`,
        }}
      />

      {/* Top chrome bar */}
      <div
        style={{
          position: 'absolute',
          left: g.wx,
          top: g.wy,
          width: g.ww,
          height: g.barH,
          borderBottom: `1px solid ${p.hairline}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: `0 ${g.pad}px`,
          boxSizing: 'border-box',
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
          <BrandLogoSlot size={isPortrait ? 30 : 28} color={p.ink} accentColor={p.accent} />
          <span
            style={{
              fontFamily: FONT_STACKS.sans,
              fontSize: isPortrait ? 24 : 21,
              fontWeight: FONT_WEIGHTS.title,
              color: p.ink,
              letterSpacing: '-0.02em',
            }}
          >
            {displayBrand}
          </span>
          {!isPortrait && (
            <div style={{display: 'flex', alignItems: 'center', gap: 36, marginLeft: 44}}>
              {['Library', 'Render Queue', 'Physics', 'Tokens'].map((tab, idx) => (
                <div
                  key={tab}
                  style={{
                    position: 'relative',
                    height: g.barH,
                    display: 'flex',
                    alignItems: 'center',
                  }}
                >
                  <span
                    style={{
                      fontFamily: FONT_STACKS.sans,
                      fontSize: 17,
                      fontWeight: idx === 1 ? FONT_WEIGHTS.label : FONT_WEIGHTS.body,
                      color: idx === 1 ? p.ink : p.inkSubtle,
                    }}
                  >
                    {tab}
                  </span>
                  {idx === 1 && (
                    <div
                      style={{
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        bottom: 0,
                        height: 2,
                        background: p.ink,
                      }}
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {isPortrait ? (
          <div
            style={{
              padding: '8px 16px',
              borderRadius: 999,
              background: alpha(p.accent, 0.1),
              color: p.accent,
              fontFamily: FONT_STACKS.mono,
              fontSize: 14,
              fontWeight: FONT_WEIGHTS.label,
              letterSpacing: '0.08em',
            }}
          >
            60 FPS
          </div>
        ) : (
          <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
            <div
              style={{
                width: 248,
                height: 36,
                borderRadius: 10,
                background: p.surfaceElevated,
                boxShadow: `inset 0 0 0 1px ${p.hairline}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0 14px',
                boxSizing: 'border-box',
              }}
            >
              <span style={{fontFamily: FONT_STACKS.sans, fontSize: 15, fontWeight: FONT_WEIGHTS.body, color: p.inkSubtle}}>
                Search motion cards…
              </span>
              <span style={{fontFamily: FONT_STACKS.mono, fontSize: 13, fontWeight: FONT_WEIGHTS.label, color: p.inkSubtle}}>
                ⌘K
              </span>
            </div>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                background: `linear-gradient(135deg, ${p.accentSecondary}, ${p.accent})`,
              }}
            />
          </div>
        )}
      </div>

      {/* Header & KPI block */}
      <div
        style={{
          position: 'absolute',
          left: cx,
          top: g.headY + (isPortrait ? 38 : 34),
          width: contentW,
          opacity: 0.4 + 0.6 * headOn,
          display: 'flex',
          flexDirection: isPortrait ? 'column' : 'row',
          justifyContent: 'space-between',
          alignItems: isPortrait ? 'flex-start' : 'flex-end',
          gap: isPortrait ? 22 : 0,
        }}
      >
        <div>
          <div
            style={{
              fontFamily: FONT_STACKS.mono,
              fontSize: isPortrait ? 18 : 14,
              fontWeight: FONT_WEIGHTS.label,
              letterSpacing: '0.16em',
              color: p.accent,
              marginBottom: isPortrait ? 10 : 8,
            }}
          >
            {props.eyebrow}
          </div>
          <div
            style={{
              fontFamily: FONT_STACKS.sans,
              fontSize: titleSize,
              fontWeight: FONT_WEIGHTS.display,
              color: p.ink,
              letterSpacing: '-0.035em',
              lineHeight: 1.04,
            }}
          >
            {props.title}
          </div>
          <div
            style={{
              fontFamily: FONT_STACKS.sans,
              fontSize: isPortrait ? 21 : 18,
              fontWeight: FONT_WEIGHTS.body,
              color: p.inkMuted,
              marginTop: 10,
            }}
          >
            {props.subtitle}
          </div>
        </div>

        <div style={{textAlign: isPortrait ? 'left' : 'right'}}>
          <div
            style={{
              fontFamily: FONT_STACKS.sans,
              fontSize: isPortrait ? 78 : 92,
              fontWeight: FONT_WEIGHTS.display,
              color: p.ink,
              letterSpacing: '-0.045em',
              lineHeight: 0.96,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {kpiText}
          </div>
          <div
            style={{
              fontFamily: FONT_STACKS.sans,
              fontSize: isPortrait ? 20 : 18,
              fontWeight: FONT_WEIGHTS.body,
              color: p.inkMuted,
              marginTop: 8,
            }}
          >
            {props.kpiCaption}
            <span style={{color: p.accentSecondary, fontWeight: FONT_WEIGHTS.label, marginLeft: 12}}>
              ▲ 14.8%
            </span>
          </div>
        </div>
      </div>

      {/* Column headers */}
      {isPortrait ? (
        <div
          style={{
            position: 'absolute',
            left: cx,
            top: g.theadY + 10,
            width: contentW,
            display: 'flex',
            justifyContent: 'space-between',
            fontFamily: FONT_STACKS.mono,
            fontSize: 15,
            fontWeight: FONT_WEIGHTS.label,
            letterSpacing: '0.14em',
            color: p.inkSubtle,
          }}
        >
          <span>MOTION CARD</span>
          <span>STATUS</span>
        </div>
      ) : (
        <>
          {(
            [
              ['ID', COL.id],
              ['CUT FLOW', COL.cut],
              ['MOTION CARD', COL.card],
              ['ETA', COL.eta],
              ['STATUS', COL.status],
              ['PROGRESS', COL.prog],
            ] as const
          ).map(([label, offset]) => (
            <span
              key={label}
              style={{
                position: 'absolute',
                left: cx + offset,
                top: g.theadY + 14,
                fontFamily: FONT_STACKS.mono,
                fontSize: 13,
                fontWeight: FONT_WEIGHTS.label,
                letterSpacing: '0.14em',
                color: p.inkSubtle,
              }}
            >
              {label}
            </span>
          ))}
          <span
            style={{
              position: 'absolute',
              left: cx + COL.frames,
              top: g.theadY + 14,
              width: 104,
              textAlign: 'right',
              fontFamily: FONT_STACKS.mono,
              fontSize: 13,
              fontWeight: FONT_WEIGHTS.label,
              letterSpacing: '0.14em',
              color: p.inkSubtle,
            }}
          >
            FRAMES
          </span>
        </>
      )}

      {/* Divider below header */}
      <div
        style={{
          position: 'absolute',
          left: cx,
          top: g.row0 - 1,
          width: contentW,
          height: 1,
          background: p.hairline,
        }}
      />

      {/* Data rows */}
      {g.rows.map((r, i) => {
        const top = rowTopOf(g, i);
        const tracked = i === g.track;
        const focus = tracked ? 1 : mix(0.36, 1, ramp(f30, HOLD_END, HOLD_END + 24, smootherstep));
        const flipT = tracked ? clamp01((f30 - FLIP_START) / (SETTLE_END - FLIP_START)) : 0;
        const isShippedNow = tracked && f30 >= FLIP_START + 2;
        const kind: QueueRow['status'] = isShippedNow ? 'shipped' : r.status;
        const prog = tracked
          ? mix(r.prog, 1, ramp(f30, FLIP_START - 4, FLIP_START + 9, smootherstep))
          : r.prog;
        const pillPop = tracked && f30 >= FLIP_START && f30 < SETTLE_END
          ? 0.88 + 0.12 * evalToken('settle', flipT)
          : 1;
        const check = tracked ? ramp(f30, FLIP_START + 2, FLIP_START + 10, smootherstep) : r.status === 'shipped' ? 1 : 0;
        const ty = top + g.rowH / 2;

        // Beacon ring pulses strictly before SETTLE_END so hold is 100% locked
        const pulseActive = tracked && f30 < FLIP_START + 10;
        const beat = pulseActive ? 0.5 + 0.5 * Math.sin((f30 / 4.5) * Math.PI * 2 * 0.5) : 0;
        const beaconColor = isShippedNow ? p.accentSecondary : p.accent;

        return (
          <div key={r.id} style={{opacity: focus}}>
            {tracked && (
              <div
                style={{
                  position: 'absolute',
                  left: g.wx + 12,
                  top: top + 4,
                  width: g.ww - 24,
                  height: g.rowH - 8,
                  borderRadius: 14,
                  background: `linear-gradient(90deg, ${alpha(beaconColor, 0.11)} 0%, ${alpha(beaconColor, 0.04)} 68%, ${alpha(beaconColor, 0.02)} 100%)`,
                  boxShadow: `inset 0 0 0 1px ${alpha(beaconColor, 0.24)}`,
                }}
              />
            )}

            {!tracked && i < g.rows.length - 1 && i !== g.track - 1 && (
              <div
                style={{
                  position: 'absolute',
                  left: cx,
                  top: top + g.rowH - 1,
                  width: contentW,
                  height: 1,
                  background: p.hairline,
                }}
              />
            )}

            {tracked && (
              <>
                <div
                  style={{
                    position: 'absolute',
                    left: cx - (isPortrait ? 24 : 26),
                    top: ty - 5,
                    width: 10,
                    height: 10,
                    borderRadius: 5,
                    background: beaconColor,
                  }}
                />
                {pulseActive && (
                  <div
                    style={{
                      position: 'absolute',
                      left: cx - (isPortrait ? 24 : 26) - 6 * beat,
                      top: ty - 5 - 6 * beat,
                      width: 10 + 12 * beat,
                      height: 10 + 12 * beat,
                      borderRadius: 20,
                      border: `1.5px solid ${alpha(beaconColor, 0.48 * (1 - beat))}`,
                    }}
                  />
                )}
              </>
            )}

            {isPortrait ? (
              <div
                style={{
                  position: 'absolute',
                  left: cx,
                  top,
                  width: contentW,
                  height: g.rowH,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{display: 'flex', flexDirection: 'column', gap: 10}}>
                  <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
                    <span
                      style={{
                        fontFamily: FONT_STACKS.mono,
                        fontSize: 20,
                        fontWeight: FONT_WEIGHTS.label,
                        color: tracked ? beaconColor : p.inkMuted,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {r.id}
                    </span>
                    <span
                      style={{
                        fontFamily: FONT_STACKS.sans,
                        fontSize: 24,
                        fontWeight: FONT_WEIGHTS.title,
                        color: p.ink,
                        letterSpacing: '-0.02em',
                      }}
                    >
                      {r.card}
                    </span>
                  </div>
                  <div style={{display: 'flex', alignItems: 'center', gap: 16}}>
                    <div
                      style={{
                        width: 280,
                        height: 6,
                        borderRadius: 3,
                        background: alpha(p.ink, 0.08),
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${Math.round(prog * 100)}%`,
                          height: '100%',
                          borderRadius: 3,
                          background: kind === 'shipped' ? p.accentSecondary : tracked ? p.accent : alpha(p.ink, 0.34),
                        }}
                      />
                    </div>
                    <span
                      style={{
                        fontFamily: FONT_STACKS.mono,
                        fontSize: 16,
                        fontWeight: FONT_WEIGHTS.body,
                        color: p.inkSubtle,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {r.frames}f
                    </span>
                  </div>
                </div>
                <StatusPill kind={kind} p={p} scale={pillPop} check={check} fontSize={18} height={36} />
              </div>
            ) : (
              <>
                <span
                  style={{
                    position: 'absolute',
                    left: cx + COL.id,
                    top: ty - 10,
                    fontFamily: FONT_STACKS.mono,
                    fontSize: 19,
                    fontWeight: FONT_WEIGHTS.label,
                    color: tracked ? beaconColor : p.inkMuted,
                    fontVariantNumeric: 'tabular-nums',
                    lineHeight: 1,
                  }}
                >
                  {r.id}
                </span>
                <span
                  style={{
                    position: 'absolute',
                    left: cx + COL.cut,
                    top: ty - 10,
                    fontFamily: FONT_STACKS.sans,
                    fontSize: 20,
                    fontWeight: FONT_WEIGHTS.label,
                    color: p.ink,
                    lineHeight: 1,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {r.from}
                  <span style={{color: p.inkSubtle, fontWeight: FONT_WEIGHTS.body}}>{'  →  '}</span>
                  {r.to}
                </span>
                <span
                  style={{
                    position: 'absolute',
                    left: cx + COL.card,
                    top: ty - 9,
                    fontFamily: FONT_STACKS.mono,
                    fontSize: 17,
                    fontWeight: FONT_WEIGHTS.body,
                    color: p.inkMuted,
                    lineHeight: 1,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {r.card}
                </span>
                <span
                  style={{
                    position: 'absolute',
                    left: cx + COL.eta,
                    top: ty - 9,
                    fontFamily: FONT_STACKS.mono,
                    fontSize: 18,
                    fontWeight: FONT_WEIGHTS.body,
                    color: p.inkMuted,
                    fontVariantNumeric: 'tabular-nums',
                    lineHeight: 1,
                  }}
                >
                  {r.eta}
                </span>
                <div style={{position: 'absolute', left: cx + COL.status, top: ty - 15}}>
                  <StatusPill kind={kind} p={p} scale={pillPop} check={check} />
                </div>
                <div
                  style={{
                    position: 'absolute',
                    left: cx + COL.prog,
                    top: ty - 3,
                    width: 268,
                    height: 6,
                    borderRadius: 3,
                    background: alpha(p.ink, 0.08),
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${Math.round(prog * 100)}%`,
                      height: '100%',
                      borderRadius: 3,
                      background:
                        kind === 'shipped'
                          ? p.accentSecondary
                          : tracked
                            ? p.accent
                            : alpha(p.ink, 0.34),
                    }}
                  />
                </div>
                <span
                  style={{
                    position: 'absolute',
                    left: cx + COL.frames,
                    top: ty - 9,
                    width: 104,
                    textAlign: 'right',
                    fontFamily: FONT_STACKS.mono,
                    fontSize: 18,
                    fontWeight: FONT_WEIGHTS.body,
                    color: p.inkMuted,
                    fontVariantNumeric: 'tabular-nums',
                    lineHeight: 1,
                  }}
                >
                  {r.frames}
                  <span style={{color: p.inkSubtle}}> f</span>
                </span>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
};

// Reads useCurrentFrame() directly so CameraMotionBlur performs real sub-frame sampling
const BlurredCraneWorld: React.FC<{
  g: CamGeom;
  isPortrait: boolean;
  p: PaletteTokens;
  props: M107Props;
  displayBrand: string;
}> = ({g, isPortrait, p, props, displayBrand}) => {
  const frame = useCurrentFrame();
  const stage = useMotionStage();
  const f30 = toF30(frame, stage.fps);
  return (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      <BackDots g={g} f30={f30} p={p} />
      <CameraLayer g={g} f30={f30}>
        <ConsoleWorld
          g={g}
          isPortrait={isPortrait}
          f30={f30}
          p={p}
          props={props}
          displayBrand={displayBrand}
        />
      </CameraLayer>
    </AbsoluteFill>
  );
};

// Row crossing wash sweeps + emerald reward glint on tracked Shipped row (OUTSIDE CameraMotionBlur)
const RowSweeps: React.FC<{
  g: CamGeom;
  trigs: number[];
  f30: number;
  p: PaletteTokens;
}> = ({g, trigs, f30, p}) => {
  if (f30 >= SETTLE_END + 2) return null;
  const rewardOp =
    f30 >= FLIP_START && f30 < FLIP_START + 13
      ? ramp(f30, FLIP_START, FLIP_START + 3, smootherstep) *
        (1 - ramp(f30, FLIP_START + 4, FLIP_START + 13, smootherstep))
      : 0;
  const rewardHead = mix(-0.15, 1.15, ramp(f30, FLIP_START, FLIP_START + 12, smootherstep));
  return (
    <AbsoluteFill style={{overflow: 'hidden', pointerEvents: 'none'}}>
      <CameraLayer g={g} f30={f30}>
        {trigs.map((t, i) => {
          if (t < 0 || i === g.track) return null;
          const prog = ramp(f30, t, t + 14, smootherstep);
          const op = ramp(f30, t, t + 3, smootherstep) * (1 - ramp(f30, t + 4, t + 17, smootherstep));
          if (op <= 0.004) return null;
          const head = mix(-0.18, 1.12, prog);
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: g.wx + 12,
                top: rowTopOf(g, i) + 4,
                width: g.ww - 24,
                height: g.rowH - 8,
                borderRadius: 14,
                opacity: op,
                background: `linear-gradient(90deg, ${alpha(p.accent, 0.02)} 0%, ${alpha(p.accent, 0.14)} ${(head * 100).toFixed(1)}%, ${alpha(p.accent, 0)} ${((head + 0.22) * 100).toFixed(1)}%)`,
                boxShadow: `inset 0 0 0 1px ${alpha(p.accent, 0.2)}`,
              }}
            />
          );
        })}
        {rewardOp > 0.004 && (
          <div
            style={{
              position: 'absolute',
              left: g.wx + 12,
              top: rowTopOf(g, g.track) + 4,
              width: g.ww - 24,
              height: g.rowH - 8,
              borderRadius: 14,
              opacity: rewardOp,
              background: `linear-gradient(90deg, ${alpha(p.accentSecondary, 0.02)} 0%, ${alpha(p.accentSecondary, 0.22)} ${(rewardHead * 100).toFixed(1)}%, ${alpha(p.accentSecondary, 0)} ${((rewardHead + 0.24) * 100).toFixed(1)}%)`,
              boxShadow: `inset 0 0 0 1.5px ${alpha(p.accentSecondary, 0.52)}`,
            }}
          />
        )}
      </CameraLayer>
    </AbsoluteFill>
  );
};

export const M107Shot: React.FC<Partial<M107Props>> = (rawProps) => {
  const props = m107Meta.schema.parse(rawProps);
  const kit = useBrandKit();
  const frame = useCurrentFrame();

  const resolvedPalette: PaletteName = (
    rawProps.palette ??
    kit.paletteOverride ??
    recommendPalette({
      categoryDir: 'openers',
      copyText: `${props.title} ${props.subtitle}`,
      explicitPalette: props.palette as PaletteName,
    }).paletteName
  ) as PaletteName;

  const stage = useMotionStage(resolvedPalette);
  const p = stage.palette;
  const f30 = toF30(frame, stage.fps);
  const g = stage.isPortrait ? PORTRAIT_GEOM : LANDSCAPE_GEOM;
  const trigs = stage.isPortrait ? PORTRAIT_TRIGS : LANDSCAPE_TRIGS;
  const displayBrand = rawProps.brandName ?? kit.brandName ?? props.brandName;

  const fastBlur = f30 > BLUR_START && f30 < BLUR_END;
  const vigOpacity = 1 - ramp(f30, HOLD_END, MOVE_END - 8, smootherstep);
  // Subtle cobalt optical spotlight focused on the tracked macro row during opening hold
  const spotOpacity = 1 - ramp(f30, HOLD_END + 6, MOVE_END - 12, smootherstep);

  return (
    <MotionStage palette={resolvedPalette} grain={0.04} gridOpacity={0}>
      <AudioCueTrack cues={m107Meta.sfxCues} muted={props.muted} />
      {fastBlur ? (
        <CameraMotionBlur shutterAngle={85} samples={14}>
          <BlurredCraneWorld
            g={g}
            isPortrait={stage.isPortrait}
            p={p}
            props={props}
            displayBrand={displayBrand}
          />
        </CameraMotionBlur>
      ) : (
        <BlurredCraneWorld
          g={g}
          isPortrait={stage.isPortrait}
          p={p}
          props={props}
          displayBrand={displayBrand}
        />
      )}
      <RowSweeps g={g} trigs={trigs} f30={f30} p={p} />
      {spotOpacity > 0.01 && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            opacity: spotOpacity,
            background: `radial-gradient(ellipse 46% 32% at 46% 52%, ${alpha(p.accent, 0.12)} 0%, ${alpha(p.accent, 0.04)} 48%, ${alpha(p.accent, 0)} 80%)`,
          }}
        />
      )}
      {vigOpacity > 0.01 && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            opacity: vigOpacity,
            background: `radial-gradient(ellipse 68% 62% at 46% 54%, ${alpha(p.shadow, 0)} 46%, ${alpha(p.shadow, 0.08)} 74%, ${alpha(p.shadow, 0.24)} 100%)`,
          }}
        />
      )}
    </MotionStage>
  );
};
