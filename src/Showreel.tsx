import React from 'react';
import {Series} from 'remotion';
import {SHIPPED_SHOTS} from '../shots';
import {TIMING} from '../tokens';

export const SHOWREEL_FPS = TIMING.fps.default;
export const SHOWREEL_TOTAL_FRAMES = SHIPPED_SHOTS.reduce(
  (sum, s) => sum + Math.round(s.meta.durationSec * SHOWREEL_FPS),
  0,
);

export const Showreel: React.FC = () => {
  return (
    <Series>
      {SHIPPED_SHOTS.map((shot) => (
        <Series.Sequence
          key={shot.meta.id}
          durationInFrames={Math.round(shot.meta.durationSec * SHOWREEL_FPS)}
          name={`${shot.meta.id}-${shot.meta.slug}`}
        >
          <shot.Component {...shot.meta.defaultProps} />
        </Series.Sequence>
      ))}
    </Series>
  );
};
