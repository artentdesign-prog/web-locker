import React from 'react';

interface WebLockerLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
}

export const WebLockerLogo: React.FC<WebLockerLogoProps> = ({
  size = 'md',
  showWordmark = true,
}) => {
  const iconDims =
    size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-10 w-10' : 'h-8 w-8';
  const textClass =
    size === 'sm'
      ? 'text-base font-bold tracking-tight'
      : size === 'lg'
        ? 'text-2xl font-bold tracking-tight'
        : 'text-lg font-bold tracking-tight';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={iconDims}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="wl-shield-fill" x1="4" y1="3" x2="32" y2="33" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1B3054" />
            <stop offset="100%" stopColor="#0E192D" />
          </linearGradient>
          <linearGradient id="wl-shield-stroke" x1="6" y1="3" x2="30" y2="33" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3978F6" />
            <stop offset="100%" stopColor="#35C98A" />
          </linearGradient>
        </defs>
        <path
          d="M18 3.25L6.5 7.95V16.9C6.5 24.48 11.41 31.34 18 33.25C24.59 31.34 29.5 24.48 29.5 16.9V7.95L18 3.25Z"
          fill="url(#wl-shield-fill)"
          stroke="url(#wl-shield-stroke)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M12.75 18.2L16.35 21.8L23.5 14.35"
          stroke="#35C98A"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showWordmark && (
        <span className={`font-display text-white whitespace-nowrap shrink-0 ${textClass}`}>
          WebLocker
        </span>
      )}
    </span>
  );
};
