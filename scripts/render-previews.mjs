/**
 * Renders native 1080p high-bitrate MP4 previews & crisp poster PNGs into workbench/media/
 * and writes workbench/media/manifest.json for the live Workbench gallery.
 *
 * Upgraded from half-res (--scale=0.5, --crf=26) to full native 1080p (--crf=16) so
 * fine CJK strokes and UI hairlines stay razor-sharp in fullscreen playback.
 */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {SHIPPED_SHOTS} from '../shots/index.ts';
import {TIMING} from '../tokens/index.ts';
import {buildOnceBundle, runRemotionCli} from './remotion-helper.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const mediaDir = path.join(rootDir, 'workbench', 'media');
fs.mkdirSync(mediaDir, {recursive: true});

const onlyIdx = process.argv.indexOf('--only');
const onlyId = onlyIdx >= 0 ? process.argv[onlyIdx + 1]?.toUpperCase() : null;

const fps = TIMING.fps.default;
const manifestPath = path.join(mediaDir, 'manifest.json');
const manifest =
  onlyId && fs.existsSync(manifestPath)
    ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    : {};

const posterRatioById = {
  M001: 0.62,
  M002: 0.72,
  M009: 0.56,
  M011: 0.55,
  M013: 0.58,
  M047: 0.65,
  M083: 0.62,
  M101: 0.78,
  M102: 0.78,
  M103: 0.78,
  M104: 0.78,
  M105: 0.78,
  M106: 0.78,
  M107: 0.78,
  M108: 0.78,
  M109: 0.78,
};

const targets = onlyId
  ? SHIPPED_SHOTS.filter((s) => s.meta.id === onlyId)
  : SHIPPED_SHOTS;

const {bundleDir, cleanup} = buildOnceBundle();

try {
for (const shot of targets) {
  const totalFrames = Math.round(shot.meta.durationSec * fps);
  const ratio = posterRatioById[shot.meta.id] ?? 0.58;
  const posterFrame = Math.min(totalFrames - 1, Math.round(totalFrames * ratio));
  manifest[shot.meta.id] = {aspects: {}};

  for (const aspect of ['16x9', '9x16']) {
    const compId = `${shot.meta.id}-${aspect}`;
    const posterFile = `${shot.meta.id}-${aspect}-poster.png`;
    const videoFile = `${shot.meta.id}-${aspect}.mp4`;

    console.log(`[render:previews] Poster ${compId} (f=${posterFrame})`);
    runRemotionCli([
      'still',
      bundleDir,
      compId,
      path.join(mediaDir, posterFile),
      `--frame=${posterFrame}`,
    ]);

    console.log(`[render:previews] Video ${compId} (1080p CRF 16)`);
    runRemotionCli([
      'render',
      bundleDir,
      compId,
      path.join(mediaDir, videoFile),
      '--codec=h264',
      '--crf=16',
      '--pixel-format=yuv420p',
      '--concurrency=2',
      '--timeout=240000',
    ]);

    manifest[shot.meta.id].aspects[aspect] = {
      poster: `./media/${posterFile}`,
      video: `./media/${videoFile}`,
    };
  }
}
} finally {
  cleanup();
}

fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
console.log(`[render:previews] Done! Manifest updated for ${targets.length} shot(s).`);
