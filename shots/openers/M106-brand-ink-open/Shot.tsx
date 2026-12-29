import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {
  AudioCueTrack,
  BrandApertureMark,
  BrandLogoSlot,
  MotionStage,
  ProducedByPlaque,
  alpha,
  cubicBezier,
  fitDisplayFontSize,
  recommendPalette,
  smootherstep,
  subProgress,
  toF30,
  useMotionStage,
  useStageFrame,
} from '../../../primitives';
import {FONT_STACKS, FONT_WEIGHTS, PALETTES, useBrandKit, type PaletteName} from '../../../tokens';
import {m106Meta, type M106Props} from './meta';

// Letterpress stamp curve: decisive press into warm cotton paper
const PRESS_EASE = cubicBezier(0.2, 0.7, 0.25, 1);
const DRAW_EASE = cubicBezier(0.3, 0, 0.2, 1);

const CornerRegMark: React.FC<{
  x: number;
  y: number;
  color: string;
  opacity: number;
}> = ({x, y, color, opacity}) => (
  <svg
    width={22}
    height={22}
    viewBox="0 0 22 22"
    style={{position: 'absolute', left: x - 11, top: y - 11, opacity, pointerEvents: 'none'}}
  >
    <line x1={11} y1={0} x2={11} y2={22} stroke={color} strokeWidth={1} />
    <line x1={0} y1={11} x2={22} y2={11} stroke={color} strokeWidth={1} />
    <circle cx={11} cy={11} r={4.5} fill="none" stroke={color} strokeWidth={0.9} />
  </svg>
);

export const M106Shot: React.FC<Partial<M106Props>> = (rawProps) => {
  const kit = useBrandKit();
  const props = {...m106Meta.defaultProps, ...rawProps};
  const activeAccent = rawProps.palette ? undefined : kit.accentOverride;
  const paletteName = recommendPalette({
    explicitPalette: props.palette as PaletteName,
  }).paletteName;
  const {width, height, fps, durationInFrames, isPortrait, contentRect, palette: p} =
    useMotionStage(paletteName);

  const frame = useCurrentFrame();
  const stageFrame = useStageFrame();
  const isQaFrozen = frame > 0 && stageFrame === 0;
  // Canonical 30fps float frame -> buttery 60fps letterpress motion at exact tempo
  const f30 = toF30(frame, fps);
  const bgF30 = toF30(isQaFrozen ? Math.round(durationInFrames * 0.56) : frame, fps);

  const accentHex = props.showLogoEmblem
    ? (kit.accentOverride ?? p.accent)
    : (activeAccent ?? p.accent);
  const reservePalette = PALETTES['starbucks-reserve'];
  const headerAccent = props.showLogoEmblem
    ? (reservePalette?.accentSecondary ?? p.accentSecondary)
    : accentHex;

  // ── 1. Corner registration marks (f30: 0–14) ──
  const regOpacity = 0.24 * smootherstep(subProgress(f30, 0, 14));

  // ── 2. Optical crosshair OR Reserve Star-R emblem seal ──
  const vDraw = (1 - DRAW_EASE(subProgress(f30, 2, 10))) * 100;
  const hDraw = (1 - DRAW_EASE(subProgress(f30, 7, 15))) * 100;
  const ringDraw = (1 - DRAW_EASE(subProgress(f30, 10, 17))) * 100;
  const crossFade = props.showLogoEmblem
    ? smootherstep(subProgress(f30, 2, 14))
    : 1 - smootherstep(subProgress(f30, 19, 27));

  // ── 3. Serif wordmark auto-fitted against extreme copy lengths ──
  const chars = Array.from(props.wordmark);
  const wordSize = fitDisplayFontSize({
    text: props.wordmark,
    maxWidth: contentRect.width * (isPortrait ? 0.92 : 0.86),
    baseSize: isPortrait ? 116 : 148,
    minSize: 52,
    trackingEm: props.wordmark.length > 12 ? 0.04 : -0.025,
    latinUpperEm: 0.72,
  });

  // ── 4. Expanding 1px ink divider with center diamond (f30: 38–46) ──
  const ruleT = DRAW_EASE(subProgress(f30, 38, 46));

  // ── 5. Mono uppercase kicker typewriter (f30: 41–57) + hide orphan cursor before char 1! ──
  const kickStart = 41;
  const kickEnd = 57;
  const kickRatio = subProgress(f30, kickStart, kickEnd);
  const kickChars = Math.floor(kickRatio * props.tagline.length + 0.001);
  const cursorOpacity = (() => {
    if (kickChars <= 0) return 0;
    if (f30 <= kickEnd) return 0.88;
    if (f30 <= 60) {
      return interpolate(f30, [kickEnd, 60], [0.88, 0], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
    }
    return 0;
  })();
  const taglineFontSize = fitDisplayFontSize({
    text: props.tagline,
    maxWidth: contentRect.width * (isPortrait ? 0.9 : 0.76),
    baseSize: isPortrait ? 18 : 21,
    minSize: 13,
    trackingEm: isPortrait ? 0.16 : 0.24,
  });

  // ── 6. Bottom colophon / "由 OpenMotion-Cards 出品" seal (f30: 48–60) ──
  const colophonT = smootherstep(subProgress(f30, 48, 60));

  const paperDrift = 0.04 + 0.015 * Math.sin(bgF30 * 0.03);
  const marginX = isPortrait ? contentRect.x + 12 : contentRect.x + 20;
  const marginRight = isPortrait
    ? contentRect.x + contentRect.width - 12
    : width - contentRect.x - 20;
  const marginTop = isPortrait ? contentRect.y + 12 : contentRect.y + 16;
  const marginBottom = isPortrait
    ? contentRect.y + contentRect.height - 12
    : height - contentRect.y - 16;

  // Compact stagger so even 17-char "STARBUCKS RESERVE" finishes before f30=50
  const charStagger = chars.length > 12 ? 0.95 : 1.6;
  const showProducedBy = props.producedByText.trim().length > 0;

  return (
    <MotionStage
      palette={paletteName}
      breathZoom={0.008}
      dustCount={4}
      seed={106}
      grain={0.024 * (kit.grainScale ?? 1)}
    >
      <AudioCueTrack cues={m106Meta.sfxCues} muted={props.muted} />

      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 80% 72% at 50% 44%, ${alpha('#FFFFFF', 0.58)} 0%, ${p.bg[1]} 58%, ${p.bg[2]} 100%)`,
        }}
      >
        {/* Warm cotton paper ambient wash tied to bgF30 */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: `radial-gradient(ellipse 52% 42% at 50% 46%, ${alpha(accentHex, paperDrift)} 0%, transparent 72%)`,
            pointerEvents: 'none',
          }}
        />

        {/* Delicate archival inner frame border */}
        <div
          style={{
            position: 'absolute',
            left: marginX,
            top: marginTop,
            width: marginRight - marginX,
            height: marginBottom - marginTop,
            border: `1px solid ${alpha(p.ink, 0.09 * (regOpacity / 0.24))}`,
            pointerEvents: 'none',
          }}
        />

        <CornerRegMark x={marginX} y={marginTop} color={p.ink} opacity={regOpacity} />
        <CornerRegMark x={marginRight} y={marginTop} color={p.ink} opacity={regOpacity} />
        <CornerRegMark x={marginX} y={marginBottom} color={p.ink} opacity={regOpacity} />
        <CornerRegMark x={marginRight} y={marginBottom} color={p.ink} opacity={regOpacity} />

        {/* Quiet archival header micro-type (zero engineering resolution readouts!) */}
        <div
          style={{
            position: 'absolute',
            left: marginX + 26,
            right: width - marginRight + 26,
            top: marginTop + 18,
            display: 'flex',
            justifyContent: 'space-between',
            fontFamily: FONT_STACKS.mono,
            fontSize: isPortrait ? 14 : 15,
            letterSpacing: '0.22em',
            color: alpha(p.inkMuted, regOpacity * 3.0),
            pointerEvents: 'none',
          }}
        >
          <span>{props.showLogoEmblem ? 'SINGLE-ORIGIN RESERVE' : 'FINE PRESS'}</span>
          <span>{props.showLogoEmblem ? 'EST. 1971 · SEATTLE' : 'EDITION 06'}</span>
        </div>

        {/* Center Fine-Press Composition */}
        <div
          style={{
            position: 'absolute',
            left: isPortrait ? contentRect.x : 0,
            width: isPortrait ? contentRect.width : width,
            top: 0,
            bottom: isPortrait ? height - (contentRect.y + contentRect.height) : 0,
            paddingTop: isPortrait ? contentRect.y : 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            boxSizing: 'border-box',
          }}
        >
          {/* Logo Seal OR Optical Crosshair */}
          <div
            style={{
              position: 'relative',
              height: props.showLogoEmblem ? (isPortrait ? 84 : 96) : isPortrait ? 58 : 72,
              marginBottom: isPortrait ? 24 : 30,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {props.showLogoEmblem ? (
              <div
                style={{
                  opacity: crossFade,
                  transform:
                    crossFade >= 0.999
                      ? undefined
                      : `scale(${(0.92 + 0.08 * crossFade).toFixed(4)})`,
                }}
              >
                <BrandLogoSlot
                  size={isPortrait ? 78 : 90}
                  color={headerAccent}
                  accentColor={accentHex}
                />
              </div>
            ) : (
              crossFade > 0.01 && (
                <svg
                  width={isPortrait ? 58 : 72}
                  height={isPortrait ? 58 : 72}
                  viewBox="0 0 72 72"
                  style={{display: 'block', opacity: crossFade}}
                >
                  <line
                    x1={36}
                    y1={4}
                    x2={36}
                    y2={68}
                    stroke={accentHex}
                    strokeWidth={1.6}
                    strokeLinecap="round"
                    pathLength={100}
                    strokeDasharray={100}
                    strokeDashoffset={vDraw}
                  />
                  <line
                    x1={4}
                    y1={36}
                    x2={68}
                    y2={36}
                    stroke={accentHex}
                    strokeWidth={1.6}
                    strokeLinecap="round"
                    pathLength={100}
                    strokeDasharray={100}
                    strokeDashoffset={hDraw}
                  />
                  <circle
                    cx={36}
                    cy={36}
                    r={14}
                    fill="none"
                    stroke={accentHex}
                    strokeWidth={1.2}
                    pathLength={100}
                    strokeDasharray={100}
                    strokeDashoffset={ringDraw}
                  />
                </svg>
              )
            )}
          </div>

          {/* Serif Wordmark — glyph-by-glyph letterpress stamp with local Newsreader optical serif */}
          <div
            style={{
              fontFamily: FONT_STACKS.serif,
              fontSize: wordSize,
              fontWeight: chars.length > 12 ? 500 : 600,
              color: props.showLogoEmblem ? reservePalette.bg[1] : p.ink,
              letterSpacing: chars.length > 12 ? '0.04em' : '-0.025em',
              lineHeight: 1.0,
              display: 'inline-flex',
              alignItems: 'flex-end',
              whiteSpace: 'pre',
            }}
          >
            {chars.map((ch, i) => {
              const delay = 16 + i * charStagger;
              const rawT = subProgress(f30, delay, delay + 10);
              const t = PRESS_EASE(rawT);
              const settled = rawT >= 1;
              const glintCenter = delay + 9;
              const glint = settled
                ? 0
                : interpolate(f30, [glintCenter - 3, glintCenter, glintCenter + 3], [0, 0.85, 0], {
                    extrapolateLeft: 'clamp',
                    extrapolateRight: 'clamp',
                  });

              return (
                <span
                  key={`${i}-${ch}`}
                  style={{
                    position: 'relative',
                    display: 'inline-block',
                    opacity: t,
                    transform: settled ? undefined : `scale(${(1.42 - 0.42 * t).toFixed(4)})`,
                    transformOrigin: 'center bottom',
                    filter: settled ? undefined : `blur(${((1 - t) * 4.5).toFixed(2)}px)`,
                  }}
                >
                  {ch}
                  {glint > 0.01 && (
                    <span
                      style={{
                        position: 'absolute',
                        left: '50%',
                        bottom: -7,
                        transform: 'translateX(-50%)',
                        width: `${Math.round(glint * 100)}%`,
                        height: 2,
                        background: accentHex,
                        opacity: glint,
                        borderRadius: 1,
                      }}
                    />
                  )}
                </span>
              );
            })}
          </div>

          {/* 1px expanding ink divider with diamond anchor */}
          <div
            style={{
              marginTop: isPortrait ? 34 : 38,
              width: isPortrait ? Math.min(contentRect.width * 0.78, 520) : 640,
              height: 12,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              position: 'relative',
            }}
          >
            <div
              style={{
                width: `${(ruleT * 100).toFixed(2)}%`,
                height: 1,
                background: alpha(p.ink, 0.24),
              }}
            />
            {ruleT > 0.1 && (
              <div
                style={{
                  position: 'absolute',
                  width: 6,
                  height: 6,
                  background: accentHex,
                  transform: 'rotate(45deg)',
                  opacity: smootherstep(subProgress(ruleT, 0.1, 0.55)),
                }}
              />
            )}
          </div>

          {/* Mono uppercase kicker typewriter + block cursor */}
          <div
            style={{
              marginTop: isPortrait ? 26 : 30,
              minHeight: isPortrait ? 34 : 32,
              padding: isPortrait ? '0 20px' : 0,
              fontFamily: FONT_STACKS.mono,
              fontSize: taglineFontSize,
              fontWeight: FONT_WEIGHTS.label,
              letterSpacing: isPortrait ? '0.16em' : '0.24em',
              color: p.inkMuted,
              textAlign: 'center',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <span style={{whiteSpace: isPortrait ? 'normal' : 'pre'}}>
              {props.tagline.slice(0, kickChars)}
            </span>
            {cursorOpacity > 0.01 && (
              <span
                style={{
                  display: 'inline-block',
                  width: isPortrait ? 10 : 12,
                  height: isPortrait ? 18 : 21,
                  marginLeft: 5,
                  background: accentHex,
                  opacity: cursorOpacity,
                }}
              />
            )}
          </div>

          {/* Understated press colophon OR bilingual "由 OpenMotion-Cards 出品" plaque */}
          <div
            style={{
              marginTop: isPortrait ? 78 : 78,
              display: 'flex',
              alignItems: 'center',
              gap: 16,
              opacity: colophonT,
              transform:
                colophonT >= 0.999
                  ? undefined
                  : `translateY(${((1 - colophonT) * 10).toFixed(2)}px)`,
            }}
          >
            {showProducedBy ? (
              <>
                <span
                  style={{
                    fontFamily: FONT_STACKS.mono,
                    fontSize: 13,
                    letterSpacing: '0.2em',
                    color: p.inkSubtle,
                  }}
                >
                  {props.editionLabel}
                </span>
                <span style={{width: 1, height: 15, background: alpha(p.ink, 0.22)}} />
                <ProducedByPlaque
                  text={props.producedByText}
                  color={alpha(p.ink, 0.72)}
                  accentColor={accentHex}
                  fontSize={isPortrait ? 17 : 16}
                  markSize={18}
                  letterSpacing="0.06em"
                />
              </>
            ) : (
              <>
                <BrandApertureMark size={20} ringColor={p.ink} coreColor={accentHex} />
                <span
                  style={{
                    fontFamily: FONT_STACKS.sans,
                    fontSize: isPortrait ? 19 : 18,
                    fontWeight: FONT_WEIGHTS.label,
                    letterSpacing: '0.04em',
                    color: p.ink,
                  }}
                >
                  {props.brandName}
                </span>
                <span style={{width: 1, height: 14, background: alpha(p.ink, 0.2)}} />
                <span
                  style={{
                    fontFamily: FONT_STACKS.mono,
                    fontSize: isPortrait ? 14 : 15,
                    letterSpacing: '0.18em',
                    color: p.inkSubtle,
                  }}
                >
                  {props.editionLabel}
                </span>
              </>
            )}
          </div>
        </div>
      </AbsoluteFill>
    </MotionStage>
  );
};
