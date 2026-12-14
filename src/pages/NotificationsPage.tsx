import React from 'react';
import { Bell, CheckCheck, CheckCircle2 } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useInventory } from '../context/InventoryContext';
import { useToast } from '../context/ToastContext';
import { formatDisplayDate, getBatchExpiryState, getTodayDateStr } from '../lib/inventoryUtils';
import type { RouteKey } from '../types/finsmart';

interface NotificationsPageProps {
  onNavigate: (route: RouteKey) => void;
}

export function NotificationsPage({ onNavigate }: NotificationsPageProps) {
  const { profile } = useAuth();
  const {
    notifications,
    batches,
    summaries,
    markNotificationRead,
    markAllNotificationsRead,
  } = useInventory();
  const { showToast } = useToast();

  const nearExpiryDays = profile?.nearExpiryDays ?? 7;
  const todayStr = getTodayDateStr();

  // Live computed alerts from current inventory state
  const liveBatchAlerts = batches
    .filter((b) => b.remainingQuantity > 0 && b.status !== 'wasted' && b.status !== 'depleted')
    .map((b) => ({ batch: b, state: getBatchExpiryState(b, nearExpiryDays, todayStr) }))
    .filter((item) => item.state.status === 'expired' || item.state.status === 'near_expiry');

  const liveStockAlerts = summaries.filter(
    (s) => s.stockStatus === 'out_of_stock' || s.stockStatus === 'low_stock',
  );

  const handleMarkAll = async () => {
    try {
      await markAllNotificationsRead();
      showToast('All alerts marked read', undefined, 'success');
    } catch (err) {
      showToast('Update failed', err instanceof Error ? err.message : undefined, 'danger');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-[var(--fs-text-primary)]">
            Notifications &amp; Alerts
          </h2>
          <p className="mt-0.5 text-xs text-[var(--fs-text-secondary)]">
            Live threshold triggers and persisted workspace notifications
          </p>
        </div>

        {notifications.some((n) => !n.read) && (
          <button
            type="button"
            onClick={handleMarkAll}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-card)] px-3.5 py-2 text-xs font-medium text-[var(--fs-text-primary)] hover:border-[var(--fs-accent)] whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <CheckCheck className="h-3.5 w-3.5 text-[var(--fs-accent)]" />
            <span>Mark All Read</span>
          </button>
        )}
      </div>

      {/* Live Threshold Diagnostics */}
      <section className="rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-5 shadow-[var(--fs-shadow-card)]">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--fs-border)]">
          <h3 className="font-display text-sm font-semibold text-[var(--fs-text-primary)]">
            Active Real-Time Alerts
          </h3>
          <span className="font-mono text-xs text-[var(--fs-text-muted)]">
            {liveBatchAlerts.length + liveStockAlerts.length} active
          </span>
        </div>

        {liveBatchAlerts.length === 0 && liveStockAlerts.length === 0 ? (
          <div className="py-6 text-center text-xs text-[var(--fs-text-muted)]">
            No active stock or expiry alerts at this moment.
          </div>
        ) : (
          <div className="mt-2 divide-y divide-[var(--fs-border)]">
            {liveBatchAlerts.map(({ batch, state }) => (
              <div key={`live-b-${batch.id}`} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-3">
                <div>
                  <div className="flex items-center gap-2">
                    {state.status === 'expired' ? (
                      <StatusBadge tone="danger" icon="expired" label="Expired Batch" />
                    ) : (
                      <StatusBadge tone="warning" icon="near_expiry" label="Urgent Expiry" />
                    )}
                    <p className="text-sm font-medium text-[var(--fs-text-primary)]">
                      {batch.productName} ({batch.batchNumber})
                    </p>
                  </div>
                  <p className="mt-1 text-xs text-[var(--fs-text-secondary)]">
                    {batch.remainingQuantity} {batch.unit} remaining · Expiry{' '}
                    {formatDisplayDate(batch.expiryDate)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('expiry')}
                  className="text-xs font-medium text-[var(--fs-accent)] hover:underline self-start sm:self-center whitespace-nowrap"
                >
                  Open Expiry Tracker
                </button>
              </div>
            ))}

            {liveStockAlerts.map((s) => (
              <div key={`live-s-${s.product.id}`} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-3">
                <div>
                  <div className="flex items-center gap-2">
                    {s.stockStatus === 'out_of_stock' ? (
                      <StatusBadge tone="danger" icon="out" label="Out of Stock" />
                    ) : (
                      <StatusBadge tone="warning" icon="low" label="Low Stock" />
                    )}
                    <p className="text-sm font-medium text-[var(--fs-text-primary)]">
                      {s.product.name} ({s.product.sku})
                    </p>
                  </div>
                  <p className="mt-1 text-xs text-[var(--fs-text-secondary)]">
                    {s.availableStock} {s.product.unit} available · Reorder threshold is{' '}
                    {s.product.reorderLevel} {s.product.unit}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('batches')}
                  className="text-xs font-medium text-[var(--fs-accent)] hover:underline self-start sm:self-center whitespace-nowrap"
                >
                  Restock Batch
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Persisted Notification Log */}
      <section className="space-y-3">
        <h3 className="font-display text-sm font-semibold text-[var(--fs-text-primary)]">
          Notification History
        </h3>
        {notifications.length === 0 ? (
          <EmptyState
            icon={<Bell className="h-5 w-5" />}
            title="Notification inbox is clear"
            description="System and threshold notifications will be archived here."
          />
        ) : (
          <div className="divide-y divide-[var(--fs-border)] rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] shadow-[var(--fs-shadow-card)]">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`flex items-start justify-between gap-4 px-5 py-4 ${
                  n.read ? 'opacity-70' : ''
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-[var(--fs-text-primary)]">{n.title}</p>
                    {!n.read && <StatusBadge tone="info" icon="info" label="Unread" />}
                  </div>
                  <p className="mt-1 text-xs text-[var(--fs-text-secondary)]">{n.message}</p>
                </div>
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => void markNotificationRead(n.id, true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--fs-text-primary)] hover:border-[var(--fs-accent)] whitespace-nowrap shrink-0"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-[var(--fs-success)]" />
                    <span>Acknowledge</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
