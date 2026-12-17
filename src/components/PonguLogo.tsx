import React from 'react';

interface PonguLogoProps {
  heightClass?: string;
  variant?: 'header' | 'paper';
}

export const PonguLogo: React.FC<PonguLogoProps> = ({
  heightClass = 'h-8',
  variant = 'header',
}) => {
  // Crop the right 33% of logo20_62919771.png ("25 YEARS OF EXPERIENCE")
  // so only the authentic PONGU mark + Hospital emblem renders alongside "30 Years Experience".
  if (variant === 'paper') {
    return (
      <div className={`overflow-hidden shrink-0 ${heightClass}`} style={{ aspectRatio: '1.9 / 1' }}>
        <img
          src="/assets/aistudio/logo20_62919771.png"
          alt="PONGU Logo"
          referrerPolicy="no-referrer"
          className="h-full max-w-none w-auto object-cover object-left"
        />
      </div>
    );
  }

  return (
    <div className="inline-flex items-center rounded-md bg-slate-900 px-2 py-1 shrink-0">
      <div className={`overflow-hidden ${heightClass}`} style={{ aspectRatio: '1.9 / 1' }}>
        <img
          src="/assets/aistudio/logo20_62919771.png"
          alt="PONGU"
          referrerPolicy="no-referrer"
          className="h-full max-w-none w-auto object-cover object-left"
        />
      </div>
    </div>
  );
};
