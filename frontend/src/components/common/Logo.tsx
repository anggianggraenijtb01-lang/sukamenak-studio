import React from 'react';

interface LogoIconProps {
  className?: string;
  color?: string;
  stroke?: string;
}

/** A compact S monogram that remains legible at navigation size. */
export const LogoIcon: React.FC<LogoIconProps> = ({ className = 'w-9 h-9', color = '#203B5D', stroke = 'white' }) => (
  <svg viewBox="0 0 48 48" className={`${className} shrink-0`} xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Sukamenak Studio">
    <rect x="2" y="2" width="44" height="44" rx="10" fill={color} />
    <path d="M33 14H20.5c-4.2 0-6.5 2-6.5 5s2.3 5 6.5 5h7c4.2 0 6.5 2 6.5 5s-2.3 5-6.5 5H15" fill="none" stroke={stroke} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

interface LogoProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  iconOnly?: boolean;
}

export const Logo: React.FC<LogoProps> = ({ variant = 'light', size = 'md', iconOnly = false }) => {
  const textColor = variant === 'light' ? 'text-[#0F172A]' : 'text-white';
  const iconSize = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-11 h-11' : 'w-9 h-9';
  const titleSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-xl';

  if (iconOnly) return <LogoIcon className={iconSize} />;
  return <div className="inline-flex items-center gap-2.5 select-none">
    <LogoIcon className={iconSize} />
    <div className={`font-bold tracking-tight ${titleSize} ${textColor}`}>Sukamenak <span className={variant === "dark" ? "text-blue-300" : "text-[#203B5D]"}>Studio</span></div>
  </div>;
};
