import React from 'react';
import {CameraMotionBlur} from '@remotion/motion-blur';
import {dampedShake} from './physics';

/**
 * Velocity-driven directional Gaussian motion blur — v2 (hitless):
 *   1. Constant DOM hierarchy: never mounts/unmounts wrapper nodes around the threshold,
 *      eliminating the 1-frame compositor raster jump on hard stops.
 *   2. Axis-aligned fast path: purely horizontal or vertical motion sets stdDeviation="sdX sdY"
 *      directly with zero rotation wrapper (crisper sub-pixel vertical glyph stems).
 *   3. Smooth quadratic knee near zero so blur feathers cleanly to 0.00 before disabling filter.
 */
export const SpeedBlur: React.FC<{
  vx: number;
  vy?: number;
  amount?: number;
  max?: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({vx, vy = 0, amount = 0.34, max = 32, children, style}) => {
  const rid = React.useId().replace(/[^a-zA-Z0-9]/g, '');
  const speed = Math.hypot(vx, vy);
  const rawSd = Math.min(max, speed * amount);
  // Smooth knee below 1.2px so filter eases smoothly down to 0 instead of snapping off at 0.35px
  const sd = rawSd < 1.2 ? (rawSd * rawSd) / 1.2 : rawSd;
  const active = sd >= 0.04;
  const axisAligned = Math.abs(vy) < 0.05 || Math.abs(vx) < 0.05;
  const fill: React.CSSProperties = {position: 'absolute', inset: 0};
  const id = `om-sb-${rid}`;

  if (axisAligned) {
    const sdX = Math.abs(vy) < 0.05 ? sd : 0;
    const sdY = Math.abs(vx) < 0.05 ? sd : 0;
    return (
      <div style={{...fill, ...style}}>
        {active && (
          <svg width={0} height={0} style={{position: 'absolute'}} aria-hidden>
            <filter
              id={id}
              x="-35%"
              y="-35%"
              width="170%"
              height="170%"
              colorInterpolationFilters="sRGB"
            >
              <feGaussianBlur
                stdDeviation={`${sdX.toFixed(2)} ${sdY.toFixed(2)}`}
                edgeMode="none"
              />
            </filter>
          </svg>
        )}
        <div style={{...fill, filter: active ? `url(#${id})` : undefined}}>{children}</div>
      </div>
    );
  }

  const deg = active ? (Math.atan2(vy, vx) * 180) / Math.PI : 0;
  return (
    <div style={{...fill, ...style}}>
      {active && (
        <svg width={0} height={0} style={{position: 'absolute'}} aria-hidden>
          <filter
            id={id}
            x="-50%"
            y="-50%"
            width="200%"
            height="200%"
            colorInterpolationFilters="sRGB"
          >
            <feGaussianBlur stdDeviation={`${sd.toFixed(2)} 0`} edgeMode="none" />
          </filter>
        </svg>
      )}
      <div
        style={{
          ...fill,
          transform: active ? `rotate(${deg.toFixed(3)}deg)` : undefined,
          filter: active ? `url(#${id})` : undefined,
        }}
      >
        <div
          style={{
            ...fill,
            transform: active ? `rotate(${(-deg).toFixed(3)}deg)` : undefined,
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
};

/**
 * True multi-subframe shutter motion blur wrapper (@remotion/motion-blur).
 * Samples `samples` intermediate sub-frames across `shutterAngle` degrees so high-speed
 * whip pans and speed-ramps render real optical motion trails without horizontal banding.
 */
export const TrueShutterBlur: React.FC<{
  shutterAngle?: number;
  samples?: number;
  active?: boolean;
  children: React.ReactNode;
}> = ({shutterAngle = 200, samples = 8, active = true, children}) => {
  if (!active || samples <= 1) {
    return <>{children}</>;
  }
  return (
    <CameraMotionBlur shutterAngle={shutterAngle} samples={samples}>
      {children}
    </CameraMotionBlur>
  );
};

export interface CameraRigProps {
  perspective?: number;
  x?: number;
  y?: number;
  scale?: number;
  rotateX?: number;
  rotateY?: number;
  rotateZ?: number;
  vx?: number;
  vy?: number;
  blurAmount?: number;
  shakeT?: number;
  shakeAmp?: number;
  shakeSeed?: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}

/**
 * 2.5D virtual camera container combining perspective transform, smooth velocity SpeedBlur,
 * and exponentially decayed micro-shake.
 * Flattens 3D perspective completely once rotation settles (< 0.02deg) so resting text
 * is never rasterized as a blurred 3D texture plane.
 */
export const CameraRig: React.FC<CameraRigProps> = ({
  perspective = 1600,
  x = 0,
  y = 0,
  scale = 1,
  rotateX = 0,
  rotateY = 0,
  rotateZ = 0,
  vx = 0,
  vy = 0,
  blurAmount = 0.3,
  shakeT = 0,
  shakeAmp = 5,
  shakeSeed = 7,
  children,
  style,
}) => {
  const shake = shakeT > 0 && shakeT < 1 ? dampedShake(shakeT, shakeAmp, shakeSeed) : {x: 0, y: 0};
  const tx = x + shake.x;
  const ty = y + shake.y;
  const has3d = Math.abs(rotateX) > 0.02 || Math.abs(rotateY) > 0.02;
  const atRest =
    !has3d &&
    Math.abs(tx) < 0.04 &&
    Math.abs(ty) < 0.04 &&
    Math.abs(scale - 1) < 0.0002 &&
    Math.abs(rotateZ) < 0.01;

  const transform = atRest
    ? undefined
    : `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) ` +
      `scale(${scale.toFixed(5)}) ` +
      (has3d ? `rotateX(${rotateX.toFixed(3)}deg) rotateY(${rotateY.toFixed(3)}deg) ` : '') +
      (Math.abs(rotateZ) >= 0.01 ? `rotateZ(${rotateZ.toFixed(3)}deg)` : '');

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        perspective: has3d ? `${perspective}px` : undefined,
        perspectiveOrigin: '50% 50%',
        ...style,
      }}
    >
      <SpeedBlur vx={vx} vy={vy} amount={blurAmount}>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            transform,
            transformOrigin: '50% 50%',
            transformStyle: has3d ? 'preserve-3d' : undefined,
          }}
        >
          {children}
        </div>
      </SpeedBlur>
    </div>
  );
};

/**
 * Dolly Zoom (Vertigo) optical calculation:
 * locks subject apparent size strictly at 1.000 while stretching/compressing background
 * perspective (zero subject scale drift during hold -> zero text shimmer).
 */
export function computeDollyZoom(
  progress: number,
  bgBoost = 1.85,
  subjectDrift = 0,
): {
  subjectScale: number;
  bgScale: number;
  fovScale: number;
  vignetteBoost: number;
} {
  const p = progress;
  return {
    subjectScale: 1 + p * subjectDrift,
    bgScale: 1 + p * bgBoost,
    fovScale: 1 - p * 0.42,
    vignetteBoost: p * 0.22,
  };
}
