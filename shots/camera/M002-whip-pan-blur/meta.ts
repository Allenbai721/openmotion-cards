import {z} from 'zod';
import type {SfxCue} from '../../../primitives';

export const m002Schema = z.object({
  fromKicker: z.string().default('上半场 · 全局洞察'),
  fromTitle: z.string().default('先看清复杂的全貌'),
  fromSub: z.string().default('把零散的线索，收拢成一张清晰的版图。'),
  toKicker: z.string().default('下半场 · 精准决断'),
  toTitle: z.string().default('再一击命中核心'),
  toSub: z.string().default('干净利落，不留一丝拖泥带水的过渡。'),
  muted: z.boolean().default(false),
});

export type M002Props = z.infer<typeof m002Schema>;

export const m002Meta = {
  id: 'M002',
  slug: 'whip-pan-blur',
  title: '急速甩镜转场',
  titleEn: 'Whip Pan Blur',
  durationSec: 3.6,
  supportsTransparent: false,
  schema: m002Schema,
  defaultProps: m002Schema.parse({}),
  sfxCues: [
    {file: 'whoosh.wav', at: 0.3, volume: 0.68, note: '峰值甩镜快门风声'},
    {file: 'stamp.wav', at: 0.47, volume: 0.36, note: '暗场刹停落定'},
  ] satisfies SfxCue[],
};
