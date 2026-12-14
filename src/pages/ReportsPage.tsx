import React, { useMemo } from 'react';
import { BarChart3, Download } from 'lucide-react';
import { CategoryInventoryChart } from '../components/charts/CategoryInventoryChart';
import { SalesVsWastageChart } from '../components/charts/SalesVsWastageChart';
import { EmptyState } from '../components/ui/EmptyState';
import { useAuth } from '../context/AuthContext';
import { useInventory } from '../context/InventoryContext';
import { useToast } from '../context/ToastContext';
import { downloadCsv, formatCurrency, formatNumber } from '../lib/inventoryUtils';
import { WASTAGE_REASONS } from '../types/finsmart';

export function ReportsPage() {
  const { profile } = useAuth();
  const {
    products,
    sales,
    wastage,
    summaries,
    metrics,
    sevenDaySeries,
    categoryBreakdown,
  } = useInventory();
  const { showToast } = useToast();

  const currency = profile?.currency ?? 'USD';

  const totalSalesRevenue = useMemo(
    () => sales.reduce((acc, s) => acc + s.totalAmount, 0),
    [sales],
  );
  const totalWastageLoss = useMemo(
    () => wastage.reduce((acc, w) => acc + w.estimatedLoss, 0),
    [wastage],
  );
  const shrinkageRatio = useMemo(() => {
    const denom = totalSalesRevenue + totalWastageLoss;
    if (denom <= 0) return 0;
    return (totalWastageLoss / denom) * 100;
  }, [totalSalesRevenue, totalWastageLoss]);

  const wastageByReason = useMemo(() => {
    return WASTAGE_REASONS.map((reason) => {
      const items = wastage.filter((w) => w.reason === reason);
      const loss = items.reduce((sum, i) => sum + i.estimatedLoss, 0);
      return { reason, count: items.length, loss };
    }).filter((r) => r.count > 0);
  }, [wastage]);

  const exportFullValuation = () => {
    if (summaries.length === 0) {
      showToast('No inventory data to export', undefined, 'warning');
      return;
    }
    downloadCsv(
      'finsmart-valuation-report.csv',
      ['SKU', 'Product', 'Category', 'Available Stock', 'Unit', 'Stock Value', 'Nearest Expiry', 'Status'],
      summaries.map((s) => [
        s.product.sku,
        s.product.name,
        s.product.category,
        s.availableStock,
        s.product.unit,
        s.stockValue,
        s.nearestExpiry || 'N/A',
        s.stockStatus,
      ]),
    );
    showToast('Valuation report exported', undefined, 'success');
  };

  if (products.length === 0) {
    return (
      <div className="space-y-5">
        <div>
          <h2 className="font-display text-xl font-semibold text-[var(--fs-text-primary)]">
            Analytics &amp; Reports
          </h2>
          <p className="mt-0.5 text-xs text-[var(--fs-text-secondary)]">
            Financial valuation, shrinkage diagnostics, and CSV exports
          </p>
        </div>
        <EmptyState
          icon={<BarChart3 className="h-5 w-5" />}
          title="No operational data to report yet"
          description="Add products, receive batches, or log sales to generate live financial and shrinkage analytics."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-[var(--fs-text-primary)]">
            Analytics &amp; Reports
          </h2>
          <p className="mt-0.5 text-xs text-[var(--fs-text-secondary)]">
            Live financial valuation, revenue vs. wastage performance, and category distribution
          </p>
        </div>
        <button
          type="button"
          onClick={exportFullValuation}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--fs-accent)] px-3.5 py-2 text-xs font-medium text-[var(--fs-accent-text)] hover:bg-[var(--fs-accent-hover)] whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export Valuation CSV</span>
        </button>
      </div>

      {/* Report Summary Metrics */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-4">
          <p className="text-xs text-[var(--fs-text-secondary)]">Total Inventory Cost Value</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[var(--fs-text-primary)]">
            {formatCurrency(metrics.totalInventoryValue, currency)}
          </p>
          <p className="mt-1 text-[11px] text-[var(--fs-text-muted)]">
            Across {metrics.totalProducts} active SKUs
          </p>
        </div>

        <div className="rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-4">
          <p className="text-xs text-[var(--fs-text-secondary)]">Cumulative Recorded Sales</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[var(--fs-success)]">
            {formatCurrency(totalSalesRevenue, currency)}
          </p>
          <p className="mt-1 text-[11px] text-[var(--fs-text-muted)]">
            {sales.length} logged order lines
          </p>
        </div>

        <div className="rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-4">
          <p className="text-xs text-[var(--fs-text-secondary)]">Cumulative Wastage Loss</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[var(--fs-danger)]">
            {formatCurrency(totalWastageLoss, currency)}
          </p>
          <p className="mt-1 text-[11px] text-[var(--fs-text-muted)]">
            {wastage.length} spoilage/disposal events
          </p>
        </div>

        <div className="rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-4">
          <p className="text-xs text-[var(--fs-text-secondary)]">Shrinkage Impact Ratio</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[var(--fs-accent)]">
            {formatNumber(shrinkageRatio, 1)}%
          </p>
          <p className="mt-1 text-[11px] text-[var(--fs-text-muted)]">
            Wastage share of total outflow value
          </p>
        </div>
      </section>

      {/* Charts Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-5">
          <h3 className="font-display text-sm font-semibold text-[var(--fs-text-primary)] mb-4">
            7-Day Sales vs. Wastage Trend
          </h3>
          <SalesVsWastageChart data={sevenDaySeries} currency={currency} />
        </div>
        <div className="lg:col-span-5 rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-5">
          <h3 className="font-display text-sm font-semibold text-[var(--fs-text-primary)] mb-4">
            Category Inventory Distribution
          </h3>
          <CategoryInventoryChart data={categoryBreakdown} currency={currency} />
        </div>
      </section>

      {/* Category & Wastage Tables */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] overflow-hidden">
          <div className="border-b border-[var(--fs-border)] px-5 py-3.5">
            <h3 className="font-display text-sm font-semibold text-[var(--fs-text-primary)]">
              Category Valuation Breakdown
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--fs-border)] bg-[var(--fs-bg-elevated)]/60 text-xs font-medium text-[var(--fs-text-secondary)]">
                  <th className="px-5 py-2.5">Category</th>
                  <th className="px-3 py-2.5 text-right">SKUs</th>
                  <th className="px-3 py-2.5 text-right">Total Units</th>
                  <th className="px-5 py-2.5 text-right">Stock Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--fs-border)] text-sm">
                {categoryBreakdown.map((c) => (
                  <tr key={c.category}>
                    <td className="px-5 py-2.5 font-medium text-[var(--fs-text-primary)]">{c.category}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-xs text-[var(--fs-text-secondary)]">
                      {c.productCount}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-xs text-[var(--fs-text-secondary)]">
                      {formatNumber(c.stockQuantity, 1)}
                    </td>
                    <td className="px-5 py-2.5 text-right font-mono tabular-nums font-medium text-[var(--fs-text-primary)]">
                      {formatCurrency(c.stockValue, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] overflow-hidden">
          <div className="border-b border-[var(--fs-border)] px-5 py-3.5">
            <h3 className="font-display text-sm font-semibold text-[var(--fs-text-primary)]">
              Wastage by Reason
            </h3>
          </div>
          {wastageByReason.length === 0 ? (
            <p className="p-6 text-center text-xs text-[var(--fs-text-muted)]">
              No wastage causes logged yet.
            </p>
          ) : (
            <div className="divide-y divide-[var(--fs-border)]">
              {wastageByReason.map((item) => (
                <div key={item.reason} className="flex items-center justify-between px-5 py-3 text-sm">
                  <div>
                    <p className="font-medium text-[var(--fs-text-primary)]">{item.reason}</p>
                    <p className="text-xs text-[var(--fs-text-muted)]">
                      {item.count} incident{item.count === 1 ? '' : 's'}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums font-semibold text-[var(--fs-danger)]">
                    {formatCurrency(item.loss, currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
