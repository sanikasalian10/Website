import React, { useMemo, useState } from 'react';
import { Download, History, Plus, Search } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { useAuth } from '../context/AuthContext';
import { useInventory } from '../context/InventoryContext';
import { useToast } from '../context/ToastContext';
import { downloadCsv, formatCurrency, formatDisplayDate } from '../lib/inventoryUtils';
import { PAYMENT_METHODS, type RouteKey } from '../types/finsmart';

interface SalesHistoryPageProps {
  onNavigate: (route: RouteKey) => void;
}

export function SalesHistoryPage({ onNavigate }: SalesHistoryPageProps) {
  const { profile } = useAuth();
  const { sales } = useInventory();
  const { showToast } = useToast();
  const currency = profile?.currency ?? 'USD';

  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales.filter((s) => {
      if (paymentFilter !== 'all' && s.paymentMethod !== paymentFilter) return false;
      if (
        q &&
        !s.productName.toLowerCase().includes(q) &&
        !s.invoiceNumber.toLowerCase().includes(q) &&
        !s.customerName.toLowerCase().includes(q) &&
        !s.batchNumber.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [sales, search, paymentFilter]);

  const totalRevenue = filtered.reduce((acc, s) => acc + s.totalAmount, 0);

  const handleExport = () => {
    if (filtered.length === 0) {
      showToast('No sales records to export', undefined, 'warning');
      return;
    }
    downloadCsv(
      'finsmart-sales-history.csv',
      ['Date', 'Invoice', 'Product', 'SKU', 'Batch', 'Qty', 'Unit', 'Unit Price', 'Total', 'Customer', 'Payment'],
      filtered.map((s) => [
        s.soldDate,
        s.invoiceNumber,
        s.productName,
        s.sku,
        s.batchNumber,
        s.quantity,
        s.unit,
        s.unitPrice,
        s.totalAmount,
        s.customerName,
        s.paymentMethod,
      ]),
    );
    showToast('Sales exported', `${filtered.length} sales lines downloaded.`, 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-[var(--fs-text-primary)]">
            Sales History
          </h2>
          <p className="mt-0.5 text-xs text-[var(--fs-text-secondary)]">
            Filtered total:{' '}
            <span className="font-mono font-semibold text-[var(--fs-accent)]">
              {formatCurrency(totalRevenue, currency)}
            </span>{' '}
            across {filtered.length} transaction{filtered.length === 1 ? '' : 's'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-card)] px-3.5 py-2 text-xs font-medium text-[var(--fs-text-primary)] hover:border-[var(--fs-border-strong)] whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('sales')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--fs-accent)] px-3.5 py-2 text-xs font-medium text-[var(--fs-accent-text)] hover:bg-[var(--fs-accent-hover)] whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Sale</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--fs-text-muted)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice, product, batch, or customer..."
            className="w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] py-2 pl-9 pr-3 text-xs text-[var(--fs-text-primary)] placeholder:text-[var(--fs-text-muted)] focus:border-[var(--fs-accent)] focus:outline-none"
          />
        </div>
        <select
          aria-label="Filter by payment method"
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          className="rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 text-xs text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
        >
          <option value="all">All Payment Methods</option>
          {PAYMENT_METHODS.map((pm) => (
            <option key={pm} value={pm}>
              {pm}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<History className="h-5 w-5" />}
          title="No sales transactions found"
          description="Record your first sale to start tracking revenue and FEFO batch depletion."
          action={
            <button
              type="button"
              onClick={() => onNavigate('sales')}
              className="rounded-lg bg-[var(--fs-accent)] px-4 py-2 text-xs font-medium text-[var(--fs-accent-text)]"
            >
              Record Sale
            </button>
          }
        />
      ) : (
        <div className="rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] shadow-[var(--fs-shadow-card)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--fs-border)] bg-[var(--fs-bg-elevated)]/60 text-xs font-medium text-[var(--fs-text-secondary)]">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-3 py-3">Invoice</th>
                  <th className="px-3 py-3">Product</th>
                  <th className="px-3 py-3">Batch</th>
                  <th className="px-3 py-3">Customer</th>
                  <th className="px-3 py-3 text-right">Qty</th>
                  <th className="px-3 py-3">Payment</th>
                  <th className="px-4 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--fs-border)] text-sm">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-[var(--fs-bg-elevated)]/40">
                    <td className="px-4 py-2.5 font-mono text-xs text-[var(--fs-text-secondary)] whitespace-nowrap">
                      {formatDisplayDate(s.soldDate)}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs text-[var(--fs-accent)]">
                      {s.invoiceNumber}
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="font-medium text-[var(--fs-text-primary)]">{s.productName}</p>
                      <p className="font-mono text-[11px] text-[var(--fs-text-muted)]">{s.sku}</p>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs text-[var(--fs-text-secondary)]">
                      {s.batchNumber}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-[var(--fs-text-secondary)]">
                      {s.customerName}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-xs text-[var(--fs-text-primary)]">
                      {s.quantity} {s.unit}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-[var(--fs-text-secondary)]">
                      {s.paymentMethod}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-[var(--fs-success)]">
                      {formatCurrency(s.totalAmount, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
