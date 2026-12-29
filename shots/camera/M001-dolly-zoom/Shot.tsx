import React from 'react';
import {useCurrentFrame} from 'remotion';
import {
  AudioCueTrack,
  MaskReveal,
  MotionStage,
  Vignette,
  alpha,
  clamp01,
  computeDollyZoom,
  evalToken,
  framesToT,
  mix,
  softShadow,
  subProgress,
  useMotionStage,
  useStageFrame,
} from '../../../primitives';
import {FONT_STACKS, FONT_WEIGHTS, TIMING} from '../../../tokens';
import {m001Meta, type M001Props} from './meta';

/**
 * M001 · Dolly Zoom (Vertigo) — v2
 *   - True 1-point perspective architectural tunnel (vanishing-point radial beams + exponential
 *     depth portals + rack-focus pull from soft defocus to crisp lock at t=0.49)
 *   - Foreground monolith strictly locked at 1.000x scale across the entire hold (zero text crawl,
 *     zero live SUBJECT/BG debug telemetry numbers)
 *   - Split-axis shutter exit instead of fade-out
 */
export const M001Shot: React.FC<M001Props> = (props) => {
  const frame = useCurrentFrame();
  const stageFrame = useStageFrame();
  const {width, height, fps, durationInFrames, isPortrait, unit, contentRect, palette} =
    useMotionStage(props.palette);

  const denom = Math.max(1, durationInFrames - 1);
  const t = clamp01(frame / denom);
  const bgT = clamp01(stageFrame / denom);
  const lineGapT = framesToT(TIMING.staggerFrames30.line, durationInFrames, fps);

  // Vertigo optical warp finishes by 0.49, then gently breathes ONLY on the background layer
  // (using stageFrame so qa:jitter can freeze background cleanly while verifying foreground lock).
  const zoomMain = evalToken('cinema', subProgress(t, 0.05, 0.49));
  const bgPostDrift = subProgress(bgT, 0.5, 0.85) * 0.04;
  const optic = computeDollyZoom(zoomMain + bgPostDrift, isPortrait ? 1.55 : 1.95, 0);

  // Background rack-focus pull: softly defocused during violent FOV stretch, snaps crisp at lock
  const defocusPx = (1 - evalToken('cinema', subProgress(t, 0.16, 0.49))) * 3.2 * unit;
  const focusPulse = subProgress(t, 0.46, 0.5);

  const cardIn = evalToken('editorial', subProgress(t, 0.02, 0.24));
  const kickerIn = evalToken('editorial', subProgress(t, 0.08, 0.28));
  const subIn = evalToken('editorial', subProgress(t, 0.32, 0.48));
  const exitP = evalToken('exit', subProgress(t, 0.86, 1));

  const cx = width / 2;
  const cy = height / 2;
  const maxR = Math.hypot(width, height) * 0.72;
  const headlineLines = props.headline.split('\n');

  const cardW = isPortrait ? Math.round(contentRect.width * 0.94) : Math.round(920 * unit);
  const cardPadY = Math.round((isPortrait ? 54 : 60) * unit);
  const cardPadX = Math.round((isPortrait ? 42 : 64) * unit);

  // 12 radial perspective beams converging to the central vanishing point
  const beamAngles = [18, 42, 72, 108, 138, 162, 198, 222, 252, 288, 318, 342];
  const portals = 8;

  // MaskReveal split-axis runs in reverse during exit (1 -> 0)
  const revealGate = exitP > 0 ? 1 - exitP : cardIn;

  return (
    <MotionStage palette={props.palette} breathZoom={0.014} gridOpacity={0} dustCount={16} seed={1}>
      <AudioCueTrack cues={m001Meta.sfxCues} muted={props.muted} />

      {/* Layer 2: True 1-point perspective architectural corridor with rack-focus pull */}
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          filter: defocusPx > 0.08 ? `blur(${defocusPx.toFixed(2)}px)` : undefined,
          opacity: 1 - exitP * 0.75,
        }}
      >
        <defs>
          <radialGradient id="m001-abyss" cx="50%" cy="50%" r="58%">
            <stop offset="0%" stopColor={palette.bg[2]} stopOpacity="0.96" />
            <stop offset="48%" stopColor={palette.accent} stopOpacity={palette.dark ? '0.13' : '0.07'} />
            <stop offset="100%" stopColor={palette.bg[0]} stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect x={0} y={0} width={width} height={height} fill="url(#m001-abyss)" />

        {/* Converging perspective ceiling/floor/wall beams */}
        {beamAngles.map((deg, idx) => {
          const rad = (deg * Math.PI) / 180;
          const innerR = mix(110, 42, zoomMain) * unit;
          const x1 = cx + Math.cos(rad) * innerR;
          const y1 = cy + Math.sin(rad) * innerR;
          const x2 = cx + Math.cos(rad) * maxR;
          const y2 = cy + Math.sin(rad) * maxR;
          return (
            <line
              key={deg}
              x1={x1.toFixed(1)}
              y1={y1.toFixed(1)}
              x2={x2.toFixed(1)}
              y2={y2.toFixed(1)}
              stroke={idx % 2 === 0 ? palette.accent : palette.accentSecondary}
              strokeOpacity={(0.11 + zoomMain * 0.12).toFixed(3)}
              strokeWidth={1.2}
            />
          );
        })}

        {/* Exponential perspective portals: near planes rush outward while deep planes recede */}
        {Array.from({length: portals}, (_, i) => {
          const norm = i / (portals - 1); // 0 = deepest near vanishing point, 1 = closest to camera
          const expDepth = Math.pow(0.16 + norm * 0.84, mix(1.05, 2.35, zoomMain));
          const spread = 1 + (optic.bgScale - 1) * (0.15 + norm * 0.95);
          const pw = width * 0.92 * expDepth * spread;
          const ph = height * 0.84 * expDepth * spread;
          const rx = Math.round(mix(8, 34, expDepth) * unit);
          const strokeOp = clamp01((1 - Math.abs(norm - 0.52) * 1.35) * (0.36 + zoomMain * 0.22));
          const isFocusPortal = i === 4;

          return (
            <rect
              key={i}
              x={(cx - pw / 2).toFixed(1)}
              y={(cy - ph / 2).toFixed(1)}
              width={pw.toFixed(1)}
              height={ph.toFixed(1)}
              rx={rx}
              fill="none"
              stroke={i % 2 === 0 ? palette.accent : palette.accentSecondary}
              strokeOpacity={
                isFocusPortal
                  ? Math.min(0.75, strokeOp + focusPulse * 0.22).toFixed(3)
                  : strokeOp.toFixed(3)
              }
              strokeWidth={isFocusPortal ? 1.8 : 1.15}
            />
          );
        })}

        {/* Horizon datum hairline */}
        <line
          x1={width * 0.06}
          y1={cy}
          x2={width * 0.94}
          y2={cy}
          stroke={palette.inkSubtle}
          strokeOpacity="0.2"
          strokeWidth={1}
        />
      </svg>

      {/* Layer 3: Foreground monolith — 100% locked scale throughout hold */}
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
        }}
      >
        <MaskReveal
          mode={exitP > 0 ? 'split-axis' : 'aperture'}
          progress={revealGate}
          tokenId={exitP > 0 ? 'snappy' : 'editorial'}
          accentLineColor={palette.accent}
          style={{borderRadius: Math.round(26 * unit)}}
        >
          <div
            style={{
              position: 'relative',
              width: cardW,
              borderRadius: Math.round(26 * unit),
              background: palette.dark
                ? `linear-gradient(180deg, ${alpha(palette.surfaceElevated, 0.96)} 0%, ${alpha(palette.surface, 0.97)} 100%)`
                : palette.surface,
              border: `1.5px solid ${alpha(palette.accent, 0.38)}`,
              boxShadow:
                `inset 0 1px 0 ${alpha('#FFFFFF', palette.dark ? 0.12 : 0.8)}, ` +
                softShadow(38, palette.shadow, palette.dark ? 2.2 : 1.1),
              padding: `${cardPadY}px ${cardPadX}px`,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
            }}
          >
            {/* Kicker */}
            <div style={{overflow: 'hidden', paddingTop: 2, paddingBottom: 4}}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: Math.round(12 * unit),
                  fontFamily: FONT_STACKS.sans,
                  fontSize: Math.round(20 * unit),
                  fontWeight: FONT_WEIGHTS.label,
                  letterSpacing: '0.22em',
                  color: palette.accent,
                  transform:
                    Math.abs(1 - kickerIn) < 0.0005
                      ? undefined
                      : `translateY(${((1 - kickerIn) * 120).toFixed(2)}%)`,
                }}
              >
                <span
                  style={{
                    width: Math.round(24 * unit),
                    height: 1.5,
                    background: palette.accent,
                  }}
                />
                <span>{props.kicker}</span>
                <span
                  style={{
                    width: Math.round(24 * unit),
                    height: 1.5,
                    background: palette.accent,
                  }}
                />
              </div>
            </div>

            {/* Staggered multi-line headline */}
            <div
              style={{
                marginTop: Math.round(26 * unit),
                display: 'flex',
                flexDirection: 'column',
                gap: Math.round(10 * unit),
              }}
            >
              {headlineLines.map((line, idx) => {
                const s = 0.13 + idx * lineGapT;
                const pLine = evalToken('settle', subProgress(t, s, Math.min(0.46, s + 0.25)));
                const yPct = (1 - pLine) * 116;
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
                        fontSize: Math.round((isPortrait ? 68 : 78) * unit),
                        fontWeight: FONT_WEIGHTS.display,
                        lineHeight: 1.12,
                        letterSpacing: '-0.025em',
                        color: palette.ink,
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

            {/* Subtle accent rule */}
            <div
              style={{
                marginTop: Math.round(28 * unit),
                width: Math.round(88 * unit),
                height: 2,
                borderRadius: 999,
                background: palette.accentSecondary,
                transform:
                  Math.abs(1 - subIn) < 0.0005 ? undefined : `scaleX(${subIn.toFixed(4)})`,
              }}
            />

            {/* Clean human-facing subline */}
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
                    fontSize: Math.round(24 * unit),
                    fontWeight: FONT_WEIGHTS.body,
                    color: palette.inkMuted,
                    lineHeight: 1.45,
                    letterSpacing: '0.02em',
                    transform:
                      Math.abs(1 - subIn) < 0.0005
                        ? undefined
                        : `translateY(${((1 - subIn) * 120).toFixed(2)}%)`,
                  }}
                >
                  {props.subline}
                </div>
              </div>
            )}
          </div>
        </MaskReveal>
      </div>

      {/* Tightening optical vignette reinforces peripheral pull without touching center type */}
      <Vignette strength={0.38 + zoomMain * 0.2} color={palette.shadow} inner={0.44} />
    </MotionStage>
  );
};
