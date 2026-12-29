import {z} from 'zod';
import type {SfxCue} from '../../../primitives';
import {PALETTE_NAMES} from '../../../tokens';

export const m108Schema = z.object({
  brandName: z.string().default('OpenMotion-Cards'),
  kicker: z.string().default('PROCEDURAL PIPELINE'),
  headlineLine1: z.string().default('Every stream,'),
  headlineLine2: z.string().default('one signal.'),
  palette: z
    .enum(PALETTE_NAMES as [string, ...string[]])
    .default('cinema-teal-amber'),
  muted: z.boolean().default(false),
});

export type M108Props = z.infer<typeof m108Schema>;

export const m108Meta = {
  id: 'M108',
  slug: 'dataviz-landscape-open',
  title: '暗场流线地景开场',
  titleEn: 'Dataviz Landscape Open',
  durationSec: 4.5,
  impactBeatSec: 1.9,
  supportsTransparent: false,
  schema: m108Schema,
  defaultProps: m108Schema.parse({}),
  sfxCues: [
    {file: 'data-horizon-swell.wav', at: 0.01, volume: 0.52, note: 'Deep spatial flyover atmospheric bed'},
    {file: 'whoosh.wav', at: 0.08, volume: 0.28, note: 'Tributaries sweeping in from horizon sides'},
    {file: 'tick.wav', at: 0.17, volume: 0.15, note: 'OM-01 physics pin lock'},
    {file: 'tick.wav', at: 0.21, volume: 0.18, note: 'OM-02 camera pin lock'},
    {file: 'tick.wav', at: 0.25, volume: 0.2, note: 'OM-03 optics pin lock'},
    {file: 'tick.wav', at: 0.29, volume: 0.21, note: 'OM-04 typography / foley pin lock'},
    {file: 'tick.wav', at: 0.33, volume: 0.22, note: 'OM-05 foley / lockup pin lock'},
    {file: 'tick.wav', at: 0.37, volume: 0.22, note: 'OM-06 landscape lockup pin lock'},
    {file: 'signal-sub-hit.wav', at: 0.42, volume: 0.42, note: 'Vanishing-point beacon bloom & headline landing'},
    {file: 'chime.wav', at: 0.49, volume: 0.28, note: 'Quiet editorial signal settle'},
  ] satisfies SfxCue[],
};
