import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Clock, Info, XCircle } from 'lucide-react';

export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

interface StatusBadgeProps {
  tone: StatusTone;
  label: string;
  icon?: 'fresh' | 'low' | 'out' | 'near_expiry' | 'expired' | 'info';
}

export function StatusBadge({ tone, label, icon }: StatusBadgeProps) {
  const toneClasses: Record<StatusTone, string> = {
    success: 'bg-[var(--fs-success-soft)] text-[var(--fs-success)] border-[var(--fs-success)]/25',
    warning: 'bg-[var(--fs-warning-soft)] text-[var(--fs-warning)] border-[var(--fs-warning)]/25',
    danger: 'bg-[var(--fs-danger-soft)] text-[var(--fs-danger)] border-[var(--fs-danger)]/25',
    info: 'bg-[var(--fs-info-soft)] text-[var(--fs-info)] border-[var(--fs-info)]/25',
    neutral: 'bg-[var(--fs-bg-elevated)] text-[var(--fs-text-secondary)] border-[var(--fs-border)]',
  };

  const renderIcon = () => {
    switch (icon) {
      case 'fresh':
        return <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
      case 'low':
        return <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
      case 'out':
        return <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
      case 'near_expiry':
        return <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
      case 'expired':
        return <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
      case 'info':
        return <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
      default:
        return null;
    }
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0 ${toneClasses[tone]}`}
    >
      {renderIcon()}
      <span>{label}</span>
    </span>
  );
}
