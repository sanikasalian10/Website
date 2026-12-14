import React, { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowLeftRight, ArrowUpRight, Download, Search } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useInventory } from '../context/InventoryContext';
import { useToast } from '../context/ToastContext';
import { downloadCsv, formatDisplayDate } from '../lib/inventoryUtils';

export function MovementsPage() {
  const { movements } = useInventory();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return movements.filter((m) => {
      if (typeFilter !== 'all' && m.type !== typeFilter) return false;
      if (
        q &&
        !m.productName.toLowerCase().includes(q) &&
        !m.sku.toLowerCase().includes(q) &&
        !m.batchNumber.toLowerCase().includes(q) &&
        !m.reason.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [movements, search, typeFilter]);

  const handleExport = () => {
    if (filtered.length === 0) {
      showToast('No movements to export', undefined, 'warning');
      return;
    }
    downloadCsv(
      'finsmart-stock-movements.csv',
      ['Date', 'Type', 'Product', 'SKU', 'Batch', 'Quantity Delta', 'Unit', 'Reason', 'Recorded By'],
      filtered.map((m) => [
        m.occurredDate,
        m.type,
        m.productName,
        m.sku,
        m.batchNumber,
        m.quantityDelta,
        m.unit,
        m.reason,
        m.recordedBy,
      ]),
    );
    showToast('Movements exported', `${filtered.length} entries saved as CSV.`, 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-[var(--fs-text-primary)]">
            Stock Movements
          </h2>
          <p className="mt-0.5 text-xs text-[var(--fs-text-secondary)]">
            Immutable audit ledger of restocking, FEFO sales deductions, wastage, and adjustments
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-card)] px-3.5 py-2 text-xs font-medium text-[var(--fs-text-primary)] hover:border-[var(--fs-border-strong)] whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export CSV</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--fs-text-muted)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search product, SKU, batch, or reason..."
            className="w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] py-2 pl-9 pr-3 text-xs text-[var(--fs-text-primary)] placeholder:text-[var(--fs-text-muted)] focus:border-[var(--fs-accent)] focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter movement type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 text-xs text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
        >
          <option value="all">All Movement Types</option>
          <option value="restock">Restock</option>
          <option value="sale">Sale</option>
          <option value="wastage">Wastage</option>
          <option value="adjustment">Adjustment</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<ArrowLeftRight className="h-5 w-5" />}
          title="No stock movements recorded"
          description="Every batch receipt, sale, wastage log, and stock adjustment appears here automatically."
        />
      ) : (
        <div className="rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] shadow-[var(--fs-shadow-card)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--fs-border)] bg-[var(--fs-bg-elevated)]/60 text-xs font-medium text-[var(--fs-text-secondary)]">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-3 py-3">Type</th>
                  <th className="px-3 py-3">Product</th>
                  <th className="px-3 py-3">Batch</th>
                  <th className="px-3 py-3 text-right">Change</th>
                  <th className="px-3 py-3">Reason</th>
                  <th className="px-4 py-3 text-right">Recorded By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--fs-border)] text-sm">
                {filtered.map((m) => {
                  const isPos = m.quantityDelta >= 0;
                  return (
                    <tr key={m.id} className="hover:bg-[var(--fs-bg-elevated)]/40">
                      <td className="px-4 py-2.5 font-mono text-xs text-[var(--fs-text-secondary)] whitespace-nowrap">
                        {formatDisplayDate(m.occurredDate)}
                      </td>
                      <td className="px-3 py-2.5">
                        {m.type === 'restock' ? (
                          <StatusBadge tone="success" icon="fresh" label="Restock" />
                        ) : m.type === 'sale' ? (
                          <StatusBadge tone="info" icon="info" label="Sale" />
                        ) : m.type === 'wastage' ? (
                          <StatusBadge tone="danger" icon="expired" label="Wastage" />
                        ) : (
                          <StatusBadge tone="warning" icon="low" label="Adjustment" />
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-medium text-[var(--fs-text-primary)]">{m.productName}</p>
                        <p className="font-mono text-[11px] text-[var(--fs-text-muted)]">{m.sku}</p>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs text-[var(--fs-text-secondary)]">
                        {m.batchNumber}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <span
                          className={`inline-flex items-center gap-1 font-mono tabular-nums text-xs font-semibold ${
                            isPos ? 'text-[var(--fs-success)]' : 'text-[var(--fs-danger)]'
                          }`}
                        >
                          {isPos ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                          {isPos ? `+${m.quantityDelta}` : m.quantityDelta} {m.unit}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-[var(--fs-text-secondary)] max-w-xs truncate">
                        {m.reason}
                      </td>
                      <td className="px-4 py-2.5 text-right text-xs text-[var(--fs-text-muted)]">
                        {m.recordedBy}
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
