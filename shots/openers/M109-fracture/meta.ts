import {z} from 'zod';
import type {SfxCue} from '../../../primitives';
import {PALETTE_NAMES} from '../../../tokens';

export const m109Schema = z.object({
  brandName: z.string().default('OpenMotion-Cards'),
  eyebrow: z.string().default('INTRODUCING'),
  headline: z.string().default('Order from chaos.'),
  editionLabel: z.string().default('MONOLITH EDITION · NO. 09'),
  palette: z
    .enum(PALETTE_NAMES as [string, ...string[]])
    .default('midnight-sapphire'),
  muted: z.boolean().default(false),
});

export type M109Props = z.infer<typeof m109Schema>;

export const m109Meta = {
  id: 'M109',
  slug: 'fracture',
  title: '三维碎裂重聚定版',
  titleEn: 'Fracture Reassemble',
  durationSec: 4.2,
  impactBeatSec: 1.8,
  supportsTransparent: false,
  schema: m109Schema,
  defaultProps: m109Schema.parse({}),
  sfxCues: [
    {file: 'whoosh.wav', at: 0.02, volume: 0.34, note: '3D tile swarm rushing inward'},
    {file: 'glass-tile-lock.wav', at: 0.25, volume: 0.42, note: 'Inner ring ceramic magnetic click-lock'},
    {file: 'glass-tile-lock.wav', at: 0.34, volume: 0.44, note: 'Mid ring tiles snapping flush'},
    {file: 'glass-tile-lock.wav', at: 0.42, volume: 0.5, note: 'Corner tiles locking the monolith'},
    {file: 'signal-sub-hit.wav', at: 0.43, volume: 0.44, note: 'Full monolith seated bass resonance'},
    {file: 'chime.wav', at: 0.51, volume: 0.3, note: 'Seamless monolith hold and headline settle'},
  ] satisfies SfxCue[],
};
