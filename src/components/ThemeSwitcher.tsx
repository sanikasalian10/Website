import React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import type { ThemePreference } from '../types/finsmart';

interface ThemeSwitcherProps {
  compact?: boolean;
}

const OPTIONS: { value: ThemePreference; label: string; Icon: React.ComponentType<{ className?: string }> }[] = [
  { value: 'dark', label: 'Dark', Icon: Moon },
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'system', label: 'System', Icon: Monitor },
];

export function ThemeSwitcher({ compact = false }: ThemeSwitcherProps) {
  const { preference, setPreference } = useTheme();

  return (
    <div
      role="group"
      aria-label="Theme appearance"
      className="fs-transition inline-flex items-center rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-elevated)] p-0.5"
    >
      {OPTIONS.map(({ value, label, Icon }) => {
        const active = preference === value;
        return (
          <button
            key={value}
            type="button"
            onClick={() => setPreference(value)}
            aria-pressed={active}
            title={`${label} theme`}
            className={`fs-transition inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 ${
              compact ? 'px-2 py-1.5' : 'px-3 py-1.5'
            } ${
              active
                ? 'bg-[var(--fs-bg-card)] text-[var(--fs-accent)] shadow-xs border border-[var(--fs-border)]'
                : 'text-[var(--fs-text-secondary)] hover:text-[var(--fs-text-primary)] border border-transparent'
            }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span className={compact ? 'hidden sm:inline' : 'inline'}>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
