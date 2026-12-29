import React from 'react';
import {useCurrentFrame} from 'remotion';
import {
  AudioCueTrack,
  MaskReveal,
  MotionStage,
  SheenSweep,
  Vignette,
  alpha,
  clamp01,
  evalToken,
  framesToT,
  mix,
  softShadow,
  subProgress,
  useMotionStage,
} from '../../../primitives';
import {FONT_STACKS, FONT_WEIGHTS, TIMING} from '../../../tokens';
import {m083Meta, type M083Props} from './meta';

const CHANNELS = [
  {label: '自然搜索与口碑', share: 86, delta: '+24%'},
  {label: '企业年度订阅', share: 74, delta: '+38%'},
  {label: '老客续费留存', share: 93, delta: '+12%'},
];

// Smooth cubic revenue curve inside 420x96 sparkline viewport (aspect-matched -> true circle dot)
const SPARK_LINE = 'M 6 82 C 68 78, 112 58, 168 54 C 228 50, 272 30, 332 22 C 368 17, 392 12, 412 9';
const SPARK_AREA = `${SPARK_LINE} L 412 94 L 6 94 Z`;
const SPARK_LEN = 440;

/**
 * M083 · Mac Window Lift-In — v2
 *   - Real SaaS revenue/growth workspace UI (replaces self-congratulatory "QA 94 分" meta text
 *     and tilted orange sticker pill)
 *   - 3D lift -> TRUE 2D FLATTEN: as soon as rotateX settles (<0.02deg at t>=0.42), perspective
 *     and 3D transforms are completely stripped so Chromium renders vector subpixel crisp type
 *   - 5-frame hierarchical stagger (window -> metric & sparkline -> channel rows -> cursor click)
 *   - 1.53s pixel-locked hold (t in [0.51, 0.85]), then clean aperture mask retract exit
 */
export const M083Shot: React.FC<M083Props> = (props) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames, isPortrait, unit, contentRect, palette} =
    useMotionStage(props.palette);

  const denom = Math.max(1, durationInFrames - 1);
  const t = clamp01(frame / denom);
  const cardGapT = framesToT(TIMING.staggerFrames30.card, durationInFrames, fps);

  // Window 3D lift finishes completely by t=0.40
  const liftP = evalToken('settle', subProgress(t, 0.03, 0.4));
  const yOffset = (1 - liftP) * 58 * unit;
  const winScale = mix(0.93, 1.0, liftP);
  const rotX = mix(8.5, 0, clamp01(subProgress(t, 0.03, 0.36) * 1.15));
  const elev = mix(8, 36, clamp01(liftP));

  // CRITICAL JITTER/BLUR FIX: strip 3D perspective & transform once seated so text is native 2D
  const isSeated2D =
    t >= 0.42 &&
    t <= 0.85 &&
    Math.abs(rotX) < 0.02 &&
    Math.abs(yOffset) < 0.05 &&
    Math.abs(winScale - 1) < 0.0003;

  const headerIn = evalToken('editorial', subProgress(t, 0.02, 0.24));
  const kpiIn = evalToken('editorial', subProgress(t, 0.16, 0.45));
  const chartIn = evalToken('snappy', subProgress(t, 0.2, 0.47));
  const sheenP = subProgress(t, 0.28, 0.49);

  // Vector pointer glides in and clicks the "实时同步" pill at t=0.43, settling by t=0.49
  const cursorGlide = evalToken('editorial', subProgress(t, 0.3, 0.43));
  const clickDipT = subProgress(t, 0.42, 0.48);
  const clickScale =
    clickDipT > 0 && clickDipT < 1 ? 1 - Math.sin(clickDipT * Math.PI) * 0.08 : 1;
  const syncActive = evalToken('snappy', subProgress(t, 0.43, 0.49));

  // Aperture retract exit (0.86 -> 1.00)
  const exitP = subProgress(t, 0.86, 1);

  const winWidth = isPortrait
    ? contentRect.width
    : Math.min(contentRect.width, Math.round(1380 * unit));
  const winHeight = isPortrait
    ? Math.min(Math.round(contentRect.height * 0.76), Math.round(980 * unit))
    : Math.round(700 * unit);

  const kpiVal = (128.4 * kpiIn).toFixed(1);

  const windowNode = (
    <div
      style={{
        position: 'relative',
        width: winWidth,
        height: winHeight,
        perspective: isSeated2D ? undefined : '1800px',
        perspectiveOrigin: '50% 45%',
      }}
    >
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          borderRadius: Math.round(22 * unit),
          overflow: 'hidden',
          background: palette.surface,
          border: `1.5px solid ${palette.hairline}`,
          boxShadow: `inset 0 1px 0 ${alpha('#FFFFFF', palette.dark ? 0.1 : 0.9)}, ${softShadow(elev, palette.shadow, palette.dark ? 1.9 : 1.08)}`,
          transform: isSeated2D
            ? undefined
            : `translate3d(0, ${yOffset.toFixed(2)}px, 0) scale(${winScale.toFixed(4)}) rotateX(${rotX.toFixed(2)}deg)`,
          transformOrigin: '50% 68%',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* macOS window titlebar with interactive live-sync pill */}
        <div
          style={{
            height: Math.round(56 * unit),
            background: palette.surfaceElevated,
            borderBottom: `1px solid ${palette.hairline}`,
            display: 'flex',
            alignItems: 'center',
            padding: `0 ${Math.round(24 * unit)}px`,
            gap: Math.round(9 * unit),
            flexShrink: 0,
          }}
        >
          {['#FF5F57', '#FEBC2E', '#28C840'].map((c) => (
            <div
              key={c}
              style={{
                width: Math.round(12 * unit),
                height: Math.round(12 * unit),
                borderRadius: 999,
                background: c,
              }}
            />
          ))}

          <div
            style={{
              marginLeft: 'auto',
              marginRight: 'auto',
              padding: `${Math.round(5 * unit)}px ${Math.round(20 * unit)}px`,
              borderRadius: Math.round(8 * unit),
              background: palette.surface,
              border: `1px solid ${palette.hairline}`,
              fontFamily: FONT_STACKS.sans,
              fontSize: Math.round(15 * unit),
              fontWeight: FONT_WEIGHTS.label,
              color: palette.inkMuted,
            }}
          >
            {props.windowTitle}
          </div>

          {/* Status button clicked by the pointer */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: Math.round(8 * unit),
              padding: `${Math.round(6 * unit)}px ${Math.round(16 * unit)}px`,
              borderRadius: 999,
              background: alpha(palette.accent, 0.08 + syncActive * 0.1),
              border: `1px solid ${alpha(palette.accent, 0.22 + syncActive * 0.35)}`,
              fontFamily: FONT_STACKS.sans,
              fontSize: Math.round(15 * unit),
              fontWeight: FONT_WEIGHTS.label,
              color: palette.accent,
              transform:
                clickScale === 1 ? undefined : `scale(${clickScale.toFixed(4)})`,
            }}
          >
            <span
              style={{
                width: Math.round(8 * unit),
                height: Math.round(8 * unit),
                borderRadius: 999,
                background: syncActive > 0.5 ? palette.accent : palette.inkSubtle,
              }}
            />
            <span>{props.statusBadge}</span>
          </div>
        </div>

        {/* Workspace body: Left growth hero + sparkline, Right channel attribution cards */}
        <div
          style={{
            flex: 1,
            display: 'grid',
            gridTemplateColumns: isPortrait ? '1fr' : '1.06fr 0.94fr',
            padding: Math.round((isPortrait ? 32 : 44) * unit),
            gap: Math.round((isPortrait ? 26 : 44) * unit),
            alignItems: 'center',
          }}
        >
          {/* Left column */}
          <div style={{display: 'flex', flexDirection: 'column', gap: Math.round(14 * unit)}}>
            <div
              style={{
                fontFamily: FONT_STACKS.sans,
                fontSize: Math.round((isPortrait ? 40 : 46) * unit),
                fontWeight: FONT_WEIGHTS.display,
                lineHeight: 1.15,
                letterSpacing: '-0.025em',
                color: palette.ink,
              }}
            >
              {props.headline}
            </div>
            <div
              style={{
                fontFamily: FONT_STACKS.sans,
                fontSize: Math.round(21 * unit),
                fontWeight: FONT_WEIGHTS.body,
                lineHeight: 1.5,
                color: palette.inkMuted,
              }}
            >
              {props.subtitle}
            </div>

            {/* Hero metric + trend sparkline card */}
            <div
              style={{
                marginTop: Math.round(10 * unit),
                padding: `${Math.round(22 * unit)}px ${Math.round(26 * unit)}px`,
                borderRadius: Math.round(16 * unit),
                background: palette.surfaceElevated,
                border: `1px solid ${palette.hairline}`,
                display: 'flex',
                flexDirection: 'column',
                gap: Math.round(14 * unit),
              }}
            >
              <div style={{display: 'flex', alignItems: 'baseline', justifyContent: 'space-between'}}>
                <div style={{display: 'flex', alignItems: 'baseline', gap: Math.round(10 * unit)}}>
                  <span
                    style={{
                      fontFamily: FONT_STACKS.sans,
                      fontSize: Math.round((isPortrait ? 62 : 70) * unit),
                      fontWeight: FONT_WEIGHTS.display,
                      letterSpacing: '-0.035em',
                      color: palette.accent,
                      fontVariantNumeric: 'tabular-nums',
                      lineHeight: 1,
                    }}
                  >
                    +{kpiVal}%
                  </span>
                  <span
                    style={{
                      fontFamily: FONT_STACKS.sans,
                      fontSize: Math.round(18 * unit),
                      fontWeight: FONT_WEIGHTS.label,
                      color: palette.inkSubtle,
                    }}
                  >
                    季度净增长
                  </span>
                </div>
                <span
                  style={{
                    fontFamily: FONT_STACKS.mono,
                    fontSize: Math.round(15 * unit),
                    color: palette.accentSecondary,
                    fontWeight: FONT_WEIGHTS.label,
                  }}
                >
                  Q1 → Q4
                </span>
              </div>

              {/* Drawn vector sparkline */}
              <svg
                width="100%"
                height={Math.round(88 * unit)}
                viewBox="0 0 420 96"
                style={{overflow: 'visible'}}
              >
                <defs>
                  <linearGradient id="m083-area" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={palette.accent} stopOpacity="0.22" />
                    <stop offset="100%" stopColor={palette.accent} stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d={SPARK_AREA} fill="url(#m083-area)" opacity={chartIn.toFixed(3)} />
                <path
                  d={SPARK_LINE}
                  fill="none"
                  stroke={palette.accent}
                  strokeWidth={2.8}
                  strokeLinecap="round"
                  strokeDasharray={SPARK_LEN}
                  strokeDashoffset={((1 - chartIn) * SPARK_LEN).toFixed(2)}
                />
                {chartIn > 0.92 && (
                  <circle
                    cx={412}
                    cy={9}
                    r={5}
                    fill={palette.surface}
                    stroke={palette.accent}
                    strokeWidth={2.8}
                  />
                )}
              </svg>
            </div>
          </div>

          {/* Right column: 3 staggered attribution rows (5-frame card stagger) */}
          <div style={{display: 'flex', flexDirection: 'column', gap: Math.round(18 * unit)}}>
            {CHANNELS.map((item, idx) => {
              const s = 0.18 + idx * cardGapT;
              const rowP = evalToken('editorial', subProgress(t, s, Math.min(0.48, s + 0.22)));
              const barP = evalToken('snappy', subProgress(t, s + 0.03, Math.min(0.49, s + 0.25)));
              const rowShift = (1 - rowP) * 24 * unit;
              const pct = item.share * barP;

              return (
                <div
                  key={item.label}
                  style={{
                    padding: `${Math.round(20 * unit)}px ${Math.round(24 * unit)}px`,
                    borderRadius: Math.round(16 * unit),
                    background: palette.surfaceElevated,
                    border: `1px solid ${palette.hairline}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: Math.round(12 * unit),
                    transform:
                      Math.abs(rowShift) < 0.04
                        ? undefined
                        : `translateY(${rowShift.toFixed(2)}px)`,
                    opacity: rowP >= 0.999 ? 1 : clamp01(rowP * 1.3),
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontFamily: FONT_STACKS.sans,
                      fontSize: Math.round(20 * unit),
                      fontWeight: FONT_WEIGHTS.title,
                      color: palette.ink,
                    }}
                  >
                    <span>{item.label}</span>
                    <span
                      style={{
                        fontFamily: FONT_STACKS.mono,
                        fontSize: Math.round(18 * unit),
                        fontWeight: FONT_WEIGHTS.title,
                        color: idx === 1 ? palette.accentSecondary : palette.accent,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {item.delta}
                    </span>
                  </div>
                  <div
                    style={{
                      width: '100%',
                      height: Math.round(9 * unit),
                      borderRadius: 999,
                      background: alpha(palette.ink, 0.07),
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${pct.toFixed(1)}%`,
                        height: '100%',
                        borderRadius: 999,
                        background: idx === 1 ? palette.accentSecondary : palette.accent,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Single specular glass sheen sweep during lift, strictly gone during hold */}
        <SheenSweep progress={sheenP} opacity={0.22} color="#FFFFFF" />

        {/* Crisp macOS-style vector cursor gliding to click the live-sync button */}
        {t >= 0.28 && (
          <svg
            width={Math.round(28 * unit)}
            height={Math.round(28 * unit)}
            viewBox="0 0 28 28"
            style={{
              position: 'absolute',
              right: Math.round(mix(160, 44, cursorGlide) * unit),
              top: Math.round(mix(180, 32, cursorGlide) * unit),
              pointerEvents: 'none',
              filter: `drop-shadow(0 4px 8px ${alpha(palette.shadow, 0.28)})`,
              transform:
                clickScale === 1 ? undefined : `scale(${clickScale.toFixed(4)})`,
            }}
          >
            <path
              d="M5 3L22 14.2L14.2 15.8L10.4 23L5 3Z"
              fill={palette.ink}
              stroke="#FFFFFF"
              strokeWidth={1.8}
              strokeLinejoin="round"
            />
          </svg>
        )}
      </div>
    </div>
  );

  return (
    <MotionStage
      palette={props.palette}
      breathZoom={0.018}
      dustCount={isPortrait ? 8 : 12}
      seed={83}
    >
      <AudioCueTrack cues={m083Meta.sfxCues} muted={props.muted} />

      <div
        style={{
          position: 'absolute',
          left: contentRect.x,
          top: contentRect.y,
          width: contentRect.width,
          height: contentRect.height,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: Math.round(24 * unit),
        }}
      >
        {/* Clean product eyebrow */}
        {props.appLabel.trim().length > 0 && exitP === 0 && (
          <div style={{overflow: 'hidden', paddingTop: 2, paddingBottom: 4}}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: Math.round(10 * unit),
                fontFamily: FONT_STACKS.sans,
                fontSize: Math.round(19 * unit),
                fontWeight: FONT_WEIGHTS.label,
                letterSpacing: '0.18em',
                color: palette.accent,
                transform:
                  Math.abs(1 - headerIn) < 0.0005
                    ? undefined
                    : `translateY(${((1 - headerIn) * 120).toFixed(2)}%)`,
              }}
            >
              <span
                style={{
                  width: Math.round(8 * unit),
                  height: Math.round(8 * unit),
                  borderRadius: 999,
                  background: palette.accentSecondary,
                }}
              />
              <span>{props.appLabel}</span>
            </div>
          </div>
        )}

        {/* Aperture shutter wraps the window ONLY during exit so hold stays untouched 2D */}
        {exitP > 0 ? (
          <MaskReveal mode="aperture" progress={1 - exitP} tokenId="snappy">
            {windowNode}
          </MaskReveal>
        ) : (
          windowNode
        )}
      </div>

      <Vignette strength={palette.dark ? 0.4 : 0.12} color={palette.shadow} inner={0.54} />
    </MotionStage>
  );
};
