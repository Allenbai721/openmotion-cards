import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {
  AudioCueTrack,
  MotionStage,
  alpha,
  clamp01,
  cubicBezier,
  mix,
  recommendPalette,
  smootherstep,
  softShadow,
  subProgress,
  toF30,
  useMotionStage,
  useStageFrame,
} from '../../../primitives';
import {FONT_STACKS, FONT_WEIGHTS, type PaletteName, type PaletteTokens} from '../../../tokens';
import {m104Meta, type M104Props} from './meta';

// ── Motion physics curves (calibrated against OverheadTabletopDrop) ──
const PAN_EASE = cubicBezier(0.22, 1, 0.36, 1);
const DIVE_ROT = cubicBezier(0.36, 0, 0.12, 1); // zero-velocity start → fast plunge → long settle
const DIVE_SCALE = cubicBezier(0.45, -0.18, 0.12, 1); // ~5% anticipation pullback before dive
const SNAP_OVER = cubicBezier(0.22, 1.24, 0.36, 1); // subtle crisp slot settle

// ── Timeline (132f @ 30fps, 100% foreground settle by f70 = 0.53) ──
const PAN_END = 28;
const PICK_START = 26;
const PICK_END = 36;
const DROP_START = 38;
const DROP_END = 60;
const SETTLE_END = 65; // 3D strips cleanly to razor-sharp native 2D at f66
const SLOT_START = 61;
const SLOT_END = 70; // t = 0.530, well under 0.54 hold gate

const ramp = (f: number, a: number, b: number, ease = smootherstep) =>
  ease(subProgress(f, a, b));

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

// ── Board 01: Physics & Bezier Calibration Desk (pure vector) ──
const PhysicsBoard: React.FC<{p: PaletteTokens; isPortraitLayout?: boolean}> = ({
  p,
  isPortraitLayout = false,
}) => {
  if (isPortraitLayout) {
    return (
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          background: `linear-gradient(165deg, ${p.surfaceElevated} 0%, ${p.surface} 52%, ${p.bg[2]} 100%)`,
          borderRadius: 28,
          border: `1px solid ${alpha(p.ink, 0.12)}`,
          padding: '56px 52px',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          color: p.ink,
          fontFamily: FONT_STACKS.sans,
          overflow: 'hidden',
        }}
      >
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <div
            style={{
              fontFamily: FONT_STACKS.mono,
              fontSize: 20,
              letterSpacing: '0.2em',
              color: p.accent,
              fontWeight: FONT_WEIGHTS.label,
            }}
          >
            01 // PHYSICS ENGINE
          </div>
          <div style={{fontFamily: FONT_STACKS.mono, fontSize: 18, color: p.inkMuted, letterSpacing: '0.12em'}}>
            60 FPS
          </div>
        </div>

        <div style={{marginTop: 48}}>
          <div
            style={{
              fontSize: 80,
              fontWeight: FONT_WEIGHTS.display,
              letterSpacing: '-0.04em',
              lineHeight: 1.0,
              color: p.ink,
            }}
          >
            Weighted
            <br />
            <span style={{fontFamily: FONT_STACKS.serif, fontStyle: 'italic', fontWeight: 400, color: p.accent}}>
              momentum.
            </span>
          </div>
          <div style={{marginTop: 28, fontSize: 26, color: p.inkMuted, lineHeight: 1.48}}>
            Analytical spring oscillators and hand-tuned easing curves govern every entrance and settle.
          </div>
          <div style={{display: 'flex', gap: 14, marginTop: 36}}>
            {[
              {k: 'CURVE', v: '0.16, 1, 0.3, 1'},
              {k: 'DAMPING', v: 'ζ 0.84'},
              {k: 'STIFF', v: '220 N/m'},
            ].map((item) => (
              <div
                key={item.k}
                style={{
                  flex: 1,
                  padding: '18px 18px',
                  borderRadius: 14,
                  background: alpha(p.bg[2], 0.72),
                  border: `1px solid ${p.hairline}`,
                }}
              >
                <div style={{fontFamily: FONT_STACKS.mono, fontSize: 16, color: p.inkSubtle, letterSpacing: '0.14em'}}>
                  {item.k}
                </div>
                <div style={{fontFamily: FONT_STACKS.mono, fontSize: 21, color: p.ink, marginTop: 8}}>
                  {item.v}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div
          style={{
            marginTop: 44,
            borderRadius: 22,
            background: p.bg[2],
            border: `1px solid ${p.hairline}`,
            padding: '32px 30px',
            boxSizing: 'border-box',
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div style={{fontFamily: FONT_STACKS.mono, fontSize: 18, color: p.inkMuted, letterSpacing: '0.16em'}}>
            VELOCITY RESPONSE
          </div>
          <svg viewBox="0 0 680 440" style={{width: '100%', flex: 1, marginTop: 18}}>
            {[0, 1, 2, 3, 4].map((i) => (
              <line key={`h${i}`} x1={32} x2={648} y1={32 + i * 94} y2={32 + i * 94} stroke={p.hairline} strokeWidth={1.5} />
            ))}
            {[0, 1, 2, 3, 4].map((i) => (
              <line key={`v${i}`} x1={32 + i * 154} x2={32 + i * 154} y1={32} y2={408} stroke={p.hairline} strokeWidth={1.5} />
            ))}
            <line x1={32} y1={408} x2={648} y2={32} stroke={alpha(p.inkMuted, 0.25)} strokeWidth={2} strokeDasharray="8 10" />
            <line x1={32} y1={408} x2={132} y2={32} stroke={alpha(p.accent, 0.55)} strokeWidth={2.5} />
            <line x1={648} y1={32} x2={220} y2={32} stroke={alpha(p.accentSecondary, 0.55)} strokeWidth={2.5} />
            <path d="M 32 408 C 132 32, 220 32, 648 32" fill="none" stroke={p.accent} strokeWidth={6} strokeLinecap="round" />
            <path
              d="M 32 408 C 156 346, 220 112, 344 52 C 406 24, 468 60, 528 36 C 580 28, 616 32, 648 32"
              fill="none"
              stroke={alpha(p.accentSecondary, 0.72)}
              strokeWidth={3.5}
              strokeLinecap="round"
            />
            <circle cx={132} cy={32} r={10} fill={p.accent} />
            <circle cx={220} cy={32} r={10} fill={p.accentSecondary} />
            <circle cx={32} cy={408} r={9} fill={p.ink} />
            <circle cx={648} cy={32} r={9} fill={p.ink} />
          </svg>
        </div>

        <div
          style={{
            marginTop: 32,
            borderTop: `1px solid ${p.hairline}`,
            paddingTop: 22,
            display: 'flex',
            justifyContent: 'space-between',
            fontFamily: FONT_STACKS.mono,
            fontSize: 17,
            color: p.inkSubtle,
            letterSpacing: '0.14em',
          }}
        >
          <span>CALIBRATION · A1</span>
          <span>VECTOR NATIVE</span>
        </div>
      </div>
    );
  }

  return (
  <div
    style={{
      position: 'absolute',
      inset: 0,
      background: `linear-gradient(155deg, ${p.surfaceElevated} 0%, ${p.surface} 100%)`,
      color: p.ink,
      fontFamily: FONT_STACKS.sans,
      padding: '84px 96px',
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
    }}
  >
    <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
      <div
        style={{
          fontFamily: FONT_STACKS.mono,
          fontSize: 28,
          letterSpacing: '0.2em',
          color: p.accent,
          fontWeight: FONT_WEIGHTS.label,
        }}
      >
        01 // PHYSICS ENGINE
      </div>
      <div style={{fontFamily: FONT_STACKS.mono, fontSize: 26, color: p.inkMuted, letterSpacing: '0.1em'}}>
        60 FPS · EASE PROFILE
      </div>
    </div>

    <div style={{display: 'flex', gap: 72, alignItems: 'center', flex: 1, marginTop: 48}}>
      <div style={{flex: 1}}>
        <div
          style={{
            fontSize: 96,
            fontWeight: FONT_WEIGHTS.display,
            letterSpacing: '-0.04em',
            lineHeight: 1.02,
            color: p.ink,
          }}
        >
          Weighted
          <br />
          <span style={{fontFamily: FONT_STACKS.serif, fontStyle: 'italic', fontWeight: 400}}>
            momentum.
          </span>
        </div>
        <div style={{marginTop: 36, fontSize: 32, color: p.inkMuted, lineHeight: 1.45, maxWidth: 540}}>
          Analytical spring oscillators and hand-tuned easing curves govern every entrance and settle.
        </div>
        <div style={{display: 'flex', gap: 20, marginTop: 48}}>
          {[
            {k: 'CURVE', v: '0.16, 1, 0.3, 1'},
            {k: 'DAMPING', v: 'ζ 0.84'},
            {k: 'STIFFNESS', v: '220 N/m'},
          ].map((item) => (
            <div
              key={item.k}
              style={{
                padding: '20px 28px',
                borderRadius: 14,
                background: alpha(p.bg[2], 0.6),
                border: `1px solid ${p.hairline}`,
              }}
            >
              <div style={{fontFamily: FONT_STACKS.mono, fontSize: 20, color: p.inkSubtle, letterSpacing: '0.14em'}}>
                {item.k}
              </div>
              <div style={{fontFamily: FONT_STACKS.mono, fontSize: 28, color: p.ink, marginTop: 8}}>
                {item.v}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Live Bezier Curve Vector Panel */}
      <div
        style={{
          width: 780,
          height: 600,
          borderRadius: 24,
          background: p.bg[2],
          border: `1px solid ${p.hairline}`,
          padding: 48,
          boxSizing: 'border-box',
          position: 'relative',
        }}
      >
        <div style={{fontFamily: FONT_STACKS.mono, fontSize: 22, color: p.inkMuted, letterSpacing: '0.16em'}}>
          VELOCITY RESPONSE
        </div>
        <svg viewBox="0 0 680 460" style={{width: '100%', height: 460, marginTop: 24}}>
          {[0, 1, 2, 3, 4].map((i) => (
            <line
              key={`h${i}`}
              x1={40}
              x2={640}
              y1={40 + i * 95}
              y2={40 + i * 95}
              stroke={p.hairline}
              strokeWidth={1.5}
            />
          ))}
          {[0, 1, 2, 3, 4].map((i) => (
            <line
              key={`v${i}`}
              x1={40 + i * 150}
              x2={40 + i * 150}
              y1={40}
              y2={420}
              stroke={p.hairline}
              strokeWidth={1.5}
            />
          ))}
          {/* Reference linear */}
          <line x1={40} y1={420} x2={640} y2={40} stroke={alpha(p.inkMuted, 0.25)} strokeWidth={2} strokeDasharray="8 10" />
          {/* Tangent handles */}
          <line x1={40} y1={420} x2={136} y2={40} stroke={alpha(p.accent, 0.55)} strokeWidth={2.5} />
          <line x1={640} y1={40} x2={220} y2={40} stroke={alpha(p.accentSecondary, 0.55)} strokeWidth={2.5} />
          {/* Primary easing curve */}
          <path
            d="M 40 420 C 136 40, 220 40, 640 40"
            fill="none"
            stroke={p.accent}
            strokeWidth={6}
            strokeLinecap="round"
          />
          {/* Secondary harmonic curve */}
          <path
            d="M 40 420 C 160 360, 220 120, 340 60 C 400 32, 460 66, 520 44 C 570 36, 610 40, 640 40"
            fill="none"
            stroke={alpha(p.accentSecondary, 0.72)}
            strokeWidth={3.5}
            strokeLinecap="round"
          />
          {/* Control nodes */}
          <circle cx={136} cy={40} r={10} fill={p.accent} />
          <circle cx={220} cy={40} r={10} fill={p.accentSecondary} />
          <circle cx={40} cy={420} r={9} fill={p.ink} />
          <circle cx={640} cy={40} r={9} fill={p.ink} />
        </svg>
      </div>
    </div>

    <div
      style={{
        borderTop: `1px solid ${p.hairline}`,
        paddingTop: 28,
        display: 'flex',
        justifyContent: 'space-between',
        fontFamily: FONT_STACKS.mono,
        fontSize: 22,
        color: p.inkSubtle,
        letterSpacing: '0.14em',
      }}
    >
      <span>CALIBRATION BOARD · A1</span>
      <span>VECTOR NATIVE</span>
    </div>
  </div>
  );
};

// ── Board 03: Telemetry & Frame Timing Board (pure vector) ──
const SPECTRUM = [0.34, 0.52, 0.44, 0.78, 0.62, 0.94, 0.72, 0.88, 0.56, 0.82, 0.48, 0.68, 0.42, 0.58, 0.36, 0.5, 0.28];
const TelemetryBoard: React.FC<{p: PaletteTokens; isPortraitLayout?: boolean}> = ({
  p,
  isPortraitLayout = false,
}) => {
  if (isPortraitLayout) {
    return (
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          background: `linear-gradient(165deg, ${p.surfaceElevated} 0%, ${p.surface} 52%, ${p.bg[2]} 100%)`,
          borderRadius: 28,
          border: `1px solid ${alpha(p.ink, 0.12)}`,
          padding: '56px 52px',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          color: p.ink,
          fontFamily: FONT_STACKS.sans,
          overflow: 'hidden',
        }}
      >
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <div
            style={{
              fontFamily: FONT_STACKS.mono,
              fontSize: 20,
              letterSpacing: '0.2em',
              color: p.accentSecondary,
              fontWeight: FONT_WEIGHTS.label,
            }}
          >
            03 // TELEMETRY
          </div>
          <div style={{fontFamily: FONT_STACKS.mono, fontSize: 18, color: p.inkMuted, letterSpacing: '0.12em'}}>
            DUAL-ASPECT
          </div>
        </div>

        <div
          style={{
            marginTop: 44,
            borderRadius: 22,
            background: p.bg[2],
            border: `1px solid ${p.hairline}`,
            padding: '38px 34px',
            display: 'flex',
            flexDirection: 'column',
            gap: 28,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline'}}>
            <div style={{fontSize: 52, fontWeight: FONT_WEIGHTS.title, letterSpacing: '-0.03em'}}>
              Frame Telemetry
            </div>
            <div style={{fontFamily: FONT_STACKS.mono, fontSize: 20, color: p.accent}}>132 F</div>
          </div>
          <div style={{display: 'flex', alignItems: 'flex-end', gap: 12, height: 340}}>
            {SPECTRUM.map((h, i) => (
              <div
                key={i}
                style={{
                  flex: 1,
                  height: `${Math.round(h * 100)}%`,
                  borderRadius: 7,
                  background:
                    i === 5 || i === 7
                      ? p.accent
                      : i % 3 === 0
                        ? alpha(p.accentSecondary, 0.72)
                        : alpha(p.ink, 0.24),
                }}
              />
            ))}
          </div>
          <div style={{display: 'flex', gap: 12}}>
            <div style={{flex: 6, height: 10, borderRadius: 5, background: alpha(p.ink, 0.28)}} />
            <div style={{flex: 3, height: 10, borderRadius: 5, background: alpha(p.ink, 0.72)}} />
            <div style={{flex: 1, height: 10, borderRadius: 5, background: p.accent}} />
          </div>
        </div>

        <div
          style={{
            marginTop: 30,
            flex: 1,
            borderRadius: 22,
            background: p.bg[2],
            border: `1px solid ${p.hairline}`,
            padding: '36px 34px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div style={{fontFamily: FONT_STACKS.mono, fontSize: 18, color: p.inkMuted, letterSpacing: '0.16em'}}>
            VIEWPORT ENVELOPES
          </div>
          <div style={{display: 'flex', gap: 38, alignItems: 'center', justifyContent: 'center', flex: 1}}>
            <div
              style={{
                width: 240,
                height: 135,
                borderRadius: 12,
                border: `2px solid ${alpha(p.ink, 0.45)}`,
                padding: 16,
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div style={{flex: 1, border: `1.5px dashed ${p.accent}`, borderRadius: 6}} />
              <div style={{fontFamily: FONT_STACKS.mono, fontSize: 17, color: p.inkMuted, marginTop: 8, textAlign: 'center'}}>
                16:9
              </div>
            </div>
            <div
              style={{
                width: 156,
                height: 276,
                borderRadius: 12,
                border: `2px solid ${alpha(p.ink, 0.45)}`,
                padding: '26px 26px 46px 12px',
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div style={{flex: 1, border: `1.5px dashed ${p.accentSecondary}`, borderRadius: 6}} />
              <div style={{fontFamily: FONT_STACKS.mono, fontSize: 17, color: p.inkMuted, marginTop: 10, textAlign: 'center'}}>
                9:16
              </div>
            </div>
          </div>
          <div style={{fontFamily: FONT_STACKS.mono, fontSize: 17, color: p.inkSubtle, letterSpacing: '0.14em'}}>
            60 / 30 / 10 COLOR BUDGET
          </div>
        </div>

        <div
          style={{
            marginTop: 32,
            borderTop: `1px solid ${p.hairline}`,
            paddingTop: 22,
            display: 'flex',
            justifyContent: 'space-between',
            fontFamily: FONT_STACKS.mono,
            fontSize: 17,
            color: p.inkSubtle,
            letterSpacing: '0.14em',
          }}
        >
          <span>DIAGNOSTIC · C3</span>
          <span>COLOR VERIFIED</span>
        </div>
      </div>
    );
  }

  return (
  <div
    style={{
      position: 'absolute',
      inset: 0,
      background: `linear-gradient(155deg, ${p.surfaceElevated} 0%, ${p.surface} 100%)`,
      color: p.ink,
      fontFamily: FONT_STACKS.sans,
      padding: '84px 96px',
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
    }}
  >
    <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
      <div
        style={{
          fontFamily: FONT_STACKS.mono,
          fontSize: 28,
          letterSpacing: '0.2em',
          color: p.accentSecondary,
          fontWeight: FONT_WEIGHTS.label,
        }}
      >
        03 // TELEMETRY &amp; SAFE ZONES
      </div>
      <div style={{fontFamily: FONT_STACKS.mono, fontSize: 26, color: p.inkMuted, letterSpacing: '0.1em'}}>
        DUAL-ASPECT READY
      </div>
    </div>

    <div style={{display: 'flex', gap: 60, alignItems: 'stretch', flex: 1, marginTop: 48}}>
      {/* Spectrum panel */}
      <div
        style={{
          flex: 1.35,
          borderRadius: 24,
          background: p.bg[2],
          border: `1px solid ${p.hairline}`,
          padding: 48,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline'}}>
          <div style={{fontSize: 52, fontWeight: FONT_WEIGHTS.title, letterSpacing: '-0.03em'}}>
            Frame Telemetry
          </div>
          <div style={{fontFamily: FONT_STACKS.mono, fontSize: 24, color: p.accent}}>132 F · 4.4 S</div>
        </div>
        <div style={{display: 'flex', alignItems: 'flex-end', gap: 16, height: 320, marginTop: 28}}>
          {SPECTRUM.map((h, i) => (
            <div
              key={i}
              style={{
                flex: 1,
                height: `${Math.round(h * 100)}%`,
                borderRadius: 8,
                background:
                  i === 5 || i === 7
                    ? p.accent
                    : i % 3 === 0
                      ? alpha(p.accentSecondary, 0.72)
                      : alpha(p.ink, 0.24),
              }}
            />
          ))}
        </div>
        <div style={{display: 'flex', gap: 14, marginTop: 24}}>
          <div style={{flex: 6, height: 10, borderRadius: 5, background: alpha(p.ink, 0.28)}} />
          <div style={{flex: 3, height: 10, borderRadius: 5, background: alpha(p.ink, 0.72)}} />
          <div style={{flex: 1, height: 10, borderRadius: 5, background: p.accent}} />
        </div>
      </div>

      {/* Safe-frame schematic */}
      <div
        style={{
          flex: 0.9,
          borderRadius: 24,
          background: p.bg[2],
          border: `1px solid ${p.hairline}`,
          padding: 48,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <div style={{fontFamily: FONT_STACKS.mono, fontSize: 22, color: p.inkMuted, letterSpacing: '0.16em'}}>
          VIEWPORT ENVELOPES
        </div>
        <div style={{display: 'flex', gap: 36, alignItems: 'center', justifyContent: 'center', flex: 1}}>
          <div
            style={{
              width: 240,
              height: 135,
              borderRadius: 12,
              border: `2px solid ${alpha(p.ink, 0.45)}`,
              padding: 16,
              boxSizing: 'border-box',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div style={{flex: 1, border: `1.5px dashed ${p.accent}`, borderRadius: 6}} />
            <div style={{fontFamily: FONT_STACKS.mono, fontSize: 18, color: p.inkMuted, marginTop: 8, textAlign: 'center'}}>
              16:9
            </div>
          </div>
          <div
            style={{
              width: 146,
              height: 260,
              borderRadius: 12,
              border: `2px solid ${alpha(p.ink, 0.45)}`,
              padding: '26px 24px 44px 12px',
              boxSizing: 'border-box',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div style={{flex: 1, border: `1.5px dashed ${p.accentSecondary}`, borderRadius: 6}} />
            <div style={{fontFamily: FONT_STACKS.mono, fontSize: 18, color: p.inkMuted, marginTop: 10, textAlign: 'center'}}>
              9:16
            </div>
          </div>
        </div>
        <div style={{fontFamily: FONT_STACKS.mono, fontSize: 20, color: p.inkSubtle, letterSpacing: '0.12em'}}>
          60 / 30 / 10 COLOR BUDGET
        </div>
      </div>
    </div>

    <div
      style={{
        borderTop: `1px solid ${p.hairline}`,
        paddingTop: 28,
        display: 'flex',
        justifyContent: 'space-between',
        fontFamily: FONT_STACKS.mono,
        fontSize: 22,
        color: p.inkSubtle,
        letterSpacing: '0.14em',
      }}
    >
      <span>DIAGNOSTIC BOARD · C3</span>
      <span>COLOR VERIFIED</span>
    </div>
  </div>
  );
};

// ── Board 02 (Hero): Director Studio Board (1920×1080 design coordinates) ──
const TIMELINE_TRACKS = [
  {label: 'CAM', bars: [{x: 0.04, w: 0.24, name: 'Pan 62°'}, {x: 0.34, w: 0.32, name: 'Dive 3ch'}]},
  {label: 'LITE', bars: [{x: 0.08, w: 0.42, name: 'Key Spot'}]},
  {label: 'TYPE', bars: [{x: 0.46, w: 0.22, name: 'Hold Title'}]},
  {label: 'HERO', bars: [{x: 0.06, w: 0.22, name: 'Slate'}]},
];

const HeroStudioContent: React.FC<{
  p: PaletteTokens;
  brandName: string;
  eyebrow: string;
  headlineLine1: string;
  headlineLine2: string;
  subtitle: string;
  slotProgress: number;
  isPortraitLayout?: boolean;
}> = ({
  p,
  brandName,
  eyebrow,
  headlineLine1,
  headlineLine2,
  subtitle,
  slotProgress,
  isPortraitLayout = false,
}) => {
  const s = clamp01(slotProgress);
  const slotShift = mix(190, 0, slotProgress);
  const slotGlow = clamp01(0.35 + 0.65 * s);

  if (isPortraitLayout) {
    // Dedicated native 9:16 editorial poster layout inside safe contentRect
    return (
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          background: `linear-gradient(165deg, ${p.surfaceElevated} 0%, ${p.surface} 52%, ${p.bg[2]} 100%)`,
          borderRadius: 28,
          border: `1px solid ${alpha(p.ink, 0.12)}`,
          boxShadow: `${softShadow(40, p.shadow, 2.2)}, inset 0 1px 0 ${alpha(p.ink, 0.12)}`,
          padding: '56px 52px',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          overflow: 'hidden',
          fontFamily: FONT_STACKS.sans,
        }}
      >
        {/* Top bar */}
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
            <BrandApertureMark size={30} ringColor={p.ink} coreColor={p.accent} />
            <span style={{fontSize: 26, fontWeight: FONT_WEIGHTS.title, color: p.ink, letterSpacing: '0.01em'}}>
              {brandName}
            </span>
          </div>
          <span
            style={{
              fontFamily: FONT_STACKS.mono,
              fontSize: 18,
              color: p.inkMuted,
              letterSpacing: '0.14em',
            }}
          >
            SC 04
          </span>
        </div>

        {/* Hero Typography */}
        <div style={{marginTop: 52}}>
          <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
            <div style={{width: 28, height: 2, background: p.accent}} />
            <span
              style={{
                fontFamily: FONT_STACKS.mono,
                fontSize: 20,
                fontWeight: FONT_WEIGHTS.label,
                letterSpacing: '0.2em',
                color: p.accent,
              }}
            >
              {eyebrow}
            </span>
          </div>
          <div
            style={{
              marginTop: 28,
              fontSize: 82,
              fontWeight: FONT_WEIGHTS.display,
              color: p.ink,
              lineHeight: 1.0,
              letterSpacing: '-0.04em',
            }}
          >
            {headlineLine1}
            <br />
            <span
              style={{
                fontFamily: FONT_STACKS.serif,
                fontStyle: 'italic',
                fontWeight: 400,
                color: p.accent,
                letterSpacing: '-0.02em',
              }}
            >
              {headlineLine2}
            </span>
          </div>
          <div
            style={{
              marginTop: 30,
              fontSize: 26,
              fontWeight: FONT_WEIGHTS.body,
              color: p.inkMuted,
              lineHeight: 1.48,
              maxWidth: 680,
            }}
          >
            {subtitle}
          </div>
        </div>

        {/* Studio Timeline Canvas (vector) */}
        <div
          style={{
            marginTop: 48,
            borderRadius: 22,
            background: p.bg[2],
            border: `1px solid ${p.hairline}`,
            padding: '32px 30px',
            boxSizing: 'border-box',
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontFamily: FONT_STACKS.mono, fontSize: 18, color: p.ink, letterSpacing: '0.16em'}}>
              OPTICAL COMPOSER
            </span>
            <span style={{fontFamily: FONT_STACKS.mono, fontSize: 16, color: p.accent, letterSpacing: '0.12em'}}>
              FRAME LOCKED
            </span>
          </div>

          <svg viewBox="0 0 640 165" style={{width: '100%', height: 165, marginTop: 18}}>
            <line x1={20} y1={140} x2={620} y2={140} stroke={p.hairline} strokeWidth={1.5} />
            <line x1={20} y1={84} x2={620} y2={84} stroke={p.hairline} strokeWidth={1} strokeDasharray="6 8" />
            <path
              d="M 28 136 C 140 132, 210 30, 340 28 C 430 28, 495 96, 612 36"
              fill="none"
              stroke={alpha(p.ink, 0.28)}
              strokeWidth={2.5}
            />
            <path
              d="M 28 136 C 140 132, 210 30, 340 28"
              fill="none"
              stroke={p.accent}
              strokeWidth={4.5}
              strokeLinecap="round"
            />
            <polygon points="340,18 350,28 340,38 330,28" fill={p.accent} />
            <circle cx={28} cy={136} r={6} fill={p.ink} />
            <circle cx={612} cy={36} r={6} fill={alpha(p.ink, 0.55)} />
          </svg>

          <div style={{display: 'flex', flexDirection: 'column', gap: 14, marginTop: 10}}>
            {TIMELINE_TRACKS.map((track, ti) => (
              <div key={track.label} style={{display: 'flex', alignItems: 'center', gap: 14}}>
                <span
                  style={{
                    width: 58,
                    fontFamily: FONT_STACKS.mono,
                    fontSize: 16,
                    color: p.inkSubtle,
                    letterSpacing: '0.12em',
                  }}
                >
                  {track.label}
                </span>
                <div
                  style={{
                    flex: 1,
                    height: 46,
                    borderRadius: 10,
                    background: alpha(p.surfaceElevated, 0.65),
                    position: 'relative',
                    overflow: 'hidden',
                  }}
                >
                  {track.bars.map((bar) => (
                    <div
                      key={bar.name}
                      style={{
                        position: 'absolute',
                        left: `${bar.x * 100}%`,
                        width: `${bar.w * 100}%`,
                        top: 5,
                        bottom: 5,
                        borderRadius: 7,
                        background: alpha(p.ink, 0.14),
                        border: `1px solid ${alpha(p.ink, 0.1)}`,
                        paddingLeft: 12,
                        display: 'flex',
                        alignItems: 'center',
                        fontFamily: FONT_STACKS.mono,
                        fontSize: 15,
                        color: p.inkMuted,
                      }}
                    >
                      {bar.name}
                    </div>
                  ))}
                  {ti === 3 && (
                    <div
                      style={{
                        position: 'absolute',
                        left: '34%',
                        width: '60%',
                        top: 4,
                        bottom: 4,
                        borderRadius: 8,
                        background: `linear-gradient(90deg, ${p.accent} 0%, ${p.accentWarm} 100%)`,
                        boxShadow: `0 8px 24px -6px ${alpha(p.accent, 0.52 * slotGlow)}`,
                        transform: `translateX(${slotShift}px)`,
                        padding: '0 14px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        color: '#18130E',
                        fontFamily: FONT_STACKS.mono,
                        fontSize: 15,
                        fontWeight: FONT_WEIGHTS.title,
                        letterSpacing: '0.08em',
                      }}
                    >
                      <span>KEYFRAME LOCKED</span>
                      <span>132F</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer metadata */}
        <div
          style={{
            marginTop: 32,
            paddingTop: 22,
            borderTop: `1px solid ${p.hairline}`,
            display: 'flex',
            justifyContent: 'space-between',
            fontFamily: FONT_STACKS.mono,
            fontSize: 17,
            color: p.inkSubtle,
            letterSpacing: '0.14em',
          }}
        >
          <span>1080 × 1920 · 60 FPS</span>
          <span>VECTOR NATIVE</span>
        </div>
      </div>
    );
  }

  // Landscape 16:9 flagship studio canvas (1920×1080 exact coordinate system)
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        background: `radial-gradient(ellipse 78% 72% at 74% 46%, ${alpha(p.accent, 0.085)} 0%, transparent 62%), linear-gradient(155deg, ${alpha(p.surfaceElevated, 0.92)} 0%, ${alpha(p.surface, 0.88)} 48%, ${alpha(p.bg[2], 0.9)} 100%)`,
        fontFamily: FONT_STACKS.sans,
        color: p.ink,
        overflow: 'hidden',
      }}
    >
      {/* Subtle architectural hairline grid inside hero studio */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: `linear-gradient(${alpha(p.ink, 0.028)} 1px, transparent 1px), linear-gradient(90deg, ${alpha(p.ink, 0.028)} 1px, transparent 1px)`,
          backgroundSize: '120px 120px',
          pointerEvents: 'none',
        }}
      />

      {/* Top Navigation Plaque */}
      <div
        style={{
          position: 'absolute',
          left: 128,
          right: 128,
          top: 74,
          height: 58,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 16}}>
          <BrandApertureMark size={38} ringColor={p.ink} coreColor={p.accent} />
          <span
            style={{
              fontSize: 30,
              fontWeight: FONT_WEIGHTS.title,
              letterSpacing: '0.015em',
              color: p.ink,
            }}
          >
            {brandName}
          </span>
        </div>

        <div style={{display: 'flex', gap: 44, fontFamily: FONT_STACKS.mono, fontSize: 21, letterSpacing: '0.14em'}}>
          <span style={{color: p.inkMuted}}>01 PHYSICS</span>
          <span style={{color: p.ink, fontWeight: FONT_WEIGHTS.label}}>02 STUDIO</span>
          <span style={{color: p.inkMuted}}>03 TELEMETRY</span>
        </div>

        <div
          style={{
            padding: '11px 24px',
            borderRadius: 999,
            border: `1px solid ${p.hairline}`,
            background: alpha(p.bg[2], 0.55),
            fontFamily: FONT_STACKS.mono,
            fontSize: 19,
            letterSpacing: '0.14em',
            color: p.inkMuted,
          }}
        >
          SCENE 04 · 1920×1080
        </div>
      </div>

      {/* Subtle top rule */}
      <div style={{position: 'absolute', left: 128, right: 128, top: 158, height: 1, background: p.hairline}} />

      {/* Left Column: Editorial Headline */}
      <div style={{position: 'absolute', left: 128, top: 270, width: 790}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 16}}>
          <div style={{width: 40, height: 2, background: p.accent}} />
          <span
            style={{
              fontFamily: FONT_STACKS.mono,
              fontSize: 22,
              fontWeight: FONT_WEIGHTS.label,
              letterSpacing: '0.22em',
              color: p.accent,
            }}
          >
            {eyebrow}
          </span>
        </div>

        <div
          style={{
            marginTop: 34,
            fontSize: 118,
            fontWeight: FONT_WEIGHTS.display,
            lineHeight: 1.0,
            letterSpacing: '-0.045em',
            color: p.ink,
          }}
        >
          {headlineLine1}
          <br />
          <span
            style={{
              fontFamily: FONT_STACKS.serif,
              fontStyle: 'italic',
              fontWeight: 400,
              color: p.accent,
              letterSpacing: '-0.02em',
            }}
          >
            {headlineLine2}
          </span>
        </div>

        <div
          style={{
            marginTop: 40,
            fontSize: 31,
            fontWeight: FONT_WEIGHTS.body,
            color: p.inkMuted,
            lineHeight: 1.48,
            maxWidth: 680,
          }}
        >
          {subtitle}
        </div>

        {/* Clean metadata tags */}
        <div style={{display: 'flex', gap: 18, marginTop: 54}}>
          <div
            style={{
              padding: '18px 34px',
              borderRadius: 999,
              background: p.ink,
              color: p.bg[2],
              fontSize: 24,
              fontWeight: FONT_WEIGHTS.title,
              letterSpacing: '-0.01em',
            }}
          >
            Open Studio Deck
          </div>
          <div
            style={{
              padding: '18px 32px',
              borderRadius: 999,
              border: `1px solid ${alpha(p.ink, 0.22)}`,
              color: p.ink,
              fontFamily: FONT_STACKS.mono,
              fontSize: 20,
              letterSpacing: '0.12em',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            16:9 + 9:16 NATIVE
          </div>
        </div>
      </div>

      {/* Right Column: Live Procedural Optical Composer Panel */}
      <div
        style={{
          position: 'absolute',
          left: 980,
          top: 238,
          width: 812,
          height: 678,
          borderRadius: 28,
          background: p.bg[2],
          border: `1px solid ${alpha(p.ink, 0.13)}`,
          boxShadow: `${softShadow(48, p.shadow, 2.5)}, inset 0 1px 0 ${alpha(p.ink, 0.1)}`,
          padding: '38px 42px',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          overflow: 'hidden',
        }}
      >
        {/* Composer Header */}
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
            <div style={{width: 10, height: 10, borderRadius: 5, background: p.accent}} />
            <span
              style={{
                fontFamily: FONT_STACKS.mono,
                fontSize: 21,
                fontWeight: FONT_WEIGHTS.label,
                letterSpacing: '0.16em',
                color: p.ink,
              }}
            >
              PROCEDURAL TIMELINE · M104
            </span>
          </div>
          <span style={{fontFamily: FONT_STACKS.mono, fontSize: 19, color: p.inkMuted, letterSpacing: '0.1em'}}>
            04.40 S · 60 FPS
          </span>
        </div>

        {/* Optical Viewfinder + Live Bezier Curve */}
        <div
          style={{
            marginTop: 22,
            height: 274,
            borderRadius: 18,
            background: alpha(p.surface, 0.65),
            border: `1px solid ${p.hairline}`,
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          {/* Corner viewfinder ticks */}
          {[
            {left: 22, top: 20, bt: true, bl: true},
            {right: 22, top: 20, bt: true, br: true},
            {left: 22, bottom: 20, bb: true, bl: true},
            {right: 22, bottom: 20, bb: true, br: true},
          ].map((c, idx) => (
            <div
              key={idx}
              style={{
                position: 'absolute',
                width: 22,
                height: 22,
                left: c.left,
                right: c.right,
                top: c.top,
                bottom: c.bottom,
                borderTop: c.bt ? `2px solid ${alpha(p.ink, 0.42)}` : undefined,
                borderBottom: c.bb ? `2px solid ${alpha(p.ink, 0.42)}` : undefined,
                borderLeft: c.bl ? `2px solid ${alpha(p.ink, 0.42)}` : undefined,
                borderRight: c.br ? `2px solid ${alpha(p.ink, 0.42)}` : undefined,
              }}
            />
          ))}

          <svg viewBox="0 0 728 274" style={{width: '100%', height: '100%'}}>
            {[72, 137, 202].map((y) => (
              <line key={y} x1={48} x2={680} y1={y} y2={y} stroke={p.hairline} strokeWidth={1} />
            ))}
            {[160, 290, 420, 550].map((x) => (
              <line key={x} x1={x} x2={x} y1={34} y2={240} stroke={alpha(p.ink, 0.06)} strokeWidth={1} />
            ))}
            {/* Soft baseline trajectory */}
            <path
              d="M 60 220 C 190 218, 250 62, 416 58 C 520 56, 560 112, 668 58"
              fill="none"
              stroke={alpha(p.ink, 0.25)}
              strokeWidth={2.5}
              strokeDasharray="6 8"
            />
            {/* Active amber motion arc */}
            <path
              d="M 60 220 C 190 218, 250 62, 416 58"
              fill="none"
              stroke={p.accent}
              strokeWidth={4.5}
              strokeLinecap="round"
            />
            {/* Vertical keyframe playhead */}
            <line x1={416} x2={416} y1={28} y2={244} stroke={alpha(p.accent, 0.45)} strokeWidth={1.8} />
            <polygon points="416,46 428,58 416,70 404,58" fill={p.accent} />
            <circle cx={60} cy={220} r={7} fill={p.ink} />
            <circle cx={668} cy={58} r={7} fill={alpha(p.ink, 0.52)} />
            {/* Readout labels */}
            <text x={58} y={56} fill={p.inkMuted} fontSize={16} fontFamily={FONT_STACKS.mono} letterSpacing="2">
              ROT-X 62° → 0°
            </text>
            <text x={442} y={52} fill={p.accent} fontSize={16} fontFamily={FONT_STACKS.mono} letterSpacing="2">
              LANDING LOCK
            </text>
          </svg>
        </div>

        {/* Multi-track Timeline */}
        <div style={{marginTop: 22, display: 'flex', flexDirection: 'column', gap: 14}}>
          <div style={{display: 'flex', justifyContent: 'space-between', paddingLeft: 76, fontFamily: FONT_STACKS.mono, fontSize: 16, color: p.inkSubtle, letterSpacing: '0.12em'}}>
            <span>00F</span>
            <span>33F</span>
            <span>66F</span>
            <span>99F</span>
            <span>132F</span>
          </div>
          {TIMELINE_TRACKS.map((track, ti) => (
            <div key={track.label} style={{display: 'flex', alignItems: 'center', gap: 16}}>
              <span
                style={{
                  width: 60,
                  fontFamily: FONT_STACKS.mono,
                  fontSize: 18,
                  color: ti === 3 ? p.accent : p.inkSubtle,
                  letterSpacing: '0.14em',
                }}
              >
                {track.label}
              </span>
              <div
                style={{
                  flex: 1,
                  height: 52,
                  borderRadius: 11,
                  background: alpha(p.surfaceElevated, 0.62),
                  border: `1px solid ${p.hairline}`,
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                {track.bars.map((bar) => (
                  <div
                    key={bar.name}
                    style={{
                      position: 'absolute',
                      left: `${bar.x * 100}%`,
                      width: `${bar.w * 100}%`,
                      top: 6,
                      bottom: 6,
                      borderRadius: 8,
                      background: alpha(p.ink, 0.14),
                      border: `1px solid ${alpha(p.ink, 0.08)}`,
                      paddingLeft: 16,
                      display: 'flex',
                      alignItems: 'center',
                      fontFamily: FONT_STACKS.mono,
                      fontSize: 17,
                      color: p.inkMuted,
                      letterSpacing: '0.08em',
                    }}
                  >
                    {bar.name}
                  </div>
                ))}
                {ti === 3 && (
                  <div
                    style={{
                      position: 'absolute',
                      left: '34%',
                      width: '58%',
                      top: 5,
                      bottom: 5,
                      borderRadius: 9,
                      background: `linear-gradient(90deg, ${p.accent} 0%, ${p.accentWarm} 100%)`,
                      boxShadow: `0 10px 26px -6px ${alpha(p.accent, 0.55 * slotGlow)}, inset 0 1px 0 ${alpha('#FFFFFF', 0.35)}`,
                      transform: `translateX(${slotShift}px)`,
                      padding: '0 18px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      color: '#19130D',
                      fontFamily: FONT_STACKS.mono,
                      fontSize: 17,
                      fontWeight: FONT_WEIGHTS.title,
                      letterSpacing: '0.1em',
                    }}
                  >
                    <span>KEYFRAME LOCKED</span>
                    <span>READY</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom editorial colophon */}
      <div
        style={{
          position: 'absolute',
          left: 128,
          right: 128,
          bottom: 60,
          borderTop: `1px solid ${p.hairline}`,
          paddingTop: 22,
          display: 'flex',
          justifyContent: 'space-between',
          fontFamily: FONT_STACKS.mono,
          fontSize: 19,
          letterSpacing: '0.16em',
          color: p.inkSubtle,
        }}
      >
        <span>{brandName.toUpperCase()} · STUDIO EDITION</span>
        <span>PURE PROCEDURAL VECTOR</span>
      </div>
    </div>
  );
};

// ── Desk Board Wrapper (2x rasterized plane scaled back to 0.5 for razor-sharp drop) ──
const RES = 2;

const TabletopBoard: React.FC<{
  x: number;
  cardW: number;
  cardH: number;
  innerW: number;
  innerH: number;
  borderRadius: number;
  baseZ: number;
  lift?: number;
  shadowColor: string;
  opacity?: number;
  children: React.ReactNode;
}> = ({
  x,
  cardW,
  cardH,
  innerW,
  innerH,
  borderRadius,
  baseZ,
  lift = 0,
  shadowColor,
  opacity = 1,
  children,
}) => {
  const innerZoom = (cardW * RES) / innerW;
  const shadowOpacity = clamp01((baseZ + lift) / 4);
  return (
    <div
      style={{
        position: 'absolute',
        left: x - (cardW * RES) / 2,
        top: -(cardH * RES) / 2,
        width: cardW * RES,
        height: cardH * RES,
        borderRadius: borderRadius * RES,
        overflow: 'hidden',
        boxSizing: 'border-box',
        background: '#16181B',
        opacity,
        boxShadow: `${softShadow((5 + lift * 1.7) * RES, shadowColor, 3.1 * (0.65 + 0.35 * shadowOpacity))}, inset 0 ${RES}px 0 rgba(255,255,255,0.14)`,
        backfaceVisibility: 'hidden',
        transform: `translateZ(${(baseZ + lift).toFixed(3)}px) scale(${1 / RES})`,
      }}
    >
      <div style={{width: innerW, height: innerH, zoom: innerZoom, position: 'relative'}}>
        {children}
      </div>
    </div>
  );
};

const DeskTag: React.FC<{
  x: number;
  cardW: number;
  cardH: number;
  num: string;
  label: string;
  focus: number;
  fontSize: number;
  p: PaletteTokens;
}> = ({x, cardW, cardH, num, label, focus, fontSize, p}) => (
  <div
    style={{
      position: 'absolute',
      left: x - cardW / 2,
      top: cardH / 2 + 30,
      width: cardW,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 14,
      fontFamily: FONT_STACKS.mono,
      fontSize,
      letterSpacing: '0.18em',
      color: alpha(p.ink, 0.42 + 0.48 * focus),
      transform: 'translateZ(1px)',
    }}
  >
    <span style={{color: focus > 0.3 ? p.accent : alpha(p.ink, 0.48)}}>{num}</span>
    <span style={{width: 28, height: 1.5, background: alpha(p.ink, 0.24)}} />
    <span>{label}</span>
  </div>
);

export const M104Shot: React.FC<Partial<M104Props>> = (rawProps) => {
  const props = {...m104Meta.defaultProps, ...rawProps};
  const paletteName = recommendPalette({
    explicitPalette: props.palette as PaletteName,
  }).paletteName;
  const {width, height, fps, durationInFrames, isPortrait, contentRect, palette: p} =
    useMotionStage(paletteName);

  const rawFrame = useCurrentFrame();
  const stageFrame = useStageFrame();
  const isQaFrozen = rawFrame > 0 && stageFrame === 0;
  // Convert to canonical 30fps float frame so 60fps runs silky-smooth at exact original speed
  const frame = toF30(rawFrame, fps);
  const liveBgFrame = toF30(isQaFrozen ? Math.round(durationInFrames * 0.56) : rawFrame, fps);

  // Native aspect-matched tabletop geometry (9:16 lands pixel-identical onto contentRect)
  const cardW = isPortrait ? contentRect.width / 2 : 996;
  const cardH = isPortrait ? contentRect.height / 2 : 560;
  const gap = isPortrait ? 84 : 148;
  const pitch = cardW + gap;
  const innerW = isPortrait ? contentRect.width : 1920;
  const innerH = isPortrait ? contentRect.height : 1080;

  const originX = width / 2;
  const originY = height / 2;
  const targetCenterX = isPortrait ? contentRect.x + contentRect.width / 2 : originX;
  const targetCenterY = isPortrait ? contentRect.y + contentRect.height / 2 : originY;
  const targetTx = targetCenterX - originX;
  const targetTy = targetCenterY - originY;
  const landScale = isPortrait ? contentRect.width / cardW : width / cardW;

  const panStart = isPortrait ? 460 : 720;
  const panEndPos = isPortrait ? -190 : -340;
  const startScale = isPortrait ? 0.95 : 1.0;
  const peakScale = isPortrait ? 2.04 : 2.04;

  // Strict 2-phase separation + 3-channel dive physics
  const panX = mix(panStart, panEndPos, ramp(frame, 0, PAN_END, PAN_EASE));
  const d = ramp(frame, DROP_START, DROP_END, DIVE_ROT);
  const ds = ramp(frame, DROP_START, DROP_END, DIVE_SCALE);

  const rotX =
    frame < DROP_END
      ? mix(62, -1.4, d)
      : frame < 63
        ? mix(-1.4, 0.35, ramp(frame, DROP_END, 63))
        : mix(0.35, 0, ramp(frame, 63, SETTLE_END));

  const scale =
    frame < DROP_END
      ? mix(startScale, peakScale, ds)
      : mix(peakScale, landScale, ramp(frame, DROP_END, SETTLE_END));

  const tx = frame <= DROP_START ? panX : mix(panEndPos, targetTx, d);
  const ty = frame <= DROP_START ? 0 : mix(0, targetTy, d);

  // Selection beat: center board lifts, center overhead spotlight boosts, flanks dim to 35%
  const pick = ramp(frame, PICK_START, PICK_END);
  const lift = 18 * (pick - ramp(frame, DROP_START + 8, DROP_END));
  const tilt = clamp01(rotX / 62);
  // Converge baseZ cleanly to 0 at landing so perspective projection equals exact 2D rect (0px jump)
  const baseZ = 4 * clamp01(1 - ramp(frame, DROP_START + 10, SETTLE_END));
  // Smoothly dissolve desk surface, tags, and flanking boards during final dive so landed hero stands cleanly
  const deskFade = 1 - ramp(frame, 52, SETTLE_END - 1);

  // Internal amber keyframe module snaps cleanly inside landed hero board by f70 (t=0.53)
  const slotProgress = ramp(frame, SLOT_START, SLOT_END, SNAP_OVER);

  // Clean 2D cut-flat handover once dive lands (strips 3D perspective/rotateX for 0px jitter)
  const isLandedFlat = frame >= SETTLE_END;

  // Ambient subtle background breath strictly wired to liveBgFrame
  const bgPulse = 0.045 + 0.02 * Math.sin(liveBgFrame * 0.035);

  const sideDim = 1 - 0.65 * pick;
  const heroLit = 1 + 0.28 * pick;
  const spotPool = (x: number, k: number) =>
    `radial-gradient(ellipse ${isPortrait ? 520 : 820}px ${isPortrait ? 640 : 620}px at ${2800 + x}px 3200px, ${alpha(p.beamColor, 0.17 * k)} 0%, ${alpha(p.beamColor, 0.055 * k)} 46%, transparent 74%)`;
  const boardRadius = isPortrait ? 14 : 12 * tilt;

  return (
    <MotionStage palette={paletteName} breathZoom={0.012} dustCount={10} seed={104} grain={0.028}>
      <AudioCueTrack cues={m104Meta.sfxCues} muted={props.muted} />

      {!isLandedFlat && (
        <AbsoluteFill style={{overflow: 'hidden'}}>
          {/* Architectural Desk 3D World — single continuous camera dive with ZERO board cross-fade */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              perspective: 1600,
              perspectiveOrigin: '50% 42%',
            }}
          >
            <div
              style={{
                position: 'absolute',
                left: originX,
                top: originY,
                width: 0,
                height: 0,
                transformStyle: 'preserve-3d',
                // STRICT order: translate3d → rotateX → scale (zero arc drift, ty=0 during pan)
                transform: `translate3d(${tx}px, ${ty}px, 0) rotateX(${rotX}deg) scale(${scale})`,
              }}
            >
              {/* Dark studio tabletop surface + 3 overhead light pools + hairline grid */}
              <div
                style={{
                  position: 'absolute',
                  left: -2800,
                  top: -3200,
                  width: 5600,
                  height: 4100,
                  opacity: deskFade,
                  backfaceVisibility: 'hidden',
                  background: [
                    spotPool(-pitch, sideDim),
                    spotPool(0, heroLit),
                    spotPool(pitch, sideDim),
                    `repeating-linear-gradient(90deg, ${alpha(p.ink, 0.055)} 0px, ${alpha(p.ink, 0.055)} 1.5px, transparent 1.5px, transparent 400px)`,
                    `repeating-linear-gradient(0deg, ${alpha(p.ink, 0.055)} 0px, ${alpha(p.ink, 0.055)} 1.5px, transparent 1.5px, transparent 400px)`,
                    `repeating-linear-gradient(90deg, ${alpha(p.ink, 0.024)} 0px, ${alpha(p.ink, 0.024)} 1px, transparent 1px, transparent 80px)`,
                    `repeating-linear-gradient(0deg, ${alpha(p.ink, 0.024)} 0px, ${alpha(p.ink, 0.024)} 1px, transparent 1px, transparent 80px)`,
                    `linear-gradient(180deg, ${p.bg[0]}, ${p.bg[2]})`,
                  ].join(', '),
                }}
              />

              <div style={{opacity: deskFade}}>
                <DeskTag x={-pitch} cardW={cardW} cardH={cardH} num="01" label="PHYSICS" focus={0} fontSize={isPortrait ? 22 : 28} p={p} />
                <DeskTag x={0} cardW={cardW} cardH={cardH} num="02" label="STUDIO" focus={pick} fontSize={isPortrait ? 22 : 28} p={p} />
                <DeskTag x={pitch} cardW={cardW} cardH={cardH} num="03" label="TELEMETRY" focus={0} fontSize={isPortrait ? 22 : 28} p={p} />
              </div>

              <TabletopBoard
                x={-pitch}
                cardW={cardW}
                cardH={cardH}
                innerW={innerW}
                innerH={innerH}
                borderRadius={boardRadius}
                baseZ={baseZ}
                shadowColor={p.shadow}
                opacity={deskFade}
              >
                <PhysicsBoard p={p} isPortraitLayout={isPortrait} />
              </TabletopBoard>

              <TabletopBoard
                x={0}
                cardW={cardW}
                cardH={cardH}
                innerW={innerW}
                innerH={innerH}
                borderRadius={boardRadius}
                baseZ={baseZ}
                lift={lift}
                shadowColor={p.shadow}
              >
                <HeroStudioContent
                  p={p}
                  brandName={props.brandName}
                  eyebrow={props.eyebrow}
                  headlineLine1={props.headlineLine1}
                  headlineLine2={props.headlineLine2}
                  subtitle={props.subtitle}
                  slotProgress={slotProgress}
                  isPortraitLayout={isPortrait}
                />
              </TabletopBoard>

              <TabletopBoard
                x={pitch}
                cardW={cardW}
                cardH={cardH}
                innerW={innerW}
                innerH={innerH}
                borderRadius={boardRadius}
                baseZ={baseZ}
                shadowColor={p.shadow}
                opacity={deskFade}
              >
                <TelemetryBoard p={p} isPortraitLayout={isPortrait} />
              </TabletopBoard>

              {/* Soft dim sheets over flanking boards when center board is picked */}
              {[-pitch, pitch].map((x) => (
                <div
                  key={x}
                  style={{
                    position: 'absolute',
                    left: x - cardW / 2,
                    top: -cardH / 2,
                    width: cardW,
                    height: cardH,
                    borderRadius: boardRadius,
                    background: p.bg[2],
                    opacity: (0.08 + 0.42 * pick) * deskFade,
                    transform: 'translateZ(6px)',
                    pointerEvents: 'none',
                  }}
                />
              ))}
            </div>
          </div>

          {/* Overhead Volumetric Light Cones (fade cleanly as camera levels out) */}
          {[-pitch, 0, pitch].map((x, idx) => {
            const coneStrength = (idx === 1 ? heroLit : sideDim) * tilt * deskFade;
            if (coneStrength < 0.025) return null;
            const cx = originX + tx + x * (isPortrait ? 0.88 : 0.9);
            const coneW = isPortrait ? 620 : 1080;
            return (
              <div
                key={x}
                style={{
                  position: 'absolute',
                  left: cx - coneW / 2,
                  top: -60,
                  width: coneW,
                  height: isPortrait ? 900 : 540,
                  opacity: coneStrength,
                  pointerEvents: 'none',
                  filter: 'blur(24px)',
                  mixBlendMode: 'screen',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    clipPath: 'polygon(43% 0, 57% 0, 92% 100%, 8% 100%)',
                    background: `linear-gradient(180deg, ${alpha(p.beamColor, 0.2)} 0%, ${alpha(p.beamColor, 0.075)} 58%, transparent 100%)`,
                  }}
                />
              </div>
            );
          })}

          {/* Far-horizon atmospheric depth gradient during overhead tilt */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              background: `linear-gradient(180deg, ${alpha(p.bg[2], 0.9 * tilt)} 0%, ${alpha(p.bg[2], 0.42 * tilt)} 24%, transparent 50%)`,
            }}
          />
        </AbsoluteFill>
      )}

      {/* Portrait native 2D landed poster — exact 0px match to final 3D frame */}
      {isPortrait && isLandedFlat && (
        <div
          style={{
            position: 'absolute',
            left: contentRect.x,
            top: contentRect.y,
            width: contentRect.width,
            height: contentRect.height,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <HeroStudioContent
            p={p}
            brandName={props.brandName}
            eyebrow={props.eyebrow}
            headlineLine1={props.headlineLine1}
            headlineLine2={props.headlineLine2}
            subtitle={props.subtitle}
            slotProgress={slotProgress}
            isPortraitLayout
          />
        </div>
      )}

      {/* Landscape razor-sharp native 2D landed hero frame (0px jitter guaranteed) */}
      {!isPortrait && isLandedFlat && (
        <AbsoluteFill style={{background: 'transparent'}}>
          {/* Ultra-subtle background ambient glow strictly driven by liveBgFrame */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: `radial-gradient(ellipse 65% 60% at 72% 48%, ${alpha(p.accent, bgPulse)} 0%, transparent 65%)`,
              pointerEvents: 'none',
            }}
          />
          <HeroStudioContent
            p={p}
            brandName={props.brandName}
            eyebrow={props.eyebrow}
            headlineLine1={props.headlineLine1}
            headlineLine2={props.headlineLine2}
            subtitle={props.subtitle}
            slotProgress={slotProgress}
          />
        </AbsoluteFill>
      )}
    </MotionStage>
  );
};
