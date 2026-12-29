/**
 * Scaffold a new shot directly from registry.json:
 *   npm run new:shot -- --id M014
 */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {PALETTE_NAMES} from '../tokens/index.ts';
import {recommendPalette} from '../primitives/colorRouter.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const idIdx = process.argv.indexOf('--id');
const targetId = idIdx >= 0 ? process.argv[idIdx + 1]?.toUpperCase() : null;
if (!targetId) {
  console.error('Usage: npm run new:shot -- --id M014');
  process.exit(1);
}

const registry = JSON.parse(fs.readFileSync(path.join(rootDir, 'registry.json'), 'utf8'));
const shot = registry.shots.find((s) => s.id === targetId);
if (!shot) {
  console.error(`Shot ${targetId} not found in registry.json`);
  process.exit(1);
}

const dir = path.join(rootDir, 'shots', shot.categoryDir, `${shot.id}-${shot.slug}`);
if (fs.existsSync(dir)) {
  console.error(`Directory already exists: ${dir}`);
  process.exit(1);
}

fs.mkdirSync(dir, {recursive: true});
const prefix = shot.id.toLowerCase();
const compName = `${shot.id}Shot`;
const durSec = Number((shot.durationFrames / shot.fps).toFixed(2));
const route = recommendPalette({
  categoryDir: shot.categoryDir,
  copyText: `${shot.zhName} ${shot.visualSoul}`,
});
const paletteEnumLiteral = PALETTE_NAMES.map((n) => `'${n}'`).join(', ');

const metaTs = `import {z} from 'zod';
import type {SfxCue} from '../../../primitives';

export const ${prefix}Schema = z.object({
  headline: z.string().default('${shot.zhName}'),
  subline: z.string().default('${shot.enName}'),
  palette: z.enum([${paletteEnumLiteral}]).default('${route.paletteName}'),
  muted: z.boolean().default(false),
});

export type ${shot.id}Props = z.infer<typeof ${prefix}Schema>;

export const ${prefix}Meta = {
  id: '${shot.id}',
  slug: '${shot.slug}',
  title: '${shot.zhName}',
  titleEn: '${shot.enName}',
  durationSec: ${durSec},
  supportsTransparent: false,
  schema: ${prefix}Schema,
  defaultProps: ${prefix}Schema.parse({}),
  sfxCues: [
    {file: 'whoosh.wav', at: 0.16, volume: 0.45, note: '主动作起势'},
  ] satisfies SfxCue[],
};
`;

const shotTsx = `import React from 'react';
import {useCurrentFrame} from 'remotion';
import {
  AudioCueTrack,
  BaselineMaskText,
  GrainOverlay,
  MotionStage,
  Vignette,
  fourBeat,
  subProgress,
  useMotionStage,
} from '../../../primitives';
import {FONT_STACKS} from '../../../tokens';
import {${prefix}Meta, type ${shot.id}Props} from './meta';

/**
 * ${shot.id} · ${shot.zhName} (${shot.enName})
 * Visual soul: ${shot.visualSoul}
 * Spec: ${shot.implementationSpec}
 */
export const ${compName}: React.FC<${shot.id}Props> = (props) => {
  const frame = useCurrentFrame();
  const {durationInFrames, isPortrait, unit, contentRect, palette} =
    useMotionStage(props.palette);
  const beat = fourBeat(frame, durationInFrames);

  return (
    <MotionStage palette={props.palette} seed={${Number(shot.id.slice(1))}}>
      <AudioCueTrack cues={${prefix}Meta.sfxCues} muted={props.muted} />
      <div
        style={{
          position: 'absolute',
          left: contentRect.x,
          top: contentRect.y,
          width: contentRect.width,
          height: contentRect.height,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <BaselineMaskText
          text={props.headline}
          progress={subProgress(beat.t, 0.12, 0.48)}
          tokenId="${shot.easingToken}"
          align="center"
          style={{
            fontFamily: FONT_STACKS.sans,
            fontSize: Math.round((isPortrait ? 78 : 96) * unit),
            fontWeight: 800,
            color: palette.ink,
          }}
        />
      </div>
      <Vignette strength={palette.dark ? 0.44 : 0.14} color={palette.shadow} />
      <GrainOverlay opacity={0.04} />
    </MotionStage>
  );
};
`;

fs.writeFileSync(path.join(dir, 'meta.ts'), metaTs, 'utf8');
fs.writeFileSync(path.join(dir, 'Shot.tsx'), shotTsx, 'utf8');
console.log(`Scaffolded ${shot.id} at ${path.relative(rootDir, dir)}`);
console.log(`Color route: ${route.reason} (${route.ratioRule})`);
console.log('Next: refine motion layers, register in shots/index.ts, update registry.json, then run:');
console.log(`  npm run typecheck && npm run validate && npm run qa:frames -- --only ${shot.id}`);
