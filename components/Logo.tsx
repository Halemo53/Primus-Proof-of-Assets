import React from 'react';

export type LogoSize = 'sm' | 'md' | 'lg' | 'xl' | number;
export type LogoVariant = 'light' | 'dark';

export interface LogoProps {
  variant?: LogoVariant;
  size?: LogoSize;
  showText?: boolean;
  hideTextOnMobile?: boolean;
  className?: string;
}

const SIZE_MAP: Record<'sm' | 'md' | 'lg' | 'xl', number> = {
  sm: 24,
  md: 32,
  lg: 44,
  xl: 56,
};

const TEXT_SIZE_MAP: Record<'sm' | 'md' | 'lg' | 'xl', string> = {
  sm: 'text-sm',
  md: 'text-base sm:text-lg',
  lg: 'text-xl',
  xl: 'text-2xl',
};

export function Logo({
  variant = 'light',
  size = 'md',
  showText = true,
  hideTextOnMobile = false,
  className = '',
}: LogoProps) {
  const pixelSize = typeof size === 'number' ? size : SIZE_MAP[size];
  const textSizeClass =
    typeof size === 'number'
      ? size >= 44
        ? 'text-xl'
        : size <= 24
        ? 'text-sm'
        : 'text-base'
      : TEXT_SIZE_MAP[size];

  const isDark = variant === 'dark';

  // Brand palette: Deep Navy (#0F172A / #1E293B) + Vibrant Orange (#F97316 / #EA580C)
  const shieldFill = isDark ? '#1E293B' : '#0F172A';
  const shieldStroke = isDark ? '#FB923C' : '#1E293B';
  const facetFill = isDark ? '#EA580C' : '#F97316';
  const checkStroke = '#FFFFFF';
  const nodeFill = isDark ? '#FDBA74' : '#FB923C';
  const linkStroke = isDark ? '#FB923C' : '#F97316';
  const textColor = isDark ? 'text-slate-50' : 'text-slate-900';

  return (
    <span
      className={`inline-flex items-center gap-2.5 select-none ${textColor} ${className}`}
    >
      <svg
        width={pixelSize}
        height={pixelSize}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Primus Proof of Assets"
        className="shrink-0"
      >
        <path
          d="M18 2.5L5.5 7.75V16.8C5.5 24.45 10.82 31.32 18 33.5C25.18 31.32 30.5 24.45 30.5 16.8V7.75L18 2.5Z"
          fill={shieldFill}
          stroke={shieldStroke}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M18 7.25L26.25 14.75L18 26.75L9.75 14.75L18 7.25Z"
          fill={facetFill}
          fillOpacity="0.34"
          stroke={linkStroke}
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
        <circle cx="18" cy="7.25" r="1.65" fill={nodeFill} />
        <circle cx="9.75" cy="14.75" r="1.45" fill={nodeFill} />
        <circle cx="26.25" cy="14.75" r="1.45" fill={nodeFill} />
        <path
          d="M13.25 17.75L16.5 21L23 14.25"
          stroke={checkStroke}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {showText && (
        <span
          className={`font-display font-bold tracking-tight whitespace-nowrap text-current ${textSizeClass} ${
            hideTextOnMobile ? 'hidden sm:inline' : 'inline'
          }`}
        >
          Primus Proof of Assets
        </span>
      )}
    </span>
  );
}
