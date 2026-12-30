import React from 'react';

const ORIGINAL_LOGO_URL =
  'https://horizons-cdn.hostinger.com/ed85bbf7-bcfa-43a0-931b-34cac40e2702/f6de6550f817eb4d5ac1428148265bdd.jpg';

const BrandLogo = ({ variant = 'light', className = '', showWordmark = true, size = 44 }) => {
  const isDark = variant === 'dark';
  const inkColor = isDark ? '#FFFFFF' : '#073B70';
  const rootColor = isDark ? '#7FCE1D' : '#27A719';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <img
        src={ORIGINAL_LOGO_URL}
        alt="Inmoraiz Logo"
        style={{ height: `${size}px` }}
        className="w-auto rounded-lg object-contain shrink-0"
      />
      {showWordmark && (
        <span
          className="font-display font-extrabold text-[22px] leading-none tracking-[-0.025em]"
          style={{ color: inkColor }}
        >
          Inmo<span style={{ color: rootColor }}>raiz</span>
        </span>
      )}
    </span>
  );
};

export default BrandLogo;
