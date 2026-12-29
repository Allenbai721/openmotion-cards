import React from 'react';
import {useCurrentFrame} from 'remotion';
import {
  AudioCueTrack,
  MotionStage,
  SpeedBlur,
  Vignette,
  alpha,
  clamp01,
  dampedShake,
  evalToken,
  framesToT,
  smootherstep,
  softShadow,
  subProgress,
  useMotionStage,
  velocityAt,
} from '../../../primitives';
import {FONT_STACKS, FONT_WEIGHTS, PALETTES, TIMING} from '../../../tokens';
import {m002Meta, type M002Props} from './meta';

// 5-tap Gaussian optical shutter weights across a 195-deg shutter window ([-0.27, +0.27] frames)
const SHUTTER_TAPS: ReadonlyArray<{dt: number; weight: number}> = [
  {dt: -0.26, weight: 0.14},
  {dt: -0.13, weight: 0.22},
  {dt: 0, weight: 0.28},
  {dt: 0.13, weight: 0.22},
  {dt: 0.26, weight: 0.14},
];

/**
 * M002 · Whip Pan Blur — v2
 *   - In-page 5-tap optical shutter convolution + gentle sub-tap feathering during peak whip
 *     (eliminates horizontal banding & anime speed lines without spawning 8 extra font iframes)
 *   - Editorial daylight (left-aligned editorial spread) -> Obsidian spotlight (centered hero)
 *     for unmistakable tonal & layout contrast across the cut
 *   - Settle-first-then-read: Scene B headline rises from baseline mask right as the pan brakes
 *   - 1.2s pixel-locked hold (t in [0.52, 0.85]), then directional whip-out handoff to next shot
 */
export const M002Shot: React.FC<M002Props> = (props) => {
  const frame = useCurrentFrame();
  const {width, fps, durationInFrames, isPortrait, unit, contentRect} =
    useMotionStage('editorial-sage');

  const sage = PALETTES['editorial-sage'];
  const obsidian = PALETTES['obsidian-studio'];

  const denom = Math.max(1, durationInFrames - 1);
  const t = clamp01(frame / denom);
  const lineGapT = framesToT(TIMING.staggerFrames30.line, durationInFrames, fps);
  const pullAmt = Math.round(width * 0.036);

  const trackXAt = (ff: number): number => {
    const u = clamp01(ff / denom);
    if (u >= 0.52 && u <= 0.85) return -width;
    const pullIn = smootherstep(subProgress(u, 0.2, 0.28));
    const whipP = evalToken('whip', subProgress(u, 0.28, 0.47));
    const exitWhip = evalToken('exit', subProgress(u, 0.86, 1));
    const brakeT = subProgress(u, 0.45, 0.51);
    const brakeShake = brakeT > 0 && brakeT < 1 ? dampedShake(brakeT, 5 * unit, 202).x : 0;
    return (
      pullIn * pullAmt -
      whipP * (width + pullAmt) +
      brakeShake -
      exitWhip * Math.round(width * 0.92)
    );
  };

  const inHold = t >= 0.52 && t <= 0.85;
  const vx = inHold ? 0 : velocityAt(trackXAt, frame);
  const multiTapActive = !inHold && Math.abs(vx) > width * 0.035;

  const aLines = props.fromTitle.split('\n');
  const bLines = props.toTitle.split('\n');
  const bKickerP = evalToken('editorial', subProgress(t, 0.36, 0.49));
  const bSubP = evalToken('editorial', subProgress(t, 0.41, 0.51));

  const titleSize = isPortrait ? Math.round(86 * unit) : Math.round(104 * unit);

  const renderDualTrack = (tx: number) => (
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: width * 2,
        height: '100%',
        display: 'flex',
        transform: `translate3d(${tx.toFixed(2)}px, 0, 0)`,
      }}
    >
      {/* Scene A · Warm Daylight Editorial (Left-aligned spread) */}
      <div style={{position: 'relative', width, height: '100%', overflow: 'hidden'}}>
        <MotionStage palette="editorial-sage" breathZoom={0.014} dustCount={8} seed={2}>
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
              alignItems: 'flex-start',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: Math.round(14 * unit),
                marginBottom: Math.round(28 * unit),
              }}
            >
              <span
                style={{
                  width: Math.round(36 * unit),
                  height: Math.max(2, Math.round(3 * unit)),
                  borderRadius: 999,
                  background: sage.accentSecondary,
                }}
              />
              <span
                style={{
                  fontFamily: FONT_STACKS.sans,
                  fontSize: Math.round(21 * unit),
                  fontWeight: FONT_WEIGHTS.label,
                  letterSpacing: '0.18em',
                  color: sage.accent,
                }}
              >
                {props.fromKicker}
              </span>
            </div>

            <div style={{display: 'flex', flexDirection: 'column', gap: Math.round(12 * unit)}}>
              {aLines.map((line, idx) => {
                const p = evalToken('editorial', subProgress(t, idx * 0.04, 0.16 + idx * 0.04));
                return (
                  <div
                    key={idx}
                    style={{
                      overflow: 'hidden',
                      paddingTop: Math.round(6 * unit),
                      paddingBottom: Math.round(10 * unit),
                    }}
                  >
                    <div
                      style={{
                        fontFamily: FONT_STACKS.sans,
                        fontSize: titleSize,
                        fontWeight: FONT_WEIGHTS.display,
                        lineHeight: 1.1,
                        letterSpacing: '-0.025em',
                        color: sage.ink,
                        transform:
                          Math.abs(1 - p) < 0.0005
                            ? undefined
                            : `translateY(${((1 - p) * 112).toFixed(2)}%)`,
                      }}
                    >
                      {line}
                    </div>
                  </div>
                );
              })}
            </div>

            <div
              style={{
                marginTop: Math.round(30 * unit),
                fontFamily: FONT_STACKS.sans,
                fontSize: Math.round(26 * unit),
                fontWeight: FONT_WEIGHTS.body,
                color: sage.inkMuted,
                letterSpacing: '0.02em',
              }}
            >
              {props.fromSub}
            </div>
          </div>
          <Vignette strength={0.12} color={sage.shadow} inner={0.54} />
        </MotionStage>
      </div>

      {/* Scene B · Deep Obsidian Studio (Centered dramatic spotlight) */}
      <div style={{position: 'relative', width, height: '100%', overflow: 'hidden'}}>
        <MotionStage palette="obsidian-studio" breathZoom={0.018} dustCount={14} seed={22}>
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
            <div style={{overflow: 'hidden', marginBottom: Math.round(28 * unit), paddingBottom: 4}}>
              <div
                style={{
                  padding: `${Math.round(8 * unit)}px ${Math.round(22 * unit)}px`,
                  borderRadius: 999,
                  background: alpha(obsidian.accent, 0.16),
                  border: `1px solid ${alpha(obsidian.accent, 0.42)}`,
                  fontFamily: FONT_STACKS.sans,
                  fontSize: Math.round(20 * unit),
                  fontWeight: FONT_WEIGHTS.label,
                  letterSpacing: '0.18em',
                  color: obsidian.accent,
                  transform:
                    Math.abs(1 - bKickerP) < 0.0005
                      ? undefined
                      : `translateY(${((1 - bKickerP) * 116).toFixed(2)}%)`,
                }}
              >
                {props.toKicker}
              </div>
            </div>

            <div style={{display: 'flex', flexDirection: 'column', gap: Math.round(12 * unit)}}>
              {bLines.map((line, idx) => {
                const s = 0.37 + idx * (lineGapT * 0.8);
                const p = evalToken('settle', subProgress(t, s, Math.min(0.51, s + 0.12)));
                const yPct = (1 - p) * 115;
                return (
                  <div
                    key={idx}
                    style={{
                      overflow: 'hidden',
                      paddingTop: Math.round(8 * unit),
                      paddingBottom: Math.round(12 * unit),
                    }}
                  >
                    <div
                      style={{
                        fontFamily: FONT_STACKS.sans,
                        fontSize: titleSize,
                        fontWeight: FONT_WEIGHTS.display,
                        lineHeight: 1.1,
                        letterSpacing: '-0.025em',
                        color: obsidian.ink,
                        transform:
                          Math.abs(yPct) < 0.02 ? undefined : `translateY(${yPct.toFixed(2)}%)`,
                      }}
                    >
                      {line}
                    </div>
                  </div>
                );
              })}
            </div>

            <div
              style={{
                overflow: 'hidden',
                marginTop: Math.round(34 * unit),
                paddingTop: 4,
                paddingBottom: 8,
              }}
            >
              <div
                style={{
                  padding: `${Math.round(14 * unit)}px ${Math.round(28 * unit)}px`,
                  borderRadius: Math.round(14 * unit),
                  background: alpha(obsidian.surfaceElevated, 0.88),
                  border: `1px solid ${obsidian.hairline}`,
                  boxShadow: softShadow(20, obsidian.shadow, 1.6),
                  fontFamily: FONT_STACKS.sans,
                  fontSize: Math.round(24 * unit),
                  fontWeight: FONT_WEIGHTS.body,
                  color: obsidian.inkMuted,
                  letterSpacing: '0.02em',
                  transform:
                    Math.abs(1 - bSubP) < 0.0005
                      ? undefined
                      : `translateY(${((1 - bSubP) * 120).toFixed(2)}%)`,
                }}
              >
                {props.toSub}
              </div>
            </div>
          </div>
          <Vignette strength={0.44} color={obsidian.shadow} inner={0.48} />
        </MotionStage>
      </div>
    </div>
  );

  return (
    <div style={{position: 'absolute', inset: 0, overflow: 'hidden', background: obsidian.bg[2]}}>
      <AudioCueTrack cues={m002Meta.sfxCues} muted={props.muted} />

      {/* Gentle sub-tap feather (max 10px instead of 38px) bridges the 5 optical shutter taps smoothly */}
      <SpeedBlur vx={vx} vy={0} amount={0.075} max={10}>
        {multiTapActive ? (
          <div style={{position: 'absolute', inset: 0}}>
            {SHUTTER_TAPS.map((tap, idx) => (
              <div
                key={idx}
                style={{
                  position: 'absolute',
                  inset: 0,
                  opacity: idx === 0 ? 1 : tap.weight / (1 - 0.14 * idx * 0.4),
                  mixBlendMode: 'normal',
                }}
              >
                {renderDualTrack(trackXAt(frame + tap.dt))}
              </div>
            ))}
          </div>
        ) : (
          renderDualTrack(trackXAt(frame))
        )}
      </SpeedBlur>
    </div>
  );
};
