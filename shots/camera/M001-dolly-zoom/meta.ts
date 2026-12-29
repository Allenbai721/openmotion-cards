import {z} from 'zod';
import type {SfxCue} from '../../../primitives';

export const m001Schema = z.object({
  kicker: z.string().default('视觉锚点'),
  headline: z.string().default('任凭万象退潮\n主角岿然不动'),
  subline: z.string().default('把全部视线，锁在真正重要的一句话上。'),
  badge: z.string().default(''),
  palette: z.enum(['editorial-sage', 'obsidian-studio', 'porcelain-saas']).default('obsidian-studio'),
  muted: z.boolean().default(false),
});

export type M001Props = z.infer<typeof m001Schema>;

export const m001Meta = {
  id: 'M001',
  slug: 'dolly-zoom',
  title: '希区柯克变焦',
  titleEn: 'Dolly Zoom (Vertigo)',
  durationSec: 4.2,
  supportsTransparent: false,
  schema: m001Schema,
  defaultProps: m001Schema.parse({}),
  sfxCues: [
    {file: 'whoosh.wav', at: 0.08, volume: 0.52, note: '一点透视长廊反向拉伸起势'},
    {file: 'stamp.wav', at: 0.48, volume: 0.4, note: '空间定焦锁死'},
  ] satisfies SfxCue[],
};
