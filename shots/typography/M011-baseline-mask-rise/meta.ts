import {z} from 'zod';
import type {SfxCue} from '../../../primitives';

export const m011Schema = z.object({
  eyebrow: z.string().default('OPENMOTION · 序章'),
  lines: z
    .array(z.string())
    .min(1)
    .max(4)
    .default(['好的动效从不喧哗', '只用恰到好处的停顿', '让目光自然落座']),
  highlightLineIndex: z.number().int().min(0).max(3).default(2),
  caption: z.string().default('克制，是最耐看的质感。'),
  footerTag: z.string().default(''),
  palette: z.enum(['editorial-sage', 'obsidian-studio', 'porcelain-saas']).default('editorial-sage'),
  transparent: z.boolean().default(false),
  muted: z.boolean().default(false),
});

export type M011Props = z.infer<typeof m011Schema>;

export const m011Meta = {
  id: 'M011',
  slug: 'baseline-mask-rise',
  title: '逐行遮罩升起',
  titleEn: 'Baseline Mask Rise',
  durationSec: 4.0,
  supportsTransparent: true,
  schema: m011Schema,
  defaultProps: m011Schema.parse({}),
  sfxCues: [
    {file: 'tick.wav', at: 0.04, volume: 0.32, note: '眉标短横线起笔'},
    {file: 'whoosh.wav', at: 0.13, volume: 0.4, note: '主标题逐行遮罩升起'},
    {file: 'chime.wav', at: 0.35, volume: 0.32, note: '手绘马克笔扫词落定'},
  ] satisfies SfxCue[],
};
