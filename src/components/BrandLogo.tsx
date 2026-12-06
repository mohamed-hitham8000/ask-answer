import React, { useState } from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'md' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  const dims =
    size === 'sm' ? 'w-8 h-8 rounded-lg' : size === 'lg' ? 'w-16 h-16 rounded-2xl' : 'w-10 h-10 rounded-xl';

  if (!imgFailed) {
    return (
      <img
        src="/src/assets/images/midnight_moon_icon_1796578957139.jpg"
        alt="شعار نص الليل"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${dims} object-cover border border-amber-500/25 shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${dims} bg-[#0E111A] border border-amber-500/30 flex items-center justify-center shrink-0`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" className="w-3/4 h-3/4" fill="none">
        <path
          d="M35 12C23.954 12 15 20.954 15 32C15 43.046 23.954 52 35 52C40.6 52 45.66 49.68 49.26 45.94C46.88 46.75 44.33 47.18 41.68 47.18C30.72 47.18 21.84 38.3 21.84 27.34C21.84 20.1 25.71 13.78 31.5 10.3C32.6 11.46 33.76 12 35 12Z"
          fill="#F59E0B"
        />
        <path d="M37 21L38.4 32H35.6L37 21Z" fill="#FDE68A" />
        <circle cx="37" cy="32" r="2.6" fill="#07080D" stroke="#F59E0B" strokeWidth="1.6" />
      </svg>
    </div>
  );
};
