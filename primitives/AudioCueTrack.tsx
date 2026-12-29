import React from 'react';
import {Audio, Sequence, staticFile, useVideoConfig} from 'remotion';

export interface SfxCue {
  /** Filename inside public/audio/, e.g. "whoosh.wav" */
  file: string;
  /** Normalized position [0, 1] independent of fps/duration */
  at: number;
  volume?: number;
  note?: string;
}

export const AudioCueTrack: React.FC<{
  cues: SfxCue[];
  muted?: boolean;
}> = ({cues, muted = false}) => {
  const {durationInFrames} = useVideoConfig();
  if (muted || cues.length === 0) return null;
  return (
    <>
      {cues.map((cue, idx) => {
        const startFrame = Math.max(
          0,
          Math.min(durationInFrames - 1, Math.round(cue.at * (durationInFrames - 1))),
        );
        return (
          <Sequence
            key={`${cue.file}-${idx}-${startFrame}`}
            from={startFrame}
            name={`sfx:${cue.file}`}
          >
            <Audio src={staticFile(`audio/${cue.file}`)} volume={cue.volume ?? 0.6} />
          </Sequence>
        );
      })}
    </>
  );
};
