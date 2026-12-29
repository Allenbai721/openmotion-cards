import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {
  AudioCueTrack,
  BrandLogoSlot,
  MotionStage,
  alpha,
  clamp01,
  cubicBezier,
  evalToken,
  fitDisplayFontSize,
  hash01,
  mix,
  recommendPalette,
  smootherstep,
  subProgress,
  toF30,
  useMotionStage,
  useStageFrame,
} from '../../../primitives';
import {
  FONT_STACKS,
  FONT_WEIGHTS,
  useBrandKit,
  type PaletteName,
  type PaletteTokens,
} from '../../../tokens';
import {m108Meta, type M108Props} from './meta';

// ── Camera path (calibrated against DatavizLandscapeOpen.tsx, locked by f30 = 70) ──
const CAM_PATH = cubicBezier(0.25, 0.25, 0.42, 1);
const CAM_END = 70; // t = 0.518 (< 0.54 hold gate)
const CAM_DIST = 820;

const outCubic = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
const ramp = (f: number, a: number, b: number, ease = smootherstep) =>
  ease(subProgress(f, a, b));

const smooth01 = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / Math.max(1e-6, b - a));
  return t * t * (3 - 2 * t);
};

interface P3 {
  x: number;
  z: number;
}

interface LandGeom {
  w: number;
  h: number;
  cx: number;
  hy: number;
  focal: number;
  camH: number;
  slope: number;
  vpx: number;
}

const LANDSCAPE_GEOM: LandGeom = {
  w: 1920,
  h: 1080,
  cx: 960,
  hy: 430,
  focal: 1100,
  camH: 220,
  slope: 0.29,
  vpx: 960 + 1100 * 0.29,
};

const PORTRAIT_GEOM: LandGeom = {
  w: 1080,
  h: 1920,
  cx: 540,
  hy: 820,
  focal: 900,
  camH: 250,
  slope: 0.14,
  vpx: 540 + 900 * 0.14,
};

const trunkX = (g: LandGeom, z: number) => g.slope * z - 150 + 145 * Math.sin(z / 960);
const trunkDX = (g: LandGeom, z: number) => g.slope + (145 / 960) * Math.cos(z / 960);

const bez = (a: P3, b: P3, c: P3, d: P3, t: number): P3 => {
  const u = 1 - t;
  return {
    x: u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x,
    z: u * u * u * a.z + 3 * u * u * t * b.z + 3 * u * t * t * c.z + t * t * t * d.z,
  };
};

function resample(at: (t: number) => P3, n: number): P3[] {
  const raw = Array.from({length: 201}, (_, i) => at(i / 200));
  const cum = [0];
  for (let i = 1; i < raw.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(raw[i].x - raw[i - 1].x, raw[i].z - raw[i - 1].z));
  }
  const total = cum[cum.length - 1];
  const out: P3[] = [];
  let j = 1;
  for (let k = 0; k <= n; k++) {
    const target = (k / n) * total;
    while (j < raw.length - 1 && cum[j] < target) j++;
    const f = (target - cum[j - 1]) / Math.max(1e-6, cum[j] - cum[j - 1]);
    out.push({x: mix(raw[j - 1].x, raw[j].x, f), z: mix(raw[j - 1].z, raw[j].z, f)});
  }
  return out;
}

interface TribSpec {
  side: number;
  z0: number;
  off: number;
  zm: number;
  lm: number;
  grow: number;
  w: number;
}

const TRIB_SPECS: TribSpec[] = [
  {side: -1, z0: -260, off: 700, zm: 1500, lm: 520, grow: 5, w: 5.2},
  {side: 1, z0: -120, off: 900, zm: 2100, lm: 640, grow: 7, w: 5.0},
  {side: -1, z0: 480, off: 1480, zm: 2700, lm: 760, grow: 10, w: 4.5},
  {side: 1, z0: 780, off: 1780, zm: 3300, lm: 820, grow: 13, w: 4.5},
  {side: -1, z0: 1380, off: 2260, zm: 3900, lm: 900, grow: 16, w: 4.3},
  {side: 1, z0: 1680, off: 2480, zm: 4600, lm: 980, grow: 19, w: 4.3},
  {side: -1, z0: 2460, off: 2860, zm: 5300, lm: 1050, grow: 22, w: 4.2},
  {side: 1, z0: 3060, off: 3160, zm: 6100, lm: 1150, grow: 25, w: 4.2},
  {side: -1, z0: 4050, off: 3560, zm: 7100, lm: 1250, grow: 28, w: 4.2},
  {side: 1, z0: 4950, off: 3860, zm: 8200, lm: 1350, grow: 31, w: 4.2},
  {side: 1, z0: -420, off: 260, zm: 980, lm: 380, grow: 4, w: 6.2},
];

function buildWorld(g: LandGeom) {
  const trunk: P3[] = Array.from({length: 181}, (_, i) => {
    const z = -300 + Math.pow(i / 180, 1.65) * 13500;
    return {x: trunkX(g, z), z};
  });
  const tribs = TRIB_SPECS.map((s) => {
    const end: P3 = {x: trunkX(g, s.zm), z: s.zm};
    const dx = trunkDX(g, s.zm);
    const dl = Math.hypot(dx, 1);
    const p2: P3 = {x: end.x - (dx / dl) * s.lm, z: end.z - (1 / dl) * s.lm};
    const p0: P3 = {x: trunkX(g, s.z0) + s.side * s.off, z: s.z0};
    const p1: P3 = {x: p0.x + (end.x - p0.x) * 0.12, z: p0.z + (end.z - p0.z) * 0.5};
    return {...s, pts: resample((t) => bez(p0, p1, p2, end, t), 76)};
  });
  return {trunk, tribs};
}

const LANDSCAPE_WORLD = buildWorld(LANDSCAPE_GEOM);
const PORTRAIT_WORLD = buildWorld(PORTRAIT_GEOM);

interface LabelSpec {
  trib: number;
  u: number;
  id: string;
  note: string;
  appear: number;
  forceSide?: 'left' | 'right';
}

const LANDSCAPE_LABELS: LabelSpec[] = [
  {trib: 2, u: 0.54, id: 'OM-01', note: 'physics', appear: 22, forceSide: 'left'},
  {trib: 1, u: 0.44, id: 'OM-02', note: 'camera', appear: 27, forceSide: 'right'},
  {trib: 3, u: 0.52, id: 'OM-03', note: 'optics', appear: 32, forceSide: 'right'},
  {trib: 4, u: 0.4, id: 'OM-04', note: 'typography', appear: 37, forceSide: 'left'},
  {trib: 5, u: 0.42, id: 'OM-05', note: 'foley', appear: 42, forceSide: 'right'},
  {trib: 6, u: 0.42, id: 'OM-06', note: 'lockup', appear: 47, forceSide: 'left'},
];

// Carefully chosen midground z values so ALL 5 pins sit 145px+ below the horizon with full vertical stems
const PORTRAIT_LABELS: LabelSpec[] = [
  {trib: 1, u: 0.62, id: 'OM-01', note: 'physics', appear: 22, forceSide: 'right'},
  {trib: 2, u: 0.56, id: 'OM-02', note: 'camera', appear: 27, forceSide: 'left'},
  {trib: 3, u: 0.42, id: 'OM-03', note: 'optics', appear: 32, forceSide: 'right'},
  {trib: 4, u: 0.3, id: 'OM-04', note: 'foley', appear: 37, forceSide: 'left'},
  {trib: 5, u: 0.18, id: 'OM-05', note: 'lockup', appear: 42, forceSide: 'right'},
];

function project(p: P3, g: LandGeom, cam: {x: number; z: number}) {
  const zr = p.z - cam.z;
  return {
    sx: g.cx + (g.focal * (p.x - cam.x)) / zr,
    sy: g.hy + (g.focal * g.camH) / zr,
    zr,
  };
}

interface RibbonSample {
  sx: number;
  sy: number;
  w: number;
  zr: number;
}

/**
 * Builds ONE single closed tapered polygon ribbon along projected perspective points.
 * Completely eliminates overlapping line-cap "sugar-hulu" beads at every zoom & angle!
 */
function buildTaperedRibbonPath(samples: RibbonSample[], widthScale = 1): string {
  if (samples.length < 2) return '';
  const leftX: number[] = [];
  const leftY: number[] = [];
  const rightX: number[] = [];
  const rightY: number[] = [];

  for (let i = 0; i < samples.length; i++) {
    const prev = samples[Math.max(0, i - 1)];
    const next = samples[Math.min(samples.length - 1, i + 1)];
    let dx = next.sx - prev.sx;
    let dy = next.sy - prev.sy;
    const len = Math.hypot(dx, dy);
    if (len < 1e-4) {
      dx = 1;
      dy = 0;
    } else {
      dx /= len;
      dy /= len;
    }
    const nx = -dy;
    const ny = dx;
    const half = Math.max(0.5, (samples[i].w * widthScale) / 2);
    leftX.push(samples[i].sx + nx * half);
    leftY.push(samples[i].sy + ny * half);
    rightX.push(samples[i].sx - nx * half);
    rightY.push(samples[i].sy - ny * half);
  }

  let d = `M ${leftX[0].toFixed(1)} ${leftY[0].toFixed(1)}`;
  for (let i = 1; i < samples.length; i++) {
    d += ` L ${leftX[i].toFixed(1)} ${leftY[i].toFixed(1)}`;
  }
  for (let i = samples.length - 1; i >= 0; i--) {
    d += ` L ${rightX[i].toFixed(1)} ${rightY[i].toFixed(1)}`;
  }
  d += ' Z';
  return d;
}

function sampleLineRibbon(
  pts: P3[],
  grow: number,
  g: LandGeom,
  cam: {x: number; z: number},
  worldW: number,
  isPortrait: boolean,
): {
  sharpPath: string;
  nearPath: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  tip: {sx: number; sy: number; zr: number} | null;
} {
  const n = pts.length - 1;
  const reach = grow * n;
  const kMax = Math.min(n, Math.floor(reach));
  const sharpSamples: RibbonSample[] = [];
  const nearSamples: RibbonSample[] = [];

  for (let k = 0; k <= kMax; k++) {
    const p = pts[k];
    if (p.z - cam.z < 90) continue;
    const pr = project(p, g, cam);
    const w = Math.max(1.1, Math.min(34, (worldW * g.focal) / pr.zr));
    const sample: RibbonSample = {sx: pr.sx, sy: pr.sy, w, zr: pr.zr};
    if (pr.zr < 1050) nearSamples.push(sample);
    if (pr.zr >= 620) sharpSamples.push(sample);
  }

  let tip: {sx: number; sy: number; zr: number} | null = null;
  if (grow > 0 && grow < 1) {
    const k = Math.min(n - 1, Math.floor(reach));
    const f = reach - k;
    const tp = {x: mix(pts[k].x, pts[k + 1].x, f), z: mix(pts[k].z, pts[k + 1].z, f)};
    if (tp.z - cam.z >= 90) {
      const pr = project(tp, g, cam);
      const w = Math.max(1.1, Math.min(34, (worldW * g.focal) / pr.zr));
      const s: RibbonSample = {sx: pr.sx, sy: pr.sy, w, zr: pr.zr};
      if (pr.zr < 1050) nearSamples.push(s);
      if (pr.zr >= 620) sharpSamples.push(s);
      tip = pr;
    }
  }

  const ref = sharpSamples.length >= 2 ? sharpSamples : nearSamples;
  const first = ref[0] ?? {sx: 0, sy: g.h, w: 1, zr: 1000};
  const last = ref[ref.length - 1] ?? {sx: g.vpx, sy: g.hy, w: 1, zr: 10000};

  return {
    sharpPath: buildTaperedRibbonPath(sharpSamples, 1),
    nearPath: buildTaperedRibbonPath(nearSamples, isPortrait ? 0.65 : 1.15),
    x1: first.sx,
    y1: first.sy,
    x2: last.sx,
    y2: last.sy,
    tip,
  };
}

const SkyDust: React.FC<{g: LandGeom; p: PaletteTokens}> = ({g, p}) => {
  const stageFrame = useStageFrame();
  const count = 28;
  return (
    <svg
      width={g.w}
      height={g.hy}
      style={{position: 'absolute', left: 0, top: 0, pointerEvents: 'none'}}
    >
      {Array.from({length: count}, (_, i) => {
        const bx = hash01(i * 19.7 + 1.3) * g.w;
        const by = hash01(i * 31.1 + 7.9) * (g.hy * 0.92);
        const r = 1 + hash01(i * 11.3) * 1.8;
        const driftX = ((stageFrame * (0.14 + hash01(i * 5.1) * 0.12)) % 48) - 24;
        const op = 0.08 + hash01(i * 41.7) * 0.18;
        return (
          <circle
            key={i}
            cx={bx + driftX}
            cy={by}
            r={r}
            fill={i % 4 === 0 ? p.accent : p.ink}
            fillOpacity={op}
          />
        );
      })}
    </svg>
  );
};

const NodePin: React.FC<{
  spec: LabelSpec;
  at: P3;
  f30: number;
  g: LandGeom;
  cam: {x: number; z: number};
  p: PaletteTokens;
}> = ({spec, at, f30, g, cam, p}) => {
  const pr = project(at, g, cam);
  if (pr.zr < 220) return null;
  const isPortrait = g.h > g.w;
  const k = Math.min(isPortrait ? 1.02 : 1.24, Math.max(0.76, 1380 / pr.zr));
  const fog = 1 - smooth01(3800, 8200, pr.zr);
  const pinT = clamp01((f30 - spec.appear) / 10);
  const pinScale = pinT >= 1 ? 1 : 0.4 + 0.6 * evalToken('settle', pinT);
  const pinOp = ramp(f30, spec.appear, spec.appear + 4, smootherstep);
  const stem = ramp(f30, spec.appear + 1, spec.appear + 11, smootherstep);
  const tag = ramp(f30, spec.appear + 4, spec.appear + 15, smootherstep);
  const stemH = 44 * k;
  const fs = 20 * k;
  const pillH = 38 * k;

  const estPillW = (38 + spec.id.length * 14.2 + spec.note.length * 11.4) * k;
  const safeL = isPortrait ? 68 : 90;
  const safeR = isPortrait ? 168 : 90;
  const pinX = Math.max(safeL + 10, Math.min(g.w - safeR - 10, pr.sx));
  const flipLeft = spec.forceSide ? spec.forceSide === 'left' : pinX > g.w * 0.52;
  const rawLeft = flipLeft ? pinX - estPillW + 12 * k : pinX - 12 * k;
  const pillLeft = Math.max(safeL, Math.min(g.w - safeR - estPillW, rawLeft));

  // Keep stem genuinely visible above every pin (at least 34px tall)
  const desiredTop = pr.sy - 7 * k - stemH - pillH;
  const pillTop = Math.max(g.hy + 12, Math.min(g.h - (isPortrait ? 370 : 100) - pillH, desiredTop));
  const actualStemH = Math.max(20, pr.sy - 7 * k - (pillTop + pillH));

  return (
    <div style={{position: 'absolute', left: 0, top: 0, opacity: fog}}>
      {/* Glowing square anchor on stream line */}
      <div
        style={{
          position: 'absolute',
          left: pinX - 5.5 * k,
          top: pr.sy - 5.5 * k,
          width: 11 * k,
          height: 11 * k,
          borderRadius: 2.5 * k,
          background: p.accent,
          opacity: pinOp,
          transform: Math.abs(pinScale - 1) > 0.002 ? `scale(${pinScale.toFixed(4)})` : undefined,
          boxShadow: `0 0 0 ${2.5 * k}px ${alpha(p.bg[2], 0.92)}, 0 0 ${16 * k}px ${alpha(p.accent, 0.72)}`,
        }}
      />
      {/* Crisp vertical stem */}
      <div
        style={{
          position: 'absolute',
          left: pinX - 0.85,
          top: pr.sy - 7 * k - actualStemH * stem,
          width: 1.7,
          height: actualStemH * stem,
          background: `linear-gradient(0deg, ${alpha(p.accent, 0.85)}, ${alpha(p.ink, 0.34)})`,
        }}
      />
      {/* Translucent capsule (no backdrop-filter), clamped inside safe zone */}
      <div
        style={{
          position: 'absolute',
          left: pillLeft,
          top: pillTop + (1 - tag) * 10 * k,
          height: pillH,
          padding: `0 ${14 * k}px 0 ${12 * k}px`,
          borderRadius: 10 * k,
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          gap: 9 * k,
          whiteSpace: 'nowrap',
          background: alpha(p.bg[1], 0.94),
          border: `1px solid ${alpha(p.ink, 0.16)}`,
          boxShadow: `0 ${8 * k}px ${22 * k}px ${alpha(p.shadow, 0.45)}`,
          opacity: tag,
          filter: tag < 0.98 ? `blur(${((1 - tag) * 4.5).toFixed(2)}px)` : undefined,
        }}
      >
        <div
          style={{
            width: 6.5 * k,
            height: 6.5 * k,
            borderRadius: 4 * k,
            background: p.accent,
            flexShrink: 0,
          }}
        />
        <span
          style={{
            fontFamily: FONT_STACKS.mono,
            fontSize: fs,
            fontWeight: FONT_WEIGHTS.label,
            color: p.ink,
            letterSpacing: '0.02em',
          }}
        >
          {spec.id}
        </span>
        <span
          style={{
            fontFamily: FONT_STACKS.sans,
            fontSize: fs * 0.84,
            fontWeight: FONT_WEIGHTS.body,
            color: p.inkMuted,
          }}
        >
          {spec.note}
        </span>
      </div>
    </div>
  );
};

export const M108Shot: React.FC<Partial<M108Props>> = (rawProps) => {
  const props = m108Meta.schema.parse(rawProps);
  const kit = useBrandKit();
  const frame = useCurrentFrame();

  const resolvedPalette: PaletteName = (
    rawProps.palette ??
    kit.paletteOverride ??
    recommendPalette({
      categoryDir: 'openers',
      copyText: `${props.kicker} ${props.headlineLine1} ${props.headlineLine2}`,
      explicitPalette: props.palette as PaletteName,
    }).paletteName
  ) as PaletteName;

  const stage = useMotionStage(resolvedPalette);
  const p = stage.palette;
  const f30 = toF30(frame, stage.fps);
  const g = stage.isPortrait ? PORTRAIT_GEOM : LANDSCAPE_GEOM;
  const world = stage.isPortrait ? PORTRAIT_WORLD : LANDSCAPE_WORLD;
  const labels = stage.isPortrait ? PORTRAIT_LABELS : LANDSCAPE_LABELS;
  const displayBrand = rawProps.brandName ?? kit.brandName ?? props.brandName;

  const camT = clamp01(f30 / CAM_END);
  const camZ = f30 >= CAM_END ? CAM_DIST : CAM_DIST * CAM_PATH(camT);
  const camLat = f30 >= CAM_END ? 95 : mix(-130, 95, smootherstep(camT));
  const cam = {z: camZ, x: g.slope * camZ + camLat};

  const fadeUp = ramp(f30, 0, 10, smootherstep);
  const tips: {sx: number; sy: number; zr: number; trunk: boolean}[] = [];

  const trunkG = outCubic(subProgress(f30, 0, 28));
  const tribRibbons = world.tribs.map((tr, i) => {
    const trG = outCubic(subProgress(f30, tr.grow, tr.grow + 24));
    const res = sampleLineRibbon(tr.pts, trG, g, cam, tr.w, stage.isPortrait);
    if (res.tip) tips.push({...res.tip, trunk: false});
    return {id: `tr-${i}`, ...res};
  });

  const trunkRibbon = sampleLineRibbon(world.trunk, trunkG, g, cam, 11.5, stage.isPortrait);
  if (trunkRibbon.tip) tips.push({...trunkRibbon.tip, trunk: true});

  // Perspective ground dot grid
  const dots: {x: number; y: number; r: number; o: number}[] = [];
  const STEP = 440;
  const zStart = Math.ceil((cam.z + 320) / STEP) * STEP;
  for (let z = zStart; z < cam.z + 8800; z += STEP) {
    for (let x = Math.floor((cam.x - 5000) / STEP) * STEP; x < cam.x + 5000; x += STEP) {
      const pr = project({x, z}, g, cam);
      if (pr.sx < -20 || pr.sx > g.w + 20 || pr.sy > g.h + 20) continue;
      const o = 0.24 * (1 - smooth01(2200, 8800, pr.zr)) * smooth01(320, 960, pr.zr);
      if (o < 0.01) continue;
      dots.push({x: pr.sx, y: pr.sy, r: Math.max(0.9, Math.min(3, 2300 / pr.zr)), o});
    }
  }

  const handoff = ramp(f30, 38, 66, smootherstep);
  const labelEntries = labels
    .map((l) => {
      const pts = world.tribs[l.trib].pts;
      return {spec: l, at: pts[Math.round(l.u * (pts.length - 1))]};
    })
    .sort((a, b) => b.at.z - a.at.z);

  const maxHeadlineW = stage.isPortrait ? g.w - 180 : 940;
  const baseHeadlineSize = stage.isPortrait ? 88 : 104;
  const headlineSize = Math.min(
    fitDisplayFontSize({
      text: props.headlineLine1,
      maxWidth: maxHeadlineW,
      baseSize: baseHeadlineSize,
      minSize: 48,
      trackingEm: -0.03,
    }),
    fitDisplayFontSize({
      text: props.headlineLine2,
      maxWidth: maxHeadlineW,
      baseSize: baseHeadlineSize,
      minSize: 48,
      trackingEm: -0.03,
    }),
  );

  const kickerT = ramp(f30, 38, 52, smootherstep);
  const line1T = ramp(f30, 44, 60, smootherstep);
  const line2T = ramp(f30, 52, 68, smootherstep);

  // Subtle flowing shimmer band position during motion (freezes cleanly at CAM_END)
  const pulseStop = f30 >= CAM_END ? 0.85 : clamp01(((f30 * 0.022) % 1.2) - 0.1);
  const pulsePeak = f30 >= CAM_END ? 0 : 0.28 * (1 - ramp(f30, CAM_END - 14, CAM_END, smootherstep));

  return (
    <MotionStage palette={resolvedPalette} grain={0.045}>
      <AudioCueTrack cues={m108Meta.sfxCues} muted={props.muted} />
      <AbsoluteFill style={{opacity: 0.4 + 0.6 * fadeUp}}>
        {/* Horizon depth ground plane */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: g.hy,
            bottom: 0,
            background: `linear-gradient(180deg, ${alpha(p.surfaceElevated, 0.46)} 0%, ${alpha(p.bg[1], 0.34)} 38%, ${alpha(p.shadow, 0.08)} 100%)`,
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: g.hy - 0.5,
            height: 1,
            background: `linear-gradient(90deg, ${alpha(p.ink, 0)} 0%, ${alpha(p.ink, 0.14)} 36%, ${alpha(p.accent, 0.48)} 66%, ${alpha(p.ink, 0.1)} 88%, ${alpha(p.ink, 0)} 100%)`,
          }}
        />

        <SkyDust g={g} p={p} />

        {/* ZERO-SEAM tapered polygon ribbon SVG landscape */}
        <svg width={g.w} height={g.h} style={{position: 'absolute', inset: 0}}>
          <defs>
            <filter id="m108-near" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation={stage.isPortrait ? '8' : '11'} />
            </filter>
            <filter id="m108-glow" x="-15%" y="-15%" width="130%" height="130%">
              <feGaussianBlur stdDeviation="8" />
            </filter>
            <radialGradient id="m108-tip">
              <stop offset="0" stopColor={p.beamColor} stopOpacity={0.95} />
              <stop offset="0.28" stopColor={p.accent} stopOpacity={0.45} />
              <stop offset="0.6" stopColor={p.accent} stopOpacity={0.12} />
              <stop offset="1" stopColor={p.accent} stopOpacity={0} />
            </radialGradient>
            {/* Unified smooth gradient for hero trunk (bright midground → soft horizon fade) */}
            <linearGradient
              id="m108-trunk-grad"
              gradientUnits="userSpaceOnUse"
              x1={trunkRibbon.x1}
              y1={trunkRibbon.y1}
              x2={trunkRibbon.x2}
              y2={trunkRibbon.y2}
            >
              <stop offset="0" stopColor={p.accent} stopOpacity={0.86} />
              <stop offset={Math.max(0.05, Math.min(0.85, pulseStop - 0.14))} stopColor={p.accent} stopOpacity={0.92} />
              <stop offset={Math.max(0.08, Math.min(0.9, pulseStop))} stopColor={p.beamColor} stopOpacity={0.95 * (0.72 + pulsePeak)} />
              <stop offset={Math.max(0.12, Math.min(0.95, pulseStop + 0.16))} stopColor={p.accent} stopOpacity={0.84} />
              <stop offset="1" stopColor={p.accent} stopOpacity={0.12} />
            </linearGradient>
            {/* Unified smooth gradient for tributaries */}
            <linearGradient
              id="m108-trib-grad"
              gradientUnits="userSpaceOnUse"
              x1={g.cx}
              y1={g.h}
              x2={g.vpx}
              y2={g.hy}
            >
              <stop offset="0" stopColor={p.accentSecondary} stopOpacity={0.56} />
              <stop offset="0.62" stopColor={p.accentSecondary} stopOpacity={0.44} />
              <stop offset="0.88" stopColor={p.accentSecondary} stopOpacity={0.18} />
              <stop offset="1" stopColor={p.accentSecondary} stopOpacity={0.03} />
            </linearGradient>
          </defs>

          {dots.map((d, i) => (
            <circle
              key={i}
              cx={d.x.toFixed(1)}
              cy={d.y.toFixed(1)}
              r={d.r.toFixed(2)}
              fill={p.inkSubtle}
              fillOpacity={d.o.toFixed(3)}
            />
          ))}

          {/* Smooth continuous tributary ribbons (ZERO overlapping cap beads!) */}
          {tribRibbons.map(
            (r) =>
              r.sharpPath && (
                <path key={r.id} d={r.sharpPath} fill="url(#m108-trib-grad)" />
              ),
          )}

          {/* Hero trunk optical glow ribbon */}
          {trunkRibbon.sharpPath && (
            <g filter="url(#m108-glow)" opacity={0.56}>
              <path d={trunkRibbon.sharpPath} fill={p.accent} />
            </g>
          )}

          {/* Hero trunk razor-smooth tapered core ribbon */}
          {trunkRibbon.sharpPath && (
            <path d={trunkRibbon.sharpPath} fill="url(#m108-trunk-grad)" />
          )}

          {tips.map((t, i) => {
            const r = Math.max(3, Math.min(18, (t.trunk ? 6800 : 4000) / t.zr));
            return (
              <g key={i}>
                <circle cx={t.sx} cy={t.sy} r={r * 4.8} fill="url(#m108-tip)" />
                <circle cx={t.sx} cy={t.sy} r={r * 0.55} fill={p.beamColor} />
              </g>
            );
          })}
        </svg>

        {/* Wide exponential vanishing-point warm amber beacon (zero grey fog box) */}
        <div
          style={{
            position: 'absolute',
            left: g.vpx - 800,
            top: g.hy - 450,
            width: 1600,
            height: 900,
            pointerEvents: 'none',
            background: `radial-gradient(50% 50% at 50% 50%, ${alpha(p.accentWarm, 0.36)} 0%, ${alpha(p.accent, 0.2)} 14%, ${alpha(p.accent, 0.09)} 30%, ${alpha(p.accent, 0.03)} 52%, ${alpha(p.accent, 0.008)} 76%, ${alpha(p.accent, 0)} 100%)`,
            opacity: 0.3 + 0.7 * handoff,
            mixBlendMode: 'screen',
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: g.vpx - 4.5,
            top: g.hy - 4.5,
            width: 9,
            height: 9,
            borderRadius: 5,
            background: p.beamColor,
            boxShadow: `0 0 22px 7px ${alpha(p.accent, 0.65)}`,
            opacity: 0.5 + 0.5 * handoff,
          }}
        />

        {/* Far-to-near floating node pins (100% clamped + visible vertical stems) */}
        {labelEntries.map(({spec, at}) =>
          f30 >= spec.appear ? (
            <NodePin key={spec.id} spec={spec} at={at} f30={f30} g={g} cam={cam} p={p} />
          ) : null,
        )}

        {/* Smooth near-foreground bokeh ribbons */}
        <svg width={g.w} height={g.h} style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
          <g filter="url(#m108-near)" opacity={0.48}>
            {tribRibbons.map(
              (r) =>
                r.nearPath && (
                  <path key={`near-${r.id}`} d={r.nearPath} fill={p.accentSecondary} />
                ),
            )}
            {trunkRibbon.nearPath && (
              <path d={trunkRibbon.nearPath} fill={p.accent} />
            )}
          </g>
        </svg>
      </AbsoluteFill>

      {/* Sky editorial headline + brand emblem */}
      <div
        style={{
          position: 'absolute',
          left: stage.isPortrait ? 72 : 124,
          top: stage.isPortrait ? 248 : 114,
          right: stage.isPortrait ? 140 : undefined,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            opacity: kickerT,
            transform: kickerT < 1 ? `translateY(${((1 - kickerT) * 14).toFixed(2)}px)` : undefined,
            marginBottom: stage.isPortrait ? 26 : 22,
          }}
        >
          <BrandLogoSlot size={stage.isPortrait ? 24 : 22} color={p.ink} accentColor={p.accent} />
          <span
            style={{
              fontFamily: FONT_STACKS.mono,
              fontSize: stage.isPortrait ? 20 : 19,
              fontWeight: FONT_WEIGHTS.label,
              color: p.inkMuted,
              letterSpacing: '0.12em',
              whiteSpace: 'nowrap',
            }}
          >
            {displayBrand}
            <span style={{color: p.accent, marginLeft: 10}}>{`· ${props.kicker}`}</span>
          </span>
        </div>

        <div style={{overflow: 'hidden', paddingBottom: 6}}>
          <div
            style={{
              fontFamily: FONT_STACKS.sans,
              fontSize: headlineSize,
              fontWeight: FONT_WEIGHTS.display,
              color: p.ink,
              letterSpacing: '-0.035em',
              lineHeight: 1.06,
              opacity: line1T,
              transform: line1T < 1 ? `translateY(${((1 - line1T) * 100).toFixed(1)}%)` : undefined,
            }}
          >
            {props.headlineLine1}
          </div>
        </div>
        <div style={{overflow: 'hidden', paddingBottom: 8}}>
          <div
            style={{
              fontFamily: FONT_STACKS.serif,
              fontStyle: 'italic',
              fontSize: headlineSize,
              fontWeight: FONT_WEIGHTS.title,
              color: p.accent,
              letterSpacing: '-0.025em',
              lineHeight: 1.08,
              opacity: line2T,
              transform: line2T < 1 ? `translateY(${((1 - line2T) * 100).toFixed(1)}%)` : undefined,
            }}
          >
            {props.headlineLine2}
          </div>
        </div>
      </div>
    </MotionStage>
  );
};
