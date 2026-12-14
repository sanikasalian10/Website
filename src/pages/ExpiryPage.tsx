import React, { useMemo, useState } from 'react';
import { ClockAlert, Trash2 } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useInventory } from '../context/InventoryContext';
import {
  formatCurrency,
  formatDisplayDate,
  getBatchExpiryState,
  getTodayDateStr,
} from '../lib/inventoryUtils';

interface ExpiryPageProps {
  onDisposeBatch: (batchId: string) => void;
}

export function ExpiryPage({ onDisposeBatch }: ExpiryPageProps) {
  const { profile } = useAuth();
  const { batches } = useInventory();

  const currency = profile?.currency ?? 'USD';
  const nearExpiryDays = profile?.nearExpiryDays ?? 7;
  const todayStr = getTodayDateStr();

  const [tab, setTab] = useState<'all' | 'expired' | 'near_expiry' | 'fresh'>('all');

  const trackedBatches = useMemo(() => {
    return batches
      .filter((b) => b.remainingQuantity > 0 && b.status !== 'wasted' && b.status !== 'depleted')
      .map((b) => ({ batch: b, state: getBatchExpiryState(b, nearExpiryDays, todayStr) }))
      .sort((a, b) => a.state.daysLeft - b.state.daysLeft);
  }, [batches, nearExpiryDays, todayStr]);

  const counts = useMemo(() => {
    let expired = 0;
    let near = 0;
    let fresh = 0;
    for (const item of trackedBatches) {
      if (item.state.status === 'expired') expired += 1;
      else if (item.state.status === 'near_expiry') near += 1;
      else if (item.state.status === 'fresh') fresh += 1;
    }
    return { all: trackedBatches.length, expired, near, fresh };
  }, [trackedBatches]);

  const filtered = useMemo(() => {
    if (tab === 'all') return trackedBatches;
    return trackedBatches.filter((item) => item.state.status === tab);
  }, [trackedBatches, tab]);

  const tabs: { id: 'all' | 'expired' | 'near_expiry' | 'fresh'; label: string; count: number }[] = [
    { id: 'all', label: 'All Active Batches', count: counts.all },
    { id: 'expired', label: 'Expired', count: counts.expired },
    { id: 'near_expiry', label: `Near Expiry (≤${nearExpiryDays}d)`, count: counts.near },
    { id: 'fresh', label: 'Fresh', count: counts.fresh },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl font-semibold text-[var(--fs-text-primary)]">
          Expiry Tracking
        </h2>
        <p className="mt-0.5 text-xs text-[var(--fs-text-secondary)]">
          Monitor batch shelf-life windows ordered by urgency and dispose expired stock cleanly
        </p>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-2">
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[var(--fs-accent-soft)] text-[var(--fs-accent)]'
                  : 'text-[var(--fs-text-secondary)] hover:bg-[var(--fs-bg-elevated)] hover:text-[var(--fs-text-primary)]'
              }`}
            >
              <span>{t.label}</span>
              <span className="font-mono tabular-nums text-[11px] opacity-80">{t.count}</span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<ClockAlert className="h-5 w-5" />}
          title="No batches in this expiry window"
          description="Batches with remaining stock will appear here automatically sorted by earliest expiry date."
        />
      ) : (
        <div className="rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] shadow-[var(--fs-shadow-card)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--fs-border)] bg-[var(--fs-bg-elevated)]/60 text-xs font-medium text-[var(--fs-text-secondary)]">
                  <th className="px-4 py-3">Product</th>
                  <th className="px-3 py-3">Batch #</th>
                  <th className="px-3 py-3 text-right">Remaining</th>
                  <th className="px-3 py-3 text-right">At-Risk Value</th>
                  <th className="px-3 py-3">Expiry Date</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--fs-border)] text-sm">
                {filtered.map(({ batch, state }) => {
                  const atRiskValue = batch.remainingQuantity * batch.unitCost;
                  return (
                    <tr key={batch.id} className="hover:bg-[var(--fs-bg-elevated)]/40">
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-[var(--fs-text-primary)]">{batch.productName}</p>
                        <p className="font-mono text-[11px] text-[var(--fs-text-muted)]">
                          {batch.sku} · {batch.category}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs text-[var(--fs-text-secondary)]">
                        {batch.batchNumber}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-xs text-[var(--fs-text-primary)]">
                        {batch.remainingQuantity} {batch.unit}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-xs text-[var(--fs-text-secondary)]">
                        {formatCurrency(atRiskValue, currency)}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs text-[var(--fs-text-primary)]">
                        {formatDisplayDate(batch.expiryDate)}
                      </td>
                      <td className="px-3 py-2.5">
                        {state.status === 'expired' ? (
                          <StatusBadge
                            tone="danger"
                            icon="expired"
                            label={`Expired (${Math.abs(state.daysLeft)}d ago)`}
                          />
                        ) : state.status === 'near_expiry' ? (
                          <StatusBadge
                            tone="warning"
                            icon="near_expiry"
                            label={state.daysLeft === 0 ? 'Expires today' : `${state.daysLeft}d remaining`}
                          />
                        ) : (
                          <StatusBadge
                            tone="success"
                            icon="fresh"
                            label={`${state.daysLeft}d remaining`}
                          />
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => onDisposeBatch(batch.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--fs-text-primary)] hover:border-[var(--fs-danger)] hover:text-[var(--fs-danger)] transition-colors whitespace-nowrap"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Log Wastage</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
