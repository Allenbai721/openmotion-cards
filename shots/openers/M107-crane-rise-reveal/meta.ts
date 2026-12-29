import {z} from 'zod';
import type {SfxCue} from '../../../primitives';
import {PALETTE_NAMES} from '../../../tokens';

export const m107Schema = z.object({
  brandName: z.string().default('OpenMotion-Cards'),
  eyebrow: z.string().default('LIVE · PROCEDURAL PIPELINE'),
  title: z.string().default('Render Queue'),
  subtitle: z.string().default('Vector Native · 1080p · 60 FPS · Dual Aspect'),
  kpiTarget: z.number().int().min(1).max(9999999).default(64800),
  kpiCaption: z.string().default('frames shipped today'),
  palette: z
    .enum(PALETTE_NAMES as [string, ...string[]])
    .default('porcelain-saas'),
  muted: z.boolean().default(false),
});

export type M107Props = z.infer<typeof m107Schema>;

export const m107Meta = {
  id: 'M107',
  slug: 'crane-rise-reveal',
  title: '升降臂拉升揭示',
  titleEn: 'Crane Rise Reveal',
  durationSec: 4.5,
  impactBeatSec: 2.02,
  supportsTransparent: false,
  schema: m107Schema,
  defaultProps: m107Schema.parse({}),
  sfxCues: [
    {file: 'tick.wav', at: 0.02, volume: 0.24, note: 'Macro tracking beacon lock'},
    {file: 'crane-hydraulic-rise.wav', at: 0.08, volume: 0.5, note: 'Hydraulic 3D crane arm lift and tilt-back'},
    {file: 'tick.wav', at: 0.22, volume: 0.2, note: 'Mid-flight row wash sweep'},
    {file: 'tick.wav', at: 0.3, volume: 0.18, note: 'Upper console wash sweep'},
    {file: 'tick.wav', at: 0.41, volume: 0.22, note: 'KPI counter final digit click'},
    {file: 'pop.wav', at: 0.43, volume: 0.42, note: 'Tracked row status flips to Shipped'},
    {file: 'chime.wav', at: 0.51, volume: 0.3, note: 'Full dashboard settle synchronized with lock frame'},
  ] satisfies SfxCue[],
};
