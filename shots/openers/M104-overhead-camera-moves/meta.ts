import {z} from 'zod';
import type {SfxCue} from '../../../primitives';
import {PALETTE_NAMES} from '../../../tokens';

export const m104Schema = z.object({
  brandName: z.string().default('OpenMotion-Cards'),
  eyebrow: z.string().default('DIRECTOR REVIEW DESK'),
  headlineLine1: z.string().default('Direct the frame.'),
  headlineLine2: z.string().default('Ship the motion.'),
  subtitle: z
    .string()
    .default('Precision tabletop inspection dropping straight into live procedural timelines.'),
  palette: z
    .enum(PALETTE_NAMES as [string, ...string[]])
    .default('obsidian-studio'),
  muted: z.boolean().default(false),
});

export type M104Props = z.infer<typeof m104Schema>;

export const m104Meta = {
  id: 'M104',
  slug: 'overhead-camera-moves',
  title: '俯拍三板巡视骤降',
  titleEn: 'Overhead Tabletop Drop',
  durationSec: 4.4,
  supportsTransparent: false,
  schema: m104Schema,
  defaultProps: m104Schema.parse({}),
  sfxCues: [
    {file: 'whoosh.wav', at: 0.04, volume: 0.34, note: 'Overhead tabletop lateral pan'},
    {file: 'tick.wav', at: 0.21, volume: 0.38, note: 'Center board selection lift & spotlight focus'},
    {file: 'whoosh.wav', at: 0.29, volume: 0.44, note: 'Three-channel ballistic drop into hero board'},
    {file: 'stamp.wav', at: 0.45, volume: 0.48, note: 'Flush full-frame landing lock'},
    {file: 'chime.wav', at: 0.5, volume: 0.38, note: 'Amber keyframe module snaps into slot'},
  ] satisfies SfxCue[],
};
