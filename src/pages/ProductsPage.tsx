import React, { useMemo, useState } from 'react';
import { Edit3, Layers, Package, Plus, Search, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { useAuth } from '../context/AuthContext';
import { useInventory } from '../context/InventoryContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency } from '../lib/inventoryUtils';
import { PRODUCT_CATEGORIES, type Product } from '../types/finsmart';

interface ProductsPageProps {
  onOpenAddProduct: () => void;
  onOpenEditProduct: (product: Product) => void;
  onNavigateToBatches: (productId: string) => void;
}

export function ProductsPage({
  onOpenAddProduct,
  onOpenEditProduct,
  onNavigateToBatches,
}: ProductsPageProps) {
  const { profile } = useAuth();
  const { products, summaries, deleteProduct } = useInventory();
  const { showToast } = useToast();
  const currency = profile?.currency ?? 'USD';

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  const summaryMap = useMemo(() => {
    const m = new Map<string, (typeof summaries)[number]>();
    for (const s of summaries) m.set(s.product.id, s);
    return m;
  }, [summaries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (category !== 'all' && p.category !== category) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.sku.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [products, search, category]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteProduct(deleteTarget.id);
      showToast('Product deleted', `${deleteTarget.name} removed from catalog.`, 'success');
      setDeleteTarget(null);
    } catch (err) {
      showToast('Delete failed', err instanceof Error ? err.message : undefined, 'danger');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-[var(--fs-text-primary)]">
            Product Catalog
          </h2>
          <p className="mt-0.5 text-xs text-[var(--fs-text-secondary)]">
            Manage SKUs, cost &amp; selling prices, storage zones, and reorder thresholds
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAddProduct}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--fs-accent)] px-3.5 py-2 text-xs font-medium text-[var(--fs-accent-text)] hover:bg-[var(--fs-accent-hover)] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New Product</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--fs-text-muted)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by product name or SKU..."
            aria-label="Filter products"
            className="w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] py-2 pl-9 pr-3 text-xs text-[var(--fs-text-primary)] placeholder:text-[var(--fs-text-muted)] focus:border-[var(--fs-accent)] focus:outline-none"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Filter by category"
          className="rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 text-xs text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
        >
          <option value="all">All Categories</option>
          {PRODUCT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Package className="h-5 w-5" />}
          title="No products in catalog"
          description="Create your food product SKUs with unit pricing and reorder levels."
          action={
            <button
              type="button"
              onClick={onOpenAddProduct}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--fs-accent)] px-4 py-2 text-xs font-medium text-[var(--fs-accent-text)]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create Product</span>
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((product) => {
            const sum = summaryMap.get(product.id);
            const margin =
              product.unitPrice > 0
                ? (((product.unitPrice - product.costPrice) / product.unitPrice) * 100).toFixed(0)
                : '0';
            return (
              <div
                key={product.id}
                className="flex flex-col justify-between rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-5 shadow-[var(--fs-shadow-card)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] text-[var(--fs-accent)]">{product.sku}</p>
                      <h3 className="mt-0.5 font-display text-base font-semibold text-[var(--fs-text-primary)] truncate">
                        {product.name}
                      </h3>
                    </div>
                    <span className="text-xs text-[var(--fs-text-muted)] shrink-0">
                      {product.category}
                    </span>
                  </div>

                  <p className="mt-2 text-xs text-[var(--fs-text-secondary)]">
                    {product.storageZone} · Reorder below{' '}
                    <span className="font-mono">
                      {product.reorderLevel} {product.unit}
                    </span>
                  </p>

                  {product.notes && (
                    <p className="mt-2 line-clamp-2 text-xs text-[var(--fs-text-muted)]">
                      {product.notes}
                    </p>
                  )}

                  <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[var(--fs-border)] pt-3 text-xs">
                    <div>
                      <p className="text-[var(--fs-text-muted)]">Cost</p>
                      <p className="mt-0.5 font-mono tabular-nums font-medium text-[var(--fs-text-primary)]">
                        {formatCurrency(product.costPrice, currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[var(--fs-text-muted)]">Sell Price</p>
                      <p className="mt-0.5 font-mono tabular-nums font-medium text-[var(--fs-text-primary)]">
                        {formatCurrency(product.unitPrice, currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[var(--fs-text-muted)]">Margin</p>
                      <p className="mt-0.5 font-mono tabular-nums font-medium text-[var(--fs-success)]">
                        {margin}%
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--fs-border)] pt-3">
                  <span className="font-mono text-xs text-[var(--fs-text-secondary)]">
                    Stock: {sum?.availableStock ?? 0} {product.unit}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onNavigateToBatches(product.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--fs-text-primary)] hover:border-[var(--fs-accent)]"
                    >
                      <Layers className="h-3.5 w-3.5" />
                      <span>Batches</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenEditProduct(product)}
                      aria-label={`Edit ${product.name}`}
                      className="rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-elevated)] p-1.5 text-[var(--fs-text-secondary)] hover:text-[var(--fs-text-primary)]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(product)}
                      aria-label={`Delete ${product.name}`}
                      className="rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-elevated)] p-1.5 text-[var(--fs-text-secondary)] hover:text-[var(--fs-danger)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete product?"
        description={`Remove "${deleteTarget?.name}" and its batches from your active catalog?`}
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
