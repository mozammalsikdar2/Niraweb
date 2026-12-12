import React, { useState } from 'react';

export const NIRA_LOGO_SRC = '/assets/aistudio/Picsart_26-12-11_19-35-30-545_0b67c267.jpg';

interface NiraLogoProps {
  size?: number;
  variant?: 'rounded' | 'circle';
  className?: string;
}

export const NiraLogo: React.FC<NiraLogoProps> = ({
  size = 28,
  variant = 'rounded',
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);

  const radiusClass =
    variant === 'circle'
      ? 'rounded-full'
      : size >= 52
      ? 'rounded-2xl'
      : 'rounded-lg';

  // Clean 1:1 centered framing preserving the full glowing blue ring and top-right sparkles
  const cropClass =
    variant === 'circle'
      ? 'object-center scale-[1.2]'
      : 'object-center scale-[1.1]';

  if (imgError) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`inline-flex shrink-0 items-center justify-center bg-[#005CFF] font-display font-bold text-white ${radiusClass} ${className}`}
        aria-label="Nira AI logo"
      >
        <span style={{ fontSize: Math.max(11, Math.round(size * 0.48)) }}>N</span>
      </div>
    );
  }

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden bg-white ring-1 ring-zinc-200/90 dark:ring-zinc-700/80 ${radiusClass} ${className}`}
    >
      <img
        src={NIRA_LOGO_SRC}
        alt="Nira AI logo"
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`h-full w-full select-none object-cover ${cropClass}`}
        draggable={false}
      />
    </div>
  );
};

interface NiraWordmarkProps {
  className?: string;
}

export const NiraWordmark: React.FC<NiraWordmarkProps> = ({ className = '' }) => {
  return (
    <span
      className={`inline-flex items-baseline gap-[0.24em] pr-[0.52em] font-display font-extrabold leading-none tracking-[0.03em] whitespace-nowrap select-none ${className}`}
    >
      <span className="text-[#0047FF] dark:text-[#2F7DFF]">NIRA</span>
      <span className="relative inline-flex items-baseline text-[#00C8FF] dark:text-[#22D3EE]">
        <span>AI</span>
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="pointer-events-none absolute -top-[0.38em] -right-[0.56em] h-[0.68em] w-[0.68em] fill-current"
        >
          <path d="M12 1C13.25 8.15 15.85 10.75 23 12C15.85 13.25 13.25 15.85 12 23C10.75 15.85 8.15 13.25 1 12C8.15 10.75 10.75 8.15 12 1Z" />
        </svg>
      </span>
    </span>
  );
};
