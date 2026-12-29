import React from 'react';
import {Img} from 'remotion';
import {FONT_STACKS, FONT_WEIGHTS, useBrandKit, type BrandLogoVariant} from '../tokens';

/** Pure vector OpenMotion-Cards optical aperture mark. */
export const BrandApertureMark: React.FC<{
  size: number;
  ringColor: string;
  coreColor: string;
}> = ({size, ringColor, coreColor}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{flexShrink: 0}}>
    <circle cx={12} cy={12} r={9.2} stroke={ringColor} strokeWidth={1.65} strokeOpacity={0.92} />
    <path
      d="M12 4.6A7.4 7.4 0 0 1 19.4 12"
      stroke={coreColor}
      strokeWidth={2}
      strokeLinecap="round"
    />
    <circle cx={12} cy={12} r={3.5} fill={coreColor} />
  </svg>
);

/**
 * Pure vector Starbucks Reserve inspired Star-over-Rule-over-R monogram emblem.
 * Engineered with crisp architectural proportions so it stays razor-sharp at 4K.
 */
export const ReserveStarRMark: React.FC<{
  size: number;
  color: string;
  accentColor?: string;
}> = ({size, color, accentColor}) => {
  const starColor = accentColor ?? color;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 80"
      fill="none"
      style={{flexShrink: 0}}
    >
      {/* Crisp 5-point Reserve star */}
      <path
        d="M32 3L36.2 15.8H49.6L38.7 23.7L42.9 36.5L32 28.6L21.1 36.5L25.3 23.7L14.4 15.8H27.8L32 3Z"
        fill={starColor}
      />
      {/* Architectural hairline rule */}
      <line x1={12} y1={43.5} x2={52} y2={43.5} stroke={color} strokeWidth={2.2} strokeOpacity={0.88} />
      {/* Sculpted geometric R */}
      <path
        d="M18 76V50H35.5C43.2 50 47.8 53.8 47.8 59.8C47.8 64.9 44.6 68.4 39.2 69.5L48.6 76H40.6L32.1 69.9H24.2V76H18ZM24.2 64.5H34.8C39.2 64.5 41.5 62.7 41.5 59.8C41.5 56.9 39.2 55.2 34.8 55.2H24.2V64.5Z"
        fill={color}
      />
    </svg>
  );
};

/**
 * Unified logo slot supporting custom client PNG/SVG assets, Reserve Star-R vector
 * emblem, or default OpenMotion-Cards optical aperture mark.
 */
export const BrandLogoSlot: React.FC<{
  size: number;
  color: string;
  accentColor?: string;
  variant?: BrandLogoVariant;
  logoSrc?: string;
}> = ({size, color, accentColor, variant, logoSrc}) => {
  const kit = useBrandKit();
  const activeSrc = logoSrc ?? kit.logoSrc;
  const activeVariant = variant ?? kit.logoVariant;

  if (activeSrc) {
    return (
      <Img
        src={activeSrc}
        style={{
          width: size,
          height: size,
          objectFit: 'contain',
          flexShrink: 0,
        }}
      />
    );
  }
  if (activeVariant === 'reserve-star-r') {
    return <ReserveStarRMark size={size} color={color} accentColor={accentColor ?? color} />;
  }
  return <BrandApertureMark size={size} ringColor={color} coreColor={accentColor ?? color} />;
};

/**
 * Refined bilingual production sign-off plaque (e.g. "由 OpenMotion-Cards 出品").
 */
export const ProducedByPlaque: React.FC<{
  text?: string;
  color: string;
  accentColor: string;
  fontSize?: number;
  markSize?: number;
  letterSpacing?: string;
}> = ({
  text,
  color,
  accentColor,
  fontSize = 18,
  markSize = 20,
  letterSpacing = '0.08em',
}) => {
  const kit = useBrandKit();
  const label = text ?? kit.producedByText;
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: Math.round(markSize * 0.55),
        fontFamily: FONT_STACKS.sans,
        fontSize,
        fontWeight: FONT_WEIGHTS.label,
        letterSpacing,
        color,
        whiteSpace: 'nowrap',
      }}
    >
      <BrandApertureMark size={markSize} ringColor={color} coreColor={accentColor} />
      <span>{label}</span>
    </div>
  );
};
