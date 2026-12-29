import React, {useId} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {
  AudioCueTrack,
  BrandApertureMark,
  BrandLogoSlot,
  MotionStage,
  alpha,
  clamp01,
  cubicBezier,
  evalToken,
  fitDisplayFontSize,
  hash01,
  mix,
  recommendPalette,
  subProgress,
  useMotionStage,
  useStageFrame,
} from '../../../primitives';
import {FONT_STACKS, FONT_WEIGHTS, useBrandKit, type PaletteName} from '../../../tokens';
import {m101Meta, type M101Props} from './meta';

/**
 * Geometric lowercase monoline skeleton glyphs (64-unit viewBox: baseline y=59, x-height y=22, ascender y=5).
 * Full a-z, 0-9, '-' and space coverage. Multi-stroke letters place secondary strokes last so
 * pathLength normalization keeps every character starting and completing on the exact same frame.
 */
const GLYPHS: Record<string, {w: number; d: string}> = {
  a: {w: 46, d: 'M 41.5 40.5 A 18.5 18.5 0 0 0 4.5 40.5 A 18.5 18.5 0 0 0 41.5 40.5 M 41.5 22 L 41.5 59'},
  b: {w: 46, d: 'M 4.5 5 L 4.5 59 M 4.5 40.5 A 18.5 18.5 0 1 0 41.5 40.5 A 18.5 18.5 0 1 0 4.5 40.5'},
  c: {w: 42, d: 'M 37.2 28.6 A 18.5 18.5 0 1 0 37.2 52.4'},
  d: {w: 46, d: 'M 41.5 40.5 A 18.5 18.5 0 0 0 4.5 40.5 A 18.5 18.5 0 0 0 41.5 40.5 M 41.5 5 L 41.5 59'},
  e: {w: 46, d: 'M 4.5 40.5 L 41.5 40.5 A 18.5 18.5 0 1 0 37.2 52.4'},
  f: {w: 26, d: 'M 23 7 C 17 4, 11 6, 11 14 L 11 59 M 3 22 L 22 22'},
  g: {w: 46, d: 'M 41.5 40.5 A 18.5 18.5 0 0 0 4.5 40.5 A 18.5 18.5 0 0 0 41.5 40.5 M 41.5 22 L 41.5 57 C 41.5 70, 29 73, 19 73 C 12 73, 7 70, 5 66'},
  h: {w: 41, d: 'M 5 5 L 5 59 M 5 38 C 5 27, 12 22, 20.5 22 C 30 22, 36 27, 36 37 L 36 59'},
  i: {w: 14, d: 'M 7 22 L 7 59 M 7 9.5 L 7 10.5'},
  j: {w: 20, d: 'M 14 22 L 14 60 C 14 69, 9 73, 3 72 M 14 9.5 L 14 10.5'},
  k: {w: 40, d: 'M 5 5 L 5 59 M 35 22 L 7 41 M 15 35.5 L 36 59'},
  l: {w: 14, d: 'M 7 5 L 7 59'},
  m: {w: 62, d: 'M 5 22 L 5 59 M 5 37 C 5 26, 11 22, 18 22 C 26 22, 31 27, 31 36 L 31 59 M 31 37 C 31 26, 37 22, 44 22 C 52 22, 57 27, 57 36 L 57 59'},
  n: {w: 41, d: 'M 5 22 L 5 59 M 5 38 C 5 27, 12 22, 20.5 22 C 30 22, 36 27, 36 37 L 36 59'},
  o: {w: 46, d: 'M 23 22 A 18.5 18.5 0 0 0 23 59 A 18.5 18.5 0 0 0 23 22'},
  p: {w: 46, d: 'M 4.5 22 L 4.5 73 M 4.5 40.5 A 18.5 18.5 0 1 0 41.5 40.5 A 18.5 18.5 0 1 0 4.5 40.5'},
  q: {w: 46, d: 'M 41.5 40.5 A 18.5 18.5 0 0 0 4.5 40.5 A 18.5 18.5 0 0 0 41.5 40.5 M 41.5 22 L 41.5 73'},
  r: {w: 28, d: 'M 5 22 L 5 59 M 5 38 C 5 27, 13 22, 24 23'},
  s: {w: 39, d: 'M 32.6 27.5 C 26.4 21.3, 7.9 20.6, 6.2 28.9 C 4.6 36.4, 14.1 38.4, 19.7 39.8 C 25.8 41.2, 34.8 43.9, 33.1 51.5 C 31.4 59, 9.6 60.4, 4 52.8'},
  t: {w: 26, d: 'M 12 8 L 12 59 M 3 22 L 23 22'},
  u: {w: 41, d: 'M 5 22 L 5 44 C 5 54, 11 59, 20.5 59 C 30 59, 36 53, 36 43 L 36 22 M 36 44 L 36 59'},
  v: {w: 42, d: 'M 4 22 L 21 59 L 38 22'},
  w: {w: 58, d: 'M 4 22 L 16 59 L 29 29 L 42 59 L 54 22'},
  x: {w: 40, d: 'M 5 22 L 35 59 M 35 22 L 5 59'},
  y: {w: 42, d: 'M 4 22 L 21 58 M 38 22 L 15 69 C 12 73, 8 74, 5 72'},
  z: {w: 38, d: 'M 5 22 L 33 22 L 5 59 L 33 59'},
  '0': {w: 44, d: 'M 22 10 A 16 24.5 0 0 0 22 59 A 16 24.5 0 0 0 22 10'},
  '1': {w: 26, d: 'M 6 19 L 15 10 L 15 59 M 5 59 L 23 59'},
  '2': {w: 40, d: 'M 5 21 C 5 13, 12 9, 20 9 C 29 9, 35 14, 35 22 C 35 31, 24 40, 5 59 L 36 59'},
  '3': {w: 40, d: 'M 6 17 C 9 11, 16 9, 22 9 C 30 9, 35 14, 35 21 C 35 28, 29 33, 18 33 C 30 33, 36 39, 36 46 C 36 54, 29 59, 19 59 C 11 59, 6 55, 4 50'},
  '4': {w: 42, d: 'M 29 59 L 29 10 L 4 44 L 38 44'},
  '5': {w: 40, d: 'M 33 10 L 9 10 L 7 32 C 11 28, 17 27, 22 27 C 31 27, 36 34, 36 43 C 36 52, 29 59, 19 59 C 11 59, 6 55, 4 50'},
  '6': {w: 42, d: 'M 33 14 C 29 10, 24 9, 19 9 C 9 9, 5 20, 5 35 C 5 51, 12 59, 22 59 C 31 59, 37 52, 37 43 C 37 34, 31 28, 21 28 C 12 28, 6 33, 5 41'},
  '7': {w: 38, d: 'M 4 10 L 34 10 L 14 59'},
  '8': {w: 42, d: 'M 21 33 C 12 33, 7 28, 7 21 C 7 14, 13 9, 21 9 C 29 9, 35 14, 35 21 C 35 28, 30 33, 21 33 C 11 33, 5 39, 5 46 C 5 54, 12 59, 21 59 C 30 59, 37 54, 37 46 C 37 39, 31 33, 21 33'},
  '9': {w: 42, d: 'M 9 54 C 13 58, 18 59, 23 59 C 33 59, 37 48, 37 33 C 37 17, 30 9, 20 9 C 11 9, 5 16, 5 25 C 5 34, 11 40, 21 40 C 30 40, 36 35, 37 27'},
  '-': {w: 28, d: 'M 5 41 L 23 41'},
  ' ': {w: 22, d: ''},
};

const STROKE_EASE = cubicBezier(0.5, 0, 0.3, 1);

interface PeakFacet {
  /** Sunlit left-facing geological slope polygon */
  lit: string;
  /** Shadowed right-facing cool blue-hour slope polygon */
  shadow: string;
  /** Inner secondary crag facet for authentic sculpted alpine depth */
  subLit?: string;
  /** Sharp illuminated ridgeline stroke path */
  ridge: string;
}

/**
 * Hand-sculpted faceted alpine peaks (normalized 1920x1080 landscape coordinate space).
 * Zero sine-wave hills, zero lake reflection — pure Himalayan golden-hour alpenglow drama.
 */
const PEAKS_LANDSCAPE: PeakFacet[] = [
  // Left distant horn
  {
    lit: 'M -40 860 L 210 618 L 310 538 L 285 690 L 340 860 Z',
    shadow: 'M 310 538 L 430 622 L 590 740 L 660 860 L 340 860 L 285 690 Z',
    subLit: 'M 210 618 L 310 538 L 258 672 L 155 765 Z',
    ridge: 'M 210 618 L 310 538 L 430 622',
  },
  // Left-center shoulder ridge
  {
    lit: 'M 330 880 L 540 605 L 675 492 L 642 668 L 710 880 Z',
    shadow: 'M 675 492 L 800 610 L 920 715 L 980 880 L 710 880 L 642 668 Z',
    subLit: 'M 540 605 L 675 492 L 615 628 L 485 735 Z',
    ridge: 'M 540 605 L 675 492 L 800 610',
  },
  // Monumental central-right sovereign summit (hero alpenglow beacon)
  {
    lit: 'M 710 920 L 948 566 L 1078 408 L 1142 356 L 1098 548 L 1020 725 L 1105 920 Z',
    shadow: 'M 1142 356 L 1280 510 L 1465 690 L 1580 920 L 1105 920 L 1020 725 L 1098 548 Z',
    subLit: 'M 948 566 L 1078 408 L 1142 356 L 1070 534 L 988 640 Z',
    ridge: 'M 948 566 L 1078 408 L 1142 356 L 1280 510',
  },
  // Right flanking spire
  {
    lit: 'M 1365 900 L 1560 612 L 1668 504 L 1632 690 L 1690 900 Z',
    shadow: 'M 1668 504 L 1805 636 L 1980 785 L 1980 900 L 1690 900 L 1632 690 Z',
    subLit: 'M 1560 612 L 1668 504 L 1605 654 L 1495 758 Z',
    ridge: 'M 1560 612 L 1668 504 L 1805 636',
  },
];

/**
 * Dedicated soaring vertical glacial massif for 9:16 portrait frames (1080x1920 space).
 */
const PEAKS_PORTRAIT: PeakFacet[] = [
  // Left background horn
  {
    lit: 'M -40 1520 L 110 1235 L 240 1090 L 210 1320 L 290 1520 Z',
    shadow: 'M 240 1090 L 385 1255 L 540 1520 L 290 1520 L 210 1320 Z',
    subLit: 'M 110 1235 L 240 1090 L 180 1260 L 65 1390 Z',
    ridge: 'M 110 1235 L 240 1090 L 385 1255',
  },
  // Soaring central sovereign peak
  {
    lit: 'M 140 1620 L 365 1185 L 515 985 L 576 912 L 530 1160 L 455 1370 L 555 1620 Z',
    shadow: 'M 576 912 L 735 1110 L 940 1365 L 1120 1620 L 555 1620 L 455 1370 L 530 1160 Z',
    subLit: 'M 365 1185 L 515 985 L 576 912 L 502 1140 L 408 1285 Z',
    ridge: 'M 365 1185 L 515 985 L 576 912 L 735 1110',
  },
  // Right secondary pinnacle
  {
    lit: 'M 720 1580 L 855 1295 L 948 1175 L 920 1380 L 990 1580 Z',
    shadow: 'M 948 1175 L 1065 1320 L 1140 1445 L 1140 1580 L 990 1580 L 920 1380 Z',
    subLit: 'M 855 1295 L 948 1175 L 892 1330 L 800 1435 Z',
    ridge: 'M 855 1295 L 948 1175 L 1065 1320',
  },
];

const SkeletonWord: React.FC<{
  chars: string[];
  scale: number;
  track: number;
  strokeWidthPx: number;
  progress: number;
  strokeColor: string;
  glowColor: string;
  glowAmt: number;
}> = ({chars, scale, track, strokeWidthPx, progress, strokeColor, glowColor, glowAmt}) => {
  const glyphH = 64 * scale;
  const sw = strokeWidthPx / scale;
  const filterShadow =
    glowAmt > 0.015
      ? `drop-shadow(0 0 ${((5 + glowAmt * 10) / scale).toFixed(2)}px ${alpha(glowColor, 0.34 + glowAmt * 0.42)})`
      : undefined;

  return (
    <div style={{display: 'flex', alignItems: 'center', gap: track}}>
      {chars.map((ch, idx) => {
        const g = GLYPHS[ch] ?? GLYPHS[' '];
        const w = g.w * scale;
        if (!g.d) {
          return <div key={idx} style={{width: w, height: glyphH, flexShrink: 0}} />;
        }
        return (
          <svg
            key={idx}
            width={w}
            height={glyphH}
            viewBox={`0 0 ${g.w} 64`}
            style={{overflow: 'visible', display: 'block', flexShrink: 0}}
          >
            {progress > 0 && (
              <path
                d={g.d}
                fill="none"
                stroke={strokeColor}
                strokeWidth={sw}
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength={1}
                strokeDasharray={1}
                strokeDashoffset={progress >= 0.9999 ? 0 : 1 - progress}
                style={{filter: filterShadow}}
              />
            )}
          </svg>
        );
      })}
    </div>
  );
};

/**
 * M101 · Letterspace Materialize — Alpenglow Dawn Edition
 * Completely original high-altitude faceted alpine peaks igniting from pre-dawn blue hour
 * into molten golden alpenglow ("日照金山") right as every monoline glyph crystallizes on the
 * exact same frame. Zero water reflection, zero twilight-lake imitation, 100% English editorial.
 */
export const M101Shot: React.FC<M101Props> = (props) => {
  const kit = useBrandKit();
  const frame = useCurrentFrame();
  const stageFrame = useStageFrame();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');

  const route = recommendPalette({
    categoryDir: 'openers',
    copyText: `${props.brandWord} ${props.brandName} ${props.subline} alpenglow dawn`,
    preferredTier: 3,
    preferDark: true,
    explicitPalette: props.palette as PaletteName,
  });

  const {width, height, fps, durationInFrames, isPortrait, unit, contentRect, palette} =
    useMotionStage(route.paletteName);

  const denom = Math.max(1, durationInFrames - 1);
  const t = clamp01(frame / denom);
  // Lock ambient parallax & valley cloud drift cleanly during qa:jitter
  const isQaFrozen = frame > 0 && stageFrame === 0;
  const liveBgFrame = isQaFrozen ? Math.round(durationInFrames * 0.56) : frame;
  const bgT = clamp01(liveBgFrame / denom);
  const bgF30 = (liveBgFrame * 30) / Math.max(1, fps);

  const word = (props.brandWord || 'openmotion').toLowerCase().trim();
  const chars = Array.from(word).map((ch) => (GLYPHS[ch] ? ch : ' '));

  // Core motion grammar: strictly synchronized continuous write-on across ALL glyphs
  const drawRaw = subProgress(t, 0.1, 0.45);
  const drawP = drawRaw >= 1 ? 1 : STROKE_EASE(drawRaw);

  // Alpenglow sunlight ignites highest summit FIRST and cascades down sunlit faces (locks at t=0.47)
  const alpenglowP = t >= 0.47 ? 1 : evalToken('cinema', subProgress(t, 0.1, 0.47));

  // Brief molten-gold crystallization halo peaking at t=0.45 and completely cleared by t=0.53
  const glowRise = evalToken('snappy', subProgress(t, 0.35, 0.45));
  const glowFall = 1 - evalToken('editorial', subProgress(t, 0.45, 0.53));
  const glowAmt = t < 0.45 ? glowRise : t < 0.53 ? glowFall : 0;

  // Editorial English brand plaque locks flat before t=0.53 (stays cleanly locked through t=1.00)
  const ruleIn = evalToken('snappy', subProgress(t, 0.41, 0.5));
  const brandIn = evalToken('settle', subProgress(t, 0.42, 0.51));
  const subIn = evalToken('editorial', subProgress(t, 0.44, 0.53));

  // Airy luxury wordmark sizing strictly inside contentRect
  const rawGlyphUnits = chars.reduce((sum, ch) => sum + (GLYPHS[ch]?.w ?? 22), 0);
  const gapCount = Math.max(0, chars.length - 1);
  const trackUnits = isPortrait ? 15 : 24;
  const targetWidth = contentRect.width * (isPortrait ? 0.92 : 0.82);
  const maxScale = isPortrait ? 0.92 * unit : 1.3 * unit;
  const glyphScale = Math.min(maxScale, targetWidth / Math.max(1, rawGlyphUnits + gapCount * trackUnits));
  const trackPx = trackUnits * glyphScale;
  const glyphH = 64 * glyphScale;
  const strokeWidthPx = Math.max(2.6, (isPortrait ? 3.8 : 4.9) * unit);

  // Wordmark floats cleanly above the illuminated golden summits with generous sky breathing room
  const wordCenterY = isPortrait
    ? Math.round(contentRect.y + contentRect.height * 0.27)
    : Math.round(height * 0.255);

  // Ambient camera push ONLY on mountain & cloud layers (foreground type stays 100% locked)
  const bgPush = evalToken('cinema', bgT);
  const sFar = 1 + 0.02 * bgPush;
  const sNear = 1 + 0.032 * bgPush;
  const mistDrift = Math.sin(bgF30 / 48) * 32 * unit;

  const peaks = isPortrait ? PEAKS_PORTRAIT : PEAKS_LANDSCAPE;
  const vbW = isPortrait ? 1080 : 1920;
  const vbH = isPortrait ? 1920 : 1080;
  const summitTopY = isPortrait ? 905 : 350;
  const summitBaseY = isPortrait ? 1560 : 880;
  // Sunlight line cascades smoothly downward from just above the summit to the valley floor
  const sunLineY = mix(summitTopY - 24, summitBaseY + 30, alpenglowP);
  const sunBandH = isPortrait ? 140 : 95;

  const isReserveSkin = route.paletteName === 'starbucks-reserve';
  const goldStart = palette.beamColor; // #FFE6BF or #F3D39E luminous pale gold
  const goldMid = palette.accent; // #F5A13B or #C8924A
  const goldDeep = palette.accentWarm;
  const coldSnow = isReserveSkin ? '#8AB09E' : '#A9C2E3';
  const coldFacet = isReserveSkin ? '#173628' : '#1B2D4E';
  const shadowDark = isReserveSkin ? '#0C1E15' : '#0D172B';
  const shadowMid = isReserveSkin ? '#163325' : '#162645';
  const skyMid = isReserveSkin ? '#0F2219' : '#1A2949';
  const skyWarmTint = isReserveSkin ? '#9E6E35' : '#C97A4B';
  const starTint = isReserveSkin ? '#F3D39E' : '#DCEAFF';
  const goldDeepEdge = isReserveSkin ? '#6E461C' : '#B84B1D';
  const goldSubEdge = isReserveSkin ? '#472E14' : '#7A3117';
  const mistCool = isReserveSkin ? '#8AA898' : '#DCE8FA';
  const rayBlend = isReserveSkin ? '#C8924A' : '#D96426';

  // Foreground dark ridge anchoring bottom English brand plaque cleanly on dark silhouette
  const foreRidgeD = isPortrait
    ? 'M -40 1960 L -40 1445 L 180 1375 L 365 1418 L 615 1345 L 845 1412 L 1120 1360 L 1120 1960 Z'
    : 'M -40 1120 L -40 835 L 220 790 L 490 838 L 775 768 L 1060 822 L 1390 778 L 1690 828 L 1960 795 L 1960 1120 Z';

  // Pre-dawn delicate stars fading gracefully as sunrise strengthens
  const stars = Array.from({length: 26}, (_, i) => ({
    x: hash01(101 * 7 + i * 3.17) * width,
    y: hash01(101 * 13 + i * 5.41) * (height * (isPortrait ? 0.5 : 0.44)),
    r: (0.85 + hash01(i * 9.13) * 1.15) * unit,
    baseOp: 0.25 + hash01(i * 4.71) * 0.5,
    phase: hash01(i * 11.3) * Math.PI * 2,
  }));
  const starFade = clamp01(1 - alpenglowP * 0.72);

  // Subtle dawn sunbeams hidden behind the sovereign peak body (never showing a floating apex)
  const beamOriginX = isPortrait ? 572 : 1138;
  const beamOriginY = isPortrait ? 1140 : 540;
  const rayOpacity = (0.03 + 0.14 * alpenglowP) * (0.94 + 0.06 * Math.sin(bgF30 / 34));

  const coldLitId = `m101-cold-lit-${uid}`;
  const shadowId = `m101-shadow-${uid}`;
  const goldLitId = `m101-gold-lit-${uid}`;
  const goldSubId = `m101-gold-sub-${uid}`;
  const cascadeGradId = `m101-cascade-g-${uid}`;
  const cascadeMaskId = `m101-cascade-m-${uid}`;
  const rayGradId = `m101-ray-${uid}`;
  const rayBlurId = `m101-rblur-${uid}`;
  const ridgeGradId = `m101-ridge-${uid}`;

  const plaqueBottom = isPortrait
    ? contentRect.y + contentRect.height - Math.round(28 * unit)
    : height - Math.round(88 * unit);

  const contentTree = (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      {/* Layer 1: Blue-hour sky transitioning seamlessly into warm rose-gold horizon */}
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          background:
            `linear-gradient(180deg, ${palette.bg[0]} 0%, ${palette.bg[1]} 36%, ` +
            `${skyMid} 58%, ` +
            `${alpha(skyWarmTint, 0.14 + 0.24 * alpenglowP)} 74%, ` +
            `${alpha(goldMid, 0.06 + 0.18 * alpenglowP)} 84%, ` +
            `${palette.bg[2]} 100%)`,
        }}
      />

      {/* Dawn horizon bloom creeping upward behind the sovereign summit */}
      <div
        style={{
          position: 'absolute',
          left: isPortrait ? '-25%' : '12%',
          right: isPortrait ? '-25%' : '-8%',
          top: isPortrait ? '30%' : '14%',
          height: isPortrait ? '46%' : '68%',
          opacity: 0.28 + 0.72 * alpenglowP,
          background:
            `radial-gradient(ellipse 52% 46% at ${isPortrait ? '48%' : '54%'} 62%, ` +
            `${alpha(goldStart, 0.26)} 0%, ${alpha(goldMid, 0.16)} 32%, ${alpha(rayBlend, 0.06)} 58%, transparent 80%)`,
          pointerEvents: 'none',
        }}
      />

      {/* Twinkling morning stars gracefully receding as daylight rises */}
      <svg
        width={width}
        height={height}
        style={{position: 'absolute', inset: 0, pointerEvents: 'none', opacity: starFade}}
      >
        {stars.map((st, i) => {
          const twinkle = 0.7 + 0.3 * Math.sin(bgF30 / 26 + st.phase);
          return (
            <circle
              key={i}
              cx={st.x.toFixed(1)}
              cy={st.y.toFixed(1)}
              r={st.r.toFixed(2)}
              fill={starTint}
              opacity={(st.baseOp * twinkle).toFixed(3)}
            />
          );
        })}
      </svg>

      {/* Layer 2: Far alpine massif + real-time alpenglow summit ignition + dawn rays */}
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          transform: `scale(${sFar.toFixed(5)})`,
          transformOrigin: '50% 72%',
        }}
      >
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${vbW} ${vbH}`}
          preserveAspectRatio="xMidYMax slice"
          style={{position: 'absolute', inset: 0}}
        >
          <defs>
            {/* Pre-dawn cool slate-blue snow facets */}
            <linearGradient id={coldLitId} x1="0" y1="0" x2="0.4" y2="1">
              <stop offset="0%" stopColor={coldSnow} stopOpacity="0.42" />
              <stop offset="45%" stopColor="#3B5987" stopOpacity="0.88" />
              <stop offset="100%" stopColor={coldFacet} stopOpacity="1" />
            </linearGradient>
            {/* Shadowed cool indigo facets */}
            <linearGradient id={shadowId} x1="0" y1="0" x2="0.5" y2="1">
              <stop offset="0%" stopColor={shadowMid} />
              <stop offset="100%" stopColor={shadowDark} />
            </linearGradient>
            {/* Molten golden alpenglow sunlit face */}
            <linearGradient id={goldLitId} x1="0.15" y1="0" x2="0.65" y2="1">
              <stop offset="0%" stopColor="#FFF5D9" />
              <stop offset="28%" stopColor={goldStart} />
              <stop offset="62%" stopColor={goldMid} />
              <stop offset="100%" stopColor={goldDeepEdge} />
            </linearGradient>
            {/* Subtle secondary golden rock crag (feathered blend, zero sharp trapezoid patch) */}
            <linearGradient id={goldSubId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={goldStart} stopOpacity={isReserveSkin ? '0.44' : '0.92'} />
              <stop offset="65%" stopColor={goldDeep} stopOpacity={isReserveSkin ? '0.28' : '0.72'} />
              <stop offset="100%" stopColor={goldSubEdge} stopOpacity={isReserveSkin ? '0.08' : '0.4'} />
            </linearGradient>
            {/* Crisp luminous golden ridge highlight */}
            <linearGradient id={ridgeGradId} x1="0" y1="0" x2="1" y2="0.5">
              <stop offset="0%" stopColor="#FFE6BF" stopOpacity="0.2" />
              <stop offset="45%" stopColor="#FFF6DC" stopOpacity="0.98" />
              <stop offset="100%" stopColor={goldMid} stopOpacity="0.1" />
            </linearGradient>
            {/* Soft horizontal feathered cascade mask pulling sunlight DOWN from summit tip */}
            <linearGradient
              id={cascadeGradId}
              x1="0"
              y1={sunLineY - sunBandH}
              x2="0"
              y2={sunLineY + sunBandH}
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="55%" stopColor="#CFCFCF" />
              <stop offset="100%" stopColor="#000000" />
            </linearGradient>
            <mask id={cascadeMaskId} maskUnits="userSpaceOnUse" x={-60} y={0} width={vbW + 120} height={vbH}>
              <rect x={-60} y={0} width={vbW + 120} height={vbH} fill={`url(#${cascadeGradId})`} />
            </mask>
            {/* Crepuscular sunrise rays behind peak */}
            <linearGradient id={rayGradId} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor={goldStart} stopOpacity="0.62" />
              <stop offset="48%" stopColor={goldMid} stopOpacity="0.18" />
              <stop offset="100%" stopColor={goldMid} stopOpacity="0" />
            </linearGradient>
            <filter id={rayBlurId} x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="24" />
            </filter>
          </defs>

          {/* Soft feathered sunrise shafts emerging cleanly from behind the peak massif */}
          <g opacity={rayOpacity} filter={`url(#${rayBlurId})`}>
            <polygon
              points={`${beamOriginX},${beamOriginY} ${beamOriginX - 580},-120 ${beamOriginX - 240},-120`}
              fill={`url(#${rayGradId})`}
            />
            <polygon
              points={`${beamOriginX},${beamOriginY} ${beamOriginX - 180},-120 ${beamOriginX + 80},-120`}
              fill={`url(#${rayGradId})`}
            />
            <polygon
              points={`${beamOriginX},${beamOriginY} ${beamOriginX + 190},-120 ${beamOriginX + 520},-120`}
              fill={`url(#${rayGradId})`}
            />
          </g>

          {/* Base cold pre-dawn mountain geometry */}
          {peaks.map((pk, idx) => (
            <g key={`base-${idx}`}>
              <path d={pk.lit} fill={`url(#${coldLitId})`} />
              <path d={pk.shadow} fill={`url(#${shadowId})`} />
              <path
                d={pk.ridge}
                fill="none"
                stroke="#C9DCF5"
                strokeOpacity={0.28}
                strokeWidth={1.6}
                strokeLinejoin="round"
              />
            </g>
          ))}

          {/* Molten Golden Alpenglow overlay — cascades smoothly from highest peak tip downward */}
          {alpenglowP > 0.005 && (
            <g mask={`url(#${cascadeMaskId})`} opacity={clamp01(alpenglowP * 1.15)}>
              {peaks.map((pk, idx) => (
                <g key={`gold-${idx}`}>
                  <path d={pk.lit} fill={`url(#${goldLitId})`} />
                  {pk.subLit && <path d={pk.subLit} fill={`url(#${goldSubId})`} />}
                  <path
                    d={pk.ridge}
                    fill="none"
                    stroke={`url(#${ridgeGradId})`}
                    strokeWidth={idx === (isPortrait ? 1 : 2) ? 3.2 : 2.1}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              ))}
            </g>
          )}
        </svg>
      </AbsoluteFill>

      {/* Layer 3: Multi-depth valley sea-of-clouds mist softening peak bases with atmospheric haze */}
      <div
        style={{
          position: 'absolute',
          left: -width * 0.18 + mistDrift,
          right: -width * 0.18 - mistDrift,
          top: isPortrait ? '67%' : '56%',
          height: isPortrait ? '16%' : '30%',
          background:
            `radial-gradient(ellipse 46% 52% at 28% 58%, ${alpha(mistCool, isReserveSkin ? 0.16 : 0.12 + 0.06 * alpenglowP)} 0%, transparent 72%), ` +
            `radial-gradient(ellipse 48% 56% at 62% 54%, ${alpha(goldStart, 0.1 + 0.12 * alpenglowP)} 0%, transparent 74%), ` +
            `linear-gradient(180deg, transparent 0%, ${alpha(palette.bg[2], isReserveSkin ? 0.56 : 0.25)} 100%)`,
          pointerEvents: 'none',
        }}
      />

      {/* Layer 4: Foreground dark alpine ridge grounding bottom editorial plaque */}
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          transform: `scale(${sNear.toFixed(5)})`,
          transformOrigin: '50% 95%',
        }}
      >
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${vbW} ${vbH}`}
          preserveAspectRatio="xMidYMax slice"
          style={{position: 'absolute', inset: 0}}
        >
          <path d={foreRidgeD} fill={palette.bg[2]} />
          <path
            d={
              isPortrait
                ? 'M -40 1445 L 180 1375 L 365 1418 L 615 1345 L 845 1412 L 1120 1360'
                : 'M -40 835 L 220 790 L 490 838 L 775 768 L 1060 822 L 1390 778 L 1690 828 L 1960 795'
            }
            fill="none"
            stroke={alpha(goldMid, 0.08 + 0.24 * alpenglowP)}
            strokeWidth={1.6}
          />
        </svg>
      </AbsoluteFill>

      {/* Layer 5: Synchronized brand wordmark (editorial optical serif for Reserve skin; monoline vector otherwise) */}
      <div
        style={{
          position: 'absolute',
          left: contentRect.x,
          width: contentRect.width,
          top: Math.round(wordCenterY - glyphH / 2) - (isReserveSkin ? Math.round(14 * unit) : 0),
          height: glyphH + (isReserveSkin ? Math.round(28 * unit) : 0),
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          pointerEvents: 'none',
        }}
      >
        {isReserveSkin ? (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'baseline',
              fontFamily: FONT_STACKS.serif,
              fontSize: fitDisplayFontSize({
                text: (props.brandWord || 'STARBUCKS').toUpperCase(),
                maxWidth: contentRect.width * 0.78,
                baseSize: Math.round((isPortrait ? 86 : 112) * unit),
                minSize: 44,
                trackingEm: 0.24,
                latinUpperEm: 0.72,
              }),
              fontWeight: 500,
              letterSpacing: '0.24em',
              color: palette.ink,
              textShadow:
                glowAmt > 0.02
                  ? `0 0 ${Math.round(28 * glowAmt)}px ${alpha(goldMid, 0.55 * glowAmt)}`
                  : undefined,
            }}
          >
            {Array.from((props.brandWord || 'STARBUCKS').toUpperCase()).map((ch, idx, arr) => {
              const span = arr.length > 1 ? 0.14 : 0;
              const start = 0.06 + (idx / Math.max(1, arr.length - 1)) * span;
              const cp = evalToken('editorial', subProgress(t, start, start + 0.26));
              const done = cp >= 0.998;
              return (
                <span
                  key={`${idx}-${ch}`}
                  style={{
                    display: 'inline-block',
                    opacity: done ? 1 : cp,
                    transform: done ? undefined : `translateY(${((1 - cp) * 20).toFixed(2)}px)`,
                    letterSpacing: `${mix(0.42, 0.24, cp).toFixed(3)}em`,
                  }}
                >
                  {ch}
                </span>
              );
            })}
          </div>
        ) : (
          <SkeletonWord
            chars={chars}
            scale={glyphScale}
            track={trackPx}
            strokeWidthPx={strokeWidthPx}
            progress={drawP}
            strokeColor={palette.ink}
            glowColor={goldMid}
            glowAmt={glowAmt}
          />
        )}
      </div>

      {/* Layer 6: Refined all-English OpenMotion-Cards lockup anchored cleanly on dark ridge */}
      <div
        style={{
          position: 'absolute',
          left: contentRect.x,
          width: contentRect.width,
          top: plaqueBottom - Math.round(92 * unit),
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: Math.round(12 * unit),
          textAlign: 'center',
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            width: Math.round(mix(0, isPortrait ? 180 : 240, ruleIn) * unit),
            height: 1,
            background: `linear-gradient(90deg, transparent, ${alpha(goldMid, 0.72)}, transparent)`,
          }}
        />
        <div style={{overflow: 'hidden', paddingBottom: 3}}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: Math.round(10 * unit),
              fontFamily: FONT_STACKS.sans,
              fontSize: fitDisplayFontSize({
                text: props.brandName,
                maxWidth: contentRect.width * 0.78,
                baseSize: Math.round((isPortrait ? 23 : 20) * unit),
                minSize: 14,
                trackingEm: 0.12,
              }),
              fontWeight: FONT_WEIGHTS.title,
              letterSpacing: '0.12em',
              color: palette.ink,
              transform:
                Math.abs(1 - brandIn) < 0.0005
                  ? undefined
                  : `translateY(${((1 - brandIn) * 120).toFixed(2)}%)`,
            }}
          >
            {kit.logoVariant === 'aperture' && !kit.logoSrc ? (
              <BrandApertureMark
                size={Math.round((isPortrait ? 23 : 20) * unit)}
                ringColor={palette.ink}
                coreColor={goldMid}
              />
            ) : (
              <BrandLogoSlot
                size={Math.round((isPortrait ? 25 : 22) * unit)}
                color={palette.ink}
                accentColor={goldMid}
              />
            )}
            <span>{props.brandName}</span>
          </div>
        </div>
        {props.subline.trim().length > 0 && (
          <div style={{overflow: 'hidden', paddingBottom: 3}}>
            <div
              style={{
                fontFamily: FONT_STACKS.mono,
                fontSize: Math.round((isPortrait ? 16 : 14) * unit),
                fontWeight: FONT_WEIGHTS.label,
                letterSpacing: '0.24em',
                color: alpha(palette.ink, 0.7),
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

      {/* Subtle cinema vignette */}
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          background: `radial-gradient(ellipse 74% 70% at 50% 48%, transparent 48%, ${alpha(palette.shadow, 0.56)} 100%)`,
        }}
      />
    </AbsoluteFill>
  );

  return (
    <MotionStage
      palette={route.paletteName}
      breathZoom={0.01}
      gridOpacity={0}
      dustCount={0}
      seed={101}
      grain={0.032}
    >
      <AudioCueTrack cues={m101Meta.sfxCues} muted={props.muted} />
      {contentTree}
    </MotionStage>
  );
};
