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
  framesToT,
  integrateVelocity,
  mix,
  softShadow,
  subProgress,
  useMotionStage,
  velocityAt,
} from '../../../primitives';
import {FONT_STACKS, FONT_WEIGHTS, TIMING} from '../../../tokens';
import {m009Meta, type M009Props} from './meta';

// C1-continuous velocity-integrated brake curve ported from video-shotcraft WhipBrakeReal.tsx:
// 3-unit smoothstep launch -> exponential brake decay exp(-6.2 * u / 60).
// Covers ~74% distance in the first 22% of the travel window with ZERO slope discontinuity.
const BRAKE_CURVE = integrateVelocity((u) => {
  const launch = Math.min(1, u / 3);
  const s = launch * launch * (3 - 2 * launch);
  return Math.exp((-6.2 * u) / 60) * s;
}, 60);

function formatRollingMetric(target: string, p: number): string {
  if (p >= 0.9995) return target;
  const match = /^([^\d+-]*)([+-]?)(\d+(?:\.\d+)?)(.*)$/.exec(target.trim());
  if (!match) return target;
  const [, prefix, sign, numStr, suffix] = match;
  const targetVal = parseFloat(numStr);
  const decimals = numStr.includes('.') ? numStr.split('.')[1].length : 0;
  const current = (targetVal * clamp01(p)).toFixed(decimals);
  return `${prefix}${sign}${current}${suffix}`;
}

/**
 * M009 · Speed Ramp Freeze-Hold — v2
 *   - Velocity-integrated brake curve (WhipBrakeReal): zero C1 slope jump -> zero "hiccup" frame
 *   - Inertial lean (-2.4deg during rush -> +0.5deg brake counter-rock -> 0.00deg flat lock)
 *   - Live rolling tabular-nums counter that locks cleanly at t=0.47
 *   - Removed debug TIME/DISTANCE telemetry bar & HIGH VELOCITY / FREEZE-HOLD debug pills
 *   - 1.36s pixel-locked hold (t in [0.50, 0.84]), then directional leftward acceleration exit
 */
export const M009Shot: React.FC<M009Props> = (props) => {
  const frame = useCurrentFrame();
  const {width, fps, durationInFrames, isPortrait, unit, contentRect, palette} =
    useMotionStage(props.palette);

  const denom = Math.max(1, durationInFrames - 1);
  const t = clamp01(frame / denom);
  const lineGapT = framesToT(TIMING.staggerFrames30.line, durationInFrames, fps);

  const startOffset = Math.round(isPortrait ? width * 0.95 : width * 0.78);
  const exitOffset = -Math.round(isPortrait ? width * 1.02 : width * 0.86);

  const posXAtFrame = (ff: number): number => {
    const u = clamp01(ff / denom);
    const inU = subProgress(u, 0.02, 0.46) * 60;
    const inP = BRAKE_CURVE(inU);
    const outP = evalToken('exit', subProgress(u, 0.86, 1));
    // Slight 1.2% inertial overshoot around brake moment (0.20..0.44) that settles to 0 by 0.46
    const rockWindow = subProgress(u, 0.22, 0.46);
    const overshootPx =
      rockWindow > 0 && rockWindow < 1
        ? -Math.sin(rockWindow * Math.PI) * Math.exp(-2.4 * rockWindow) * 14 * unit
        : 0;
    return mix(startOffset, 0, inP) + overshootPx + outP * exitOffset;
  };

  const inHold = t >= 0.5 && t <= 0.84;
  const rawX = posXAtFrame(frame);
  const x = inHold ? 0 : rawX;
  const vx = inHold ? 0 : velocityAt(posXAtFrame, frame);

  // Subtle inertial shear/lean proportional to horizontal speed, strictly 0 at rest
  const speedNorm = clamp01(Math.abs(vx) / Math.max(1, width * 0.065));
  const leanDeg = inHold ? 0 : (vx < 0 ? -1 : 1) * speedNorm * 2.2;

  const countP = evalToken('editorial', subProgress(t, 0.08, 0.47));
  const borderGlow = evalToken('snappy', subProgress(t, 0.22, 0.47));
  const headlineLines = props.headline.split('\n');
  const subP = evalToken('editorial', subProgress(t, 0.3, 0.48));

  const cardW = isPortrait
    ? contentRect.width
    : Math.min(contentRect.width, Math.round(1220 * unit));

  const cardAtRest = inHold || (Math.abs(x) < 0.04 && Math.abs(leanDeg) < 0.01);

  return (
    <MotionStage palette={props.palette} breathZoom={0.016} dustCount={14} seed={9}>
      <AudioCueTrack cues={m009Meta.sfxCues} muted={props.muted} />

      <SpeedBlur vx={vx} vy={0} amount={0.28} max={34}>
        <div
          style={{
            position: 'absolute',
            left: contentRect.x,
            top: contentRect.y,
            width: contentRect.width,
            height: contentRect.height,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transform: cardAtRest
              ? undefined
              : `translate3d(${x.toFixed(2)}px, 0, 0) skewX(${leanDeg.toFixed(3)}deg)`,
          }}
        >
          <div
            style={{
              position: 'relative',
              width: cardW,
              borderRadius: Math.round(26 * unit),
              background: palette.dark
                ? `linear-gradient(165deg, ${palette.surfaceElevated} 0%, ${palette.surface} 100%)`
                : palette.surface,
              border: `1.5px solid ${alpha(palette.accentSecondary, 0.28 + borderGlow * 0.32)}`,
              boxShadow:
                `inset 0 1px 0 ${alpha('#FFFFFF', palette.dark ? 0.1 : 0.85)}, ` +
                softShadow(36, palette.shadow, palette.dark ? 2.1 : 1.15),
              padding: Math.round((isPortrait ? 48 : 62) * unit),
              display: 'grid',
              gridTemplateColumns: isPortrait ? '1fr' : '0.82fr 1.18fr',
              gap: Math.round((isPortrait ? 30 : 52) * unit),
              alignItems: 'center',
            }}
          >
            {/* Left focal KPI metric */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: isPortrait ? 'center' : 'flex-start',
                textAlign: isPortrait ? 'center' : 'left',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: Math.round(10 * unit),
                  fontFamily: FONT_STACKS.sans,
                  fontSize: Math.round(20 * unit),
                  fontWeight: FONT_WEIGHTS.label,
                  letterSpacing: '0.16em',
                  color: palette.accentSecondary,
                }}
              >
                <span
                  style={{
                    width: Math.round(8 * unit),
                    height: Math.round(8 * unit),
                    borderRadius: 999,
                    background: palette.accent,
                  }}
                />
                <span>{props.kicker}</span>
              </div>

              <div
                style={{
                  fontFamily: FONT_STACKS.sans,
                  fontSize: Math.round((isPortrait ? 132 : 152) * unit),
                  fontWeight: FONT_WEIGHTS.display,
                  lineHeight: 1.02,
                  letterSpacing: '-0.04em',
                  color: palette.accent,
                  fontVariantNumeric: 'tabular-nums',
                  marginTop: Math.round(14 * unit),
                }}
              >
                {formatRollingMetric(props.metric, countP)}
              </div>
            </div>

            {/* Right editorial takeaway */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: isPortrait ? 'center' : 'flex-start',
                textAlign: isPortrait ? 'center' : 'left',
                borderLeft: isPortrait ? 'none' : `1px solid ${palette.hairline}`,
                borderTop: isPortrait ? `1px solid ${palette.hairline}` : 'none',
                paddingLeft: isPortrait ? 0 : Math.round(50 * unit),
                paddingTop: isPortrait ? Math.round(30 * unit) : 0,
              }}
            >
              <div style={{display: 'flex', flexDirection: 'column', gap: Math.round(8 * unit)}}>
                {headlineLines.map((line, idx) => {
                  const s = 0.18 + idx * lineGapT;
                  const pLine = evalToken('settle', subProgress(t, s, Math.min(0.47, s + 0.22)));
                  const yPct = (1 - pLine) * 114;
                  return (
                    <div
                      key={idx}
                      style={{
                        overflow: 'hidden',
                        paddingTop: Math.round(4 * unit),
                        paddingBottom: Math.round(8 * unit),
                      }}
                    >
                      <div
                        style={{
                          fontFamily: FONT_STACKS.sans,
                          fontSize: Math.round((isPortrait ? 56 : 64) * unit),
                          fontWeight: FONT_WEIGHTS.display,
                          lineHeight: 1.14,
                          letterSpacing: '-0.025em',
                          color: palette.ink,
                          transform:
                            Math.abs(yPct) < 0.02
                              ? undefined
                              : `translateY(${yPct.toFixed(2)}%)`,
                        }}
                      >
                        {line}
                      </div>
                    </div>
                  );
                })}
              </div>

              {props.subline.trim().length > 0 && (
                <div
                  style={{
                    overflow: 'hidden',
                    marginTop: Math.round(22 * unit),
                    paddingTop: 2,
                    paddingBottom: 4,
                  }}
                >
                  <div
                    style={{
                      fontFamily: FONT_STACKS.sans,
                      fontSize: Math.round(23 * unit),
                      fontWeight: FONT_WEIGHTS.body,
                      color: palette.inkMuted,
                      lineHeight: 1.5,
                      transform:
                        Math.abs(1 - subP) < 0.0005
                          ? undefined
                          : `translateY(${((1 - subP) * 118).toFixed(2)}%)`,
                    }}
                  >
                    {props.subline}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </SpeedBlur>

      <Vignette strength={palette.dark ? 0.44 : 0.14} color={palette.shadow} inner={0.5} />
    </MotionStage>
  );
};
