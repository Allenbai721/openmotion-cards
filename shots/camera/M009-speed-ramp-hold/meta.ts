import {z} from 'zod';
import type {SfxCue} from '../../../primitives';

export const m009Schema = z.object({
  kicker: z.string().default('交付效率实测'),
  metric: z.string().default('3.8×'),
  headline: z.string().default('快在起步一瞬间\n稳在落定每一秒'),
  subline: z.string().default('爆发切入抓住目光，急刹悬停把关键数字钉进脑海。'),
  palette: z.enum(['editorial-sage', 'obsidian-studio', 'porcelain-saas']).default('obsidian-studio'),
  muted: z.boolean().default(false),
});

export type M009Props = z.infer<typeof m009Schema>;

export const m009Meta = {
  id: 'M009',
  slug: 'speed-ramp-hold',
  title: '速度坡道急停',
  titleEn: 'Speed Ramp Freeze-Hold',
  durationSec: 4.0,
  supportsTransparent: false,
  schema: m009Schema,
  defaultProps: m009Schema.parse({}),
  sfxCues: [
    {file: 'whoosh.wav', at: 0.04, volume: 0.62, note: '高速坡道爆发切入'},
    {file: 'stamp.wav', at: 0.24, volume: 0.4, note: '急刹阻尼咬合'},
    {file: 'chime.wav', at: 0.45, volume: 0.28, note: '核心指标数字滚定'},
  ] satisfies SfxCue[],
};
