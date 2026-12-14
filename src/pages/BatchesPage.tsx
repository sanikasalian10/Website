import React, { useEffect, useMemo, useState } from 'react';
import { Edit3, Layers, Plus, Search, Trash2, X } from 'lucide-react';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useInventory } from '../context/InventoryContext';
import { useToast } from '../context/ToastContext';
import {
  addDaysToDateStr,
  formatCurrency,
  formatDisplayDate,
  getBatchExpiryState,
  getTodayDateStr,
} from '../lib/inventoryUtils';
import { FIELD_LIMITS, type Batch } from '../types/finsmart';

interface BatchesPageProps {
  preselectedProductId?: string | null;
  onClearPreselect?: () => void;
}

export function BatchesPage({ preselectedProductId, onClearPreselect }: BatchesPageProps) {
  const { profile } = useAuth();
  const { products, batches, addBatch, updateBatch, deleteBatch } = useInventory();
  const { showToast } = useToast();

  const currency = profile?.currency ?? 'USD';
  const nearExpiryDays = profile?.nearExpiryDays ?? 7;
  const todayStr = getTodayDateStr();

  const [productFilter, setProductFilter] = useState<string>(preselectedProductId || 'all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBatch, setEditingBatch] = useState<Batch | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Batch | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Batch form state
  const [formProductId, setFormProductId] = useState('');
  const [formBatchNumber, setFormBatchNumber] = useState('');
  const [formQuantity, setFormQuantity] = useState('20');
  const [formReceivedDate, setFormReceivedDate] = useState(todayStr);
  const [formExpiryDate, setFormExpiryDate] = useState(addDaysToDateStr(todayStr, 14));
  const [formSupplier, setFormSupplier] = useState('');
  const [formUnitCost, setFormUnitCost] = useState('4.00');

  useEffect(() => {
    if (preselectedProductId) {
      setProductFilter(preselectedProductId);
    }
  }, [preselectedProductId]);

  const openNewModal = () => {
    setEditingBatch(null);
    const defaultProd =
      products.find((p) => p.id === (productFilter !== 'all' ? productFilter : '')) || products[0];
    setFormProductId(defaultProd?.id || '');
    setFormBatchNumber(`B-${todayStr.replace(/-/g, '').slice(2)}-${Math.floor(10 + Math.random() * 89)}`);
    setFormQuantity('24');
    setFormReceivedDate(todayStr);
    setFormExpiryDate(addDaysToDateStr(todayStr, 14));
    setFormSupplier('Primary Fresh Supplier');
    setFormUnitCost(String(defaultProd?.costPrice ?? 0));
    setModalOpen(true);
  };

  const openEditModal = (batch: Batch) => {
    setEditingBatch(batch);
    setFormProductId(batch.productId);
    setFormBatchNumber(batch.batchNumber);
    setFormQuantity(String(batch.remainingQuantity));
    setFormReceivedDate(batch.receivedDate);
    setFormExpiryDate(batch.expiryDate);
    setFormSupplier(batch.supplier);
    setFormUnitCost(String(batch.unitCost));
    setModalOpen(true);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return batches.filter((b) => {
      if (productFilter !== 'all' && b.productId !== productFilter) return false;
      const state = getBatchExpiryState(b, nearExpiryDays, todayStr);
      if (statusFilter !== 'all' && state.status !== statusFilter) return false;
      if (
        q &&
        !b.batchNumber.toLowerCase().includes(q) &&
        !b.productName.toLowerCase().includes(q) &&
        !b.supplier.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [batches, productFilter, statusFilter, search, nearExpiryDays, todayStr]);

  const handleSaveBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formBatchNumber.trim() || !formExpiryDate) return;
    setSubmitting(true);
    try {
      if (editingBatch) {
        await updateBatch(editingBatch.id, {
          batchNumber: formBatchNumber,
          remainingQuantity: Number(formQuantity),
          expiryDate: formExpiryDate,
          receivedDate: formReceivedDate,
          supplier: formSupplier,
          unitCost: Number(formUnitCost),
        });
        showToast('Batch updated', `${formBatchNumber} saved.`, 'success');
      } else {
        await addBatch({
          productId: formProductId,
          batchNumber: formBatchNumber,
          initialQuantity: Number(formQuantity),
          expiryDate: formExpiryDate,
          receivedDate: formReceivedDate,
          supplier: formSupplier,
          unitCost: Number(formUnitCost),
        });
        showToast('Batch received', `${formBatchNumber} added to inventory.`, 'success');
      }
      setModalOpen(false);
    } catch (err) {
      showToast('Batch save failed', err instanceof Error ? err.message : undefined, 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await deleteBatch(deleteTarget.id);
      showToast('Batch deleted', `${deleteTarget.batchNumber} removed.`, 'success');
      setDeleteTarget(null);
    } catch (err) {
      showToast('Delete failed', err instanceof Error ? err.message : undefined, 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-[var(--fs-text-primary)]">
            Batch Management
          </h2>
          <p className="mt-0.5 text-xs text-[var(--fs-text-secondary)]">
            Receive lots, inspect expiry windows, and adjust batch quantities
          </p>
        </div>
        <button
          type="button"
          disabled={products.length === 0}
          onClick={openNewModal}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--fs-accent)] px-3.5 py-2 text-xs font-medium text-[var(--fs-accent-text)] hover:bg-[var(--fs-accent-hover)] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Receive Batch</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--fs-text-muted)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search batch, product, or supplier..."
            className="w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] py-2 pl-9 pr-3 text-xs text-[var(--fs-text-primary)] placeholder:text-[var(--fs-text-muted)] focus:border-[var(--fs-accent)] focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by product"
          value={productFilter}
          onChange={(e) => {
            setProductFilter(e.target.value);
            if (e.target.value === 'all' && onClearPreselect) onClearPreselect();
          }}
          className="rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 text-xs text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
        >
          <option value="all">All Products</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.sku})
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by batch status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 text-xs text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
        >
          <option value="all">All Batch States</option>
          <option value="fresh">Fresh</option>
          <option value="near_expiry">Near Expiry</option>
          <option value="expired">Expired</option>
          <option value="depleted">Depleted / Wasted</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Layers className="h-5 w-5" />}
          title="No batches found"
          description={
            products.length === 0
              ? 'Create a product first before receiving inventory batches.'
              : 'Receive a new batch or clear active filters.'
          }
          action={
            products.length > 0 ? (
              <button
                type="button"
                onClick={openNewModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--fs-accent)] px-4 py-2 text-xs font-medium text-[var(--fs-accent-text)]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Receive First Batch</span>
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] shadow-[var(--fs-shadow-card)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--fs-border)] bg-[var(--fs-bg-elevated)]/60 text-xs font-medium text-[var(--fs-text-secondary)]">
                  <th className="px-4 py-3">Batch #</th>
                  <th className="px-3 py-3">Product</th>
                  <th className="px-3 py-3">Supplier</th>
                  <th className="px-3 py-3 text-right">Remaining / Initial</th>
                  <th className="px-3 py-3 text-right">Unit Cost</th>
                  <th className="px-3 py-3">Expiry Date</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--fs-border)] text-sm">
                {filtered.map((batch) => {
                  const state = getBatchExpiryState(batch, nearExpiryDays, todayStr);
                  return (
                    <tr key={batch.id} className="hover:bg-[var(--fs-bg-elevated)]/40">
                      <td className="px-4 py-2.5 font-mono text-xs font-semibold text-[var(--fs-text-primary)]">
                        {batch.batchNumber}
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-medium text-[var(--fs-text-primary)]">{batch.productName}</p>
                        <p className="font-mono text-[11px] text-[var(--fs-text-muted)]">{batch.sku}</p>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-[var(--fs-text-secondary)]">
                        {batch.supplier}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-xs text-[var(--fs-text-primary)]">
                        {batch.remainingQuantity} / {batch.initialQuantity} {batch.unit}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-xs text-[var(--fs-text-secondary)]">
                        {formatCurrency(batch.unitCost, currency)}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs text-[var(--fs-text-secondary)]">
                        {formatDisplayDate(batch.expiryDate)}
                      </td>
                      <td className="px-3 py-2.5">
                        {state.status === 'expired' ? (
                          <StatusBadge tone="danger" icon="expired" label="Expired" />
                        ) : state.status === 'near_expiry' ? (
                          <StatusBadge
                            tone="warning"
                            icon="near_expiry"
                            label={state.daysLeft === 0 ? 'Today' : `${state.daysLeft}d left`}
                          />
                        ) : state.status === 'fresh' ? (
                          <StatusBadge tone="success" icon="fresh" label="Fresh" />
                        ) : (
                          <StatusBadge tone="neutral" label={batch.status === 'wasted' ? 'Wasted' : 'Depleted'} />
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(batch)}
                            aria-label={`Edit batch ${batch.batchNumber}`}
                            className="rounded-md p-1.5 text-[var(--fs-text-secondary)] hover:bg-[var(--fs-bg-elevated)] hover:text-[var(--fs-text-primary)]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(batch)}
                            aria-label={`Delete batch ${batch.batchNumber}`}
                            className="rounded-md p-1.5 text-[var(--fs-text-secondary)] hover:bg-[var(--fs-danger-soft)] hover:text-[var(--fs-danger)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Receive / Edit Batch Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--fs-border)] px-6 py-4">
              <h3 className="font-display text-base font-semibold text-[var(--fs-text-primary)]">
                {editingBatch ? `Edit Batch ${editingBatch.batchNumber}` : 'Receive New Batch'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-[var(--fs-text-muted)] hover:bg-[var(--fs-bg-elevated)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBatch} className="p-6 space-y-4">
              {!editingBatch && (
                <div>
                  <label className="block text-xs font-medium text-[var(--fs-text-secondary)]">
                    Product
                  </label>
                  <select
                    value={formProductId}
                    onChange={(e) => {
                      setFormProductId(e.target.value);
                      const found = products.find((p) => p.id === e.target.value);
                      if (found) setFormUnitCost(String(found.costPrice));
                    }}
                    className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.sku})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[var(--fs-text-secondary)]">
                    Batch Number
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.BATCH_NUMBER_MAX}
                    required
                    value={formBatchNumber}
                    onChange={(e) => setFormBatchNumber(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 font-mono text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--fs-text-secondary)]">
                    {editingBatch ? 'Remaining Quantity' : 'Initial Quantity'}
                  </label>
                  <input
                    type="number"
                    min={editingBatch ? '0' : '0.1'}
                    max={editingBatch ? editingBatch.initialQuantity : undefined}
                    step="0.1"
                    required
                    value={formQuantity}
                    onChange={(e) => setFormQuantity(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 font-mono text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--fs-text-secondary)]">
                    Received Date
                  </label>
                  <input
                    type="date"
                    required
                    value={formReceivedDate}
                    onChange={(e) => setFormReceivedDate(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 font-mono text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--fs-text-secondary)]">
                    Expiry Date
                  </label>
                  <input
                    type="date"
                    required
                    value={formExpiryDate}
                    onChange={(e) => setFormExpiryDate(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 font-mono text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--fs-text-secondary)]">
                    Supplier
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.SUPPLIER_MAX}
                    required
                    value={formSupplier}
                    onChange={(e) => setFormSupplier(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--fs-text-secondary)]">
                    Unit Cost
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={formUnitCost}
                    onChange={(e) => setFormUnitCost(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 font-mono text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 border-t border-[var(--fs-border)] pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-elevated)] px-4 py-2 text-sm font-medium text-[var(--fs-text-primary)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[var(--fs-accent)] px-4 py-2 text-sm font-medium text-[var(--fs-accent-text)] hover:bg-[var(--fs-accent-hover)] disabled:opacity-60"
                >
                  {submitting ? 'Saving...' : editingBatch ? 'Save Changes' : 'Receive Batch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete batch?"
        description={`Remove batch ${deleteTarget?.batchNumber} (${deleteTarget?.productName})?`}
        confirmLabel="Delete Batch"
        destructive
        loading={submitting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
