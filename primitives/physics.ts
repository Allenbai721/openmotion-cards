/**
 * openmotion-cards deterministic physics & timing kernel.
 * - Zero Math.random() / Date.now()
 * - Single-source curve & spring evaluation from tokens/physics.json
 * - Frame-rate independent canonical timing & four-beat cadence
 */
import {PHYSICS, TIMING, type PhysicsTokenId} from '../tokens';

export const clamp01 = (v: number): number => {
  if (Number.isNaN(v)) return 0;
  if (v <= 0) return 0;
  if (v >= 1) return 1;
  return v;
};

export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

export const subProgress = (t: number, start: number, end: number): number => {
  if (end <= start) return t >= end ? 1 : 0;
  return clamp01((t - start) / (end - start));
};

/** Deterministic PRNG (mulberry32). Identical seed always yields identical sequence. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic hash mapping any number to [0, 1). */
export const hash01 = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
};

/**
 * Exact cubic-bezier(x1, y1, x2, y2) solver using Newton-Raphson with bisection fallback.
 */
export function cubicBezier(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): (t: number) => number {
  if (x1 === y1 && x2 === y2) return (t: number) => clamp01(t);
  const ax = 1 - 3 * x2 + 3 * x1;
  const bx = 3 * x2 - 6 * x1;
  const cx = 3 * x1;
  const ay = 1 - 3 * y2 + 3 * y1;
  const by = 3 * y2 - 6 * y1;
  const cy = 3 * y1;
  const sx = (u: number) => ((ax * u + bx) * u + cx) * u;
  const sy = (u: number) => ((ay * u + by) * u + cy) * u;
  const dx = (u: number) => (3 * ax * u + 2 * bx) * u + cx;

  const solve = (x: number): number => {
    let u = x;
    for (let i = 0; i < 8; i++) {
      const err = sx(u) - x;
      if (Math.abs(err) < 1e-7) return u;
      const d = dx(u);
      if (Math.abs(d) < 1e-6) break;
      u -= err / d;
    }
    let lo = 0;
    let hi = 1;
    u = x;
    for (let i = 0; i < 40; i++) {
      const v = sx(u);
      if (Math.abs(v - x) < 1e-7) break;
      if (v < x) lo = u;
      else hi = u;
      u = (lo + hi) / 2;
    }
    return u;
  };

  return (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : sy(solve(t)));
}

/**
 * Analytical damped harmonic oscillator matching the Workbench Curve Lab.
 * Handles under-damped, critically damped, and over-damped springs smoothly.
 */
export function evalSpring(
  t: number,
  stiffness: number,
  damping: number,
  timeScale = 1.1,
): number {
  const ct = clamp01(t);
  if (ct === 0) return 0;
  if (ct === 1) return 1;
  const w0 = Math.sqrt(Math.max(1e-4, stiffness));
  const zeta = damping / (2 * w0);
  const time = ct * timeScale;
  if (zeta < 1 - 1e-4) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    return (
      1 -
      Math.exp(-zeta * w0 * time) *
        (Math.cos(wd * time) + ((zeta * w0) / wd) * Math.sin(wd * time))
    );
  }
  if (zeta > 1 + 1e-4) {
    const root = Math.sqrt(zeta * zeta - 1);
    const r1 = -w0 * (zeta - root);
    const r2 = -w0 * (zeta + root);
    return 1 - (r2 * Math.exp(r1 * time) - r1 * Math.exp(r2 * time)) / (r2 - r1);
  }
  return 1 - Math.exp(-w0 * time) * (1 + w0 * time);
}

const bezierCache = new Map<string, (t: number) => number>();

/** Evaluate any named curve/spring token defined in tokens/physics.json. */
export function evalToken(tokenId: PhysicsTokenId, t: number): number {
  const def = PHYSICS[tokenId];
  const ct = clamp01(t);
  if (def.type === 'spring') {
    return evalSpring(ct, def.stiffness, def.damping);
  }
  let fn = bezierCache.get(def.id);
  if (!fn) {
    fn = cubicBezier(def.bezier[0], def.bezier[1], def.bezier[2], def.bezier[3]);
    bezierCache.set(def.id, fn);
  }
  return fn(ct);
}

/**
 * Converts a frame index at any fps (e.g. 60fps) into the equivalent 30fps
 * continuous float frame index so classic 30fps keyframe tables play at
 * identical physical speed with buttery sub-frame interpolation.
 */
export const toF30 = (frame: number, fps: number): number =>
  (frame * 30) / Math.max(1, fps);

/** Frame-rate & duration independent continuous float frame conversion. */
export function canonicalFrame(
  frame: number,
  fps: number,
  durationInFrames: number,
  canonicalFrames: number,
): number {
  const safeFps = Math.max(1, fps);
  const total30 = Math.max(1, (durationInFrames * 30) / safeFps);
  const cur30 = (frame * 30) / safeFps;
  return (cur30 / total30) * canonicalFrames;
}

export interface FourBeatWeights {
  anticipate: number;
  hero: number;
  hold: number;
  exit: number;
}

export interface FourBeatState {
  t: number;
  anticipate: number;
  hero: number;
  hold: number;
  exit: number;
}

/**
 * Normalized 4-beat cadence driven by tokens/timing.json:
 * anticipate (15%) -> hero (40%) -> hold (30%) -> exit (15%).
 */
export function fourBeat(
  frame: number,
  durationInFrames: number,
  weights: FourBeatWeights = TIMING.beats,
): FourBeatState {
  const sum = weights.anticipate + weights.hero + weights.hold + weights.exit;
  const wA = weights.anticipate / sum;
  const wH = weights.hero / sum;
  const wHold = weights.hold / sum;
  const t = clamp01(frame / Math.max(1, durationInFrames - 1));
  const eA = wA;
  const eH = eA + wH;
  const eHold = eH + wHold;
  return {
    t,
    anticipate: subProgress(t, 0, eA),
    hero: subProgress(t, eA, eH),
    hold: subProgress(t, eH, eHold),
    exit: subProgress(t, eHold, 1),
  };
}

/**
 * Speed-ramp curve (C0 continuous with smooth brake):
 * covers `fastDist` (default 80%) within `fastSpan` (default 20%), then drifts gently to 1.0.
 */
export function remapSpeedRamp(
  t: number,
  fastSpan = 0.2,
  fastDist = 0.8,
): number {
  const x = clamp01(t);
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  if (x <= fastSpan) {
    const u = x / fastSpan;
    return fastDist * (1 - Math.pow(1 - u, 3));
  }
  const u = (x - fastSpan) / (1 - fastSpan);
  const smoothSlow = 0.72 * u + 0.28 * (1 - Math.pow(1 - u, 2));
  return fastDist + (1 - fastDist) * smoothSlow;
}

/**
 * Converts a 30fps-canonical frame count (e.g. TIMING.staggerFrames30.line) into a
 * normalized [0, 1] timeline span for the current composition.
 */
export function framesToT(frames30: number, durationInFrames: number, fps: number): number {
  const total30 = Math.max(1, ((durationInFrames - 1) * 30) / Math.max(1, fps));
  return frames30 / total30;
}

/** C2-continuous smootherstep (zero velocity AND acceleration at both ends). */
export const smootherstep = (t: number): number => {
  const x = clamp01(t);
  return x * x * x * (x * (6 * x - 15) + 10);
};

/** Whole-pixel snap for any position that is meant to be at rest (kills sub-pixel shimmer). */
export const snapPx = (v: number): number => Math.round(v);

/**
 * Builds a normalized displacement curve by numerically integrating a velocity profile
 * (trapezoid rule). Guarantees the motion is C1-continuous: no velocity jumps, so there
 * is never a visible "hiccup" where two easing segments are glued together.
 * Returned function maps local time u in [0, span] -> displacement in [0, 1].
 */
export function integrateVelocity(
  velocity: (u: number) => number,
  span: number,
  step = 0.05,
): (u: number) => number {
  const n = Math.max(2, Math.round(span / step));
  const dt = span / n;
  const table = new Float64Array(n + 1);
  for (let i = 1; i <= n; i++) {
    table[i] = table[i - 1] + ((velocity((i - 1) * dt) + velocity(i * dt)) / 2) * dt;
  }
  const total = table[n] || 1;
  for (let i = 0; i <= n; i++) table[i] /= total;
  return (u: number) => {
    if (u <= 0) return 0;
    if (u >= span) return 1;
    const x = u / dt;
    const i = Math.floor(x);
    return table[i] + (table[i + 1] - table[i]) * (x - i);
  };
}

/** Staggered progress for item `index` of `total`, spanning `span` of [0, 1]. */
export function staggerProgress(
  t: number,
  index: number,
  total: number,
  span = 0.32,
  tokenId: PhysicsTokenId = 'editorial',
): number {
  if (total <= 1) return evalToken(tokenId, clamp01(t));
  const maxStart = Math.max(0, Math.min(0.85, span));
  const itemDur = Math.max(0.1, 1 - maxStart);
  const start = (index / (total - 1)) * maxStart;
  return evalToken(tokenId, subProgress(t, start, start + itemDur));
}

/** Central-difference instantaneous velocity (units per frame). */
export const velocityAt = (
  fn: (frame: number) => number,
  frame: number,
  dt = 0.5,
): number => (fn(frame + dt) - fn(frame - dt)) / (2 * dt);

/** Closed-form exponential air-drag displacement factor for particles/debris. */
export const airDrag = (dt: number, k = 3.2): number => {
  if (dt <= 0) return 0;
  return (1 - Math.exp(-k * dt)) / k;
};

/** Exponentially decayed deterministic impact shake (capped to prevent nausea). */
export function dampedShake(
  t: number,
  amplitude = 6,
  seed = 7,
): {x: number; y: number} {
  const p = clamp01(t);
  if (p <= 0 || p >= 1) return {x: 0, y: 0};
  const decay = Math.exp(-7.5 * p);
  const fx = Math.sin(p * 74 + seed * 1.37) * 0.65 + Math.cos(p * 129 + seed * 2.11) * 0.35;
  const fy = Math.cos(p * 82 + seed * 1.93) * 0.65 + Math.sin(p * 117 + seed * 0.83) * 0.35;
  return {
    x: fx * amplitude * decay,
    y: fy * amplitude * decay,
  };
}

export function hexToRgb(hex: string): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.slice(0, 6);
  const num = parseInt(full, 16);
  return `${(num >> 16) & 255},${(num >> 8) & 255},${num & 255}`;
}

export const alpha = (hex: string, opacity: number): string =>
  `rgba(${hexToRgb(hex)},${opacity.toFixed(3)})`;

/** Dual-layer physically plausible shadow (contact + ambient). */
export function softShadow(
  elevation: number,
  color = '#1A1E1C',
  strength = 1,
): string {
  const e = Math.max(0, elevation);
  const rgb = hexToRgb(color);
  const contactA = (0.12 * strength) / (1 + e / 24);
  const ambientA = (0.07 + (Math.min(e, 64) / 64) * 0.22) * strength;
  return (
    `0 ${(0.5 + e * 0.06).toFixed(1)}px ${(1 + e * 0.18).toFixed(1)}px rgba(${rgb},${contactA.toFixed(3)}), ` +
    `0 ${(e * 0.52).toFixed(1)}px ${(e * 1.25).toFixed(1)}px ${(-e * 0.2).toFixed(1)}px rgba(${rgb},${ambientA.toFixed(3)})`
  );
}
