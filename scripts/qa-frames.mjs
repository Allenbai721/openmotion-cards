/**
 * Renders 5 QA checkpoints (0%, 20%, 50%, 85%, 100%) for every shipped shot
 * across both 16:9 and 9:16 aspects into .qa-out/, plus an HTML contact sheet.
 *
 * Usage:
 *   npm run qa:frames
 *   npm run qa:frames -- --only M011
 *   npm run qa:frames -- --critic --only M105
 */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {SHIPPED_SHOTS} from '../shots/index.ts';
import {TIMING} from '../tokens/index.ts';
import {buildOnceBundle, runRemotionCli} from './remotion-helper.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outRoot = path.join(rootDir, '.qa-out');

const onlyIdx = process.argv.indexOf('--only');
const onlyId = onlyIdx >= 0 ? process.argv[onlyIdx + 1]?.toUpperCase() : null;
const isCritic = process.argv.includes('--critic');

const fps = TIMING.fps.default;
const checkpoints = isCritic
  ? (TIMING.qaCriticCheckpoints ?? TIMING.qaCheckpoints)
  : TIMING.qaCheckpoints;

const targets = onlyId
  ? SHIPPED_SHOTS.filter((s) => s.meta.id === onlyId)
  : SHIPPED_SHOTS;

if (targets.length === 0) {
  console.error(`No shipped shots matched --only ${onlyId}`);
  process.exit(1);
}

fs.mkdirSync(outRoot, {recursive: true});
const rows = [];

const {bundleDir, cleanup} = buildOnceBundle();

try {
for (const shot of targets) {
  const shotDir = path.join(outRoot, shot.meta.id);
  fs.mkdirSync(shotDir, {recursive: true});
  const totalFrames = Math.round(shot.meta.durationSec * fps);

  for (const aspect of ['16x9', '9x16']) {
    const compId = `${shot.meta.id}-${aspect}`;
    const frames = [];
    for (const ratio of checkpoints) {
      const pct = Math.round(ratio * 100);
      const frame = Math.min(totalFrames - 1, Math.max(0, Math.round(ratio * (totalFrames - 1))));
      const fileName = `${aspect}-${String(pct).padStart(3, '0')}.png`;
      const outPath = path.join(shotDir, fileName);
      console.log(`[qa:frames] ${compId} @ ${pct}% (f=${frame})`);
      runRemotionCli([
        'still',
        bundleDir,
        compId,
        outPath,
        `--frame=${frame}`,
      ]);
      frames.push({pct, frame, rel: `./${shot.meta.id}/${fileName}`});
    }
    rows.push({id: shot.meta.id, title: shot.meta.title, aspect, frames});
  }
}
} finally {
  cleanup();
}

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<title>openmotion-cards · 5 关键帧 QA 联系表</title>
<style>
  body { font-family: system-ui, "PingFang SC", sans-serif; background: #FAF8F5; color: #1F2421; margin: 24px; }
  h1 { margin-bottom: 6px; }
  p { color: #575C58; font-size: 13px; margin-top: 0; }
  .row { background: #fff; border: 1px solid #E5E0D8; border-radius: 14px; padding: 14px; margin-bottom: 18px; }
  .head { font-weight: 700; margin-bottom: 10px; font-size: 14px; }
  .grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; }
  .cell img { width: 100%; border-radius: 8px; border: 1px solid #E5E0D8; display: block; background: #111; }
  .cap { font-size: 11px; color: #6B6F6C; margin-top: 4px; font-family: ui-monospace, monospace; }
</style>
</head>
<body>
  <h1>openmotion-cards · 5 关键帧 QA 联系表</h1>
  <p>自动抽取 0% / 20% / 50% / 85% / 100%（16:9 与 9:16 双画幅），用于验收物理动态、安全区与文字可读性。</p>
  ${rows
    .map(
      (r) => `<div class="row">
        <div class="head">${r.id} · ${r.title} <span style="color:#2F5D50">(${r.aspect})</span></div>
        <div class="grid">
          ${r.frames
            .map(
              (f) => `<div class="cell"><img src="${f.rel}" alt="${r.id} ${r.aspect} ${f.pct}%" /><div class="cap">${f.pct}% · f=${f.frame}</div></div>`,
            )
            .join('')}
        </div>
      </div>`,
    )
    .join('\n')}
</body>
</html>
`;

fs.writeFileSync(path.join(outRoot, 'index.html'), html, 'utf8');
console.log(`[qa:frames] Done! Contact sheet saved to ${path.join(outRoot, 'index.html')}`);
