import React from 'react';
import {Composition, Folder} from 'remotion';
import {SHIPPED_SHOTS} from '../shots';
import {SHOWREEL_FPS, SHOWREEL_TOTAL_FRAMES, Showreel} from './Showreel';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Folder name="Landscape-16x9">
        {SHIPPED_SHOTS.map((shot) => (
          <Composition
            key={`${shot.meta.id}-16x9`}
            id={`${shot.meta.id}-16x9`}
            component={shot.Component}
            durationInFrames={Math.round(shot.meta.durationSec * SHOWREEL_FPS)}
            fps={SHOWREEL_FPS}
            width={1920}
            height={1080}
            defaultProps={shot.meta.defaultProps}
          />
        ))}
      </Folder>

      <Folder name="Portrait-9x16">
        {SHIPPED_SHOTS.map((shot) => (
          <Composition
            key={`${shot.meta.id}-9x16`}
            id={`${shot.meta.id}-9x16`}
            component={shot.Component}
            durationInFrames={Math.round(shot.meta.durationSec * SHOWREEL_FPS)}
            fps={SHOWREEL_FPS}
            width={1080}
            height={1920}
            defaultProps={shot.meta.defaultProps}
          />
        ))}
      </Folder>

      <Folder name="Showreel">
        <Composition
          id="openmotion-showreel-16x9"
          component={Showreel}
          durationInFrames={SHOWREEL_TOTAL_FRAMES}
          fps={SHOWREEL_FPS}
          width={1920}
          height={1080}
        />
        <Composition
          id="openmotion-showreel-9x16"
          component={Showreel}
          durationInFrames={SHOWREEL_TOTAL_FRAMES}
          fps={SHOWREEL_FPS}
          width={1080}
          height={1920}
        />
      </Folder>
    </>
  );
};
