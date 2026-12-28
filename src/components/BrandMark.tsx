import React from 'react';
import { BrandSettings } from '../types';

export const DEFAULT_FAVICON_URL = '/favicon.svg';

interface BrandMarkProps {
  brand: BrandSettings;
  size?: 'sm' | 'md';
}

export const BrandMark: React.FC<BrandMarkProps> = ({ brand, size = 'md' }) => {
  const iconBoxClass =
    size === 'sm' ? 'h-6 w-6 rounded-md' : 'h-8 w-8 rounded-lg';
  const textClass =
    size === 'sm'
      ? 'text-sm font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]'
      : 'text-[17px] font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      {brand.logoDataUrl ? (
        <span
          className={`${iconBoxClass} inline-flex items-center justify-center overflow-hidden bg-white p-0.5 ring-1 ring-black/10 dark:bg-[#F8FAFC] dark:ring-white/15 shrink-0`}
        >
          <img
            src={brand.logoDataUrl}
            alt={brand.brandName}
            className="h-full w-full object-contain"
          />
        </span>
      ) : (
        <span
          aria-hidden="true"
          className={`${iconBoxClass} inline-flex items-center justify-center bg-[#111318] text-white ring-1 ring-black/10 shadow-xs dark:bg-[#F8FAFC] dark:text-[#0D0F13] dark:ring-white/15 shrink-0`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-[18px] w-[18px]'}
            stroke="currentColor"
            strokeWidth="2.1"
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
