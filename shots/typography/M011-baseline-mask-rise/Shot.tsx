import React from 'react';
import {useCurrentFrame} from 'remotion';
import {
  AudioCueTrack,
  MarkerStroke,
  MotionStage,
  Vignette,
  alpha,
  clamp01,
  evalToken,
  framesToT,
  subProgress,
  useMotionStage,
} from '../../../primitives';
import {FONT_STACKS, FONT_WEIGHTS, TIMING} from '../../../tokens';
import {m011Meta, type M011Props} from './meta';

/**
 * M011 · Baseline Mask Rise — v2
 *   - True variable CJK weight (760) via bundled Noto Sans SC (zero faux-bold)
 *   - 3-stage line motion: masked rise with subtle ~2% settle spring, then 1.3s pixel-locked hold
 *   - Procedural tapered dry-brush MarkerStroke under the focal line (ported from MarkerUnderlineTitle)
 *   - Directional masked retract exit (each line slips back into its baseline clip — no flat fade)
 *   - Zero debug strings on screen
 */
export const M011Shot: React.FC<M011Props> = (props) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames, isPortrait, unit, contentRect, palette} =
    useMotionStage(props.palette);

  const t = clamp01(frame / Math.max(1, durationInFrames - 1));
  const lineGapT = framesToT(TIMING.staggerFrames30.line, durationInFrames, fps);

  // Entrance all finishes strictly by t <= 0.49; exit starts strictly at t >= 0.84.
  // Between 0.50 and 0.83 (~1.32s), every foreground value is mathematically constant.
  const ruleIn = evalToken('snappy', subProgress(t, 0.02, 0.2));
  const eyebrowIn = evalToken('editorial', subProgress(t, 0.04, 0.24));
  const markerIn = evalToken('snappy', subProgress(t, 0.33, 0.47));
  const dividerIn = evalToken('snappy', subProgress(t, 0.32, 0.48));
  const captionIn = evalToken('editorial', subProgress(t, 0.36, 0.49));

  const ruleOut = evalToken('exit', subProgress(t, 0.85, 0.98));
  const eyebrowOut = evalToken('exit', subProgress(t, 0.84, 0.96));
  const captionOut = evalToken('exit', subProgress(t, 0.86, 0.98));

  const ruleScale = Math.max(0, ruleIn - ruleOut);
  const eyebrowY = (1 - eyebrowIn) * 118 + eyebrowOut * -118;
  const captionY = (1 - captionIn) * 122 + captionOut * 122;
  const dividerScale = Math.max(0, dividerIn - ruleOut);
  const markerProgress = clamp01(markerIn - ruleOut * 1.15);

  const headlineSize = isPortrait ? Math.round(78 * unit) : Math.round(96 * unit);
  const lineGap = Math.round(headlineSize * 0.22);
  const maxWidth = isPortrait ? contentRect.width : Math.round(contentRect.width * 0.84);

  return (
    <MotionStage
      palette={props.palette}
      transparent={props.transparent}
      breathZoom={0.02}
      dustCount={props.transparent ? 0 : isPortrait ? 10 : 14}
      seed={11}
    >
      <AudioCueTrack cues={m011Meta.sfxCues} muted={props.muted} />

      {/* Optional quiet edition tag only when caller explicitly supplies one */}
      {!props.transparent && props.footerTag.trim().length > 0 && (
        <div
          style={{
            position: 'absolute',
            right: contentRect.x,
            top: contentRect.y,
            overflow: 'hidden',
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              fontFamily: FONT_STACKS.sans,
              fontSize: Math.round(18 * unit),
              fontWeight: FONT_WEIGHTS.label,
              letterSpacing: '0.14em',
              color: palette.inkSubtle,
              transform: `translateY(${eyebrowY.toFixed(2)}%)`,
            }}
          >
            {props.footerTag}
          </div>
        </div>
      )}

      {/* Main editorial typographic block anchored inside platform safe zone */}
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
        <div style={{maxWidth, width: '100%'}}>
          {/* Eyebrow + accent rule */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: Math.round(18 * unit),
              marginBottom: Math.round(32 * unit),
            }}
          >
            <div
              style={{
                width: Math.round(52 * unit),
                height: Math.max(2, Math.round(3 * unit)),
                background: palette.accentSecondary,
                borderRadius: 999,
                transform:
                  Math.abs(ruleScale - 1) < 0.0005
                    ? undefined
                    : `scaleX(${ruleScale.toFixed(4)})`,
                transformOrigin: ruleOut > 0 ? 'right center' : 'left center',
              }}
            />
            <div style={{overflow: 'hidden', paddingTop: 2, paddingBottom: 4}}>
              <div
                style={{
                  fontFamily: FONT_STACKS.sans,
                  fontSize: Math.round(22 * unit),
                  fontWeight: FONT_WEIGHTS.label,
                  letterSpacing: '0.16em',
                  color: palette.accent,
                  transform:
                    Math.abs(eyebrowY) < 0.02
                      ? undefined
                      : `translateY(${eyebrowY.toFixed(2)}%)`,
                }}
              >
                {props.eyebrow}
              </div>
            </div>
          </div>

          {/* Multi-line headline: staggered baseline mask rise -> pixel-locked hold -> masked retract */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: lineGap,
            }}
          >
            {props.lines.map((line, idx) => {
              const inStart = 0.09 + idx * lineGapT;
              const inEnd = Math.min(0.47, inStart + 0.27);
              const pIn = evalToken('settle', subProgress(t, inStart, inEnd));

              const outStart = 0.84 + idx * (lineGapT * 0.75);
              const outEnd = Math.min(1, outStart + 0.13);
              const pOut = evalToken('exit', subProgress(t, outStart, outEnd));

              const yPct = (1 - pIn) * 116 + pOut * 118;
              const atRest = Math.abs(yPct) < 0.02;
              const isHighlight = idx === props.highlightLineIndex;

              // Approximate visual width of focal line for organic marker brush stroke
              const charUnits = Array.from(line).reduce(
                (sum, ch) => sum + (ch.charCodeAt(0) > 255 ? 1.0 : 0.56),
                0,
              );
              const strokeW = Math.min(
                contentRect.width,
                Math.round(charUnits * headlineSize * 0.98 + 18 * unit),
              );
              const strokeThick = Math.round(headlineSize * 0.34);

              return (
                <div
                  key={idx}
                  style={{
                    position: 'relative',
                    display: 'inline-block',
                    alignSelf: 'flex-start',
                    overflow: 'hidden',
                    paddingTop: Math.round(10 * unit),
                    paddingBottom: Math.round(14 * unit),
                    paddingRight: Math.round(12 * unit),
                  }}
                >
                  {isHighlight && (
                    <MarkerStroke
                      width={strokeW}
                      thickness={strokeThick}
                      progress={markerProgress}
                      color={alpha(palette.accentSecondary, palette.dark ? 0.42 : 0.28)}
                      opacity={1}
                      seed={77}
                      slant={Math.round(3 * unit)}
                      roughness={1.6}
                      style={{
                        position: 'absolute',
                        left: -Math.round(4 * unit),
                        bottom: Math.round(6 * unit),
                      }}
                    />
                  )}
                  <div
                    style={{
                      position: 'relative',
                      fontFamily: FONT_STACKS.sans,
                      fontSize: headlineSize,
                      fontWeight: FONT_WEIGHTS.display,
                      lineHeight: 1.12,
                      letterSpacing: '-0.025em',
                      color: isHighlight ? palette.accent : palette.ink,
                      transform: atRest ? undefined : `translateY(${yPct.toFixed(2)}%)`,
                      whiteSpace: isPortrait ? 'normal' : 'nowrap',
                    }}
                  >
                    {line}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Hairline rule */}
          <div
            style={{
              marginTop: Math.round(44 * unit),
              width: isPortrait ? Math.round(contentRect.width * 0.78) : Math.round(520 * unit),
              height: 1.5,
              background: palette.hairline,
              transform:
                Math.abs(dividerScale - 1) < 0.0005
                  ? undefined
                  : `scaleX(${dividerScale.toFixed(4)})`,
              transformOrigin: ruleOut > 0 ? 'right center' : 'left center',
            }}
          />

          {/* Quiet closing note */}
          {props.caption.trim().length > 0 && (
            <div
              style={{
                overflow: 'hidden',
                marginTop: Math.round(22 * unit),
                paddingTop: 2,
                paddingBottom: 6,
              }}
            >
              <div
                style={{
                  fontFamily: FONT_STACKS.sans,
                  fontSize: Math.round(26 * unit),
                  fontWeight: FONT_WEIGHTS.body,
                  color: palette.inkMuted,
                  letterSpacing: '0.02em',
                  transform:
                    Math.abs(captionY) < 0.02
                      ? undefined
                      : `translateY(${captionY.toFixed(2)}%)`,
                }}
              >
                {props.caption}
              </div>
            </div>
          )}
        </div>
      </div>

      {!props.transparent && (
        <Vignette strength={palette.dark ? 0.42 : 0.12} color={palette.shadow} inner={0.54} />
      )}
    </MotionStage>
  );
};
