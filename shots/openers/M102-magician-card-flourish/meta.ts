import {z} from 'zod';
import type {SfxCue} from '../../../primitives';
import {PALETTE_NAMES} from '../../../tokens';

export const m102Schema = z.object({
  brandName: z.string().default('OpenMotion-Cards'),
  eyebrow: z.string().default('NOW PREMIERING'),
  headlineLine1: z.string().default('Conjure'),
  headlineLine2: z.string().default('the spotlight.'),
  subline: z.string().default('Pure vector precision, engineered for zero-jitter motion.'),
  cardBadge: z.string().default('OPTICAL PASS · 01'),
  cardTitle: z.string().default('Kinetic'),
  cardSubtitle: z.string().default('Studio Edition'),
  ticketLeft: z.string().default('EDITION 01 / 100'),
  ticketRight: z.string().default('1080P · VECTOR NATIVE'),
  palette: z
    .enum(PALETTE_NAMES as [string, ...string[]])
    .default('midnight-sapphire'),
  muted: z.boolean().default(false),
});

export type M102Props = z.infer<typeof m102Schema>;

export const m102Meta = {
  id: 'M102',
  slug: 'magician-card-flourish',
  title: '魔术星芒飞牌定格',
  titleEn: 'Magician Card Flourish',
  durationSec: 4.3,
  impactBeatSec: 1.63,
  supportsTransparent: false,
  schema: m102Schema,
  defaultProps: m102Schema.parse({}),
  sfxCues: [
    {file: 'chime.wav', at: 0.01, volume: 0.36, note: 'Starburst flash'},
    {file: 'card-whip-lock.wav', at: 0.14, volume: 0.56, note: 'Ballistic card spin whip & magnetic vernier lock'},
    {file: 'roastery-sub-hit.wav', at: 0.38, volume: 0.52, note: 'Zero-rebound hard lock sub-bass impact'},
    {file: 'pop.wav', at: 0.44, volume: 0.28, note: 'Sheen sweep & optical dial lock settle'},
  ] satisfies SfxCue[],
};
