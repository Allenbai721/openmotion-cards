/**
 * Pure Node.js PCM WAV synthesizer producing 6 crisp, CC0 royalty-free SFX
 * saved to public/audio/.
 */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, '../public/audio');
const SAMPLE_RATE = 44100;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function writeWav(filePath, samples, stereoWidth = 0) {
  // Always write crisp 2-channel Stereo (44.1kHz 16-bit) for commercial cinema playback.
  // Subtle deterministic Haas/phase widening creates an expansive studio soundstage.
  const numSamples = samples.length;
  const numChannels = 2;
  const dataSize = numSamples * numChannels * 2;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * numChannels * 2, 28);
  buffer.writeUInt16LE(numChannels * 2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);
  const delaySamples = Math.round(stereoWidth * 0.008 * SAMPLE_RATE); // up to ~8ms cinema spread
  // Compute true-peak normalization ceiling (-1.0 dBTP = 0.891) so ZERO samples ever clip
  let peak = 0;
  const left = new Float32Array(numSamples);
  const right = new Float32Array(numSamples);
  for (let i = 0; i < numSamples; i++) {
    const base = samples[i];
    const delayed = delaySamples > 0 && i >= delaySamples ? samples[i - delaySamples] : base;
    const mod = stereoWidth > 0 ? Math.sin((i / SAMPLE_RATE) * 0.45 * Math.PI * 2) * stereoWidth * 0.14 : 0;
    const l = base * (1 - mod * 0.5) + delayed * stereoWidth * 0.16;
    const r = base * (1 + mod * 0.5) - (delayed - base) * stereoWidth * 0.22;
    left[i] = l;
    right[i] = r;
    const a = Math.max(Math.abs(l), Math.abs(r));
    if (a > peak) peak = a;
  }
  const ceiling = 0.891; // -1.0 dBTP headroom
  const gain = peak > ceiling ? ceiling / peak : 1;
  for (let i = 0; i < numSamples; i++) {
    const off = 44 + i * 4;
    buffer.writeInt16LE(Math.round(left[i] * gain * 32767), off);
    buffer.writeInt16LE(Math.round(right[i] * gain * 32767), off + 2);
  }
  fs.writeFileSync(filePath, buffer);
}

function makeSamples(durationSec, fn) {
  const len = Math.floor(SAMPLE_RATE * durationSec);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = fn(i / SAMPLE_RATE, i / len);
  }
  return out;
}

function genStamp() {
  const rand = mulberry32(101);
  let phase = 0;
  return makeSamples(0.36, (t, p) => {
    const freq = 140 * Math.exp(-t * 14) + 38;
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const body = Math.sin(phase) * Math.exp(-t * 9.5);
    const click = (rand() * 2 - 1) * Math.exp(-t * 85) * 0.45;
    const fadeOut = p > 0.85 ? (1 - p) / 0.15 : 1;
    return (body * 0.9 + click) * fadeOut;
  });
}

function genWhoosh() {
  const rand = mulberry32(202);
  let lp = 0;
  let hp = 0;
  return makeSamples(0.42, (_t, p) => {
    const env = Math.sin(Math.PI * Math.pow(p, 0.85));
    const cutoff = 0.04 + 0.36 * Math.sin(Math.PI * p);
    const noise = rand() * 2 - 1;
    lp += cutoff * (noise - lp);
    hp += 0.015 * (lp - hp);
    return (lp - hp) * env * 1.15;
  });
}

function genTick() {
  const rand = mulberry32(303);
  return makeSamples(0.055, (t) => {
    const tone = Math.sin(2 * Math.PI * 1900 * t) * Math.exp(-t * 95);
    const click = (rand() * 2 - 1) * Math.exp(-t * 180) * 0.5;
    return (tone * 0.45 + click * 0.55) * 0.75;
  });
}

function genPop() {
  let phase = 0;
  return makeSamples(0.14, (t) => {
    const freq = 260 + 520 * Math.exp(-t * 28);
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    return Math.sin(phase) * Math.exp(-t * 26) * 0.8;
  });
}

function genShutter() {
  const rand = mulberry32(505);
  return makeSamples(0.16, (t) => {
    const snap1 = (rand() * 2 - 1) * Math.exp(-t * 110);
    const t2 = t - 0.045;
    const snap2 = t2 >= 0 ? (rand() * 2 - 1) * Math.exp(-t2 * 95) * 0.8 : 0;
    const body = Math.sin(2 * Math.PI * 240 * t) * Math.exp(-t * 50) * 0.25;
    return (snap1 + snap2) * 0.75 + body;
  });
}

function genChime() {
  return makeSamples(0.65, (t, p) => {
    const fade = p > 0.8 ? (1 - p) / 0.2 : 1;
    const f1 = Math.sin(2 * Math.PI * 880 * t) * Math.exp(-t * 6);
    const f2 = Math.sin(2 * Math.PI * 1318.5 * t) * Math.exp(-t * 8) * 0.45;
    const f3 = Math.sin(2 * Math.PI * 1760 * t) * Math.exp(-t * 11) * 0.22;
    return (f1 + f2 + f3) * 0.42 * fade;
  });
}

// ── Cinema-grade material Foley (CC0 procedural synthesis) ──

function genAlpenglowSwell() {
  const rand = mulberry32(601);
  let lp = 0;
  return makeSamples(2.0, (t, p) => {
    const env = Math.sin(Math.PI * Math.pow(p, 0.72));
    const windNoise = rand() * 2 - 1;
    lp += (0.015 + 0.045 * Math.sin(Math.PI * p)) * (windNoise - lp);
    const root = Math.sin(2 * Math.PI * 110 * t) * 0.3;
    const fifth = Math.sin(2 * Math.PI * 164.8 * t) * 0.18;
    const high = Math.sin(2 * Math.PI * 220 * t) * 0.12 * Math.pow(p, 1.4);
    const air = lp * 0.9;
    return (root + fifth + high + air) * env * 0.48;
  });
}

function genFilamentSpark() {
  const rand = mulberry32(602);
  let hp = 0;
  let prev = 0;
  return makeSamples(0.18, (t) => {
    const n = rand() * 2 - 1;
    hp = 0.85 * (hp + n - prev);
    prev = n;
    const snap = hp * Math.exp(-t * 62) * 0.72;
    const arc = Math.sin(2 * Math.PI * (2400 * Math.exp(-t * 28) + 280) * t) * Math.exp(-t * 50) * 0.32;
    const buzz = (Math.sin(2 * Math.PI * 120 * t) + 0.5 * Math.sin(2 * Math.PI * 240 * t)) * Math.exp(-t * 20) * 0.22;
    return snap + arc + buzz;
  });
}

function genFilamentHumSurge() {
  const rand = mulberry32(603);
  let lp = 0;
  return makeSamples(1.45, (t, p) => {
    const attack = Math.min(1, p / 0.18);
    const release = p > 0.72 ? Math.pow((1 - p) / 0.28, 1.5) : 1;
    const env = attack * release;
    const h1 = Math.sin(2 * Math.PI * 60 * t) * 0.42;
    const h2 = Math.sin(2 * Math.PI * 120 * t) * 0.24;
    const h3 = Math.sin(2 * Math.PI * 180 * t) * 0.12 * Math.min(1, p * 2.2);
    const shimmer = Math.sin(2 * Math.PI * 360 * t) * 0.08 * Math.exp(-t * 1.4);
    const n = rand() * 2 - 1;
    lp += 0.08 * (n - lp);
    const bloom = lp * Math.exp(-Math.pow((p - 0.22) * 5, 2)) * 0.45;
    return (h1 + h2 + h3 + shimmer + bloom) * env * 0.58;
  });
}

function genCardWhipLock() {
  const rand = mulberry32(604);
  let lp = 0;
  let hp = 0;
  return makeSamples(0.56, (t, p) => {
    const noise = rand() * 2 - 1;
    const envW = Math.sin(Math.PI * Math.min(1, p / 0.76));
    lp += (0.06 + 0.34 * Math.sin(Math.PI * Math.min(1, p / 0.76))) * (noise - lp);
    hp += 0.02 * (lp - hp);
    const whip = (lp - hp) * (p < 0.76 ? envW : 0) * 0.9;
    const lt = t - 0.39;
    let lock = 0;
    if (lt >= 0) {
      const click = (rand() * 2 - 1) * Math.exp(-lt * 190) * 0.65;
      const metal = Math.sin(2 * Math.PI * 1580 * lt) * Math.exp(-lt * 95) * 0.38;
      const thud = Math.sin(2 * Math.PI * 115 * lt) * Math.exp(-lt * 32) * 0.5;
      lock = click + metal + thud;
    }
    return (whip + lock) * 0.78;
  });
}

function genRoasterySubHit() {
  let phase = 0;
  return makeSamples(0.85, (t, p) => {
    const freq = 96 * Math.exp(-t * 6.8) + 34;
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const body = Math.sin(phase) * Math.exp(-t * 4.2);
    const punch = Math.sin(2 * Math.PI * 185 * t) * Math.exp(-t * 44) * 0.25;
    const fade = p > 0.85 ? (1 - p) / 0.15 : 1;
    return (body * 0.85 + punch) * fade * 0.74;
  });
}

function genPaperDeboss() {
  const rand = mulberry32(605);
  let lp = 0;
  return makeSamples(0.28, (t, p) => {
    const n = rand() * 2 - 1;
    lp += 0.18 * (n - lp);
    const fiber = lp * Math.exp(-t * 42) * 0.55;
    const body = Math.sin(2 * Math.PI * (128 * Math.exp(-t * 16) + 52) * t) * Math.exp(-t * 18) * 0.62;
    const fade = p > 0.82 ? (1 - p) / 0.18 : 1;
    return (fiber + body) * fade * 0.72;
  });
}

function genTypewriterKey() {
  const rand = mulberry32(606);
  return makeSamples(0.06, (t) => {
    const click = (rand() * 2 - 1) * Math.exp(-t * 210) * 0.58;
    const brass = Math.sin(2 * Math.PI * 2450 * t) * Math.exp(-t * 140) * 0.22;
    const body = Math.sin(2 * Math.PI * 420 * t) * Math.exp(-t * 110) * 0.24;
    return (click + brass + body) * 0.72;
  });
}

function genCraneHydraulicRise() {
  const rand = mulberry32(701);
  let lp = 0;
  let phase = 0;
  return makeSamples(1.6, (t, p) => {
    const env = Math.sin(Math.PI * Math.pow(p, 0.75));
    const freq = 68 + 82 * Math.pow(p, 0.9);
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const servo = Math.sin(phase) * 0.34;
    const fifth = Math.sin(phase * 1.5) * 0.16 * Math.min(1, p * 1.6);
    const airNoise = rand() * 2 - 1;
    lp += (0.02 + 0.11 * Math.sin(Math.PI * p)) * (airNoise - lp);
    const air = lp * 0.65;
    return (servo + fifth + air) * env * 0.54;
  });
}

function genDataHorizonSwell() {
  const rand = mulberry32(702);
  let lp = 0;
  let subPhase = 0;
  return makeSamples(2.2, (t, p) => {
    const env = Math.sin(Math.PI * Math.pow(p, 0.65));
    const subFreq = 44 + 14 * Math.pow(p, 1.1);
    subPhase += (2 * Math.PI * subFreq) / SAMPLE_RATE;
    const sub = Math.sin(subPhase) * 0.38;
    const fifth = Math.sin(2 * Math.PI * 110 * t) * 0.14 * Math.sin(Math.PI * p);
    const bloom = Math.sin(2 * Math.PI * 330 * t) * 0.08 * Math.pow(p, 1.5) * (1 - Math.pow(p, 4));
    const n = rand() * 2 - 1;
    lp += (0.015 + 0.055 * p) * (n - lp);
    const space = lp * 0.52;
    return (sub + fifth + bloom + space) * env * 0.56;
  });
}

function genGlassTileLock() {
  const rand = mulberry32(703);
  return makeSamples(0.32, (t, p) => {
    const click = (rand() * 2 - 1) * Math.exp(-t * 175) * 0.68;
    const glass = Math.sin(2 * Math.PI * 1680 * t) * Math.exp(-t * 48) * 0.34;
    const metal = Math.sin(2 * Math.PI * 2420 * t) * Math.exp(-t * 62) * 0.18;
    const thud = Math.sin(2 * Math.PI * (128 * Math.exp(-t * 22) + 54) * t) * Math.exp(-t * 28) * 0.55;
    const fade = p > 0.85 ? (1 - p) / 0.15 : 1;
    return (click + glass + metal + thud) * fade * 0.78;
  });
}

function genSignalSubHit() {
  let phase = 0;
  return makeSamples(0.9, (t, p) => {
    const freq = 92 * Math.exp(-t * 6.2) + 32;
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const body = Math.sin(phase) * Math.exp(-t * 4.0);
    const sheen = Math.sin(2 * Math.PI * 220 * t) * Math.exp(-t * 14) * 0.16;
    const punch = Math.sin(2 * Math.PI * 165 * t) * Math.exp(-t * 42) * 0.24;
    const fade = p > 0.84 ? (1 - p) / 0.16 : 1;
    return (body * 0.84 + sheen + punch) * fade * 0.76;
  });
}

fs.mkdirSync(outDir, {recursive: true});
const assets = [
  ['stamp.wav', genStamp(), 0.25],
  ['whoosh.wav', genWhoosh(), 0.65],
  ['tick.wav', genTick(), 0.1],
  ['pop.wav', genPop(), 0.2],
  ['shutter.wav', genShutter(), 0.3],
  ['chime.wav', genChime(), 0.72],
  ['alpenglow-swell.wav', genAlpenglowSwell(), 0.85],
  ['filament-spark.wav', genFilamentSpark(), 0.35],
  ['filament-hum-surge.wav', genFilamentHumSurge(), 0.82],
  ['card-whip-lock.wav', genCardWhipLock(), 0.7],
  ['roastery-sub-hit.wav', genRoasterySubHit(), 0.45],
  ['paper-deboss.wav', genPaperDeboss(), 0.3],
  ['typewriter-key.wav', genTypewriterKey(), 0.18],
  ['crane-hydraulic-rise.wav', genCraneHydraulicRise(), 0.78],
  ['data-horizon-swell.wav', genDataHorizonSwell(), 0.88],
  ['glass-tile-lock.wav', genGlassTileLock(), 0.38],
  ['signal-sub-hit.wav', genSignalSubHit(), 0.48],
];

for (const [name, samples, width] of assets) {
  const target = path.join(outDir, name);
  writeWav(target, samples, width);
  console.log(`Generated stereo ${name} (${(fs.statSync(target).size / 1024).toFixed(1)} KB)`);
}
