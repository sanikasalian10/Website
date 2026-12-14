import React from 'react';

interface BrandLogoProps {
  collapsed?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function BrandLogo({ collapsed = false, size = 'md' }: BrandLogoProps) {
  const iconDim = size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-10 w-10' : 'h-8 w-8';

  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className={`${iconDim} shrink-0 flex items-center justify-center rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-elevated)]`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 32 32" fill="none" className="h-5 w-5">
          {/* Geometric isometric storage crate frame */}
          <path
            d="M16 4L26.5 9.8V21.4L16 27.2L5.5 21.4V9.8L16 4Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
            className="text-[var(--fs-text-primary)]"
          />
          {/* Precision divider lines representing stock layers */}
          <path
            d="M5.5 9.8L16 15.6L26.5 9.8M16 15.6V27.2"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
            className="text-[var(--fs-text-muted)]"
          />
          {/* Restrained gold freshness leaf/chevron motif */}
          <path
            d="M12.2 10.2C14.8 8.2 18.8 8.5 20.4 10.6C18.4 12.1 14.9 12.2 12.2 10.2Z"
            fill="var(--fs-accent)"
          />
          <circle cx="16" cy="15.6" r="1.7" fill="var(--fs-accent)" />
        </svg>
      </div>
      {!collapsed && (
        <span className="font-display text-base font-semibold tracking-tight text-[var(--fs-text-primary)] whitespace-nowrap shrink-0">
          Fin<span className="text-[var(--fs-accent)]">Smart</span>
        </span>
      )}
    </div>
  );
}
