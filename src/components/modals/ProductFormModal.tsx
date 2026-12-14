import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useInventory } from '../../context/InventoryContext';
import { useToast } from '../../context/ToastContext';
import { addDaysToDateStr, getTodayDateStr } from '../../lib/inventoryUtils';
import {
  FIELD_LIMITS,
  PRODUCT_CATEGORIES,
  PRODUCT_UNITS,
  STORAGE_ZONES,
  type Product,
  type ProductCategory,
  type ProductUnit,
} from '../../types/finsmart';

interface ProductFormModalProps {
  open: boolean;
  editingProduct: Product | null;
  onClose: () => void;
}

export function ProductFormModal({ open, editingProduct, onClose }: ProductFormModalProps) {
  const { profile } = useAuth();
  const { createProduct, updateProduct } = useInventory();
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Produce');
  const [unit, setUnit] = useState<ProductUnit>('kg');
  const [reorderLevel, setReorderLevel] = useState('12');
  const [unitPrice, setUnitPrice] = useState('6.50');
  const [costPrice, setCostPrice] = useState('3.80');
  const [storageZone, setStorageZone] = useState<string>('Cold Room A');
  const [notes, setNotes] = useState('');

  // Optional initial batch when creating
  const [includeInitialBatch, setIncludeInitialBatch] = useState(true);
  const [batchNumber, setBatchNumber] = useState('');
  const [initialQty, setInitialQty] = useState('20');
  const [expiryDate, setExpiryDate] = useState(addDaysToDateStr(getTodayDateStr(), 14));
  const [supplier, setSupplier] = useState('Regional Fresh Distributors');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    if (editingProduct) {
      setName(editingProduct.name);
      setSku(editingProduct.sku);
      setCategory(editingProduct.category);
      setUnit(editingProduct.unit);
      setReorderLevel(String(editingProduct.reorderLevel));
      setUnitPrice(String(editingProduct.unitPrice));
      setCostPrice(String(editingProduct.costPrice));
      setStorageZone(editingProduct.storageZone);
      setNotes(editingProduct.notes);
      setIncludeInitialBatch(false);
    } else {
      const today = getTodayDateStr();
      setName('');
      setSku(`SKU-${Math.floor(1000 + Math.random() * 9000)}`);
      setCategory('Produce');
      setUnit('kg');
      setReorderLevel(String(profile?.lowStockThresholdDefault ?? 12));
      setUnitPrice('8.00');
      setCostPrice('4.50');
      setStorageZone('Cold Room A');
      setNotes('');
      setIncludeInitialBatch(true);
      setBatchNumber(`B-${today.replace(/-/g, '').slice(2)}`);
      setInitialQty('24');
      setExpiryDate(addDaysToDateStr(today, 14));
      setSupplier('Primary Fresh Supplier');
    }
  }, [open, editingProduct, profile?.lowStockThresholdDefault]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim() || !sku.trim()) {
      setErrorMsg('Product name and SKU are required.');
      return;
    }

    const parsedReorder = Number(reorderLevel);
    const parsedPrice = Number(unitPrice);
    const parsedCost = Number(costPrice);

    if (Number.isNaN(parsedReorder) || parsedReorder < 0) {
      setErrorMsg('Reorder level must be zero or greater.');
      return;
    }
    if (Number.isNaN(parsedPrice) || parsedPrice < 0 || Number.isNaN(parsedCost) || parsedCost < 0) {
      setErrorMsg('Prices must be valid non-negative numbers.');
      return;
    }

    if (!editingProduct && includeInitialBatch) {
      const qtyNum = Number(initialQty);
      if (Number.isNaN(qtyNum) || qtyNum <= 0) {
        setErrorMsg('Initial batch quantity must be greater than zero.');
        return;
      }
      if (!batchNumber.trim() || !expiryDate) {
        setErrorMsg('Batch number and expiry date are required for the initial batch.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (editingProduct) {
        await updateProduct(editingProduct.id, {
          name,
          sku,
          category,
          unit,
          reorderLevel: parsedReorder,
          unitPrice: parsedPrice,
          costPrice: parsedCost,
          storageZone,
          notes,
        });
        showToast('Product updated', `${name.trim()} saved.`, 'success');
      } else {
        await createProduct({
          name,
          sku,
          category,
          unit,
          reorderLevel: parsedReorder,
          unitPrice: parsedPrice,
          costPrice: parsedCost,
          storageZone,
          notes,
          initialBatch: includeInitialBatch
            ? {
                batchNumber,
                quantity: Number(initialQty),
                expiryDate,
                supplier,
              }
            : undefined,
        });
        showToast('Product created', `${name.trim()} added to catalog.`, 'success');
      }
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--fs-border)] bg-[var(--fs-bg-card)] px-6 py-4">
          <div>
            <h2
              id="product-modal-title"
              className="font-display text-base font-semibold text-[var(--fs-text-primary)]"
            >
              {editingProduct ? 'Edit Product' : 'Create New Product'}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--fs-text-secondary)]">
              {editingProduct
                ? 'Update catalog attributes, pricing, and reorder threshold.'
                : 'Register a food SKU and optionally receive its opening batch.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close product modal"
            className="rounded-lg p-1.5 text-[var(--fs-text-muted)] hover:bg-[var(--fs-bg-elevated)] hover:text-[var(--fs-text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg border border-[var(--fs-danger)]/30 bg-[var(--fs-danger-soft)] px-3.5 py-2.5 text-xs text-[var(--fs-danger)]"
            >
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="prod-name" className="block text-xs font-medium text-[var(--fs-text-secondary)]">
                Product Name
              </label>
              <input
                id="prod-name"
                type="text"
                maxLength={FIELD_LIMITS.NAME_MAX}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Organic Greek Yogurt 500g"
                required
                className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 text-sm text-[var(--fs-text-primary)] placeholder:text-[var(--fs-text-muted)] focus:border-[var(--fs-accent)] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="prod-sku" className="block text-xs font-medium text-[var(--fs-text-secondary)]">
                SKU Code
              </label>
              <input
                id="prod-sku"
                type="text"
                maxLength={FIELD_LIMITS.SKU_MAX}
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="DRY-2040"
                required
                className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 font-mono text-sm uppercase text-[var(--fs-text-primary)] placeholder:text-[var(--fs-text-muted)] focus:border-[var(--fs-accent)] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="prod-category" className="block text-xs font-medium text-[var(--fs-text-secondary)]">
                Category
              </label>
              <select
                id="prod-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
              >
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prod-unit" className="block text-xs font-medium text-[var(--fs-text-secondary)]">
                Tracking Unit
              </label>
              <select
                id="prod-unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value as ProductUnit)}
                className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
              >
                {PRODUCT_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prod-reorder" className="block text-xs font-medium text-[var(--fs-text-secondary)]">
                Low-Stock Reorder Level
              </label>
              <input
                id="prod-reorder"
                type="number"
                min="0"
                step="0.5"
                value={reorderLevel}
                onChange={(e) => setReorderLevel(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 font-mono text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="prod-cost" className="block text-xs font-medium text-[var(--fs-text-secondary)]">
                Unit Cost
              </label>
              <input
                id="prod-cost"
                type="number"
                min="0"
                step="0.01"
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 font-mono text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="prod-price" className="block text-xs font-medium text-[var(--fs-text-secondary)]">
                Selling Unit Price
              </label>
              <input
                id="prod-price"
                type="number"
                min="0"
                step="0.01"
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 font-mono text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="prod-zone" className="block text-xs font-medium text-[var(--fs-text-secondary)]">
                Storage Zone
              </label>
              <select
                id="prod-zone"
                value={storageZone}
                onChange={(e) => setStorageZone(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
              >
                {STORAGE_ZONES.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="prod-notes" className="block text-xs font-medium text-[var(--fs-text-secondary)]">
                Handling Notes
              </label>
              <textarea
                id="prod-notes"
                rows={2}
                maxLength={FIELD_LIMITS.NOTES_MAX}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Storage temperature or rotation guidance..."
                className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 text-sm text-[var(--fs-text-primary)] placeholder:text-[var(--fs-text-muted)] focus:border-[var(--fs-accent)] focus:outline-none"
              />
            </div>
          </div>

          {!editingProduct && (
            <div className="border-t border-[var(--fs-border)] pt-4">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeInitialBatch}
                  onChange={(e) => setIncludeInitialBatch(e.target.checked)}
                  className="h-4 w-4 rounded border-[var(--fs-border)] accent-[var(--fs-accent)]"
                />
                <span className="text-xs font-medium text-[var(--fs-text-primary)]">
                  Receive opening batch immediately
                </span>
              </label>

              {includeInitialBatch && (
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="init-batch-num"
                      className="block text-xs font-medium text-[var(--fs-text-secondary)]"
                    >
                      Batch Number
                    </label>
                    <input
                      id="init-batch-num"
                      type="text"
                      maxLength={FIELD_LIMITS.BATCH_NUMBER_MAX}
                      value={batchNumber}
                      onChange={(e) => setBatchNumber(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 font-mono text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="init-batch-qty"
                      className="block text-xs font-medium text-[var(--fs-text-secondary)]"
                    >
                      Opening Quantity ({unit})
                    </label>
                    <input
                      id="init-batch-qty"
                      type="number"
                      min="0.1"
                      step="0.1"
                      value={initialQty}
                      onChange={(e) => setInitialQty(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 font-mono text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="init-batch-exp"
                      className="block text-xs font-medium text-[var(--fs-text-secondary)]"
                    >
                      Expiry Date
                    </label>
                    <input
                      id="init-batch-exp"
                      type="date"
                      value={expiryDate}
                      onChange={(e) => setExpiryDate(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 font-mono text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="init-batch-supplier"
                      className="block text-xs font-medium text-[var(--fs-text-secondary)]"
                    >
                      Supplier
                    </label>
                    <input
                      id="init-batch-supplier"
                      type="text"
                      maxLength={FIELD_LIMITS.SUPPLIER_MAX}
                      value={supplier}
                      onChange={(e) => setSupplier(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-[var(--fs-border)] pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-elevated)] px-4 py-2 text-sm font-medium text-[var(--fs-text-primary)] hover:border-[var(--fs-border-strong)] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[var(--fs-accent)] px-4 py-2 text-sm font-medium text-[var(--fs-accent-text)] hover:bg-[var(--fs-accent-hover)] transition-colors disabled:opacity-60"
            >
              {submitting ? 'Saving...' : editingProduct ? 'Save Changes' : 'Create Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
