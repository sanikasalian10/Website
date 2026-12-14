import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Boxes,
  Clock,
  Database,
  DollarSign,
  Package,
  Plus,
  ShoppingCart,
  Trash2,
  XCircle,
} from 'lucide-react';
import { CategoryInventoryChart } from '../components/charts/CategoryInventoryChart';
import { SalesVsWastageChart } from '../components/charts/SalesVsWastageChart';
import { EmptyState } from '../components/ui/EmptyState';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useInventory } from '../context/InventoryContext';
import { useToast } from '../context/ToastContext';
import {
  buildUnifiedActivityFeed,
  formatCurrency,
  formatDisplayDate,
  formatNumber,
  getBatchExpiryState,
  getTodayDateStr,
} from '../lib/inventoryUtils';
import type { RouteKey } from '../types/finsmart';

interface DashboardPageProps {
  onNavigate: (route: RouteKey) => void;
  onOpenAddProduct: () => void;
}

export function DashboardPage({ onNavigate, onOpenAddProduct }: DashboardPageProps) {
  const { profile } = useAuth();
  const {
    loading,
    products,
    batches,
    movements,
    sales,
    wastage,
    summaries,
    metrics,
    sevenDaySeries,
    categoryBreakdown,
    seedSampleInventory,
  } = useInventory();
  const { showToast } = useToast();
  const [seeding, setSeeding] = useState(false);

  const currency = profile?.currency ?? 'USD';
  const nearExpiryDays = profile?.nearExpiryDays ?? 7;
  const todayStr = getTodayDateStr();

  const formattedToday = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedSampleInventory();
      showToast('Sample food inventory loaded', '8 products, batches, and 7-day records added.', 'success');
    } catch (err) {
      showToast('Failed to load sample data', err instanceof Error ? err.message : undefined, 'danger');
    } finally {
      setSeeding(false);
    }
  };

  // Urgent Expiry batches (expired or within nearExpiryDays)
  const urgentExpiryBatches = batches
    .filter((b) => b.remainingQuantity > 0 && b.status !== 'wasted' && b.status !== 'depleted')
    .map((b) => ({ batch: b, state: getBatchExpiryState(b, nearExpiryDays, todayStr) }))
    .filter((item) => item.state.status === 'expired' || item.state.status === 'near_expiry')
    .sort((a, b) => a.state.daysLeft - b.state.daysLeft)
    .slice(0, 6);

  const lowStockProducts = summaries.filter((s) => s.stockStatus === 'low_stock').slice(0, 5);
  const outOfStockProducts = summaries.filter((s) => s.stockStatus === 'out_of_stock').slice(0, 5);
  const activityFeed = buildUnifiedActivityFeed(sales, wastage, movements).slice(0, 8);

  const kpiCards = [
    {
      label: 'Total Products',
      value: formatNumber(metrics.totalProducts),
      subtext: 'Active catalog SKUs',
      Icon: Package,
      tone: 'accent' as const,
      route: 'products' as RouteKey,
    },
    {
      label: 'Total Stock',
      value: formatNumber(metrics.totalStock, 1),
      subtext: `Valued at ${formatCurrency(metrics.totalInventoryValue, currency)}`,
      Icon: Boxes,
      tone: 'info' as const,
      route: 'inventory' as RouteKey,
    },
    {
      label: 'Low Stock',
      value: formatNumber(metrics.lowStockCount),
      subtext: 'Below reorder level',
      Icon: AlertTriangle,
      tone: 'warning' as const,
      route: 'inventory' as RouteKey,
    },
    {
      label: 'Out of Stock',
      value: formatNumber(metrics.outOfStockCount),
      subtext: 'Requires replenishment',
      Icon: XCircle,
      tone: 'danger' as const,
      route: 'inventory' as RouteKey,
    },
    {
      label: 'Near Expiry',
      value: formatNumber(metrics.nearExpiryCount),
      subtext: `Within ${nearExpiryDays} days`,
      Icon: Clock,
      tone: 'warning' as const,
      route: 'expiry' as RouteKey,
    },
    {
      label: 'Expired Batches',
      value: formatNumber(metrics.expiredBatchesCount),
      subtext: 'Pending disposal',
      Icon: AlertCircle,
      tone: 'danger' as const,
      route: 'expiry' as RouteKey,
    },
    {
      label: 'Sales Today',
      value: formatCurrency(metrics.salesTodayRevenue, currency),
      subtext: `${metrics.salesTodayCount} order${metrics.salesTodayCount === 1 ? '' : 's'} logged`,
      Icon: DollarSign,
      tone: 'success' as const,
      route: 'sales-history' as RouteKey,
    },
  ];

  const toneIconClass: Record<'accent' | 'info' | 'warning' | 'danger' | 'success', string> = {
    accent: 'text-[var(--fs-accent)] bg-[var(--fs-accent-soft)]',
    info: 'text-[var(--fs-info)] bg-[var(--fs-info-soft)]',
    warning: 'text-[var(--fs-warning)] bg-[var(--fs-warning-soft)]',
    danger: 'text-[var(--fs-danger)] bg-[var(--fs-danger-soft)]',
    success: 'text-[var(--fs-success)] bg-[var(--fs-success-soft)]',
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-16 rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] animate-pulse" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3.5">
          {Array.from({ length: 7 }).map((_, i) => (
            <div
              key={i}
              className="h-28 rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] animate-pulse"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 h-80 rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] animate-pulse" />
          <div className="lg:col-span-4 h-80 rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* A. Header */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[var(--fs-accent)]">
            {profile?.shopName || 'FinSmart Market'} · {formattedToday}
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[var(--fs-text-primary)]">
            Welcome back, {profile?.displayName || 'Manager'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {products.length === 0 && !profile?.seededDemo && (
            <button
              type="button"
              onClick={handleSeed}
              disabled={seeding}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-card)] px-3.5 py-2 text-xs font-medium text-[var(--fs-text-primary)] hover:border-[var(--fs-accent)] transition-colors whitespace-nowrap shrink-0"
            >
              <Database className="h-3.5 w-3.5 text-[var(--fs-accent)]" />
              <span>{seeding ? 'Loading Sample Data...' : 'Load Sample Inventory'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('sales')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-card)] px-3.5 py-2 text-xs font-medium text-[var(--fs-text-primary)] hover:border-[var(--fs-border-strong)] transition-colors whitespace-nowrap shrink-0"
          >
            <ShoppingCart className="h-3.5 w-3.5 text-[var(--fs-success)]" />
            <span>Record Sale</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('wastage')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-card)] px-3.5 py-2 text-xs font-medium text-[var(--fs-text-primary)] hover:border-[var(--fs-border-strong)] transition-colors whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5 text-[var(--fs-danger)]" />
            <span>Log Wastage</span>
          </button>
          <button
            type="button"
            onClick={onOpenAddProduct}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--fs-accent)] px-3.5 py-2 text-xs font-medium text-[var(--fs-accent-text)] hover:bg-[var(--fs-accent-hover)] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Product</span>
          </button>
        </div>
      </section>

      {products.length === 0 ? (
        <EmptyState
          icon={<Boxes className="h-5 w-5" />}
          title="Your FinSmart inventory ledger is empty"
          description="Add your first food product and expiry batch manually, or load a sample grocery & kitchen catalog to explore live charts and FEFO tracking."
          action={
            <button
              type="button"
              onClick={onOpenAddProduct}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--fs-accent)] px-4 py-2 text-sm font-medium text-[var(--fs-accent-text)] hover:bg-[var(--fs-accent-hover)] transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>Add First Product</span>
            </button>
          }
          secondaryAction={
            <button
              type="button"
              onClick={handleSeed}
              disabled={seeding}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-elevated)] px-4 py-2 text-sm font-medium text-[var(--fs-text-primary)] hover:border-[var(--fs-accent)] transition-colors"
            >
              <Database className="h-4 w-4 text-[var(--fs-accent)]" />
              <span>{seeding ? 'Loading Sample Data...' : 'Load Sample Inventory'}</span>
            </button>
          }
        />
      ) : (
        <>
          {/* B. Seven KPI Cards */}
          <section
            aria-label="Key inventory indicators"
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3.5"
          >
            {kpiCards.map(({ label, value, subtext, Icon, tone, route }) => (
              <button
                key={label}
                type="button"
                onClick={() => onNavigate(route)}
                className="fs-transition group text-left rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-4 shadow-[var(--fs-shadow-card)] hover:border-[var(--fs-accent)]/60 focus-visible:outline-none"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[var(--fs-text-secondary)] truncate">
                    {label}
                  </span>
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${toneIconClass[tone]}`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                </div>
                <p className="mt-3 font-mono tabular-nums text-xl font-semibold tracking-tight text-[var(--fs-text-primary)] truncate">
                  {value}
                </p>
                <p className="mt-1 text-[11px] text-[var(--fs-text-muted)] truncate">{subtext}</p>
              </button>
            ))}
          </section>

          {/* C. Analytics Charts */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-5 shadow-[var(--fs-shadow-card)]">
              <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                  <h3 className="font-display text-sm font-semibold text-[var(--fs-text-primary)]">
                    7-Day Sales vs. Wastage
                  </h3>
                  <p className="mt-0.5 text-xs text-[var(--fs-text-secondary)]">
                    Daily revenue compared against recorded spoilage &amp; expiry loss
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('reports')}
                  className="text-xs font-medium text-[var(--fs-accent)] hover:underline whitespace-nowrap shrink-0"
                >
                  Full Report
                </button>
              </div>
              <SalesVsWastageChart data={sevenDaySeries} currency={currency} />
            </div>

            <div className="lg:col-span-4 rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-5 shadow-[var(--fs-shadow-card)]">
              <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                  <h3 className="font-display text-sm font-semibold text-[var(--fs-text-primary)]">
                    Category Valuation
                  </h3>
                  <p className="mt-0.5 text-xs text-[var(--fs-text-secondary)]">
                    Active stock value by category
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('inventory')}
                  className="text-xs font-medium text-[var(--fs-accent)] hover:underline whitespace-nowrap shrink-0"
                >
                  View All
                </button>
              </div>
              <CategoryInventoryChart data={categoryBreakdown} currency={currency} />
            </div>
          </section>

          {/* D. Inventory Alerts & E. Recent Activity */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Inventory Alerts */}
            <div className="lg:col-span-6 rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-5 shadow-[var(--fs-shadow-card)]">
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--fs-border)]">
                <div>
                  <h3 className="font-display text-sm font-semibold text-[var(--fs-text-primary)]">
                    Inventory &amp; Expiry Alerts
                  </h3>
                  <p className="mt-0.5 text-xs text-[var(--fs-text-secondary)]">
                    Urgent expiry windows, low stock, and depleted SKUs
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('expiry')}
                  className="text-xs font-medium text-[var(--fs-accent)] hover:underline whitespace-nowrap shrink-0"
                >
                  Expiry Tracker
                </button>
              </div>

              <div className="mt-3 divide-y divide-[var(--fs-border)]">
                {urgentExpiryBatches.length === 0 &&
                lowStockProducts.length === 0 &&
                outOfStockProducts.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[var(--fs-text-muted)]">
                    All batches are fresh and above reorder thresholds.
                  </p>
                ) : (
                  <>
                    {urgentExpiryBatches.map(({ batch, state }) => (
                      <div key={batch.id} className="flex items-center justify-between gap-3 py-2.5">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[var(--fs-text-primary)]">
                            {batch.productName}
                          </p>
                          <p className="mt-0.5 font-mono text-xs text-[var(--fs-text-muted)]">
                            {batch.batchNumber} · {batch.remainingQuantity} {batch.unit} · Exp{' '}
                            {formatDisplayDate(batch.expiryDate)}
                          </p>
                        </div>
                        {state.status === 'expired' ? (
                          <StatusBadge
                            tone="danger"
                            icon="expired"
                            label={`Expired (${Math.abs(state.daysLeft)}d ago)`}
                          />
                        ) : (
                          <StatusBadge
                            tone="warning"
                            icon="near_expiry"
                            label={state.daysLeft === 0 ? 'Expires today' : `${state.daysLeft}d left`}
                          />
                        )}
                      </div>
                    ))}

                    {outOfStockProducts.map((s) => (
                      <div key={s.product.id} className="flex items-center justify-between gap-3 py-2.5">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[var(--fs-text-primary)]">
                            {s.product.name}
                          </p>
                          <p className="mt-0.5 font-mono text-xs text-[var(--fs-text-muted)]">
                            {s.product.sku} · Reorder level {s.product.reorderLevel} {s.product.unit}
                          </p>
                        </div>
                        <StatusBadge tone="danger" icon="out" label="Out of stock" />
                      </div>
                    ))}

                    {lowStockProducts.map((s) => (
                      <div key={s.product.id} className="flex items-center justify-between gap-3 py-2.5">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[var(--fs-text-primary)]">
                            {s.product.name}
                          </p>
                          <p className="mt-0.5 font-mono text-xs text-[var(--fs-text-muted)]">
                            {s.availableStock} / {s.product.reorderLevel} {s.product.unit}
                          </p>
                        </div>
                        <StatusBadge tone="warning" icon="low" label="Low stock" />
                      </div>
                    ))}
                  </>
                )}
              </div>
            </div>

            {/* Recent Activity */}
            <div className="lg:col-span-6 rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-5 shadow-[var(--fs-shadow-card)]">
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--fs-border)]">
                <div>
                  <h3 className="font-display text-sm font-semibold text-[var(--fs-text-primary)]">
                    Recent Stock Activity
                  </h3>
                  <p className="mt-0.5 text-xs text-[var(--fs-text-secondary)]">
                    Latest sales, restocking, wastage, and adjustments
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('movements')}
                  className="text-xs font-medium text-[var(--fs-accent)] hover:underline whitespace-nowrap shrink-0"
                >
                  All Movements
                </button>
              </div>

              <div className="mt-3 divide-y divide-[var(--fs-border)]">
                {activityFeed.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[var(--fs-text-muted)]">
                    No stock movements recorded yet.
                  </p>
                ) : (
                  activityFeed.map((item) => {
                    const isPositive = item.kind === 'restock' || (item.kind === 'adjustment' && item.amountLabel.startsWith('+'));
                    const badgeTone =
                      item.kind === 'restock'
                        ? 'text-[var(--fs-success)] bg-[var(--fs-success-soft)]'
                        : item.kind === 'sale'
                        ? 'text-[var(--fs-accent)] bg-[var(--fs-accent-soft)]'
                        : item.kind === 'wastage'
                        ? 'text-[var(--fs-danger)] bg-[var(--fs-danger-soft)]'
                        : 'text-[var(--fs-info)] bg-[var(--fs-info-soft)]';
                    return (
                      <div key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${badgeTone}`}
                          >
                            {isPositive ? (
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            ) : (
                              <ArrowDownRight className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[var(--fs-text-primary)]">
                              {item.title}
                            </p>
                            <p className="truncate text-xs text-[var(--fs-text-muted)]">
                              {item.detail} · {formatDisplayDate(item.date)}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`font-mono tabular-nums text-xs font-semibold whitespace-nowrap shrink-0 ${
                            isPositive
                              ? 'text-[var(--fs-success)]'
                              : item.kind === 'wastage'
                              ? 'text-[var(--fs-danger)]'
                              : 'text-[var(--fs-text-primary)]'
                          }`}
                        >
                          {item.amountLabel}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </section>

          {/* F. Inventory Summary Table */}
          <section className="rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] shadow-[var(--fs-shadow-card)] overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--fs-border)] px-5 py-4">
              <div>
                <h3 className="font-display text-sm font-semibold text-[var(--fs-text-primary)]">
                  Inventory Summary
                </h3>
                <p className="mt-0.5 text-xs text-[var(--fs-text-secondary)]">
                  Product availability, active batch count, and nearest expiry horizon
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="text-xs font-medium text-[var(--fs-accent)] hover:underline whitespace-nowrap shrink-0"
              >
                Manage Inventory
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--fs-border)] bg-[var(--fs-bg-elevated)]/60 text-xs font-medium text-[var(--fs-text-secondary)]">
                    <th className="px-5 py-2.5">Product</th>
                    <th className="px-4 py-2.5 text-right">Available Quantity</th>
                    <th className="px-4 py-2.5 text-right">Batch Count</th>
                    <th className="px-5 py-2.5 text-right">Expiry Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--fs-border)] text-sm">
                  {summaries.slice(0, 8).map((item) => (
                    <tr
                      key={item.product.id}
                      className="hover:bg-[var(--fs-bg-elevated)]/50 transition-colors"
                    >
                      <td className="px-5 py-3">
                        <p className="font-medium text-[var(--fs-text-primary)]">
                          {item.product.name}
                        </p>
                        <p className="text-xs text-[var(--fs-text-muted)]">
                          {item.product.sku} · {item.product.category}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--fs-text-primary)]">
                        {formatNumber(item.availableStock, 1)} {item.product.unit}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--fs-text-secondary)]">
                        {item.activeBatchCount} active ({item.batchCount} total)
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex justify-end">
                          {item.expiryStatus === 'expired' ? (
                            <StatusBadge tone="danger" icon="expired" label="Expired" />
                          ) : item.expiryStatus === 'near_expiry' ? (
                            <StatusBadge tone="warning" icon="near_expiry" label="Near expiry" />
                          ) : item.expiryStatus === 'fresh' ? (
                            <StatusBadge tone="success" icon="fresh" label="Fresh" />
                          ) : (
                            <StatusBadge tone="neutral" label="No stock" />
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
