import React, { useEffect, useMemo, useState } from 'react';
import {
  Boxes,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  Layers,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useInventory } from '../context/InventoryContext';
import { useToast } from '../context/ToastContext';
import { downloadCsv, formatDisplayDate, formatNumber } from '../lib/inventoryUtils';
import { PRODUCT_CATEGORIES, type Product, type RouteKey } from '../types/finsmart';

interface InventoryPageProps {
  globalSearch: string;
  onOpenAddProduct: () => void;
  onOpenEditProduct: (product: Product) => void;
  onNavigateToBatches: (productId: string) => void;
  onNavigate: (route: RouteKey) => void;
}

const PAGE_SIZE = 8;

export function InventoryPage({
  globalSearch,
  onOpenAddProduct,
  onOpenEditProduct,
  onNavigateToBatches,
}: InventoryPageProps) {
  const { summaries, deleteProduct, loading } = useInventory();
  const { showToast } = useToast();

  const [search, setSearch] = useState(globalSearch);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<string>('all');
  const [expiryFilter, setExpiryFilter] = useState<string>('all');
  const [page, setPage] = useState(1);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setSearch(globalSearch);
  }, [globalSearch]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return summaries.filter((item) => {
      if (q) {
        const matchesQuery =
          item.product.name.toLowerCase().includes(q) ||
          item.product.sku.toLowerCase().includes(q) ||
          item.product.category.toLowerCase().includes(q);
        if (!matchesQuery) return false;
      }
      if (categoryFilter !== 'all' && item.product.category !== categoryFilter) return false;
      if (stockFilter !== 'all' && item.stockStatus !== stockFilter) return false;
      if (expiryFilter !== 'all' && item.expiryStatus !== expiryFilter) return false;
      return true;
    });
  }, [summaries, search, categoryFilter, stockFilter, expiryFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [search, categoryFilter, stockFilter, expiryFilter]);

  const handleExport = () => {
    if (filtered.length === 0) {
      showToast('Nothing to export', 'Adjust filters or add products first.', 'warning');
      return;
    }
    downloadCsv(
      'finsmart-inventory.csv',
      ['Product', 'SKU', 'Category', 'Available Stock', 'Unit', 'Batch Count', 'Nearest Expiry', 'Stock Status', 'Expiry Status'],
      filtered.map((item) => [
        item.product.name,
        item.product.sku,
        item.product.category,
        item.availableStock,
        item.product.unit,
        item.batchCount,
        item.nearestExpiry || 'N/A',
        item.stockStatus,
        item.expiryStatus,
      ]),
    );
    showToast('Inventory exported', `${filtered.length} rows downloaded as CSV.`, 'success');
  };

  const confirmDelete = async () => {
    if (!productToDelete) return;
    setDeleting(true);
    try {
      await deleteProduct(productToDelete.id);
      showToast('Product removed', `${productToDelete.name} and its batches were deleted.`, 'success');
      setProductToDelete(null);
    } catch (err) {
      showToast('Delete failed', err instanceof Error ? err.message : undefined, 'danger');
    } finally {
      setDeleting(false);
    }
  };

  const renderStockBadge = (status: 'fresh' | 'low_stock' | 'out_of_stock') => {
    if (status === 'fresh') return <StatusBadge tone="success" icon="fresh" label="Fresh" />;
    if (status === 'low_stock') return <StatusBadge tone="warning" icon="low" label="Low stock" />;
    return <StatusBadge tone="danger" icon="out" label="Out of stock" />;
  };

  const renderExpiryBadge = (status: 'fresh' | 'near_expiry' | 'expired' | 'none', nearest: string | null) => {
    if (status === 'expired') return <StatusBadge tone="danger" icon="expired" label="Expired" />;
    if (status === 'near_expiry') return <StatusBadge tone="warning" icon="near_expiry" label="Near expiry" />;
    if (status === 'fresh') return <span className="font-mono text-xs text-[var(--fs-text-secondary)]">{formatDisplayDate(nearest || '')}</span>;
    return <span className="text-xs text-[var(--fs-text-muted)]">—</span>;
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-[var(--fs-text-primary)]">
            Inventory Ledger
          </h2>
          <p className="mt-0.5 text-xs text-[var(--fs-text-secondary)]">
            Live stock levels, active batches, nearest expiry dates, and stock health
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-card)] px-3.5 py-2 text-xs font-medium text-[var(--fs-text-primary)] hover:border-[var(--fs-border-strong)] transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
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
      </div>

      {/* Filters Toolbar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--fs-text-muted)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search product or SKU..."
            aria-label="Search inventory"
            className="w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] py-2 pl-9 pr-3 text-xs text-[var(--fs-text-primary)] placeholder:text-[var(--fs-text-muted)] focus:border-[var(--fs-accent)] focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 text-xs text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
        >
          <option value="all">All Categories</option>
          {PRODUCT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by stock status"
          value={stockFilter}
          onChange={(e) => setStockFilter(e.target.value)}
          className="rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 text-xs text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
        >
          <option value="all">All Stock Status</option>
          <option value="fresh">Fresh / Healthy</option>
          <option value="low_stock">Low Stock</option>
          <option value="out_of_stock">Out of Stock</option>
        </select>

        <select
          aria-label="Filter by expiry status"
          value={expiryFilter}
          onChange={(e) => setExpiryFilter(e.target.value)}
          className="rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 text-xs text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
        >
          <option value="all">All Expiry Windows</option>
          <option value="fresh">Fresh</option>
          <option value="near_expiry">Near Expiry</option>
          <option value="expired">Expired</option>
        </select>
      </div>

      {/* Table / Empty / Mobile Cards */}
      {loading ? (
        <div className="h-64 rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] animate-pulse" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Boxes className="h-5 w-5" />}
          title="No matching inventory items"
          description={
            summaries.length === 0
              ? 'Add your first product to begin tracking batches and stock levels.'
              : 'Try clearing one or more filters to view all products.'
          }
          action={
            summaries.length === 0 ? (
              <button
                type="button"
                onClick={onOpenAddProduct}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--fs-accent)] px-4 py-2 text-xs font-medium text-[var(--fs-accent-text)]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Product</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCategoryFilter('all');
                  setStockFilter('all');
                  setExpiryFilter('all');
                }}
                className="rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-elevated)] px-4 py-2 text-xs font-medium text-[var(--fs-text-primary)]"
              >
                Reset Filters
              </button>
            )
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] shadow-[var(--fs-shadow-card)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--fs-border)] bg-[var(--fs-bg-elevated)]/60 text-xs font-medium text-[var(--fs-text-secondary)]">
                    <th className="px-4 py-3">Product</th>
                    <th className="px-3 py-3">SKU</th>
                    <th className="px-3 py-3">Category</th>
                    <th className="px-3 py-3 text-right">Available Stock</th>
                    <th className="px-3 py-3">Unit</th>
                    <th className="px-3 py-3 text-right">Batches</th>
                    <th className="px-3 py-3">Nearest Expiry</th>
                    <th className="px-3 py-3">Stock Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--fs-border)] text-sm">
                  {paginated.map((item) => (
                    <tr
                      key={item.product.id}
                      className="hover:bg-[var(--fs-bg-elevated)]/40 transition-colors"
                    >
                      <td className="px-4 py-2.5 font-medium text-[var(--fs-text-primary)]">
                        {item.product.name}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs text-[var(--fs-text-secondary)]">
                        {item.product.sku}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-[var(--fs-text-secondary)]">
                        {item.product.category}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[var(--fs-text-primary)]">
                        {formatNumber(item.availableStock, 1)}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-[var(--fs-text-muted)]">
                        {item.product.unit}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-xs text-[var(--fs-text-secondary)]">
                        {item.activeBatchCount}/{item.batchCount}
                      </td>
                      <td className="px-3 py-2.5">
                        {renderExpiryBadge(item.expiryStatus, item.nearestExpiry)}
                      </td>
                      <td className="px-3 py-2.5">{renderStockBadge(item.stockStatus)}</td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onNavigateToBatches(item.product.id)}
                            title="Manage batches"
                            aria-label={`Manage batches for ${item.product.name}`}
                            className="rounded-md p-1.5 text-[var(--fs-text-secondary)] hover:bg-[var(--fs-bg-elevated)] hover:text-[var(--fs-accent)]"
                          >
                            <Layers className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenEditProduct(item.product)}
                            title="Edit product"
                            aria-label={`Edit ${item.product.name}`}
                            className="rounded-md p-1.5 text-[var(--fs-text-secondary)] hover:bg-[var(--fs-bg-elevated)] hover:text-[var(--fs-text-primary)]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setProductToDelete(item.product)}
                            title="Delete product"
                            aria-label={`Delete ${item.product.name}`}
                            className="rounded-md p-1.5 text-[var(--fs-text-secondary)] hover:bg-[var(--fs-danger-soft)] hover:text-[var(--fs-danger)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card List (No forced horizontal scrolling) */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {paginated.map((item) => (
              <div
                key={item.product.id}
                className="rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-sm text-[var(--fs-text-primary)] truncate">
                      {item.product.name}
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-[var(--fs-text-muted)]">
                      {item.product.sku} · {item.product.category}
                    </p>
                  </div>
                  {renderStockBadge(item.stockStatus)}
                </div>

                <div className="grid grid-cols-3 gap-2 border-y border-[var(--fs-border)] py-2.5 text-xs">
                  <div>
                    <p className="text-[var(--fs-text-muted)]">Available</p>
                    <p className="mt-0.5 font-mono tabular-nums font-semibold text-[var(--fs-text-primary)]">
                      {formatNumber(item.availableStock, 1)} {item.product.unit}
                    </p>
                  </div>
                  <div>
                    <p className="text-[var(--fs-text-muted)]">Batches</p>
                    <p className="mt-0.5 font-mono tabular-nums font-medium text-[var(--fs-text-primary)]">
                      {item.activeBatchCount} active
                    </p>
                  </div>
                  <div>
                    <p className="text-[var(--fs-text-muted)]">Expiry</p>
                    <div className="mt-0.5">{renderExpiryBadge(item.expiryStatus, item.nearestExpiry)}</div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigateToBatches(item.product.id)}
                    className="rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--fs-text-primary)]"
                  >
                    Batches
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenEditProduct(item.product)}
                    className="rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--fs-text-primary)]"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setProductToDelete(item.product)}
                    className="rounded-lg border border-[var(--fs-danger)]/30 bg-[var(--fs-danger-soft)] px-3 py-1.5 text-xs font-medium text-[var(--fs-danger)]"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between border-t border-[var(--fs-border)] pt-3 text-xs text-[var(--fs-text-secondary)]">
            <span className="font-mono tabular-nums">
              Showing {(currentPage - 1) * PAGE_SIZE + 1}–
              {Math.min(currentPage * PAGE_SIZE, filtered.length)} of {filtered.length} products
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-card)] px-2.5 py-1.5 text-xs font-medium text-[var(--fs-text-primary)] disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Prev</span>
              </button>
              <span className="px-2 font-mono tabular-nums">
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                aria-label="Next page"
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-card)] px-2.5 py-1.5 text-xs font-medium text-[var(--fs-text-primary)] disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(productToDelete)}
        title="Delete product and batches?"
        description={`Deleting "${productToDelete?.name}" will also remove all associated inventory batches. Historical sales and wastage logs remain preserved.`}
        confirmLabel="Delete Product"
        destructive
        loading={deleting}
        onCancel={() => setProductToDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
