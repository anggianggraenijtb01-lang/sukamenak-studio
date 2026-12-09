import React from 'react';

interface LogoIconProps {
  className?: string;
  onDark?: boolean;
}

/** Use the exact same asset as the browser tab icon. */
export const LogoIcon: React.FC<LogoIconProps> = ({ className = 'w-9 h-9', onDark = false }) => (
  <img
    src="/logo.svg"
    alt="Logo Sukamenak Studio"
    draggable={false}
    className={`${className} shrink-0 object-contain ${onDark ? 'rounded-lg bg-white p-1' : ''}`}
  />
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

  if (iconOnly) return <LogoIcon className={iconSize} onDark={variant === 'dark'} />;
  return <div className="inline-flex items-center gap-2.5 select-none">
    <LogoIcon className={iconSize} onDark={variant === 'dark'} />
    <div className={`font-bold tracking-tight ${titleSize} ${textColor}`}>Sukamenak <span className={variant === "dark" ? "text-blue-300" : "text-[#203B5D]"}>Studio</span></div>
  </div>;
};
