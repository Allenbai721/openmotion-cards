/**
 * Pixel-accurate Hold-Phase Jitter Gate (`npm run qa:jitter`).
 *
 * For every shipped shot, renders 10 consecutive frames inside the settled reading hold
 * window (t in [0.55, 0.78]) with `{qaFreezeStage: true}` (which freezes background
 * ambient drift/dust/grain while keeping ALL foreground animations live).
 *
 * Asserts that 0 foreground pixels move, crawl, shimmer, or rescale across those 10 frames.
 * Reports exact frame pair & bounding box if even a single pixel shifts.
 *
 * Usage:
 *   npm run qa:jitter
 *   npm run qa:jitter -- --only M011
 */
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {SHIPPED_SHOTS} from '../shots/index.ts';
import {TIMING} from '../tokens/index.ts';
import {buildOnceBundle, runRemotionCli} from './remotion-helper.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
// Must NOT contain a '.' segment because Remotion CLI rejects sequence dirs with extensions
const jitterRoot = path.join(rootDir, 'qa_jitter_tmp');

const onlyIdx = process.argv.indexOf('--only');
const onlyId = onlyIdx >= 0 ? process.argv[onlyIdx + 1]?.toUpperCase() : null;
const targets = onlyId
  ? SHIPPED_SHOTS.filter((s) => s.meta.id === onlyId)
  : SHIPPED_SHOTS;

if (targets.length === 0) {
  console.error(`[qa:jitter] No shipped shots matched --only ${onlyId}`);
  process.exit(1);
}

fs.mkdirSync(jitterRoot, {recursive: true});
const propsPath = path.join(jitterRoot, 'freeze-props.json');
fs.writeFileSync(propsPath, JSON.stringify({qaFreezeStage: true}), 'utf8');

const fps = TIMING.fps.default;
const FRAME_COUNT = 10;
const failures = [];

const pyCompareScript = `
import sys, os, json
from PIL import Image, ImageChops

folder = sys.argv[1]
files = sorted([f for f in os.listdir(folder) if f.endswith('.png')])
if len(files) < 2:
    print(json.dumps({"error": "fewer than 2 frames rendered", "count": len(files)}))
    sys.exit(0)

base = Image.open(os.path.join(folder, files[0])).convert('RGB')
worst_pixels = 0
worst_pair = None
worst_bbox = None
worst_delta = 0

for name in files[1:]:
    cur = Image.open(os.path.join(folder, name)).convert('RGB')
    diff = ImageChops.difference(base, cur)
    bbox = diff.getbbox()
    if bbox is not None:
        extrema = diff.getextrema()
        max_c = max(hi for (_, hi) in extrema)
        # Count pixels where any channel differs by > 1 (ignore 1-LSB Skia gradient dither across workers;
        # even a 0.02px sub-pixel glyph shift alters anti-aliased edge luminance by 4..20 levels)
        r, g, b = diff.split()
        rmax = ImageChops.lighter(ImageChops.lighter(r, g), b)
        changed = sum(1 for px in rmax.getdata() if px > 1)
        if changed > worst_pixels:
            worst_pixels = changed
            worst_pair = f"{files[0]} vs {name}"
            worst_bbox = bbox
            worst_delta = max_c

print(json.dumps({
    "frames": len(files),
    "changedPixels": worst_pixels,
    "maxChannelDelta": worst_delta,
    "pair": worst_pair,
    "bbox": worst_bbox,
}))
`;

const {bundleDir, cleanup} = buildOnceBundle();

try {
for (const shot of targets) {
  const totalFrames = Math.round(shot.meta.durationSec * fps);
  const startFrame = Math.round(totalFrames * 0.56);
  const endFrame = Math.min(totalFrames - 3, startFrame + FRAME_COUNT - 1);

  for (const aspect of ['16x9', '9x16']) {
    const compId = `${shot.meta.id}-${aspect}`;
    const seqRelDir = path.join('qa_jitter_tmp', compId);
    const seqDir = path.join(rootDir, seqRelDir);
    fs.rmSync(seqDir, {recursive: true, force: true});
    fs.mkdirSync(seqDir, {recursive: true});

    console.log(
      `[qa:jitter] Sampling ${compId} hold frames ${startFrame}..${endFrame} (${endFrame - startFrame + 1} frames)...`,
    );

    runRemotionCli([
      'render',
      bundleDir,
      compId,
      seqRelDir,
      '--sequence',
      `--frames=${startFrame}-${endFrame}`,
      `--props=${propsPath}`,
      '--image-format=png',
    ]);

    const py = spawnSync('python', ['-c', pyCompareScript, seqDir], {
      cwd: rootDir,
      encoding: 'utf8',
    });

    if (py.status !== 0) {
      throw new Error(`[qa:jitter] Python pixel diff failed: ${py.stderr}`);
    }

    const report = JSON.parse(py.stdout.trim());
    if (report.error) {
      failures.push(`${compId}: ${report.error}`);
    } else if (report.changedPixels > 0) {
      failures.push(
        `${compId}: JITTER DETECTED — ${report.changedPixels} pixels shifted (maxDelta=${report.maxChannelDelta}) between ${report.pair} inside box [${report.bbox.join(', ')}]`,
      );
      console.error(`  ✗ ${failures[failures.length - 1]}`);
    } else {
      console.log(
        `  ✓ ${compId}: 0 pixels shifted across ${report.frames} consecutive hold frames.`,
      );
    }
  }
}
} finally {
  cleanup();
  if (failures.length === 0) {
    fs.rmSync(jitterRoot, {recursive: true, force: true});
  }
}

if (failures.length > 0) {
  console.error(`\n[qa:jitter] FAILED (${failures.length} composition(s) jittered):`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}

console.log(
  `\n[qa:jitter] PASSED — All ${targets.length} shot(s) (16:9 + 9:16) achieved 0-pixel foreground lock during hold.`,
);
