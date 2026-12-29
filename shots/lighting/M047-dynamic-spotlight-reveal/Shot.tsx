import React, {useId} from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame} from 'remotion';
import {
  AudioCueTrack,
  MarkerStroke,
  MaskReveal,
  MotionStage,
  alpha,
  clamp01,
  evalToken,
  hash01,
  hexToRgb,
  mix,
  softShadow,
  subProgress,
  useMotionStage,
  useStageFrame,
} from '../../../primitives';
import {FONT_STACKS, FONT_WEIGHTS, type PaletteName} from '../../../tokens';
import {m047Meta, type M047Props} from './meta';

interface DormantCardSpec {
  id: string;
  tag: string;
  title: string;
  metric: string;
  unitLabel: string;
  bars: number[];
  slot: number;
  icon: 'flow' | 'pulse' | 'stack' | 'node' | 'shield';
}

const DORMANT_CARDS: DormantCardSpec[] = [
  {
    id: 'traffic',
    tag: '流量入口',
    title: '渠道分发',
    metric: '42.8K',
    unitLabel: '日活触达',
    bars: [0.38, 0.56, 0.48, 0.69, 0.62, 0.78],
    slot: 0,
    icon: 'flow',
  },
  {
    id: 'latency',
    tag: '链路响应',
    title: '边缘耗时',
    metric: '18.4ms',
    unitLabel: 'P95 延迟',
    bars: [0.64, 0.52, 0.41, 0.34, 0.28, 0.24],
    slot: 1,
    icon: 'pulse',
  },
  {
    id: 'queue',
    tag: '异步调度',
    title: '队列吞吐',
    metric: '9,410',
    unitLabel: '并发/秒',
    bars: [0.42, 0.49, 0.61, 0.55, 0.73, 0.68],
    slot: 2,
    icon: 'stack',
  },
  {
    id: 'cache',
    tag: '策略召回',
    title: '模型命中',
    metric: '96.2%',
    unitLabel: '准确率',
    bars: [0.7, 0.74, 0.81, 0.79, 0.86, 0.91],
    slot: 3,
    icon: 'node',
  },
  {
    id: 'health',
    tag: '稳定性',
    title: '节点健康',
    metric: '99.98%',
    unitLabel: '可用率',
    bars: [0.92, 0.94, 0.9, 0.95, 0.96, 0.98],
    slot: 5,
    icon: 'shield',
  },
];

const HERO_SLOT_LANDSCAPE = 4;
const HERO_SLOT_PORTRAIT = 3;

const SUB_METRICS = [
  {label: '首屏唤醒', target: 94, display: '94%'},
  {label: '精准命中', target: 87, display: '87%'},
  {label: '留存提升', target: 79, display: '+79%'},
];

const HERO_CURVE =
  'M 8 92 C 58 88, 96 76, 144 64 C 194 52, 232 60, 276 38 C 318 18, 358 22, 396 10';
const HERO_AREA = `${HERO_CURVE} L 396 108 L 8 108 Z`;
const HERO_CURVE_LEN = 460;

const clampOpt = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const PUSH_EASE = Easing.bezier(0.32, 0, 0.16, 1);
const POP_EASE = Easing.bezier(0.2, 1.22, 0.3, 1);
const RESEAT_EASE = Easing.bezier(0.38, 0, 0.25, 1.04);
const SMOOTH_EASE = Easing.bezier(0.42, 0, 0.58, 1);

const DormantIcon: React.FC<{
  kind: DormantCardSpec['icon'];
  color: string;
  size: number;
}> = ({kind, color, size}) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none">
    {kind === 'flow' && (
      <path
        d="M3 14L7.5 9.5L11 12.5L17 6M17 6H12.5M17 6V10.5"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    )}
    {kind === 'pulse' && (
      <path
        d="M2.5 10.5H6L8.2 5L11.6 15L14 10.5H17.5"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    )}
    {kind === 'stack' && (
      <>
        <path d="M10 3.5L16.5 7L10 10.5L3.5 7L10 3.5Z" stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
        <path d="M3.5 10.5L10 14L16.5 10.5" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
      </>
    )}
    {kind === 'node' && (
      <>
        <circle cx={10} cy={10} r={3.2} stroke={color} strokeWidth={1.5} />
        <circle cx={4.2} cy={6} r={1.6} fill={color} />
        <circle cx={15.8} cy={6} r={1.6} fill={color} />
        <circle cx={10} cy={16.5} r={1.6} fill={color} />
        <path d="M5.6 6.8L7.4 8.2M14.4 6.8L12.6 8.2M10 13.2V14.9" stroke={color} strokeWidth={1.2} strokeLinecap="round" />
      </>
    )}
    {kind === 'shield' && (
      <path
        d="M10 2.8L15.8 5.2V9.6C15.8 13.3 13.3 16 10 17.2C6.7 16 4.2 13.3 4.2 9.6V5.2L10 2.8Z"
        stroke={color}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
    )}
  </svg>
);

/** Minimal optical aperture geometric brand mark for OpenMotion-Cards. */
const BrandApertureMark: React.FC<{
  size: number;
  ringColor: string;
  coreColor: string;
}> = ({size, ringColor, coreColor}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{flexShrink: 0}}>
    <circle cx={12} cy={12} r={9.2} stroke={ringColor} strokeWidth={1.7} strokeOpacity={0.92} />
    <path
      d="M12 4.6A7.4 7.4 0 0 1 19.4 12"
      stroke={coreColor}
      strokeWidth={2}
      strokeLinecap="round"
    />
    <circle cx={12} cy={12} r={3.6} fill={coreColor} />
  </svg>
);

/**
 * M047 · Dynamic Spotlight Reveal — High-Contrast Porcelain Hero Edition
 *
 * Driven by the 2/3/4/5-color palette system (default: `amber-darkroom` 3-color 60/30/10):
 *   60% deep charcoal optical room (#16181D -> #0D0E12, no pure #000000)
 *   30% crisp warm-porcelain Hero card (#F7F6F2) & warm-white headline (#F2F1EC)
 *   10% sharp caramel-amber accent (#E86F2C) strictly concentrated on Hero curve,
 *       main bar, headline dry-brush stroke, and brand aperture core.
 */
export const M047Shot: React.FC<M047Props> = (props) => {
  const frame = useCurrentFrame();
  const stageFrame = useStageFrame();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');

  const {width, height, fps, durationInFrames, isPortrait, unit, contentRect, palette} =
    useMotionStage(props.palette as PaletteName);

  const denom = Math.max(1, durationInFrames - 1);
  const t = clamp01(frame / denom);
  const bgF30 = (stageFrame * 30) / Math.max(1, fps);

  const isDark = palette.dark;
  const BEAM_HEX = palette.beamColor;
  const BEAM_RGB = hexToRgb(BEAM_HEX);
  const ACCENT = palette.accent; // #E86F2C caramel amber on amber-darkroom
  const STATUS_GREEN = palette.accentSecondary; // #2F7D5B restrained pine green for live pill
  const SHROUD_RGB = hexToRgb(palette.shadow);
  const HERO_BG = palette.heroSurface; // #F7F6F2 crisp warm porcelain on amber-darkroom
  const HERO_INK = palette.heroInk; // #1C1B19 deep ink
  const HERO_MUTED = palette.heroInkMuted; // #5C5A55 muted ink
  const isHeroLight = /^#(f|e|d)/i.test(HERO_BG);
  const HERO_BORDER_IDLE = isHeroLight ? 'rgba(28, 27, 25, 0.14)' : palette.hairline;
  const HERO_RULE = isHeroLight ? 'rgba(28, 27, 25, 0.10)' : alpha(palette.ink, 0.1);
  const HERO_BAR_TRACK = isHeroLight ? 'rgba(28, 27, 25, 0.09)' : alpha(palette.ink, 0.1);
  const HERO_BAR_QUIET = isHeroLight ? '#2E3138' : alpha(palette.ink, 0.5);
  const SLOT_BG = isDark ? palette.bg[2] : palette.bg[2];

  // --- Bento grid geometry ---
  const cols = isPortrait ? 2 : 3;
  const rows = isPortrait ? 3 : 2;
  const gap = Math.round((isPortrait ? 26 : 30) * unit);
  const boardW = isPortrait ? Math.round(contentRect.width * 0.96) : Math.round(1420 * unit);
  const cardW = Math.round((boardW - gap * (cols - 1)) / cols);
  const cardH = Math.round((isPortrait ? 290 : 308) * unit);
  const boardH = cardH * rows + gap * (rows - 1);

  const heroSlot = isPortrait ? HERO_SLOT_PORTRAIT : HERO_SLOT_LANDSCAPE;
  const slotPos = (slot: number) => {
    const col = slot % cols;
    const row = Math.floor(slot / cols);
    return {
      x: col * (cardW + gap),
      y: row * (cardH + gap),
    };
  };
  const heroPos = slotPos(heroSlot);
  const heroCx = heroPos.x + cardW / 2;
  const heroCy = heroPos.y + cardH / 2;

  // --- 1. Breaker switch lamp snap (0.00 -> 0.042) ---
  const lamp = interpolate(t, [0.0, 0.014, 0.025, 0.042], [0, 1, 0.58, 1], clampOpt);

  // --- 2. Spotlight patrol (3 crisp stops across dormant wall) -> lock onto Hero ---
  const patrolStops = [0.03, 0.075, 0.095, 0.14, 0.16, 0.2, 0.23, 0.29];
  const stop0 = slotPos(0);
  const stop1 = slotPos(2);
  const stop2 = slotPos(isPortrait ? 4 : 3);
  const spotBoardX = interpolate(
    t,
    patrolStops,
    [
      stop0.x + cardW * 0.5,
      stop0.x + cardW * 0.5,
      stop1.x + cardW * 0.5,
      stop1.x + cardW * 0.5,
      stop2.x + cardW * 0.5,
      stop2.x + cardW * 0.5,
      heroCx,
      heroCx,
    ],
    {...clampOpt, easing: SMOOTH_EASE},
  );
  const spotBoardY = interpolate(
    t,
    patrolStops,
    [
      stop0.y + cardH * 0.5,
      stop0.y + cardH * 0.5,
      stop1.y + cardH * 0.5,
      stop1.y + cardH * 0.5,
      stop2.y + cardH * 0.5,
      stop2.y + cardH * 0.5,
      heroCy,
      heroCy,
    ],
    {...clampOpt, easing: SMOOTH_EASE},
  );

  const restScale = isPortrait ? 0.94 : 0.98;
  const restCx = isPortrait ? contentRect.x + contentRect.width / 2 : width / 2;
  const restCy = isPortrait ? contentRect.y + contentRect.height * 0.53 : height / 2;
  const spotScreenX = restCx + (spotBoardX - boardW / 2) * restScale;
  const spotScreenY = restCy + (spotBoardY - boardH / 2) * restScale;

  // --- 3. Camera push-in -> angled close-up -> hard settle ---
  const pushP = interpolate(t, [0.21, 0.31], [0, 1], {...clampOpt, easing: PUSH_EASE});
  const camZoom = mix(restScale, isPortrait ? 1.56 : 1.72, pushP);
  const targetHeroScreenX = isPortrait
    ? contentRect.x + contentRect.width * 0.5
    : contentRect.x + contentRect.width * 0.675;
  const targetHeroScreenY = isPortrait
    ? contentRect.y + contentRect.height * 0.64
    : contentRect.y + contentRect.height * 0.52;
  const boardOriginX = mix(restCx - boardW / 2, targetHeroScreenX - heroCx, pushP);
  const boardOriginY = mix(restCy - boardH / 2, targetHeroScreenY - heroCy, pushP);

  const tiltIn = interpolate(t, [0.21, 0.31], [0, 1], {...clampOpt, easing: PUSH_EASE});
  const tiltOut = interpolate(t, [0.46, 0.535], [0, 1], {...clampOpt, easing: RESEAT_EASE});
  const tiltAmt = tiltIn * (1 - tiltOut);
  const camRotY = (isPortrait ? 0 : -11.5) * tiltAmt;
  const camRotX = (isPortrait ? 8.5 : 5.5) * tiltAmt;

  // Tight, theatrical spotlight pool & handoff to board-space card-shaped soft cutout
  const cardLight = interpolate(t, [0.205, 0.29], [0, 1], {...clampOpt, easing: SMOOTH_EASE});
  const lockPulse = interpolate(t, [0.21, 0.235, 0.27], [0, 0.1, 0], clampOpt);
  const poolBaseRx =
    interpolate(t, [0.16, 0.23, 0.29], [285, 240, 390], {...clampOpt, easing: SMOOTH_EASE}) * unit;
  const poolRx = poolBaseRx * (1 + lockPulse);
  const poolRy = poolRx * (isPortrait ? 0.78 : 0.72);
  const shroudAlpha = interpolate(
    t,
    [0.0, 0.22, 0.3],
    [isDark ? 0.91 : 0.72, isDark ? 0.92 : 0.76, isDark ? 0.92 : 0.8],
    clampOpt,
  );

  // --- 4. Hero lift -> hover -> magnetic reseat ---
  const rise = interpolate(t, [0.26, 0.335], [0, 1], {...clampOpt, easing: POP_EASE});
  const reseat = interpolate(t, [0.455, 0.525], [0, 1], {...clampOpt, easing: RESEAT_EASE});
  const lift = clamp01(rise * (1 - reseat));
  const hoverWave =
    t >= 0.335 && t <= 0.455 ? Math.sin(((t - 0.335) / 0.12) * Math.PI) * 5 * unit : 0;
  const liftZ = 56 * unit * lift + hoverWave;
  const heroScale =
    mix(1, 1.045, lift) *
    interpolate(t, [0.51, 0.525, 0.538], [1, 0.992, 1], clampOpt);

  const slotVis = clamp01(rise * 1.9) * (1 - reseat);
  const landPulse = interpolate(t, [0.505, 0.524, 0.542], [0, 1, 0], clampOpt);

  // --- 5. Optical energize sequence inside Hero card (locked by t <= 0.51) ---
  // Hero face starts dimmed before spotlight locks so light porcelain never glares in darkness
  const heroDistToSpot = Math.hypot(heroCx - spotBoardX, heroCy - spotBoardY);
  const heroSpotReveal = clamp01(
    Math.max(
      cardLight,
      (1 - heroDistToSpot / (cardW * 0.92)) * lamp,
    ),
  );
  const scanP = interpolate(t, [0.295, 0.425], [0, 1], {...clampOpt, easing: SMOOTH_EASE});
  const scanActive = t >= 0.295 && t <= 0.435;
  const scanEnv = interpolate(t, [0.295, 0.32, 0.405, 0.435], [0, 1, 1, 0], clampOpt);

  const cornerBracketIn = evalToken('snappy', subProgress(t, 0.28, 0.36));
  const statusAwake = evalToken('snappy', subProgress(t, 0.32, 0.39));
  const statusPing = interpolate(t, [0.34, 0.44], [0, 1], clampOpt);
  const kpiRoll = evalToken('editorial', subProgress(t, 0.325, 0.465));
  const curveDraw = evalToken('snappy', subProgress(t, 0.34, 0.485));
  const dotPop = evalToken('backout', subProgress(t, 0.455, 0.5));
  const powerHoldGlow = evalToken('editorial', subProgress(t, 0.33, 0.45));

  // --- 6. Self-lit headline + brand mark + amber MarkerStroke ---
  const brandIn = evalToken('editorial', subProgress(t, 0.3, 0.4));
  const line1In = evalToken('settle', subProgress(t, 0.33, 0.445));
  const line2In = evalToken('settle', subProgress(t, 0.355, 0.475));
  const markerIn = evalToken('snappy', subProgress(t, 0.4, 0.495));
  const subIn = evalToken('editorial', subProgress(t, 0.41, 0.5));

  // --- 7. Exit aperture shutter (0.86 -> 1.00) ---
  const exitP = subProgress(t, 0.86, 1);

  // CRITICAL ANTI-JITTER FLATTEN: strip ALL 3D perspective/transform during hold
  const isHoldFlat = t >= 0.545 && t <= 0.855;

  // Tight dual-layer volumetric spotlight cone (outer soft haze + crisp inner core beam)
  const beamTargetX = mix(spotScreenX, targetHeroScreenX, cardLight);
  const beamTargetY = mix(spotScreenY, targetHeroScreenY, cardLight);
  const lightSourceX = beamTargetX + (isPortrait ? 220 : 390) * unit;
  const lightSourceY = -Math.round(520 * unit);
  const outerHalfBottom = mix(poolRx * 0.56, cardW * 0.66, cardLight);
  const innerHalfBottom = mix(poolRx * 0.28, cardW * 0.38, cardLight);
  const outerConePoly = `${lightSourceX - 20 * unit}px ${lightSourceY}px, ${lightSourceX + 20 * unit}px ${lightSourceY}px, ${beamTargetX + outerHalfBottom}px ${beamTargetY + 34 * unit}px, ${beamTargetX - outerHalfBottom}px ${beamTargetY + 34 * unit}px`;
  const innerConePoly = `${lightSourceX - 9 * unit}px ${lightSourceY}px, ${lightSourceX + 9 * unit}px ${lightSourceY}px, ${beamTargetX + innerHalfBottom}px ${beamTargetY + 26 * unit}px, ${beamTargetX - innerHalfBottom}px ${beamTargetY + 26 * unit}px`;
  const coneBreath = 0.94 + 0.06 * Math.sin(bgF30 / 26);
  const coneOpacity = lamp * mix(0.98, 0.46, cardLight) * coneBreath * (1 - exitP);

  const radius = Math.round(18 * unit);
  const pad = Math.round((isPortrait ? 20 : 22) * unit);
  const displayedMetric = (props.heroMetricValue * kpiRoll).toFixed(1);
  const heroShadow =
    lift > 0.005
      ? `${(-10 * lift).toFixed(1)}px ${(14 * lift).toFixed(1)}px ${(18 + 20 * lift).toFixed(1)}px ${alpha(palette.shadow, 0.44 * lift)}, ${(-28 * lift).toFixed(1)}px ${(44 * lift).toFixed(1)}px ${(72 * lift).toFixed(1)}px ${alpha(palette.shadow, 0.58 * lift)}`
      : softShadow(isDark ? 24 : 14, palette.shadow, isDark ? 1.5 : 0.78);

  const maskHoleId = `m047-hole-${uid}`;
  const maskTightId = `m047-tight-${uid}`;
  const maskWideId = `m047-wide-${uid}`;
  const curveGradId = `m047-area-${uid}`;
  const scanClipId = `m047-scan-${uid}`;

  const noteStyle: React.CSSProperties = isPortrait
    ? {
        position: 'absolute',
        left: contentRect.x,
        width: contentRect.width,
        top: contentRect.y + Math.round(contentRect.height * 0.08),
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
      }
    : {
        position: 'absolute',
        left: contentRect.x + Math.round(contentRect.width * 0.02),
        width: Math.round(contentRect.width * 0.41),
        top: '50%',
        transform: 'translateY(-50%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        textAlign: 'left',
      };

  const headlineFontSize = Math.round((isPortrait ? 68 : 64) * unit);
  const markerWidth = Math.round(headlineFontSize * (props.headlineLine2.length * 0.94 + 0.16));

  const boardTransform = isHoldFlat
    ? `translate(${Math.round(boardOriginX)}px, ${Math.round(boardOriginY)}px) scale(${camZoom.toFixed(4)})`
    : `translate3d(${boardOriginX.toFixed(2)}px, ${boardOriginY.toFixed(2)}px, 0) scale(${camZoom.toFixed(4)}) rotateY(${camRotY.toFixed(2)}deg) rotateX(${camRotX.toFixed(2)}deg)`;

  const contentTree = (
    <AbsoluteFill>
      {/* Layer 2 & 4: Pure dynamic Bento card wall with high-contrast Hero card */}
      <AbsoluteFill
        style={{
          overflow: 'hidden',
          perspective: isHoldFlat ? undefined : '1600px',
          perspectiveOrigin: `${Math.round(targetHeroScreenX)}px ${Math.round(targetHeroScreenY)}px`,
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: boardW,
            height: boardH,
            transformOrigin: `${heroCx}px ${heroCy}px`,
            transformStyle: isHoldFlat ? undefined : 'preserve-3d',
            transform: boardTransform,
          }}
        >
          {/* 5 Dormant ambient sibling cards (light up vividly as beam sweeps past) */}
          {DORMANT_CARDS.map((card) => {
            const p = slotPos(card.slot);
            const cx = p.x + cardW / 2;
            const cy = p.y + cardH / 2;
            const dist = Math.hypot(cx - spotBoardX, cy - spotBoardY);
            const patrolActive = 1 - cardLight;
            const sense =
              patrolActive * clamp01(1 - dist / (cardW * 0.9)) * lamp;

            return (
              <div
                key={card.id}
                style={{
                  position: 'absolute',
                  left: p.x,
                  top: p.y,
                  width: cardW,
                  height: cardH,
                  borderRadius: radius,
                  background: isDark
                    ? sense > 0.12
                      ? `linear-gradient(160deg, #2B303A 0%, ${palette.surfaceElevated} 60%, ${palette.surface} 100%)`
                      : `linear-gradient(180deg, ${palette.surfaceElevated} 0%, ${palette.surface} 100%)`
                    : palette.surface,
                  border: `1px solid ${
                    sense > 0.15
                      ? alpha(BEAM_HEX, 0.28 + sense * 0.45)
                      : palette.hairline
                  }`,
                  boxShadow:
                    sense > 0.08
                      ? `0 0 ${(28 * sense).toFixed(1)}px ${alpha(BEAM_HEX, 0.2 * sense)}, inset 0 1px 0 ${alpha(BEAM_HEX, 0.28 * sense)}`
                      : undefined,
                  padding: pad,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                  <div style={{display: 'flex', alignItems: 'center', gap: Math.round(8 * unit)}}>
                    <div
                      style={{
                        width: Math.round(28 * unit),
                        height: Math.round(28 * unit),
                        borderRadius: Math.round(8 * unit),
                        background: alpha(BEAM_HEX, 0.06 + sense * 0.14),
                        border: `1px solid ${alpha(BEAM_HEX, 0.12 + sense * 0.28)}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <DormantIcon
                        kind={card.icon}
                        color={alpha(palette.ink, 0.42 + sense * 0.56)}
                        size={Math.round(15 * unit)}
                      />
                    </div>
                    <span
                      style={{
                        fontFamily: FONT_STACKS.sans,
                        fontSize: Math.round(13 * unit),
                        fontWeight: FONT_WEIGHTS.label,
                        color: alpha(palette.ink, 0.48 + sense * 0.46),
                        letterSpacing: '0.04em',
                      }}
                    >
                      {card.tag}
                    </span>
                  </div>
                  <span
                    style={{
                      width: Math.round(6 * unit),
                      height: Math.round(6 * unit),
                      borderRadius: 999,
                      background: sense > 0.35 ? ACCENT : alpha(palette.inkSubtle, 0.42),
                    }}
                  />
                </div>

                <div>
                  <div
                    style={{
                      fontFamily: FONT_STACKS.sans,
                      fontSize: Math.round(16 * unit),
                      fontWeight: FONT_WEIGHTS.title,
                      color: alpha(palette.ink, 0.62 + sense * 0.36),
                    }}
                  >
                    {card.title}
                  </div>
                  <div
                    style={{
                      marginTop: Math.round(8 * unit),
                      display: 'flex',
                      alignItems: 'baseline',
                      gap: Math.round(8 * unit),
                    }}
                  >
                    <span
                      style={{
                        fontFamily: FONT_STACKS.sans,
                        fontSize: Math.round(30 * unit),
                        fontWeight: FONT_WEIGHTS.display,
                        letterSpacing: '-0.025em',
                        color: alpha(palette.ink, 0.72 + sense * 0.28),
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {card.metric}
                    </span>
                    <span
                      style={{
                        fontFamily: FONT_STACKS.sans,
                        fontSize: Math.round(12 * unit),
                        color: alpha(palette.inkSubtle, 0.78 + sense * 0.2),
                      }}
                    >
                      {card.unitLabel}
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    height: Math.round(52 * unit),
                    display: 'flex',
                    alignItems: 'flex-end',
                    gap: Math.round(8 * unit),
                  }}
                >
                  {card.bars.map((v, bi) => (
                    <div
                      key={bi}
                      style={{
                        flex: 1,
                        height: `${Math.round(v * 100)}%`,
                        borderRadius: Math.round(4 * unit),
                        background:
                          bi === card.bars.length - 1
                            ? alpha(ACCENT, 0.25 + sense * 0.65)
                            : alpha(palette.ink, 0.08 + sense * 0.22),
                      }}
                    />
                  ))}
                </div>
              </div>
            );
          })}

          {/* Board-space optical shroud with card-shaped soft cutout around Hero */}
          {cardLight > 0.002 && (
            <svg
              width={boardW * 3}
              height={boardH * 3}
              viewBox={`${-boardW} ${-boardH} ${boardW * 3} ${boardH * 3}`}
              style={{
                position: 'absolute',
                left: -boardW,
                top: -boardH,
                pointerEvents: 'none',
                opacity: cardLight,
                transform: isHoldFlat ? undefined : 'translateZ(1px)',
              }}
            >
              <defs>
                <filter id={maskTightId} x="-50%" y="-50%" width="200%" height="200%">
                  <feGaussianBlur stdDeviation="20" />
                </filter>
                <filter id={maskWideId} x="-80%" y="-80%" width="260%" height="260%">
                  <feGaussianBlur stdDeviation="52" />
                </filter>
                <mask
                  id={maskHoleId}
                  maskUnits="userSpaceOnUse"
                  x={-boardW}
                  y={-boardH}
                  width={boardW * 3}
                  height={boardH * 3}
                >
                  <rect x={-boardW} y={-boardH} width={boardW * 3} height={boardH * 3} fill="white" />
                  <rect
                    x={heroPos.x - 58 * unit}
                    y={heroPos.y - 52 * unit}
                    width={cardW + 116 * unit}
                    height={cardH + 104 * unit}
                    rx={60 * unit}
                    fill="#2b2b2b"
                    filter={`url(#${maskWideId})`}
                  />
                  <rect
                    x={heroPos.x - 12 * unit}
                    y={heroPos.y - 12 * unit}
                    width={cardW + 24 * unit}
                    height={cardH + 24 * unit}
                    rx={radius + 12 * unit}
                    fill="black"
                    filter={`url(#${maskTightId})`}
                  />
                </mask>
              </defs>
              <rect
                x={-boardW}
                y={-boardH}
                width={boardW * 3}
                height={boardH * 3}
                fill={`rgb(${SHROUD_RGB})`}
                fillOpacity={shroudAlpha}
                mask={`url(#${maskHoleId})`}
              />
            </svg>
          )}

          {/* Recessed machined slot left behind when Hero lifts + amber landing pulse */}
          {(slotVis > 0.01 || landPulse > 0.01) && (
            <div
              style={{
                position: 'absolute',
                left: heroPos.x - 2,
                top: heroPos.y - 2,
                width: cardW + 4,
                height: cardH + 4,
                borderRadius: radius + 2,
                background: slotVis > 0.02 ? SLOT_BG : 'transparent',
                border: `1.5px solid ${alpha(ACCENT, Math.min(1, slotVis * 0.55 + landPulse * 0.85))}`,
                boxShadow:
                  landPulse > 0.01
                    ? `0 0 ${(32 * landPulse).toFixed(1)}px ${alpha(ACCENT, 0.5 * landPulse)}, inset 0 0 ${(18 * landPulse).toFixed(1)}px ${alpha(BEAM_HEX, 0.24 * landPulse)}`
                    : `inset 0 0 24px ${alpha('#000000', 0.48 * slotVis)}`,
                pointerEvents: 'none',
                transform: isHoldFlat ? undefined : 'translateZ(1.5px)',
              }}
            />
          )}

          {/* One-shot landing expansion ring */}
          {landPulse > 0.01 && (
            <div
              style={{
                position: 'absolute',
                left: heroPos.x - Math.round((1 - landPulse) * 28 * unit),
                top: heroPos.y - Math.round((1 - landPulse) * 28 * unit),
                width: cardW + Math.round((1 - landPulse) * 56 * unit),
                height: cardH + Math.round((1 - landPulse) * 56 * unit),
                borderRadius: radius + Math.round((1 - landPulse) * 18 * unit),
                border: `1.5px solid ${alpha(BEAM_HEX, 0.65 * landPulse)}`,
                pointerEvents: 'none',
              }}
            />
          )}

          {/* HERO CARD — High-contrast warm porcelain card bursting out of the darkroom */}
          <div
            style={{
              position: 'absolute',
              left: heroPos.x,
              top: heroPos.y,
              width: cardW,
              height: cardH,
              transformOrigin: 'center center',
              transform: isHoldFlat
                ? undefined
                : `translateZ(${(liftZ + 3).toFixed(2)}px) scale(${heroScale.toFixed(4)})`,
            }}
          >
            {/* Machined lower thickness slab visible during lift */}
            {lift > 0.02 && (
              <div
                style={{
                  position: 'absolute',
                  left: 1,
                  right: 1,
                  top: Math.round(6 * unit * lift),
                  bottom: -Math.round(6 * unit * lift),
                  borderRadius: radius,
                  background: isHeroLight
                    ? 'linear-gradient(180deg, #C8C4BA 0%, #8C887E 100%)'
                    : `linear-gradient(180deg, ${alpha('#2A3446', 0.9)} 0%, ${alpha(palette.shadow, 0.98)} 100%)`,
                  pointerEvents: 'none',
                }}
              />
            )}

            {/* Main Hero card face */}
            <div
              style={{
                position: 'relative',
                width: '100%',
                height: '100%',
                borderRadius: radius,
                overflow: 'hidden',
                background: isHeroLight
                  ? `linear-gradient(160deg, #FFFFFF 0%, ${HERO_BG} 58%, #EDEAE2 100%)`
                  : `linear-gradient(160deg, ${palette.surfaceElevated} 0%, ${HERO_BG} 60%, ${palette.bg[2]} 100%)`,
                border: `1.5px solid ${
                  powerHoldGlow > 0.2
                    ? alpha(isDark ? BEAM_HEX : ACCENT, isHeroLight && isDark ? 0.85 : 0.45)
                    : HERO_BORDER_IDLE
                }`,
                boxShadow:
                  `${heroShadow}, ` +
                  `0 0 ${Math.round(44 * powerHoldGlow)}px ${alpha(BEAM_HEX, isDark && isHeroLight ? 0.24 * powerHoldGlow : 0.1 * powerHoldGlow)}`,
                padding: pad,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              {/* Soft upper-right specular highlight synced with spotlight cone */}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: isHeroLight
                    ? `radial-gradient(ellipse 80% 60% at 90% 4%, rgba(255,255,255,0.92) 0%, transparent 60%)`
                    : `radial-gradient(ellipse 85% 65% at 88% 8%, ${alpha(BEAM_HEX, 0.12)} 0%, transparent 62%)`,
                  pointerEvents: 'none',
                }}
              />

              {/* Subtle warm-dark shroud INSIDE card face while spotlight hasn't locked yet (prevents early white glare) */}
              {heroSpotReveal < 0.998 && (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background: `rgb(${SHROUD_RGB})`,
                    opacity: (1 - heroSpotReveal) * (isDark ? 0.88 : 0.55),
                    pointerEvents: 'none',
                    zIndex: 6,
                  }}
                />
              )}

              {/* Top row: module tag + pine-green live status pill */}
              <div
                style={{
                  position: 'relative',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div style={{display: 'flex', flexDirection: 'column', gap: Math.round(2 * unit)}}>
                  <span
                    style={{
                      fontFamily: FONT_STACKS.sans,
                      fontSize: Math.round(12 * unit),
                      fontWeight: FONT_WEIGHTS.label,
                      letterSpacing: '0.08em',
                      color: powerHoldGlow > 0.3 ? ACCENT : HERO_MUTED,
                    }}
                  >
                    {props.heroTag}
                  </span>
                  <span
                    style={{
                      fontFamily: FONT_STACKS.sans,
                      fontSize: Math.round(18 * unit),
                      fontWeight: FONT_WEIGHTS.title,
                      color: HERO_INK,
                      letterSpacing: '-0.015em',
                    }}
                  >
                    {props.heroTitle}
                  </span>
                </div>

                <div
                  style={{
                    position: 'relative',
                    display: 'flex',
                    alignItems: 'center',
                    gap: Math.round(6 * unit),
                    padding: `${Math.round(5 * unit)}px ${Math.round(10 * unit)}px`,
                    borderRadius: 999,
                    background: alpha(STATUS_GREEN, 0.08 + 0.06 * statusAwake),
                    border: `1px solid ${alpha(STATUS_GREEN, 0.18 + 0.28 * statusAwake)}`,
                    fontFamily: FONT_STACKS.sans,
                    fontSize: Math.round(12 * unit),
                    fontWeight: FONT_WEIGHTS.label,
                    color: statusAwake > 0.35 ? STATUS_GREEN : HERO_MUTED,
                  }}
                >
                  <span
                    style={{
                      position: 'relative',
                      width: Math.round(7 * unit),
                      height: Math.round(7 * unit),
                      borderRadius: 999,
                      background: statusAwake > 0.35 ? STATUS_GREEN : HERO_MUTED,
                    }}
                  >
                    {statusPing > 0.02 && statusPing < 0.98 && (
                      <span
                        style={{
                          position: 'absolute',
                          inset: -Math.round(statusPing * 8 * unit),
                          borderRadius: 999,
                          border: `1.5px solid ${alpha(STATUS_GREEN, (1 - statusPing) * 0.85)}`,
                        }}
                      />
                    )}
                  </span>
                  <span>{props.heroStatus}</span>
                </div>
              </div>

              {/* Center row: Deep-ink KPI + caramel-amber live trend curve */}
              <div
                style={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'flex-end',
                  justifyContent: 'space-between',
                  gap: Math.round(14 * unit),
                }}
              >
                <div style={{flexShrink: 0}}>
                  <div
                    style={{
                      fontFamily: FONT_STACKS.sans,
                      fontSize: Math.round((isPortrait ? 44 : 46) * unit),
                      fontWeight: FONT_WEIGHTS.display,
                      letterSpacing: '-0.035em',
                      lineHeight: 1,
                      color: HERO_INK,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    +{displayedMetric}
                    <span
                      style={{
                        fontSize: Math.round(24 * unit),
                        fontWeight: FONT_WEIGHTS.title,
                        color: ACCENT,
                        marginLeft: 2,
                      }}
                    >
                      %
                    </span>
                  </div>
                  <div
                    style={{
                      marginTop: Math.round(6 * unit),
                      fontFamily: FONT_STACKS.sans,
                      fontSize: Math.round(13 * unit),
                      fontWeight: FONT_WEIGHTS.label,
                      color: HERO_MUTED,
                    }}
                  >
                    {props.heroMetricLabel}
                  </div>
                </div>

                {/* Live vector cubic trend sparkline */}
                <svg
                  width={Math.round(cardW * 0.44)}
                  height={Math.round(82 * unit)}
                  viewBox="0 0 408 112"
                  style={{overflow: 'visible', flexShrink: 0}}
                >
                  <defs>
                    <linearGradient id={curveGradId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={ACCENT} stopOpacity={isHeroLight ? '0.24' : '0.34'} />
                      <stop offset="100%" stopColor={ACCENT} stopOpacity="0" />
                    </linearGradient>
                    <clipPath id={scanClipId}>
                      <rect x={0} y={-8} width={Math.max(0, curveDraw * 420)} height={128} />
                    </clipPath>
                  </defs>
                  <line x1={8} y1={36} x2={396} y2={36} stroke={HERO_RULE} strokeWidth={1} strokeDasharray="2 6" />
                  <line x1={8} y1={66} x2={396} y2={66} stroke={HERO_RULE} strokeWidth={1} strokeDasharray="2 6" />
                  <line x1={8} y1={96} x2={396} y2={96} stroke={HERO_RULE} strokeWidth={1} strokeDasharray="3 5" />
                  <g clipPath={`url(#${scanClipId})`}>
                    <path d={HERO_AREA} fill={`url(#${curveGradId})`} />
                  </g>
                  <path
                    d={HERO_CURVE}
                    fill="none"
                    stroke={ACCENT}
                    strokeWidth={3.6}
                    strokeLinecap="round"
                    strokeDasharray={HERO_CURVE_LEN}
                    strokeDashoffset={((1 - curveDraw) * HERO_CURVE_LEN).toFixed(2)}
                  />
                  {dotPop > 0.02 && (
                    <g>
                      <circle cx={396} cy={10} r={10 * Math.min(1, dotPop)} fill={alpha(ACCENT, 0.22)} />
                      <circle
                        cx={396}
                        cy={10}
                        r={5 * Math.min(1.15, dotPop)}
                        fill="#FFFFFF"
                        stroke={ACCENT}
                        strokeWidth={2.8}
                      />
                    </g>
                  )}
                </svg>
              </div>

              {/* Bottom row: 3 staggered bars — strictly 1 amber highlight + 2 restrained slate bars */}
              <div
                style={{
                  position: 'relative',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: Math.round(12 * unit),
                  paddingTop: Math.round(12 * unit),
                  borderTop: `1px solid ${HERO_RULE}`,
                }}
              >
                {SUB_METRICS.map((m, idx) => {
                  const start = 0.36 + idx * 0.03;
                  const mp = evalToken('snappy', subProgress(t, start, start + 0.1));
                  return (
                    <div key={m.label} style={{display: 'flex', flexDirection: 'column', gap: Math.round(5 * unit)}}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'baseline',
                          fontFamily: FONT_STACKS.sans,
                          fontSize: Math.round(11 * unit),
                          color: HERO_MUTED,
                        }}
                      >
                        <span>{m.label}</span>
                        <span
                          style={{
                            fontWeight: FONT_WEIGHTS.title,
                            color: mp > 0.2 ? HERO_INK : HERO_MUTED,
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          {m.display}
                        </span>
                      </div>
                      <div
                        style={{
                          height: Math.round(5 * unit),
                          borderRadius: 999,
                          background: HERO_BAR_TRACK,
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            width: `${(m.target * mp).toFixed(1)}%`,
                            height: '100%',
                            borderRadius: 999,
                            background: idx === 0 ? ACCENT : HERO_BAR_QUIET,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Vertical optical scan light sweep energizing the porcelain card */}
              {scanActive && scanEnv > 0.01 && (
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: `${(-18 + scanP * 136).toFixed(2)}%`,
                    height: Math.round(64 * unit),
                    pointerEvents: 'none',
                    opacity: scanEnv,
                    background: `linear-gradient(180deg, transparent 0%, ${alpha(ACCENT, 0.22)} 42%, ${alpha('#FFFFFF', 0.85)} 58%, transparent 100%)`,
                  }}
                />
              )}
            </div>

            {/* Precision optical reticle corners in restrained warm white / amber */}
            {cornerBracketIn > 0.02 && (
              <svg
                width={cardW + 18 * unit}
                height={cardH + 18 * unit}
                viewBox={`0 0 ${cardW + 18 * unit} ${cardH + 18 * unit}`}
                style={{
                  position: 'absolute',
                  left: -9 * unit,
                  top: -9 * unit,
                  pointerEvents: 'none',
                  opacity: cornerBracketIn * (isHoldFlat ? 0.65 : 0.9),
                }}
              >
                {(() => {
                  const W = cardW + 18 * unit;
                  const H = cardH + 18 * unit;
                  const L = 16 * unit;
                  const c = alpha(isDark ? ACCENT : HERO_INK, 0.88);
                  return (
                    <g fill="none" stroke={c} strokeWidth={1.8} strokeLinecap="round">
                      <path d={`M 2 ${L} V 6 Q 2 2 6 2 H ${L}`} />
                      <path d={`M ${W - L} 2 H ${W - 6} Q ${W - 2} 2 ${W - 2} 6 V ${L}`} />
                      <path d={`M 2 ${H - L} V ${H - 6} Q 2 ${H - 2} 6 ${H - 2} H ${L}`} />
                      <path d={`M ${W - L} ${H - 2} H ${W - 6} Q ${W - 2} ${H - 2} ${W - 2} ${H - 6} V ${H - L}`} />
                    </g>
                  );
                })()}
              </svg>
            )}
          </div>
        </div>
      </AbsoluteFill>

      {/* Layer 3a: Screen-space radial patrol spotlight shroud (multiply) */}
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          mixBlendMode: 'multiply',
          opacity: lamp * (1 - cardLight),
          background: `radial-gradient(${poolRx.toFixed(1)}px ${poolRy.toFixed(1)}px at ${spotScreenX.toFixed(1)}px ${spotScreenY.toFixed(1)}px, rgba(${SHROUD_RGB},0) 0%, rgba(${SHROUD_RGB},0) 20%, rgba(${SHROUD_RGB},${(shroudAlpha * 0.34).toFixed(3)}) 40%, rgba(${SHROUD_RGB},${(shroudAlpha * 0.78).toFixed(3)}) 62%, rgba(${SHROUD_RGB},${shroudAlpha.toFixed(3)}) 100%)`,
        }}
      />

      {/* Focused hot-spot pool highlight (makes the roaming beam undeniably bright & focused!) */}
      {cardLight < 0.99 && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            mixBlendMode: isDark ? 'screen' : 'soft-light',
            opacity: lamp * (1 - cardLight) * (isDark ? 0.92 : 0.45),
            background: `radial-gradient(${(poolRx * 0.95).toFixed(1)}px ${(poolRy * 0.95).toFixed(1)}px at ${spotScreenX.toFixed(1)}px ${spotScreenY.toFixed(1)}px, rgba(${BEAM_RGB},0.34) 0%, rgba(${BEAM_RGB},0.14) 36%, rgba(${BEAM_RGB},0) 76%)`,
          }}
        />
      )}

      {/* Pre-ignition darkroom veil */}
      {lamp < 0.999 && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            background: `rgb(${SHROUD_RGB})`,
            opacity: (isDark ? 0.92 : 0.65) * (1 - lamp),
          }}
        />
      )}

      {/* Layer 3b: Dual-layer volumetric spotlight cone (soft outer haze + crisp inner core beam) */}
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          mixBlendMode: isDark ? 'screen' : 'soft-light',
          opacity: coneOpacity,
        }}
      >
        {/* Soft outer volumetric scatter */}
        <div style={{position: 'absolute', inset: 0, filter: `blur(${Math.round(28 * unit)}px)`}}>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              clipPath: `polygon(${outerConePoly})`,
              background: `linear-gradient(198deg, rgba(${BEAM_RGB},0.34) 0%, rgba(${BEAM_RGB},0.16) 52%, rgba(${BEAM_RGB},0.05) 78%, rgba(${BEAM_RGB},0) 100%)`,
            }}
          />
        </div>
        {/* Focused inner optical core beam */}
        <div style={{position: 'absolute', inset: 0, filter: `blur(${Math.round(14 * unit)}px)`}}>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              clipPath: `polygon(${innerConePoly})`,
              background: `linear-gradient(198deg, rgba(${BEAM_RGB},0.46) 0%, rgba(${BEAM_RGB},0.22) 50%, rgba(${BEAM_RGB},0.06) 76%, rgba(${BEAM_RGB},0) 100%)`,
            }}
          />
        </div>
        {/* Dust drifting inside the light cone (stageFrame driven -> freezes cleanly in qa:jitter) */}
        <div style={{position: 'absolute', inset: 0, clipPath: `polygon(${outerConePoly})`}}>
          <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
            {Array.from({length: 28}, (_, i) => {
              const bx = hash01(47 * 13 + i * 3.17) * width;
              const by = hash01(47 * 19 + i * 5.91) * height;
              const vx = (0.14 + hash01(i * 2.31) * 0.35) * unit;
              const vy = (0.12 + hash01(i * 4.19) * 0.38) * unit;
              const r = (1.1 + hash01(i * 7.03) * 1.9) * unit;
              const ph = hash01(i * 11.41) * Math.PI * 2;
              const x = (((bx + bgF30 * vx * (i % 2 === 0 ? 1 : -1)) % width) + width) % width;
              const y = (((by - bgF30 * vy) % height) + height) % height;
              const op = 0.24 + 0.42 * (0.5 + 0.5 * Math.sin(bgF30 / 18 + ph));
              return (
                <circle
                  key={i}
                  cx={x.toFixed(1)}
                  cy={y.toFixed(1)}
                  r={r.toFixed(2)}
                  fill={BEAM_HEX}
                  opacity={op.toFixed(3)}
                />
              );
            })}
          </svg>
        </div>
      </AbsoluteFill>

      {/* Layer 5: Self-lit Brand Aperture Mark + Editorial Headline ABOVE the shroud */}
      {t >= 0.295 && (
        <div style={{...noteStyle, pointerEvents: 'none'}}>
          {/* Protective radial dark backdrop keeps copy razor-clean without overlapping Hero card edge */}
          <div
            style={{
              position: 'absolute',
              left: isPortrait ? '-12%' : '-14%',
              right: isPortrait ? '-12%' : '12%',
              top: isPortrait ? '-36%' : '-42%',
              bottom: isPortrait ? '-42%' : '-42%',
              background: `radial-gradient(ellipse 68% 68% at ${isPortrait ? '50%' : '42%'} 50%, rgba(${SHROUD_RGB},0.98) 0%, rgba(${SHROUD_RGB},0.94) 50%, rgba(${SHROUD_RGB},0.45) 74%, rgba(${SHROUD_RGB},0) 100%)`,
              opacity: brandIn,
            }}
          />

          {/* OpenMotion-Cards brand eyebrow with minimal geometric aperture icon */}
          <div style={{position: 'relative', overflow: 'hidden', paddingBottom: 4}}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: Math.round(9 * unit),
                fontFamily: FONT_STACKS.sans,
                fontSize: Math.round((isPortrait ? 21 : 18) * unit),
                fontWeight: FONT_WEIGHTS.title,
                letterSpacing: '0.06em',
                color: isDark ? '#F2F1EC' : palette.ink,
                transform:
                  Math.abs(1 - brandIn) < 0.0005
                    ? undefined
                    : `translateY(${((1 - brandIn) * 120).toFixed(2)}%)`,
              }}
            >
              <BrandApertureMark
                size={Math.round((isPortrait ? 22 : 20) * unit)}
                ringColor={isDark ? '#F2F1EC' : palette.ink}
                coreColor={ACCENT}
              />
              <span>{props.brandName}</span>
            </div>
          </div>

          {/* Line 1 */}
          <div
            style={{
              position: 'relative',
              overflow: 'hidden',
              marginTop: Math.round(18 * unit),
              paddingTop: Math.round(4 * unit),
              paddingBottom: Math.round(6 * unit),
              width: isPortrait ? '100%' : undefined,
              textAlign: isPortrait ? 'center' : 'left',
            }}
          >
            <div
              style={{
                fontFamily: FONT_STACKS.sans,
                fontSize: headlineFontSize,
                fontWeight: FONT_WEIGHTS.display,
                lineHeight: 1.12,
                letterSpacing: '-0.03em',
                color: isDark ? '#F5F4F0' : palette.ink,
                transform:
                  Math.abs(1 - line1In) < 0.0005
                    ? undefined
                    : `translateY(${((1 - line1In) * 118).toFixed(2)}%)`,
              }}
            >
              {props.headlineLine1}
            </div>
          </div>

          {/* Line 2 with signature caramel-amber dry-brush MarkerStroke */}
          <div
            style={{
              position: 'relative',
              marginTop: Math.round(4 * unit),
              display: 'inline-block',
            }}
          >
            <div
              style={{
                position: 'absolute',
                left: -Math.round(5 * unit),
                bottom: -Math.round(2 * unit),
                zIndex: 0,
              }}
            >
              <MarkerStroke
                width={markerWidth}
                thickness={Math.round(headlineFontSize * 0.34)}
                progress={markerIn}
                color={ACCENT}
                opacity={isDark ? 0.56 : 0.32}
                seed={47}
                slant={1.5}
                roughness={1.2}
              />
            </div>
            <div
              style={{
                position: 'relative',
                zIndex: 1,
                overflow: 'hidden',
                paddingTop: Math.round(4 * unit),
                paddingBottom: Math.round(8 * unit),
              }}
            >
              <div
                style={{
                  fontFamily: FONT_STACKS.sans,
                  fontSize: headlineFontSize,
                  fontWeight: FONT_WEIGHTS.display,
                  lineHeight: 1.12,
                  letterSpacing: '-0.03em',
                  color: isDark ? '#FFFFFF' : palette.ink,
                  transform:
                    Math.abs(1 - line2In) < 0.0005
                      ? undefined
                      : `translateY(${((1 - line2In) * 118).toFixed(2)}%)`,
                }}
              >
                {props.headlineLine2}
              </div>
            </div>
          </div>

          {/* Subline */}
          {props.subline.trim().length > 0 && (
            <div
              style={{
                position: 'relative',
                overflow: 'hidden',
                marginTop: Math.round(20 * unit),
                paddingBottom: 4,
                width: isPortrait ? '100%' : undefined,
                textAlign: isPortrait ? 'center' : 'left',
              }}
            >
              <div
                style={{
                  fontFamily: FONT_STACKS.sans,
                  fontSize: Math.round((isPortrait ? 26 : 22) * unit),
                  fontWeight: FONT_WEIGHTS.body,
                  lineHeight: 1.5,
                  color: isDark ? alpha('#F2F1EC', 0.78) : palette.inkMuted,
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
      )}
    </AbsoluteFill>
  );

  return (
    <MotionStage
      palette={props.palette as PaletteName}
      breathZoom={0.014}
      gridOpacity={isDark ? 0.06 : 0.05}
      dustCount={isPortrait ? 8 : 12}
      seed={47}
      grain={isDark ? 0.035 : 0.025}
    >
      <AudioCueTrack cues={m047Meta.sfxCues} muted={props.muted} />
      {exitP > 0 ? (
        <MaskReveal mode="aperture" progress={1 - exitP} tokenId="exit">
          {contentTree}
        </MaskReveal>
      ) : (
        contentTree
      )}
    </MotionStage>
  );
};
