export type ThemePreference = 'dark' | 'light' | 'system';
export type ResolvedTheme = 'dark' | 'light';

export type RouteKey =
  | 'dashboard'
  | 'inventory'
  | 'products'
  | 'batches'
  | 'movements'
  | 'sales'
  | 'sales-history'
  | 'wastage'
  | 'expiry'
  | 'notifications'
  | 'reports'
  | 'settings';

export const PRODUCT_CATEGORIES = [
  'Produce',
  'Dairy & Eggs',
  'Meat & Seafood',
  'Bakery',
  'Beverages',
  'Pantry & Dry Goods',
  'Frozen',
  'Condiments',
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export const PRODUCT_UNITS = ['kg', 'g', 'L', 'mL', 'pcs', 'boxes', 'packs'] as const;
export type ProductUnit = (typeof PRODUCT_UNITS)[number];

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD'] as const;
export type CurrencyCode = (typeof CURRENCIES)[number];

export const PAYMENT_METHODS = ['Card', 'Cash', 'Transfer', 'POS'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const WASTAGE_REASONS = ['Expired', 'Spoiled', 'Damaged', 'Overstock', 'Contaminated'] as const;
export type WastageReason = (typeof WASTAGE_REASONS)[number];

export const STORAGE_ZONES = [
  'Cold Room A',
  'Display Chiller',
  'Dry Pantry',
  'Freezer 1',
  'Bakery Rack',
  'Beverage Vault',
] as const;

export const FIELD_LIMITS = {
  NAME_MAX: 120,
  SKU_MAX: 40,
  SHOP_NAME_MAX: 100,
  STORAGE_ZONE_MAX: 80,
  NOTES_MAX: 500,
  BATCH_NUMBER_MAX: 40,
  SUPPLIER_MAX: 100,
  REASON_MAX: 200,
  WASTAGE_NOTES_MAX: 300,
  CUSTOMER_MAX: 100,
  INVOICE_MAX: 40,
} as const;

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  shopName: string;
  currency: CurrencyCode;
  lowStockThresholdDefault: number;
  nearExpiryDays: number;
  seededDemo: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  ownerId: string;
  name: string;
  sku: string;
  category: ProductCategory;
  unit: ProductUnit;
  reorderLevel: number;
  unitPrice: number;
  costPrice: number;
  storageZone: string;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type BatchStatus = 'active' | 'depleted' | 'expired' | 'wasted';

export interface Batch {
  id: string;
  ownerId: string;
  productId: string;
  productName: string;
  sku: string;
  category: string;
  unit: string;
  batchNumber: string;
  initialQuantity: number;
  remainingQuantity: number;
  expiryDate: string;
  receivedDate: string;
  supplier: string;
  unitCost: number;
  status: BatchStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type MovementType = 'restock' | 'sale' | 'wastage' | 'adjustment';

export interface StockMovement {
  id: string;
  ownerId: string;
  productId: string;
  productName: string;
  sku: string;
  batchId: string;
  batchNumber: string;
  type: MovementType;
  quantityDelta: number;
  quantityAbs: number;
  unit: string;
  reason: string;
  recordedBy: string;
  occurredDate: string;
  createdAt?: unknown;
}

export interface SaleRecord {
  id: string;
  ownerId: string;
  invoiceNumber: string;
  productId: string;
  productName: string;
  sku: string;
  category: string;
  batchId: string;
  batchNumber: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  totalAmount: number;
  customerName: string;
  paymentMethod: PaymentMethod;
  soldDate: string;
  createdAt?: unknown;
}

export interface WastageRecord {
  id: string;
  ownerId: string;
  productId: string;
  productName: string;
  sku: string;
  category: string;
  batchId: string;
  batchNumber: string;
  quantity: number;
  unit: string;
  estimatedLoss: number;
  reason: WastageReason;
  notes: string;
  wastedDate: string;
  createdAt?: unknown;
}

export type NotificationType = 'expiry_urgent' | 'expired' | 'low_stock' | 'out_of_stock' | 'system';

export interface NotificationItem {
  id: string;
  ownerId: string;
  type: NotificationType;
  title: string;
  message: string;
  productId: string;
  batchId: string;
  read: boolean;
  createdAt?: unknown;
}

export type StockHealthStatus = 'fresh' | 'low_stock' | 'out_of_stock';
export type ExpiryHealthStatus = 'fresh' | 'near_expiry' | 'expired' | 'none';

export interface ProductInventorySummary {
  product: Product;
  availableStock: number;
  batchCount: number;
  activeBatchCount: number;
  nearestExpiry: string | null;
  daysToNearestExpiry: number | null;
  stockStatus: StockHealthStatus;
  expiryStatus: ExpiryHealthStatus;
  stockValue: number;
}
