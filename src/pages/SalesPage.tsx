import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ShoppingCart } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { useAuth } from '../context/AuthContext';
import { useInventory } from '../context/InventoryContext';
import { useToast } from '../context/ToastContext';
import {
  formatCurrency,
  formatDisplayDate,
  getBatchExpiryState,
  getTodayDateStr,
  sortBatchesFEFO,
} from '../lib/inventoryUtils';
import { FIELD_LIMITS, PAYMENT_METHODS, type PaymentMethod, type RouteKey } from '../types/finsmart';

interface SalesPageProps {
  onNavigate: (route: RouteKey) => void;
}

export function SalesPage({ onNavigate }: SalesPageProps) {
  const { profile } = useAuth();
  const { products, batches, sales, recordSale } = useInventory();
  const { showToast } = useToast();

  const currency = profile?.currency ?? 'USD';
  const nearExpiryDays = profile?.nearExpiryDays ?? 7;
  const todayStr = getTodayDateStr();

  const sellableProducts = useMemo(() => {
    return products.filter((p) =>
      batches.some((b) => {
        if (b.productId !== p.id || b.remainingQuantity <= 0 || b.status === 'wasted' || b.status === 'depleted') {
          return false;
        }
        return getBatchExpiryState(b, nearExpiryDays, todayStr).status !== 'expired';
      }),
    );
  }, [products, batches, nearExpiryDays, todayStr]);

  const [productId, setProductId] = useState('');
  const [batchId, setBatchId] = useState('auto');
  const [quantity, setQuantity] = useState('1');
  const [unitPrice, setUnitPrice] = useState('0');
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Card');
  const [soldDate, setSoldDate] = useState(todayStr);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!productId && sellableProducts.length > 0) {
      const first = sellableProducts[0];
      setProductId(first.id);
      setUnitPrice(String(first.unitPrice));
    }
  }, [productId, sellableProducts]);

  const selectedProduct = sellableProducts.find((p) => p.id === productId);

  const eligibleBatches = useMemo(() => {
    if (!selectedProduct) return [];
    return sortBatchesFEFO(
      batches.filter((b) => {
        if (b.productId !== selectedProduct.id || b.remainingQuantity <= 0 || b.status === 'wasted' || b.status === 'depleted') {
          return false;
        }
        return getBatchExpiryState(b, nearExpiryDays, todayStr).status !== 'expired';
      }),
    );
  }, [selectedProduct, batches, nearExpiryDays, todayStr]);

  const maxAvailable = useMemo(() => {
    if (batchId === 'auto') {
      return eligibleBatches.reduce((sum, b) => sum + b.remainingQuantity, 0);
    }
    const found = eligibleBatches.find((b) => b.id === batchId);
    return found ? found.remainingQuantity : 0;
  }, [batchId, eligibleBatches]);

  const computedTotal = Math.max(0, Number(quantity) || 0) * Math.max(0, Number(unitPrice) || 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;
    const qty = Number(quantity);
    if (Number.isNaN(qty) || qty <= 0) {
      showToast('Invalid quantity', 'Enter a quantity greater than zero.', 'warning');
      return;
    }
    if (qty > maxAvailable) {
      showToast('Insufficient usable stock', `Maximum available is ${maxAvailable} ${selectedProduct.unit}.`, 'danger');
      return;
    }

    setSubmitting(true);
    try {
      await recordSale({
        productId: selectedProduct.id,
        batchId: batchId === 'auto' ? undefined : batchId,
        quantity: qty,
        unitPrice: Math.max(0, Number(unitPrice) || 0),
        customerName,
        paymentMethod,
        soldDate,
      });
      showToast(
        'Sale recorded',
        `${qty} ${selectedProduct.unit} of ${selectedProduct.name} (${formatCurrency(computedTotal, currency)}).`,
        'success',
      );
      setQuantity('1');
      setBatchId('auto');
    } catch (err) {
      showToast('Sale failed', err instanceof Error ? err.message : undefined, 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  if (sellableProducts.length === 0) {
    return (
      <div className="space-y-5">
        <div>
          <h2 className="font-display text-xl font-semibold text-[var(--fs-text-primary)]">
            Record Sale
          </h2>
          <p className="mt-0.5 text-xs text-[var(--fs-text-secondary)]">
            FEFO-aware sales dispatch and revenue recording
          </p>
        </div>
        <EmptyState
          icon={<ShoppingCart className="h-5 w-5" />}
          title="No sellable stock available"
          description="Receive non-expired inventory batches before recording sales transactions."
          action={
            <button
              type="button"
              onClick={() => onNavigate('batches')}
              className="rounded-lg bg-[var(--fs-accent)] px-4 py-2 text-xs font-medium text-[var(--fs-accent-text)]"
            >
              Manage Batches
            </button>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-[var(--fs-text-primary)]">
            Record Sale
          </h2>
          <p className="mt-0.5 text-xs text-[var(--fs-text-secondary)]">
            Automatically deducts stock using First-Expired-First-Out (FEFO) batch priority
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('sales-history')}
          className="rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-card)] px-3.5 py-2 text-xs font-medium text-[var(--fs-text-primary)] hover:border-[var(--fs-accent)] whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          View Sales History
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-6 space-y-4 shadow-[var(--fs-shadow-card)]"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="sale-product" className="block text-xs font-medium text-[var(--fs-text-secondary)]">
                Product
              </label>
              <select
                id="sale-product"
                value={productId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setProductId(nextId);
                  setBatchId('auto');
                  const found = sellableProducts.find((p) => p.id === nextId);
                  if (found) setUnitPrice(String(found.unitPrice));
                }}
                className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
              >
                {sellableProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.sku})
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="sale-batch" className="block text-xs font-medium text-[var(--fs-text-secondary)]">
                Batch Selection
              </label>
              <select
                id="sale-batch"
                value={batchId}
                onChange={(e) => setBatchId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
              >
                <option value="auto">
                  Automatic FEFO ({maxAvailable} {selectedProduct?.unit} usable across {eligibleBatches.length} batch
                  {eligibleBatches.length === 1 ? '' : 'es'})
                </option>
                {eligibleBatches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.batchNumber} · {b.remainingQuantity} {b.unit} left · Exp {formatDisplayDate(b.expiryDate)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="sale-qty" className="block text-xs font-medium text-[var(--fs-text-secondary)]">
                Quantity ({selectedProduct?.unit})
              </label>
              <input
                id="sale-qty"
                type="number"
                min="0.1"
                max={maxAvailable}
                step="0.1"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 font-mono text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="sale-price" className="block text-xs font-medium text-[var(--fs-text-secondary)]">
                Unit Price ({currency})
              </label>
              <input
                id="sale-price"
                type="number"
                min="0"
                step="0.01"
                required
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 font-mono text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="sale-customer" className="block text-xs font-medium text-[var(--fs-text-secondary)]">
                Customer / Order Ref
              </label>
              <input
                id="sale-customer"
                type="text"
                maxLength={FIELD_LIMITS.CUSTOMER_MAX}
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="sale-payment" className="block text-xs font-medium text-[var(--fs-text-secondary)]">
                Payment Method
              </label>
              <select
                id="sale-payment"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="sale-date" className="block text-xs font-medium text-[var(--fs-text-secondary)]">
                Sale Date
              </label>
              <input
                id="sale-date"
                type="date"
                required
                value={soldDate}
                onChange={(e) => setSoldDate(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 font-mono text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[var(--fs-border)] pt-4">
            <div>
              <p className="text-xs text-[var(--fs-text-muted)]">Order Total</p>
              <p className="font-mono tabular-nums text-xl font-semibold text-[var(--fs-accent)]">
                {formatCurrency(computedTotal, currency)}
              </p>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--fs-accent)] px-5 py-2.5 text-sm font-medium text-[var(--fs-accent-text)] hover:bg-[var(--fs-accent-hover)] transition-colors disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{submitting ? 'Processing...' : 'Complete Sale'}</span>
            </button>
          </div>
        </form>

        {/* Recent Sales Quick Preview */}
        <div className="lg:col-span-5 rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-5 shadow-[var(--fs-shadow-card)]">
          <h3 className="font-display text-sm font-semibold text-[var(--fs-text-primary)]">
            Latest Sales Logged
          </h3>
          <p className="mt-0.5 text-xs text-[var(--fs-text-secondary)]">
            Most recent batch-deducted orders
          </p>

          <div className="mt-4 divide-y divide-[var(--fs-border)]">
            {sales.slice(0, 6).length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--fs-text-muted)]">
                No sales recorded yet.
              </p>
            ) : (
              sales.slice(0, 6).map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[var(--fs-text-primary)]">
                      {s.productName}
                    </p>
                    <p className="font-mono text-[11px] text-[var(--fs-text-muted)]">
                      {s.invoiceNumber} · {s.quantity} {s.unit} · {s.batchNumber}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono tabular-nums text-sm font-semibold text-[var(--fs-success)]">
                      {formatCurrency(s.totalAmount, currency)}
                    </p>
                    <p className="text-[11px] text-[var(--fs-text-muted)]">{s.paymentMethod}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
