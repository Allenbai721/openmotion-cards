import {z} from 'zod';
import type {SfxCue} from '../../../primitives';
import {PALETTE_NAMES} from '../../../tokens';

export const m103Schema = z.object({
  brandName: z.string().default('OpenMotion-Cards'),
  headlineTop: z.string().default('ONE PROCEDURAL LIBRARY'),
  headlineMain: z.string().default('Motion that speaks.'),
  kicker: z.string().default('VECTOR MOTION SYSTEM'),
  palette: z
    .enum(PALETTE_NAMES as [string, ...string[]])
    .default('amber-darkroom'),
  muted: z.boolean().default(false),
});

export type M103Props = z.infer<typeof m103Schema>;

export const m103Meta = {
  id: 'M103',
  slug: 'orbit-ring-title-open',
  title: '环形卡阵标题开场',
  titleEn: 'Orbit Ring Title Open',
  durationSec: 4.3,
  supportsTransparent: false,
  schema: m103Schema,
  defaultProps: m103Schema.parse({}),
  sfxCues: [
    {file: 'tick.wav', at: 0.01, volume: 0.34, note: 'Elliptical orbit track draw'},
    {file: 'whoosh.wav', at: 0.15, volume: 0.4, note: 'Two-tier English headline focus resolve'},
    {file: 'stamp.wav', at: 0.36, volume: 0.48, note: 'Accent marker bar sweep & inverse-ink reveal'},
    {file: 'chime.wav', at: 0.44, volume: 0.42, note: 'Brand lockup arrival'},
  ] satisfies SfxCue[],
};
