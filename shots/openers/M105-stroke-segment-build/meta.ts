import {z} from 'zod';
import type {SfxCue} from '../../../primitives';
import {PALETTE_NAMES} from '../../../tokens';

export const m105Schema = z.object({
  word: z.string().default('FORM'),
  brandName: z.string().default('OpenMotion-Cards'),
  tagline: z.string().default('BUILT FROM PURE GEOMETRY'),
  palette: z
    .enum(PALETTE_NAMES as [string, ...string[]])
    .default('amber-darkroom'),
  muted: z.boolean().default(false),
});

export type M105Props = z.infer<typeof m105Schema>;

export const m105Meta = {
  id: 'M105',
  slug: 'stroke-segment-build',
  title: '笔画分段悬念构字',
  titleEn: 'Stroke Segment Build',
  durationSec: 4.5,
  impactBeatSec: 1.87,
  supportsTransparent: false,
  schema: m105Schema,
  defaultProps: m105Schema.parse({}),
  sfxCues: [
    {file: 'filament-spark.wav', at: 0.03, volume: 0.34, note: 'First tungsten filament high-voltage arc'},
    {file: 'filament-spark.wav', at: 0.13, volume: 0.28, note: 'Mid-sequence accelerating filament arcs'},
    {file: 'tick.wav', at: 0.22, volume: 0.26, note: 'Final fragment before breathless pause'},
    {file: 'pop.wav', at: 0.34, volume: 0.38, note: 'Key segment 1 reveal'},
    {file: 'pop.wav', at: 0.38, volume: 0.4, note: 'Key segment 2 reveal'},
    {file: 'filament-hum-surge.wav', at: 0.41, volume: 0.56, note: 'Key segment 3 & full tungsten current surge'},
    {file: 'roastery-sub-hit.wav', at: 0.42, volume: 0.42, note: 'Architectural low-end impact on unlock'},
    {file: 'chime.wav', at: 0.5, volume: 0.3, note: 'Word lockup and brand colophon rise'},
  ] satisfies SfxCue[],
};
