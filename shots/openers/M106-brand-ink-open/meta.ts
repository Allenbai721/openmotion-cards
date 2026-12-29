import {z} from 'zod';
import type {SfxCue} from '../../../primitives';
import {PALETTE_NAMES} from '../../../tokens';

export const m106Schema = z.object({
  wordmark: z.string().default('OpenMotion'),
  tagline: z.string().default('DESIGNED FOR MOTION. CRAFTED IN VECTOR.'),
  brandName: z.string().default('OpenMotion-Cards'),
  editionLabel: z.string().default('ARCHIVE EDITION · NO. 06'),
  producedByText: z.string().default(''),
  showLogoEmblem: z.boolean().default(false),
  palette: z
    .enum(PALETTE_NAMES as [string, ...string[]])
    .default('terracotta-press'),
  muted: z.boolean().default(false),
});

export type M106Props = z.infer<typeof m106Schema>;

export const m106Meta = {
  id: 'M106',
  slug: 'brand-ink-open',
  title: '暖纸活版品牌开场',
  titleEn: 'Brand Ink Open',
  durationSec: 3.8,
  impactBeatSec: 1.4,
  supportsTransparent: false,
  schema: m106Schema,
  defaultProps: m106Schema.parse({}),
  sfxCues: [
    {file: 'tick.wav', at: 0.03, volume: 0.24, note: 'Optical crosshair hairline draw'},
    {file: 'paper-deboss.wav', at: 0.18, volume: 0.44, note: 'Heavy cotton letterpress wordmark impression'},
    {file: 'paper-deboss.wav', at: 0.26, volume: 0.28, note: 'Secondary impression cadence'},
    {file: 'typewriter-key.wav', at: 0.37, volume: 0.3, note: 'Mono uppercase kicker typewriter start'},
    {file: 'typewriter-key.wav', at: 0.42, volume: 0.26, note: 'Mid typewriter cadence'},
    {file: 'typewriter-key.wav', at: 0.47, volume: 0.24, note: 'Final keystroke'},
    {file: 'chime.wav', at: 0.52, volume: 0.26, note: 'Quiet fine-press colophon settle'},
  ] satisfies SfxCue[],
};
