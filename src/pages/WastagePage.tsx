import React, { useEffect, useMemo, useState } from 'react';
import { Download, Search, Trash2 } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useInventory } from '../context/InventoryContext';
import { useToast } from '../context/ToastContext';
import {
  downloadCsv,
  formatCurrency,
  formatDisplayDate,
  getTodayDateStr,
} from '../lib/inventoryUtils';
import { FIELD_LIMITS, WASTAGE_REASONS, type WastageReason } from '../types/finsmart';

interface WastagePageProps {
  preselectedBatchId?: string | null;
}

export function WastagePage({ preselectedBatchId }: WastagePageProps) {
  const { profile } = useAuth();
  const { batches, wastage, recordWastage } = useInventory();
  const { showToast } = useToast();
  const currency = profile?.currency ?? 'USD';
  const todayStr = getTodayDateStr();

  const usableBatches = useMemo(
    () => batches.filter((b) => b.remainingQuantity > 0 && b.status !== 'wasted' && b.status !== 'depleted'),
    [batches],
  );

  const [batchId, setBatchId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState<WastageReason>('Expired');
  const [notes, setNotes] = useState('');
  const [wastedDate, setWastedDate] = useState(todayStr);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (preselectedBatchId && usableBatches.some((b) => b.id === preselectedBatchId)) {
      setBatchId(preselectedBatchId);
      const target = usableBatches.find((b) => b.id === preselectedBatchId);
      if (target) setQuantity(String(target.remainingQuantity));
    } else if (!batchId && usableBatches.length > 0) {
      setBatchId(usableBatches[0].id);
    }
  }, [preselectedBatchId, usableBatches, batchId]);

  const selectedBatch = usableBatches.find((b) => b.id === batchId);
  const estimatedLoss =
    (Number(quantity) || 0) * (selectedBatch ? selectedBatch.unitCost : 0);

  const filteredWastage = useMemo(() => {
    const q = search.trim().toLowerCase();
    return wastage.filter(
      (w) =>
        !q ||
        w.productName.toLowerCase().includes(q) ||
        w.batchNumber.toLowerCase().includes(q) ||
        w.reason.toLowerCase().includes(q),
    );
  }, [wastage, search]);

  const totalLoss = filteredWastage.reduce((sum, w) => sum + w.estimatedLoss, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBatch) return;
    const qty = Number(quantity);
    if (Number.isNaN(qty) || qty <= 0 || qty > selectedBatch.remainingQuantity) {
      showToast(
        'Invalid quantity',
        `Enter between 0.1 and ${selectedBatch.remainingQuantity} ${selectedBatch.unit}.`,
        'warning',
      );
      return;
    }

    setSubmitting(true);
    try {
      await recordWastage({
        batchId: selectedBatch.id,
        quantity: qty,
        reason,
        notes,
        wastedDate,
      });
      showToast(
        'Wastage logged',
        `${qty} ${selectedBatch.unit} of ${selectedBatch.productName} recorded.`,
        'success',
      );
      setNotes('');
      setQuantity('1');
    } catch (err) {
      showToast('Failed to log wastage', err instanceof Error ? err.message : undefined, 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  const handleExport = () => {
    if (filteredWastage.length === 0) {
      showToast('No wastage records to export', undefined, 'warning');
      return;
    }
    downloadCsv(
      'finsmart-wastage.csv',
      ['Date', 'Product', 'SKU', 'Batch', 'Quantity', 'Unit', 'Reason', 'Estimated Loss', 'Notes'],
      filteredWastage.map((w) => [
        w.wastedDate,
        w.productName,
        w.sku,
        w.batchNumber,
        w.quantity,
        w.unit,
        w.reason,
        w.estimatedLoss,
        w.notes,
      ]),
    );
    showToast('Wastage exported', `${filteredWastage.length} rows downloaded.`, 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-[var(--fs-text-primary)]">
            Wastage &amp; Spoilage
          </h2>
          <p className="mt-0.5 text-xs text-[var(--fs-text-secondary)]">
            Total recorded loss:{' '}
            <span className="font-mono font-semibold text-[var(--fs-danger)]">
              {formatCurrency(totalLoss, currency)}
            </span>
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Wastage Entry Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-5 space-y-4 shadow-[var(--fs-shadow-card)] self-start"
        >
          <h3 className="font-display text-sm font-semibold text-[var(--fs-text-primary)]">
            Log Stock Disposal
          </h3>

          {usableBatches.length === 0 ? (
            <p className="text-xs text-[var(--fs-text-muted)] py-4">
              No active batches with remaining stock available to log wastage against.
            </p>
          ) : (
            <>
              <div>
                <label htmlFor="waste-batch" className="block text-xs font-medium text-[var(--fs-text-secondary)]">
                  Target Batch
                </label>
                <select
                  id="waste-batch"
                  value={batchId}
                  onChange={(e) => setBatchId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 text-xs text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
                >
                  {usableBatches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.productName} · {b.batchNumber} ({b.remainingQuantity} {b.unit}, exp {b.expiryDate})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="waste-qty" className="block text-xs font-medium text-[var(--fs-text-secondary)]">
                    Quantity ({selectedBatch?.unit})
                  </label>
                  <input
                    id="waste-qty"
                    type="number"
                    min="0.1"
                    max={selectedBatch?.remainingQuantity}
                    step="0.1"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 font-mono text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="waste-reason" className="block text-xs font-medium text-[var(--fs-text-secondary)]">
                    Reason
                  </label>
                  <select
                    id="waste-reason"
                    value={reason}
                    onChange={(e) => setReason(e.target.value as WastageReason)}
                    className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 text-xs text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
                  >
                    {WASTAGE_REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="waste-date" className="block text-xs font-medium text-[var(--fs-text-secondary)]">
                  Disposal Date
                </label>
                <input
                  id="waste-date"
                  type="date"
                  required
                  value={wastedDate}
                  onChange={(e) => setWastedDate(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 font-mono text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="waste-notes" className="block text-xs font-medium text-[var(--fs-text-secondary)]">
                  Notes
                </label>
                <textarea
                  id="waste-notes"
                  rows={2}
                  maxLength={FIELD_LIMITS.WASTAGE_NOTES_MAX}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional inspection note..."
                  className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 text-xs text-[var(--fs-text-primary)] placeholder:text-[var(--fs-text-muted)] focus:border-[var(--fs-accent)] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between border-t border-[var(--fs-border)] pt-3">
                <div>
                  <p className="text-[11px] text-[var(--fs-text-muted)]">Estimated Loss</p>
                  <p className="font-mono tabular-nums text-base font-semibold text-[var(--fs-danger)]">
                    {formatCurrency(estimatedLoss, currency)}
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--fs-danger)] px-4 py-2 text-xs font-medium text-white hover:opacity-90 disabled:opacity-60"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{submitting ? 'Logging...' : 'Record Wastage'}</span>
                </button>
              </div>
            </>
          )}
        </form>

        {/* Wastage Ledger Table */}
        <div className="lg:col-span-7 space-y-3">
          <div className="relative rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-3">
            <Search className="pointer-events-none absolute left-6 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--fs-text-muted)]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search wastage logs by product, batch, or reason..."
              className="w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] py-2 pl-9 pr-3 text-xs text-[var(--fs-text-primary)] placeholder:text-[var(--fs-text-muted)] focus:border-[var(--fs-accent)] focus:outline-none"
            />
          </div>

          {filteredWastage.length === 0 ? (
            <EmptyState
              icon={<Trash2 className="h-5 w-5" />}
              title="No wastage entries recorded"
              description="Any expired, damaged, or spoiled stock disposals logged here will feed the 7-day analytics chart."
            />
          ) : (
            <div className="rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] shadow-[var(--fs-shadow-card)] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--fs-border)] bg-[var(--fs-bg-elevated)]/60 text-xs font-medium text-[var(--fs-text-secondary)]">
                      <th className="px-4 py-3">Date</th>
                      <th className="px-3 py-3">Product</th>
                      <th className="px-3 py-3">Reason</th>
                      <th className="px-3 py-3 text-right">Qty</th>
                      <th className="px-4 py-3 text-right">Loss</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--fs-border)] text-sm">
                    {filteredWastage.map((w) => (
                      <tr key={w.id} className="hover:bg-[var(--fs-bg-elevated)]/40">
                        <td className="px-4 py-2.5 font-mono text-xs text-[var(--fs-text-secondary)] whitespace-nowrap">
                          {formatDisplayDate(w.wastedDate)}
                        </td>
                        <td className="px-3 py-2.5">
                          <p className="font-medium text-[var(--fs-text-primary)]">{w.productName}</p>
                          <p className="font-mono text-[11px] text-[var(--fs-text-muted)]">
                            {w.batchNumber}
                            {w.notes ? ` · ${w.notes}` : ''}
                          </p>
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusBadge tone="danger" icon="expired" label={w.reason} />
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-xs text-[var(--fs-text-primary)]">
                          {w.quantity} {w.unit}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-[var(--fs-danger)]">
                          {formatCurrency(w.estimatedLoss, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
