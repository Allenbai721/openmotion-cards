import {z} from 'zod';
import type {SfxCue} from '../../../primitives';
import {PALETTE_NAMES} from '../../../tokens';

export const m047Schema = z.object({
  brandName: z.string().default('OpenMotion-Cards'),
  headlineLine1: z.string().default('一束光锁定'),
  headlineLine2: z.string().default('让核心指标活起来'),
  subline: z.string().default('关键增长实时归因，一眼聚焦业务主引擎。'),
  heroTag: z.string().default('实时推理集群'),
  heroTitle: z.string().default('自动化转化引擎'),
  heroMetricValue: z.number().default(218.6),
  heroMetricLabel: z.string().default('季度净增转化'),
  heroStatus: z.string().default('在线运行'),
  palette: z
    .enum(PALETTE_NAMES as [string, ...string[]])
    .default('amber-darkroom'),
  muted: z.boolean().default(false),
});

export type M047Props = z.infer<typeof m047Schema>;

export const m047Meta = {
  id: 'M047',
  slug: 'dynamic-spotlight-reveal',
  title: '局部聚光探照',
  titleEn: 'Dynamic Spotlight Reveal',
  durationSec: 5.2,
  supportsTransparent: false,
  schema: m047Schema,
  defaultProps: m047Schema.parse({}),
  sfxCues: [
    {file: 'tick.wav', at: 0.02, volume: 0.36, note: '暗室推闸亮灯'},
    {file: 'whoosh.wav', at: 0.25, volume: 0.44, note: '聚光锁定推进与主角弹起'},
    {file: 'chime.wav', at: 0.34, volume: 0.42, note: '光学扫描带通电唤醒亮瓷卡'},
    {file: 'pop.wav', at: 0.44, volume: 0.28, note: '焦糖琥珀曲线与指标点亮'},
    {file: 'stamp.wav', at: 0.52, volume: 0.32, note: '主角卡磁吸落座归位'},
    {file: 'shutter.wav', at: 0.87, volume: 0.36, note: '光学光圈收束退场'},
  ] satisfies SfxCue[],
};
