import {z} from 'zod';
import type {SfxCue} from '../../../primitives';
import {PALETTE_NAMES} from '../../../tokens';

export const m101Schema = z.object({
  brandWord: z.string().default('openmotion'),
  brandName: z.string().default('OpenMotion-Cards'),
  subline: z.string().default('PROCEDURAL MOTION ARCHITECTURE'),
  palette: z
    .enum(PALETTE_NAMES as [string, ...string[]])
    .default('alpenglow-dawn'),
  muted: z.boolean().default(false),
});

export type M101Props = z.infer<typeof m101Schema>;

export const m101Meta = {
  id: 'M101',
  slug: 'letterspace-materialize',
  title: '大字距字标结晶',
  titleEn: 'Letterspace Materialize',
  durationSec: 3.9,
  impactBeatSec: 1.75,
  supportsTransparent: false,
  schema: m101Schema,
  defaultProps: m101Schema.parse({}),
  sfxCues: [
    {file: 'tick.wav', at: 0.02, volume: 0.28, note: 'Pre-dawn blue hour awakening'},
    {file: 'alpenglow-swell.wav', at: 0.06, volume: 0.56, note: 'Highland dawn wind & warm harmonic swell'},
    {file: 'chime.wav', at: 0.45, volume: 0.42, note: 'Summit ignition & full wordmark crystallization'},
  ] satisfies SfxCue[],
};
