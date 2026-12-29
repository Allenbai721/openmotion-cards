import {z} from 'zod';
import type {SfxCue} from '../../../primitives';

export const m083Schema = z.object({
  windowTitle: z.string().default('增长总览 · Q4 实时看板'),
  appLabel: z.string().default('PRODUCT OVERVIEW'),
  headline: z.string().default('核心增长一目了然'),
  subtitle: z.string().default('转化、留存与订阅净增实时归因，一眼看清业务引擎。'),
  statusBadge: z.string().default('实时同步'),
  palette: z.enum(['editorial-sage', 'obsidian-studio', 'porcelain-saas']).default('porcelain-saas'),
  muted: z.boolean().default(false),
});

export type M083Props = z.infer<typeof m083Schema>;

export const m083Meta = {
  id: 'M083',
  slug: 'mac-window-lift',
  title: '窗口入场浮升',
  titleEn: 'Mac Window Lift-In',
  durationSec: 4.5,
  supportsTransparent: false,
  schema: m083Schema,
  defaultProps: m083Schema.parse({}),
  sfxCues: [
    {file: 'whoosh.wav', at: 0.06, volume: 0.44, note: '桌面窗口 3D 浮升'},
    {file: 'stamp.wav', at: 0.34, volume: 0.24, note: '窗口落座拍平'},
    {file: 'pop.wav', at: 0.43, volume: 0.38, note: '光标点亮实时同步'},
  ] satisfies SfxCue[],
};
