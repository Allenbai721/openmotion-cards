import React from 'react';
import {useCurrentFrame} from 'remotion';
import {
  AudioCueTrack,
  MotionStage,
  SpeedBlur,
  Vignette,
  alpha,
  clamp01,
  evalToken,
  subProgress,
  useMotionStage,
  velocityAt,
} from '../../../primitives';
import {FONT_STACKS, FONT_WEIGHTS} from '../../../tokens';
import {m013Meta, type M013Props} from './meta';

/**
 * M013 · Staggered Glyph Cascade — v2
 * Ported rhythm grammar from video-shotcraft LetterDropPhysics:
 *   - Pure vertical masked drop (ZERO playful tilt/rotation), accelerating stagger (intervals tighten)
 *   - Velocity-driven vertical SpeedBlur during flight, feathering cleanly to 0 on landing
 *   - Unified 1-beat letterpress stamp micro-press at t=0.41 synced to stamp.wav
 *   - 1.25s pixel-locked hold (t in [0.50, 0.84])
 *   - Clean baseline shutter retract exit (no flat opacity fade)
 */
export const M013Shot: React.FC<M013Props> = (props) => {
  const frame = useCurrentFrame();
  const {durationInFrames, isPortrait, unit, contentRect, palette} =
    useMotionStage(props.palette);

  const denom = Math.max(1, durationInFrames - 1);
  const t = clamp01(frame / denom);

  const lines = props.title.split('\n');
  const totalGlyphs = Math.max(
    1,
    lines.reduce((acc, l) => acc + Array.from(l).length, 0),
  );

  // Accelerating stagger curve ported from LetterDropPhysics: 1 - (1 - i/(N-1))^1.35
  const startOf = (idx: number): number => {
    if (totalGlyphs <= 1) return 0.08;
    const ratio = idx / (totalGlyphs - 1);
    return 0.07 + 0.21 * (1 - Math.pow(1 - ratio, 1.35));
  };

  const dropDist = Math.round((isPortrait ? 92 : 108) * unit);
  const glyphDur = 0.13;

  const glyphYAtFrame = (idx: number, ff: number): number => {
    const u = clamp01(ff / denom);
    const s = startOf(idx);
    const pIn = evalToken('settle', subProgress(u, s, s + glyphDur));
    const outS = 0.85 + (totalGlyphs <= 1 ? 0 : (idx / (totalGlyphs - 1)) * 0.05);
    const pOut = evalToken('exit', subProgress(u, outS, Math.min(1, outS + 0.1)));
    return (1 - pIn) * -dropDist + pOut * (dropDist * 1.15);
  };

  // Unified letterpress stamp press right after the last glyph lands (0.40 -> 0.47),
  // strictly 0 throughout the [0.50, 0.84] hold window.
  const stampWindow = subProgress(t, 0.4, 0.47);
  const stampPressPx =
    stampWindow > 0 && stampWindow < 1
      ? Math.sin(stampWindow * Math.PI) * Math.round(4 * unit)
      : 0;

  const tagIn = evalToken('editorial', subProgress(t, 0.02, 0.18));
  const tagOut = evalToken('exit', subProgress(t, 0.85, 0.96));
  const tagY = (1 - tagIn) * 120 + tagOut * -120;

  const ruleIn = evalToken('snappy', subProgress(t, 0.05, 0.26));
  const accentFlash = evalToken('snappy', subProgress(t, 0.4, 0.49));
  const ruleOut = evalToken('exit', subProgress(t, 0.88, 1));
  const ruleScale = Math.max(0, ruleIn - ruleOut);

  const subIn = evalToken('editorial', subProgress(t, 0.41, 0.49));
  const subOut = evalToken('exit', subProgress(t, 0.86, 0.98));
  const subY = (1 - subIn) * 122 + subOut * 122;

  const fontSize = isPortrait ? Math.round(112 * unit) : Math.round(136 * unit);
  let runningIdx = 0;

  return (
    <MotionStage
      palette={props.palette}
      transparent={props.transparent}
      breathZoom={0.018}
      dustCount={props.transparent ? 0 : 12}
      seed={13}
    >
      <AudioCueTrack cues={m013Meta.sfxCues} muted={props.muted} />

      {/* Ultra-subtle watermark only if explicitly configured */}
      {!props.transparent && props.watermark.trim().length > 0 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              fontFamily: FONT_STACKS.sans,
              fontSize: Math.round((isPortrait ? 180 : 240) * unit),
              fontWeight: FONT_WEIGHTS.display,
              letterSpacing: '0.14em',
              color: alpha(palette.accent, palette.dark ? 0.035 : 0.025),
              whiteSpace: 'nowrap',
            }}
          >
            {props.watermark}
          </div>
        </div>
      )}

      {/* Centered letterpress composition */}
      <div
        style={{
          position: 'absolute',
          left: contentRect.x,
          top: contentRect.y,
          width: contentRect.width,
          height: contentRect.height,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          textAlign: 'center',
        }}
      >
        {/* Kicker tag */}
        {props.tag.trim().length > 0 && (
          <div
            style={{
              overflow: 'hidden',
              marginBottom: Math.round(28 * unit),
              paddingTop: 2,
              paddingBottom: 4,
            }}
          >
            <div
              style={{
                fontFamily: FONT_STACKS.sans,
                fontSize: Math.round(22 * unit),
                fontWeight: FONT_WEIGHTS.label,
                letterSpacing: '0.24em',
                color: palette.accentSecondary,
                transform:
                  Math.abs(tagY) < 0.02 ? undefined : `translateY(${tagY.toFixed(2)}%)`,
              }}
            >
              {props.tag}
            </div>
          </div>
        )}

        {/* Glyph rows with unified letterpress stamp press */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: Math.round(16 * unit),
            transform:
              stampPressPx === 0 ? undefined : `translateY(${stampPressPx.toFixed(2)}px)`,
          }}
        >
          {lines.map((line, li) => (
            <div
              key={li}
              style={{
                display: 'flex',
                justifyContent: 'center',
                flexWrap: 'nowrap',
                overflow: 'hidden',
                paddingTop: Math.round(14 * unit),
                paddingBottom: Math.round(14 * unit),
                paddingLeft: Math.round(8 * unit),
                paddingRight: Math.round(8 * unit),
              }}
            >
              {Array.from(line).map((ch, ci) => {
                const idx = runningIdx++;
                const y = glyphYAtFrame(idx, frame);
                const vy = velocityAt((ff) => glyphYAtFrame(idx, ff), frame);
                const atRest = Math.abs(y) < 0.04 && Math.abs(vy) < 0.04;
                const charBoxW = ch === ' ' ? Math.round(fontSize * 0.36) : undefined;

                return (
                  <span
                    key={`${li}-${ci}`}
                    style={{
                      position: 'relative',
                      display: 'inline-block',
                      width: charBoxW,
                      fontFamily: FONT_STACKS.sans,
                      fontSize,
                      fontWeight: FONT_WEIGHTS.display,
                      lineHeight: 1.06,
                      letterSpacing: '-0.02em',
                      color: li === lines.length - 1 ? palette.accent : palette.ink,
                    }}
                  >
                    {/* Invisible natural-width slot so SpeedBlur's absolute layer keeps exact kerning */}
                    <span style={{visibility: 'hidden'}}>{ch === ' ' ? '\u00A0' : ch}</span>
                    <SpeedBlur vx={0} vy={vy} amount={0.22} max={14}>
                      <span
                        style={{
                          position: 'absolute',
                          inset: 0,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          transform: atRest ? undefined : `translateY(${y.toFixed(2)}px)`,
                        }}
                      >
                        {ch === ' ' ? '\u00A0' : ch}
                      </span>
                    </SpeedBlur>
                  </span>
                );
              })}
            </div>
          ))}
        </div>

        {/* Letterpress anvil baseline rule */}
        <div
          style={{
            position: 'relative',
            width: Math.round(isPortrait ? contentRect.width * 0.74 : 560 * unit),
            height: 2,
            marginTop: Math.round(34 * unit),
            background: palette.hairline,
            transform:
              Math.abs(ruleScale - 1) < 0.0005
                ? undefined
                : `scaleX(${ruleScale.toFixed(4)})`,
            transformOrigin: 'center center',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: palette.accentSecondary,
              transform:
                Math.abs(accentFlash - 1) < 0.0005
                  ? undefined
                  : `scaleX(${accentFlash.toFixed(4)})`,
              transformOrigin: 'center center',
            }}
          />
        </div>

        {/* Closing subline */}
        {props.subline.trim().length > 0 && (
          <div
            style={{
              overflow: 'hidden',
              marginTop: Math.round(24 * unit),
              paddingTop: 2,
              paddingBottom: 6,
            }}
          >
            <div
              style={{
                fontFamily: FONT_STACKS.sans,
                fontSize: Math.round(25 * unit),
                fontWeight: FONT_WEIGHTS.body,
                color: palette.inkMuted,
                letterSpacing: '0.03em',
                transform:
                  Math.abs(subY) < 0.02 ? undefined : `translateY(${subY.toFixed(2)}%)`,
              }}
            >
              {props.subline}
            </div>
          </div>
        )}
      </div>

      {!props.transparent && (
        <Vignette strength={palette.dark ? 0.42 : 0.12} color={palette.shadow} inner={0.54} />
      )}
    </MotionStage>
  );
};
