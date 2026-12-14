import type {
  Batch,
  CurrencyCode,
  ExpiryHealthStatus,
  Product,
  ProductInventorySummary,
  SaleRecord,
  StockHealthStatus,
  StockMovement,
  WastageRecord,
} from '../types/finsmart';
import { PRODUCT_CATEGORIES } from '../types/finsmart';

export function getTodayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToDateStr(baseDateStr: string, days: number): string {
  const [y, m, d] = baseDateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function daysBetweenDates(fromDateStr: string, toDateStr: string): number {
  const [y1, m1, d1] = fromDateStr.split('-').map(Number);
  const [y2, m2, d2] = toDateStr.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / 86400000);
}

export function formatCurrency(value: number, currency: CurrencyCode = 'USD'): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `$${value.toFixed(2)}`;
  }
}

export function formatNumber(value: number, decimals = 0): string {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function getBatchExpiryState(
  batch: Batch,
  nearExpiryDays: number,
  todayStr: string = getTodayDateStr(),
): {
  status: 'fresh' | 'near_expiry' | 'expired' | 'depleted';
  daysLeft: number;
} {
  const daysLeft = daysBetweenDates(todayStr, batch.expiryDate);
  if (batch.remainingQuantity <= 0 || batch.status === 'depleted' || batch.status === 'wasted') {
    return { status: 'depleted', daysLeft };
  }
  if (daysLeft < 0 || batch.status === 'expired') {
    return { status: 'expired', daysLeft };
  }
  if (daysLeft <= nearExpiryDays) {
    return { status: 'near_expiry', daysLeft };
  }
  return { status: 'fresh', daysLeft };
}

export function buildProductSummaries(
  products: Product[],
  batches: Batch[],
  nearExpiryDays: number,
): ProductInventorySummary[] {
  const todayStr = getTodayDateStr();
  const batchesByProduct = new Map<string, Batch[]>();

  for (const batch of batches) {
    const arr = batchesByProduct.get(batch.productId) ?? [];
    arr.push(batch);
    batchesByProduct.set(batch.productId, arr);
  }

  return products.map((product) => {
    const productBatches = batchesByProduct.get(product.id) ?? [];
    const activeStockBatches = productBatches.filter(
      (b) => b.remainingQuantity > 0 && b.status !== 'wasted',
    );

    // Available stock counts non-expired usable batches
    let availableStock = 0;
    let stockValue = 0;
    let nearestExpiry: string | null = null;
    let daysToNearestExpiry: number | null = null;
    let hasExpiredWithQty = false;
    let hasNearExpiryWithQty = false;

    for (const batch of activeStockBatches) {
      const state = getBatchExpiryState(batch, nearExpiryDays, todayStr);
      if (state.status === 'expired') {
        hasExpiredWithQty = true;
      } else {
        availableStock += batch.remainingQuantity;
        stockValue += batch.remainingQuantity * batch.unitCost;
        if (state.status === 'near_expiry') {
          hasNearExpiryWithQty = true;
        }
      }

      if (!nearestExpiry || batch.expiryDate < nearestExpiry) {
        nearestExpiry = batch.expiryDate;
        daysToNearestExpiry = state.daysLeft;
      }
    }

    let stockStatus: StockHealthStatus = 'fresh';
    if (availableStock <= 0) {
      stockStatus = 'out_of_stock';
    } else if (availableStock <= product.reorderLevel) {
      stockStatus = 'low_stock';
    }

    let expiryStatus: ExpiryHealthStatus = 'none';
    if (activeStockBatches.length > 0) {
      if (hasExpiredWithQty) {
        expiryStatus = 'expired';
      } else if (hasNearExpiryWithQty) {
        expiryStatus = 'near_expiry';
      } else {
        expiryStatus = 'fresh';
      }
    }

    return {
      product,
      availableStock: Number(availableStock.toFixed(2)),
      batchCount: productBatches.length,
      activeBatchCount: activeStockBatches.length,
      nearestExpiry,
      daysToNearestExpiry,
      stockStatus,
      expiryStatus,
      stockValue: Number(stockValue.toFixed(2)),
    };
  });
}

export interface DashboardMetrics {
  totalProducts: number;
  totalStock: number;
  lowStockCount: number;
  outOfStockCount: number;
  nearExpiryCount: number;
  expiredBatchesCount: number;
  salesTodayRevenue: number;
  salesTodayCount: number;
  totalInventoryValue: number;
}

export function computeDashboardMetrics(
  summaries: ProductInventorySummary[],
  batches: Batch[],
  sales: SaleRecord[],
  nearExpiryDays: number,
): DashboardMetrics {
  const todayStr = getTodayDateStr();

  let totalStock = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  let totalInventoryValue = 0;

  for (const s of summaries) {
    totalStock += s.availableStock;
    totalInventoryValue += s.stockValue;
    if (s.stockStatus === 'low_stock') lowStockCount += 1;
    if (s.stockStatus === 'out_of_stock') outOfStockCount += 1;
  }

  let nearExpiryCount = 0;
  let expiredBatchesCount = 0;
  for (const b of batches) {
    if (b.remainingQuantity <= 0 || b.status === 'wasted' || b.status === 'depleted') continue;
    const state = getBatchExpiryState(b, nearExpiryDays, todayStr);
    if (state.status === 'near_expiry') nearExpiryCount += 1;
    if (state.status === 'expired') expiredBatchesCount += 1;
  }

  let salesTodayRevenue = 0;
  let salesTodayCount = 0;
  for (const sale of sales) {
    if (sale.soldDate === todayStr) {
      salesTodayRevenue += sale.totalAmount;
      salesTodayCount += 1;
    }
  }

  return {
    totalProducts: summaries.length,
    totalStock: Number(totalStock.toFixed(1)),
    lowStockCount,
    outOfStockCount,
    nearExpiryCount,
    expiredBatchesCount,
    salesTodayRevenue: Number(salesTodayRevenue.toFixed(2)),
    salesTodayCount,
    totalInventoryValue: Number(totalInventoryValue.toFixed(2)),
  };
}

export interface SevenDaySeriesPoint {
  date: string;
  label: string;
  salesAmount: number;
  wastageAmount: number;
}

export function buildSevenDaySalesVsWastage(
  sales: SaleRecord[],
  wastage: WastageRecord[],
): SevenDaySeriesPoint[] {
  const todayStr = getTodayDateStr();
  const points: SevenDaySeriesPoint[] = [];

  for (let offset = -6; offset <= 0; offset += 1) {
    const date = addDaysToDateStr(todayStr, offset);
    const [y, m, d] = date.split('-').map(Number);
    const label = new Date(y, m - 1, d).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });

    const salesAmount = sales
      .filter((s) => s.soldDate === date)
      .reduce((acc, s) => acc + s.totalAmount, 0);

    const wastageAmount = wastage
      .filter((w) => w.wastedDate === date)
      .reduce((acc, w) => acc + w.estimatedLoss, 0);

    points.push({
      date,
      label,
      salesAmount: Number(salesAmount.toFixed(2)),
      wastageAmount: Number(wastageAmount.toFixed(2)),
    });
  }

  return points;
}

export interface CategoryBreakdownItem {
  category: string;
  stockQuantity: number;
  stockValue: number;
  productCount: number;
}

export function buildCategoryBreakdown(summaries: ProductInventorySummary[]): CategoryBreakdownItem[] {
  const map = new Map<string, CategoryBreakdownItem>();
  for (const cat of PRODUCT_CATEGORIES) {
    map.set(cat, { category: cat, stockQuantity: 0, stockValue: 0, productCount: 0 });
  }

  for (const s of summaries) {
    const item = map.get(s.product.category) ?? {
      category: s.product.category,
      stockQuantity: 0,
      stockValue: 0,
      productCount: 0,
    };
    item.stockQuantity += s.availableStock;
    item.stockValue += s.stockValue;
    item.productCount += 1;
    map.set(s.product.category, item);
  }

  return Array.from(map.values())
    .filter((item) => item.productCount > 0 || item.stockQuantity > 0)
    .sort((a, b) => b.stockValue - a.stockValue);
}

export function sortBatchesFEFO(batches: Batch[]): Batch[] {
  return [...batches].sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escapeCell = (cell: string | number) => {
    const str = String(cell ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function getTimestampMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'string') return Date.parse(ts) || 0;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return ((ts as { seconds: number }).seconds || 0) * 1000;
  }
  return 0;
}

export function buildUnifiedActivityFeed(
  sales: SaleRecord[],
  wastage: WastageRecord[],
  movements: StockMovement[],
) {
  const items: {
    id: string;
    kind: 'sale' | 'restock' | 'wastage' | 'adjustment';
    title: string;
    detail: string;
    date: string;
    timestampMs: number;
    amountLabel: string;
  }[] = [];

  for (const m of movements) {
    items.push({
      id: `mov-${m.id}`,
      kind: m.type,
      title: `${m.productName} · ${m.batchNumber}`,
      detail: m.reason,
      date: m.occurredDate,
      timestampMs: getTimestampMillis(m.createdAt),
      amountLabel: `${m.quantityDelta >= 0 ? '+' : ''}${m.quantityDelta} ${m.unit}`,
    });
  }

  return items
    .sort((a, b) => (b.timestampMs !== a.timestampMs ? b.timestampMs - a.timestampMs : b.date.localeCompare(a.date)))
    .slice(0, 12);
}
