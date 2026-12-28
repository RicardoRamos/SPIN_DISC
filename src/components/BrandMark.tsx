import React from 'react';
import { BrandSettings } from '../types';

interface BrandMarkProps {
  brand: BrandSettings;
  size?: 'sm' | 'md';
}

export const BrandMark: React.FC<BrandMarkProps> = ({ brand, size = 'md' }) => {
  const iconBoxClass =
    size === 'sm' ? 'h-7 w-7 rounded-lg' : 'h-8 w-8 rounded-lg';
  const textClass =
    size === 'sm'
      ? 'text-base font-bold tracking-tight text-[#111318] dark:text-white'
      : 'text-[17px] font-bold tracking-tight text-[#111318] dark:text-white';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      {brand.logoDataUrl ? (
        <img
          src={brand.logoDataUrl}
          alt={brand.brandName}
          className={`${iconBoxClass} object-contain shrink-0`}
        />
      ) : (
        <span
          aria-hidden="true"
          className={`${iconBoxClass} inline-flex items-center justify-center bg-[#111318] text-white shadow-xs dark:bg-[#F1F5F9] dark:text-[#111318] shrink-0`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className={size === 'sm' ? 'h-4 w-4' : 'h-[18px] w-[18px]'}
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
            <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
            <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
            <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
          </svg>
        </span>
      )}
      <span className={textClass}>{brand.brandName}</span>
    </span>
  );
};
