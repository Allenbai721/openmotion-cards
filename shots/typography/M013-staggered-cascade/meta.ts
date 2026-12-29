import {z} from 'zod';
import type {SfxCue} from '../../../primitives';

export const m013Schema = z.object({
  tag: z.string().default('字字有声'),
  title: z.string().default('落笔有分量\n收势见真章'),
  watermark: z.string().default(''),
  subline: z.string().default('每一次停顿，都踩在节拍上。'),
  palette: z.enum(['editorial-sage', 'obsidian-studio', 'porcelain-saas']).default('editorial-sage'),
  transparent: z.boolean().default(false),
  muted: z.boolean().default(false),
});

export type M013Props = z.infer<typeof m013Schema>;

export const m013Meta = {
  id: 'M013',
  slug: 'staggered-cascade',
  title: '字符瀑布错落',
  titleEn: 'Staggered Glyph Cascade',
  durationSec: 3.6,
  supportsTransparent: true,
  schema: m013Schema,
  defaultProps: m013Schema.parse({}),
  sfxCues: [
    {file: 'tick.wav', at: 0.11, volume: 0.3, note: '首字落槽'},
    {file: 'tick.wav', at: 0.22, volume: 0.28, note: '中段加速错峰'},
    {file: 'stamp.wav', at: 0.41, volume: 0.36, note: '末字落定整行盖章咬合'},
  ] satisfies SfxCue[],
};
