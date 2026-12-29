/**
 * Automated Schema, Anti-Slop & Anti-Jitter static gate for openmotion-cards.
 * Fails with non-zero exit code if any registry item or source file violates rules.
 */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {SHIPPED_SHOTS} from '../shots/index.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const errors = [];
const schema = JSON.parse(fs.readFileSync(path.join(rootDir, 'schemas/shot.schema.json'), 'utf8'));
const registry = JSON.parse(fs.readFileSync(path.join(rootDir, 'registry.json'), 'utf8'));
const physics = JSON.parse(fs.readFileSync(path.join(rootDir, 'tokens/physics.json'), 'utf8'));
const palettes = JSON.parse(fs.readFileSync(path.join(rootDir, 'tokens/palette.json'), 'utf8'));
const colorRules = JSON.parse(fs.readFileSync(path.join(rootDir, 'tokens/color-rules.json'), 'utf8'));

// Color system gate: must cover 2/3/4/5 tiers and ban pure #000000 compression-prone backgrounds
const tierSet = new Set();
const bannedBgSet = new Set((colorRules.antiCompressionRules?.bannedHexBg ?? []).map((x) => x.toUpperCase()));
for (const [key, pal] of Object.entries(palettes)) {
  if (![2, 3, 4, 5].includes(pal.tierCount)) {
    errors.push(`[Color] Palette "${key}" must declare tierCount in 2|3|4|5.`);
  }
  tierSet.add(pal.tierCount);
  if (!Array.isArray(pal.bg) || pal.bg.length !== 3) {
    errors.push(`[Color] Palette "${key}" must provide 3-stop bg array.`);
  } else {
    for (const hex of pal.bg) {
      if (bannedBgSet.has(String(hex).toUpperCase())) {
        errors.push(`[Color] Palette "${key}" uses banned pure black background "${hex}".`);
      }
    }
  }
  if (!pal.heroSurface || !pal.heroInk || !pal.beamColor || !Array.isArray(pal.series) || pal.series.length < 2) {
    errors.push(`[Color] Palette "${key}" missing required heroSurface/heroInk/beamColor/series tokens.`);
  }
}
for (const reqTier of [2, 3, 4, 5]) {
  if (!tierSet.has(reqTier)) {
    errors.push(`[Color] tokens/palette.json must include at least one ${reqTier}-color palette.`);
  }
}

if (!Array.isArray(registry.shots) || registry.shots.length < 100) {
  errors.push(`registry.json must contain at least 100 shots (found ${registry.shots?.length ?? 0}).`);
}

const batchCounts = new Map();
const idSet = new Set();
const shippedInRegistry = new Set();
let coreCount = 0;
let expansionCount = 0;

for (const s of registry.shots ?? []) {
  for (const field of schema.required) {
    if (s[field] === undefined || s[field] === null) {
      errors.push(`[${s.id ?? '?'}] Missing required field: ${field}`);
    }
  }
  if (!/^M[0-9]{3,}$/.test(s.id ?? '')) {
    errors.push(`[${s.id}] Invalid id format.`);
  }
  if (idSet.has(s.id)) {
    errors.push(`[${s.id}] Duplicate id in registry.json.`);
  }
  idSet.add(s.id);

  if (!physics[s.easingToken]) {
    errors.push(`[${s.id}] Unknown easingToken "${s.easingToken}" (not in tokens/physics.json).`);
  }

  const idNum = Number((s.id ?? 'M0').slice(1));
  if (idNum <= 100) {
    coreCount++;
  } else {
    expansionCount++;
    if (s.batch < 21) {
      errors.push(`[${s.id}] Expansion shot must use batch >= 21 (got ${s.batch}).`);
    }
  }
  batchCounts.set(s.batch, (batchCounts.get(s.batch) ?? 0) + 1);

  if (s.status === 'shipped') {
    shippedInRegistry.add(s.id);
    if (!s.antiSlopChecked) {
      errors.push(`[${s.id}] Shipped shot must have antiSlopChecked: true.`);
    }
    if (typeof s.qaScore !== 'number' || s.qaScore < 85) {
      errors.push(`[${s.id}] Shipped shot must have qaScore >= 85 (got ${s.qaScore}).`);
    }
    if (!Array.isArray(s.layers) || s.layers.length < 3) {
      errors.push(`[${s.id}] Shipped shot must document >= 3 layers.`);
    }
    if (!s.sourcePath || !fs.existsSync(path.join(rootDir, s.sourcePath))) {
      errors.push(`[${s.id}] Missing source file: ${s.sourcePath}`);
    }
    if (s.criticReview) {
      const cr = s.criticReview;
      const dims = ['style', 'craft', 'motion', 'typography', 'detail', 'audio', 'tech'];
      if (typeof cr.total !== 'number' || cr.total < 60) {
        errors.push(`[${s.id}] criticReview.total must be >= 60/70 (got ${cr.total}).`);
      }
      for (const d of dims) {
        if (typeof cr[d] !== 'number' || cr[d] < 7.5) {
          errors.push(`[${s.id}] criticReview.${d} must be >= 7.5/10 (got ${cr[d]}).`);
        }
      }
    }
  }
}

if (coreCount !== 100) {
  errors.push(`Core registry (M001-M100) must contain exactly 100 shots (found ${coreCount}).`);
}
for (let b = 1; b <= 20; b++) {
  if (batchCounts.get(b) !== 5) {
    errors.push(`Core Batch ${b} must contain exactly 5 shots (found ${batchCounts.get(b) ?? 0}).`);
  }
}
for (const [b, count] of batchCounts.entries()) {
  if (b >= 21 && (count < 1 || count > 5)) {
    errors.push(`Expansion Batch ${b} must contain 1-5 shots (found ${count}).`);
  }
}

// Verify shots/index.ts sync with registry.json shipped entries
const shippedById = new Map(SHIPPED_SHOTS.map((s) => [s.meta.id, s]));
for (const id of shippedInRegistry) {
  if (!shippedById.has(id)) {
    errors.push(`[${id}] Marked shipped in registry.json but missing from shots/index.ts.`);
  }
}
for (const id of shippedById.keys()) {
  if (!shippedInRegistry.has(id)) {
    errors.push(`[${id}] Registered in shots/index.ts but not marked shipped in registry.json.`);
  }
}

// Guard against developer/debug self-talk leaking onto user-visible default props
const forbiddenOnScreenCopy = [
  {name: 'raw curve formula on screen', regex: /cubic-bezier\s*\(/i},
  {name: 'internal QA score self-talk', regex: /QA\s*\d+\s*(分|AVG)/i},
  {name: 'live optical debug readout', regex: /\bSUBJECT\s+\d/i},
  {name: 'velocity debug state pill', regex: /\b(HIGH VELOCITY|FREEZE-HOLD)\b/},
  {name: 'tier/shot debug tag', regex: /\bS-TIER\b/},
];

for (const [id, entry] of shippedById) {
  if (entry.meta.durationSec < 3.4) {
    errors.push(
      `[Quality] ${id} durationSec=${entry.meta.durationSec}s is too rushed (< 3.4s minimum for >= 1.2s readable hold).`,
    );
  }
  const defaultPalette = entry.meta.defaultProps?.palette;
  if (typeof defaultPalette === 'string' && !palettes[defaultPalette]) {
    errors.push(`[Color] ${id} defaultProps.palette="${defaultPalette}" is not defined in tokens/palette.json.`);
  }
  const serializedProps = JSON.stringify(entry.meta.defaultProps ?? {});
  for (const rule of forbiddenOnScreenCopy) {
    if (rule.regex.test(serializedProps)) {
      errors.push(`[Quality] ${id} defaultProps contains developer debug copy (${rule.name}).`);
    }
  }
}

// Static Anti-Slop scan across primitives/ and shots/
function walkFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const forbiddenPatterns = [
  {name: 'Math.random()', regex: /Math\.random\s*\(/},
  {name: 'Date.now()', regex: /Date\.now\s*\(/},
  {name: 'backdrop-filter / backdropFilter', regex: /backdrop-?filter/i},
  {name: 'CSS @keyframes', regex: /@keyframes\b/i},
  {name: 'faux-bold fontWeight 900 on CJK', regex: /fontWeight\s*:\s*900\b/},
];

// Verify MotionStage never applies transform to its {children} wrapper
const stageSrc = fs
  .readFileSync(path.join(rootDir, 'primitives/MotionStage.tsx'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '');
if (/transform\s*:[^}]*\}[\s\S]{0,120}\{children\}/.test(stageSrc)) {
  errors.push(
    '[Anti-Jitter] primitives/MotionStage.tsx must NEVER apply continuous transform/scale onto the {children} wrapper.',
  );
}

for (const file of [
  ...walkFiles(path.join(rootDir, 'primitives')),
  ...walkFiles(path.join(rootDir, 'shots')),
]) {
  const rel = path.relative(rootDir, file).replace(/\\/g, '/');
  const content = fs.readFileSync(file, 'utf8');
  const code = content
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|\s)\/\/.*$/gm, '');

  for (const rule of forbiddenPatterns) {
    if (rule.regex.test(code)) {
      errors.push(`[Anti-Slop] ${rel} contains forbidden pattern: ${rule.name}`);
    }
  }

  if (rel.endsWith('/Shot.tsx')) {
    if (!/from\s+['"][.\/]*primitives['"]/.test(code)) {
      errors.push(`[Anti-Slop] ${rel} must import shared primitives from "../../../primitives".`);
    }
    if (!/from\s+['"][.\/]*tokens['"]/.test(code)) {
      errors.push(`[Anti-Slop] ${rel} must import tokens from "../../../tokens".`);
    }
    for (const rule of forbiddenOnScreenCopy) {
      if (rule.regex.test(code)) {
        errors.push(`[Quality] ${rel} hardcodes developer debug copy (${rule.name}).`);
      }
    }
  }
}

if (errors.length > 0) {
  console.error(`\n[openmotion-cards validate] FAILED (${errors.length} error(s)):\n`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(
  `[openmotion-cards validate] PASSED — ${registry.shots.length} registry shots (${coreCount} core + ${expansionCount} expansion), ${batchCounts.size} batches, ${Object.keys(palettes).length} palettes (2/3/4/5 tiers), ${shippedInRegistry.size} shipped shots verified, 0 Anti-Slop / Anti-Jitter violations.`,
);
