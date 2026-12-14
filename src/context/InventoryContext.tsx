import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  addDaysToDateStr,
  buildCategoryBreakdown,
  buildProductSummaries,
  buildSevenDaySalesVsWastage,
  computeDashboardMetrics,
  getBatchExpiryState,
  getTimestampMillis,
  getTodayDateStr,
  sortBatchesFEFO,
  type CategoryBreakdownItem,
  type DashboardMetrics,
  type SevenDaySeriesPoint,
} from '../lib/inventoryUtils';
import type {
  Batch,
  NotificationItem,
  PaymentMethod,
  Product,
  ProductCategory,
  ProductInventorySummary,
  ProductUnit,
  SaleRecord,
  StockMovement,
  WastageReason,
  WastageRecord,
} from '../types/finsmart';
import { FIELD_LIMITS } from '../types/finsmart';
import { useAuth } from './AuthContext';

export interface ProductInput {
  name: string;
  sku: string;
  category: ProductCategory;
  unit: ProductUnit;
  reorderLevel: number;
  unitPrice: number;
  costPrice: number;
  storageZone: string;
  notes: string;
  initialBatch?: {
    batchNumber: string;
    quantity: number;
    expiryDate: string;
    supplier: string;
  };
}

export interface BatchInput {
  productId: string;
  batchNumber: string;
  initialQuantity: number;
  expiryDate: string;
  receivedDate: string;
  supplier: string;
  unitCost: number;
}

export interface SaleInput {
  productId: string;
  batchId?: string;
  quantity: number;
  unitPrice: number;
  customerName: string;
  paymentMethod: PaymentMethod;
  soldDate?: string;
}

export interface WastageInput {
  batchId: string;
  quantity: number;
  reason: WastageReason;
  notes: string;
  wastedDate?: string;
}

interface InventoryContextValue {
  loading: boolean;
  products: Product[];
  batches: Batch[];
  movements: StockMovement[];
  sales: SaleRecord[];
  wastage: WastageRecord[];
  notifications: NotificationItem[];
  summaries: ProductInventorySummary[];
  metrics: DashboardMetrics;
  sevenDaySeries: SevenDaySeriesPoint[];
  categoryBreakdown: CategoryBreakdownItem[];
  unreadNotificationsCount: number;
  createProduct: (input: ProductInput) => Promise<string>;
  updateProduct: (productId: string, input: Omit<ProductInput, 'initialBatch'>) => Promise<void>;
  deleteProduct: (productId: string) => Promise<void>;
  addBatch: (input: BatchInput) => Promise<string>;
  updateBatch: (
    batchId: string,
    updates: {
      batchNumber: string;
      remainingQuantity: number;
      expiryDate: string;
      receivedDate: string;
      supplier: string;
      unitCost: number;
    },
  ) => Promise<void>;
  deleteBatch: (batchId: string) => Promise<void>;
  recordSale: (input: SaleInput) => Promise<void>;
  recordWastage: (input: WastageInput) => Promise<void>;
  markNotificationRead: (notificationId: string, read?: boolean) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  seedSampleInventory: () => Promise<void>;
}

const InventoryContext = createContext<InventoryContextValue | null>(null);

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function InventoryProvider({ children }: { children: React.ReactNode }) {
  const { user, profile, authReady, markDemoSeeded } = useAuth();
  const uid = user?.emailVerified ? user.uid : undefined;
  const nearExpiryDays = profile?.nearExpiryDays ?? 7;

  const [products, setProducts] = useState<Product[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [wastage, setWastage] = useState<WastageRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loadedFlags, setLoadedFlags] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!authReady || !uid) {
      setProducts([]);
      setBatches([]);
      setMovements([]);
      setSales([]);
      setWastage([]);
      setNotifications([]);
      setLoadedFlags({});
      return;
    }

    const markLoaded = (key: string) =>
      setLoadedFlags((prev) => (prev[key] ? prev : { ...prev, [key]: true }));

    const qProducts = query(collection(db, 'products'), where('ownerId', '==', uid), limit(250));
    const qBatches = query(collection(db, 'batches'), where('ownerId', '==', uid), limit(300));
    const qMovements = query(collection(db, 'movements'), where('ownerId', '==', uid), limit(250));
    const qSales = query(collection(db, 'sales'), where('ownerId', '==', uid), limit(250));
    const qWastage = query(collection(db, 'wastage'), where('ownerId', '==', uid), limit(250));
    const qNotifications = query(
      collection(db, 'notifications'),
      where('ownerId', '==', uid),
      limit(100),
    );

    const unsubProducts = onSnapshot(
      qProducts,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }))
          .sort((a, b) => a.name.localeCompare(b.name));
        setProducts(list);
        markLoaded('products');
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'products'),
    );

    const unsubBatches = onSnapshot(
      qBatches,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Batch, 'id'>) }))
          .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
        setBatches(list);
        markLoaded('batches');
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'batches'),
    );

    const unsubMovements = onSnapshot(
      qMovements,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<StockMovement, 'id'>) }))
          .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
        setMovements(list);
        markLoaded('movements');
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'movements'),
    );

    const unsubSales = onSnapshot(
      qSales,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<SaleRecord, 'id'>) }))
          .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
        setSales(list);
        markLoaded('sales');
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'sales'),
    );

    const unsubWastage = onSnapshot(
      qWastage,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<WastageRecord, 'id'>) }))
          .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
        setWastage(list);
        markLoaded('wastage');
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'wastage'),
    );

    const unsubNotifications = onSnapshot(
      qNotifications,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) }))
          .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
        setNotifications(list);
        markLoaded('notifications');
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'notifications'),
    );

    return () => {
      unsubProducts();
      unsubBatches();
      unsubMovements();
      unsubSales();
      unsubWastage();
      unsubNotifications();
    };
  }, [authReady, uid]);

  const loading = Boolean(
    uid &&
      (!loadedFlags.products ||
        !loadedFlags.batches ||
        !loadedFlags.movements ||
        !loadedFlags.sales ||
        !loadedFlags.wastage),
  );

  const summaries = useMemo(
    () => buildProductSummaries(products, batches, nearExpiryDays),
    [products, batches, nearExpiryDays],
  );

  const metrics = useMemo(
    () => computeDashboardMetrics(summaries, batches, sales, nearExpiryDays),
    [summaries, batches, sales, nearExpiryDays],
  );

  const sevenDaySeries = useMemo(
    () => buildSevenDaySalesVsWastage(sales, wastage),
    [sales, wastage],
  );

  const categoryBreakdown = useMemo(() => buildCategoryBreakdown(summaries), [summaries]);

  // Derived operational alert count combines unread stored notifications + live active risk count
  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const createProduct = useCallback(
    async (input: ProductInput): Promise<string> => {
      if (!uid) throw new Error('Sign in required');
      const productId = makeId('prod');
      const wb = writeBatch(db);
      const todayStr = getTodayDateStr();

      const cleanProduct = {
        ownerId: uid,
        name: input.name.trim().slice(0, FIELD_LIMITS.NAME_MAX),
        sku: input.sku.trim().toUpperCase().slice(0, FIELD_LIMITS.SKU_MAX),
        category: input.category,
        unit: input.unit,
        reorderLevel: Math.max(0, Number(input.reorderLevel) || 0),
        unitPrice: Math.max(0, Number(input.unitPrice) || 0),
        costPrice: Math.max(0, Number(input.costPrice) || 0),
        storageZone: input.storageZone.trim().slice(0, FIELD_LIMITS.STORAGE_ZONE_MAX) || 'Dry Pantry',
        notes: input.notes.trim().slice(0, FIELD_LIMITS.NOTES_MAX),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      wb.set(doc(db, 'products', productId), cleanProduct);

      if (input.initialBatch && input.initialBatch.quantity > 0) {
        const batchId = makeId('batch');
        const movId = makeId('mov');
        const qty = Number(input.initialBatch.quantity);
        const batchNumber =
          input.initialBatch.batchNumber.trim().slice(0, FIELD_LIMITS.BATCH_NUMBER_MAX) ||
          `B-${todayStr.replace(/-/g, '')}`;
        const expiryDate = input.initialBatch.expiryDate || addDaysToDateStr(todayStr, 14);
        const isExpired = expiryDate < todayStr;

        wb.set(doc(db, 'batches', batchId), {
          ownerId: uid,
          productId,
          productName: cleanProduct.name,
          sku: cleanProduct.sku,
          category: cleanProduct.category,
          unit: cleanProduct.unit,
          batchNumber,
          initialQuantity: qty,
          remainingQuantity: qty,
          expiryDate,
          receivedDate: todayStr,
          supplier:
            input.initialBatch.supplier.trim().slice(0, FIELD_LIMITS.SUPPLIER_MAX) ||
            'Primary Supplier',
          unitCost: cleanProduct.costPrice,
          status: isExpired ? 'expired' : 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        wb.set(doc(db, 'movements', movId), {
          ownerId: uid,
          productId,
          productName: cleanProduct.name,
          sku: cleanProduct.sku,
          batchId,
          batchNumber,
          type: 'restock',
          quantityDelta: qty,
          quantityAbs: qty,
          unit: cleanProduct.unit,
          reason: `Initial stock received (${input.initialBatch.supplier.trim() || 'Primary Supplier'})`.slice(
            0,
            FIELD_LIMITS.REASON_MAX,
          ),
          recordedBy: (profile?.displayName || 'Manager').slice(0, 100),
          occurredDate: todayStr,
          createdAt: serverTimestamp(),
        });
      }

      try {
        await wb.commit();
        return productId;
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'products');
      }
    },
    [uid, profile?.displayName],
  );

  const updateProduct = useCallback(
    async (productId: string, input: Omit<ProductInput, 'initialBatch'>) => {
      if (!uid) throw new Error('Sign in required');
      try {
        await updateDoc(doc(db, 'products', productId), {
          name: input.name.trim().slice(0, FIELD_LIMITS.NAME_MAX),
          sku: input.sku.trim().toUpperCase().slice(0, FIELD_LIMITS.SKU_MAX),
          category: input.category,
          unit: input.unit,
          reorderLevel: Math.max(0, Number(input.reorderLevel) || 0),
          unitPrice: Math.max(0, Number(input.unitPrice) || 0),
          costPrice: Math.max(0, Number(input.costPrice) || 0),
          storageZone: input.storageZone.trim().slice(0, FIELD_LIMITS.STORAGE_ZONE_MAX) || 'Dry Pantry',
          notes: input.notes.trim().slice(0, FIELD_LIMITS.NOTES_MAX),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `products/${productId}`);
      }
    },
    [uid],
  );

  const deleteProduct = useCallback(
    async (productId: string) => {
      if (!uid) throw new Error('Sign in required');
      const wb = writeBatch(db);
      wb.delete(doc(db, 'products', productId));
      for (const batch of batches) {
        if (batch.productId === productId) {
          wb.delete(doc(db, 'batches', batch.id));
        }
      }
      try {
        await wb.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
      }
    },
    [uid, batches],
  );

  const addBatch = useCallback(
    async (input: BatchInput): Promise<string> => {
      if (!uid) throw new Error('Sign in required');
      const product = products.find((p) => p.id === input.productId);
      if (!product) throw new Error('Product not found');

      const batchId = makeId('batch');
      const movId = makeId('mov');
      const todayStr = getTodayDateStr();
      const qty = Math.max(0.01, Number(input.initialQuantity));
      const batchNumber = input.batchNumber.trim().slice(0, FIELD_LIMITS.BATCH_NUMBER_MAX);
      const isExpired = input.expiryDate < todayStr;

      const wb = writeBatch(db);
      wb.set(doc(db, 'batches', batchId), {
        ownerId: uid,
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        category: product.category,
        unit: product.unit,
        batchNumber,
        initialQuantity: qty,
        remainingQuantity: qty,
        expiryDate: input.expiryDate,
        receivedDate: input.receivedDate || todayStr,
        supplier: input.supplier.trim().slice(0, FIELD_LIMITS.SUPPLIER_MAX) || 'Supplier',
        unitCost: Math.max(0, Number(input.unitCost) || product.costPrice),
        status: isExpired ? 'expired' : 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      wb.set(doc(db, 'movements', movId), {
        ownerId: uid,
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        batchId,
        batchNumber,
        type: 'restock',
        quantityDelta: qty,
        quantityAbs: qty,
        unit: product.unit,
        reason: `Restocked from ${input.supplier.trim() || 'Supplier'}`.slice(0, FIELD_LIMITS.REASON_MAX),
        recordedBy: (profile?.displayName || 'Manager').slice(0, 100),
        occurredDate: input.receivedDate || todayStr,
        createdAt: serverTimestamp(),
      });

      try {
        await wb.commit();
        return batchId;
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'batches');
      }
    },
    [uid, products, profile?.displayName],
  );

  const updateBatch = useCallback(
    async (
      batchId: string,
      updates: {
        batchNumber: string;
        remainingQuantity: number;
        expiryDate: string;
        receivedDate: string;
        supplier: string;
        unitCost: number;
      },
    ) => {
      if (!uid) throw new Error('Sign in required');
      const existingBatch = batches.find((b) => b.id === batchId);
      if (!existingBatch) throw new Error('Batch not found');

      const todayStr = getTodayDateStr();
      const clampedQty = Math.max(0, Math.min(existingBatch.initialQuantity, Number(updates.remainingQuantity)));
      const delta = Number((clampedQty - existingBatch.remainingQuantity).toFixed(2));
      const newStatus =
        clampedQty <= 0
          ? 'depleted'
          : updates.expiryDate < todayStr
          ? 'expired'
          : 'active';

      const wb = writeBatch(db);
      wb.update(doc(db, 'batches', batchId), {
        batchNumber: updates.batchNumber.trim().slice(0, FIELD_LIMITS.BATCH_NUMBER_MAX),
        remainingQuantity: clampedQty,
        expiryDate: updates.expiryDate,
        receivedDate: updates.receivedDate,
        supplier: updates.supplier.trim().slice(0, FIELD_LIMITS.SUPPLIER_MAX) || 'Supplier',
        unitCost: Math.max(0, Number(updates.unitCost) || 0),
        status: newStatus,
        updatedAt: serverTimestamp(),
      });

      if (delta !== 0) {
        const movId = makeId('mov');
        wb.set(doc(db, 'movements', movId), {
          ownerId: uid,
          productId: existingBatch.productId,
          productName: existingBatch.productName,
          sku: existingBatch.sku,
          batchId: existingBatch.id,
          batchNumber: updates.batchNumber.trim().slice(0, FIELD_LIMITS.BATCH_NUMBER_MAX),
          type: 'adjustment',
          quantityDelta: delta,
          quantityAbs: Math.abs(delta),
          unit: existingBatch.unit,
          reason: 'Manual batch stock adjustment',
          recordedBy: (profile?.displayName || 'Manager').slice(0, 100),
          occurredDate: todayStr,
          createdAt: serverTimestamp(),
        });
      }

      try {
        await wb.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `batches/${batchId}`);
      }
    },
    [uid, batches, profile?.displayName],
  );

  const deleteBatch = useCallback(
    async (batchId: string) => {
      if (!uid) throw new Error('Sign in required');
      const wb = writeBatch(db);
      wb.delete(doc(db, 'batches', batchId));
      try {
        await wb.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `batches/${batchId}`);
      }
    },
    [uid],
  );

  const recordSale = useCallback(
    async (input: SaleInput) => {
      if (!uid) throw new Error('Sign in required');
      const product = products.find((p) => p.id === input.productId);
      if (!product) throw new Error('Product not found');

      const todayStr = input.soldDate || getTodayDateStr();
      const requestedQty = Number(input.quantity);
      if (requestedQty <= 0) throw new Error('Quantity must be greater than zero');

      // Eligible non-expired active batches
      const eligible = sortBatchesFEFO(
        batches.filter((b) => {
          if (b.productId !== product.id) return false;
          if (b.remainingQuantity <= 0 || b.status === 'wasted' || b.status === 'depleted') return false;
          const state = getBatchExpiryState(b, nearExpiryDays, todayStr);
          return state.status !== 'expired';
        }),
      );

      const targetBatches = input.batchId
        ? eligible.filter((b) => b.id === input.batchId)
        : eligible;

      const totalAvailable = targetBatches.reduce((sum, b) => sum + b.remainingQuantity, 0);
      if (totalAvailable < requestedQty) {
        throw new Error(`Insufficient non-expired stock (${totalAvailable} ${product.unit} available)`);
      }

      const wb = writeBatch(db);
      let remainingToDeduct = requestedQty;
      const invoiceBase = `INV-${Date.now().toString().slice(-6)}`;

      for (const batch of targetBatches) {
        if (remainingToDeduct <= 0) break;
        const deductQty = Number(Math.min(batch.remainingQuantity, remainingToDeduct).toFixed(2));
        const nextRemaining = Number((batch.remainingQuantity - deductQty).toFixed(2));
        remainingToDeduct = Number((remainingToDeduct - deductQty).toFixed(2));

        wb.update(doc(db, 'batches', batch.id), {
          remainingQuantity: nextRemaining,
          status: nextRemaining <= 0 ? 'depleted' : 'active',
          updatedAt: serverTimestamp(),
        });

        const saleId = makeId('sale');
        const lineTotal = Number((deductQty * input.unitPrice).toFixed(2));
        wb.set(doc(db, 'sales', saleId), {
          ownerId: uid,
          invoiceNumber: invoiceBase,
          productId: product.id,
          productName: product.name,
          sku: product.sku,
          category: product.category,
          batchId: batch.id,
          batchNumber: batch.batchNumber,
          quantity: deductQty,
          unit: product.unit,
          unitPrice: input.unitPrice,
          totalAmount: lineTotal,
          customerName: input.customerName.trim().slice(0, FIELD_LIMITS.CUSTOMER_MAX) || 'Walk-in Customer',
          paymentMethod: input.paymentMethod,
          soldDate: todayStr,
          createdAt: serverTimestamp(),
        });

        const movId = makeId('mov');
        wb.set(doc(db, 'movements', movId), {
          ownerId: uid,
          productId: product.id,
          productName: product.name,
          sku: product.sku,
          batchId: batch.id,
          batchNumber: batch.batchNumber,
          type: 'sale',
          quantityDelta: -deductQty,
          quantityAbs: deductQty,
          unit: product.unit,
          reason: `Sale ${invoiceBase} (${input.paymentMethod})`.slice(0, FIELD_LIMITS.REASON_MAX),
          recordedBy: (profile?.displayName || 'Manager').slice(0, 100),
          occurredDate: todayStr,
          createdAt: serverTimestamp(),
        });
      }

      try {
        await wb.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'sales');
      }
    },
    [uid, products, batches, nearExpiryDays, profile?.displayName],
  );

  const recordWastage = useCallback(
    async (input: WastageInput) => {
      if (!uid) throw new Error('Sign in required');
      const batch = batches.find((b) => b.id === input.batchId);
      if (!batch) throw new Error('Batch not found');

      const qty = Number(input.quantity);
      if (qty <= 0 || qty > batch.remainingQuantity) {
        throw new Error(`Invalid wastage quantity (max ${batch.remainingQuantity} ${batch.unit})`);
      }

      const todayStr = input.wastedDate || getTodayDateStr();
      const nextRemaining = Number((batch.remainingQuantity - qty).toFixed(2));
      const estimatedLoss = Number((qty * batch.unitCost).toFixed(2));

      const wb = writeBatch(db);
      wb.update(doc(db, 'batches', batch.id), {
        remainingQuantity: nextRemaining,
        status: nextRemaining <= 0 ? 'wasted' : batch.status,
        updatedAt: serverTimestamp(),
      });

      const wasteId = makeId('waste');
      wb.set(doc(db, 'wastage', wasteId), {
        ownerId: uid,
        productId: batch.productId,
        productName: batch.productName,
        sku: batch.sku,
        category: batch.category,
        batchId: batch.id,
        batchNumber: batch.batchNumber,
        quantity: qty,
        unit: batch.unit,
        estimatedLoss,
        reason: input.reason,
        notes: input.notes.trim().slice(0, FIELD_LIMITS.WASTAGE_NOTES_MAX),
        wastedDate: todayStr,
        createdAt: serverTimestamp(),
      });

      const movId = makeId('mov');
      wb.set(doc(db, 'movements', movId), {
        ownerId: uid,
        productId: batch.productId,
        productName: batch.productName,
        sku: batch.sku,
        batchId: batch.id,
        batchNumber: batch.batchNumber,
        type: 'wastage',
        quantityDelta: -qty,
        quantityAbs: qty,
        unit: batch.unit,
        reason: `Wastage: ${input.reason}`.slice(0, FIELD_LIMITS.REASON_MAX),
        recordedBy: (profile?.displayName || 'Manager').slice(0, 100),
        occurredDate: todayStr,
        createdAt: serverTimestamp(),
      });

      try {
        await wb.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'wastage');
      }
    },
    [uid, batches, profile?.displayName],
  );

  const markNotificationRead = useCallback(
    async (notificationId: string, read = true) => {
      if (!uid) return;
      try {
        await updateDoc(doc(db, 'notifications', notificationId), { read });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
      }
    },
    [uid],
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!uid) return;
    const unread = notifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    const wb = writeBatch(db);
    for (const item of unread) {
      wb.update(doc(db, 'notifications', item.id), { read: true });
    }
    try {
      await wb.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'notifications');
    }
  }, [uid, notifications]);

  const seedSampleInventory = useCallback(async () => {
    if (!uid) throw new Error('Sign in required');
    const todayStr = getTodayDateStr();
    const wb = writeBatch(db);

    const sampleCatalog: {
      key: string;
      name: string;
      sku: string;
      category: ProductCategory;
      unit: ProductUnit;
      reorderLevel: number;
      unitPrice: number;
      costPrice: number;
      storageZone: string;
      notes: string;
      batches: {
        batchNumber: string;
        initial: number;
        remaining: number;
        expiryOffset: number;
        receivedOffset: number;
        supplier: string;
      }[];
    }[] = [
      {
        key: 'milk',
        name: 'Organic Whole Milk 1L',
        sku: 'DRY-1042',
        category: 'Dairy & Eggs',
        unit: 'L',
        reorderLevel: 20,
        unitPrice: 4.5,
        costPrice: 2.75,
        storageZone: 'Display Chiller',
        notes: 'Keep at 2°C to 4°C. Rotate front rows daily.',
        batches: [
          { batchNumber: 'MK-2401', initial: 24, remaining: 8, expiryOffset: 2, receivedOffset: -5, supplier: 'MeadowBrook Dairy' },
          { batchNumber: 'MK-2408', initial: 30, remaining: 28, expiryOffset: 11, receivedOffset: -1, supplier: 'MeadowBrook Dairy' },
        ],
      },
      {
        key: 'avocado',
        name: 'Hass Avocados (Grade A)',
        sku: 'PRD-2018',
        category: 'Produce',
        unit: 'kg',
        reorderLevel: 15,
        unitPrice: 6.8,
        costPrice: 4.1,
        storageZone: 'Cold Room A',
        notes: 'Ripen in dry crate; refrigerate ripe stock.',
        batches: [
          { batchNumber: 'AV-901', initial: 18, remaining: 9, expiryOffset: 3, receivedOffset: -4, supplier: 'Verde Valley Farms' },
        ],
      },
      {
        key: 'salmon',
        name: 'Atlantic Salmon Fillet',
        sku: 'SEA-3081',
        category: 'Meat & Seafood',
        unit: 'kg',
        reorderLevel: 12,
        unitPrice: 24.5,
        costPrice: 16.0,
        storageZone: 'Cold Room A',
        notes: 'Packed on flaked ice; strict 48-hour shelf window.',
        batches: [
          { batchNumber: 'SL-411', initial: 10, remaining: 4, expiryOffset: -1, receivedOffset: -4, supplier: 'NorthSea Fisheries' },
          { batchNumber: 'SL-419', initial: 14, remaining: 12, expiryOffset: 4, receivedOffset: -1, supplier: 'NorthSea Fisheries' },
        ],
      },
      {
        key: 'sourdough',
        name: 'Artisan Sourdough Loaf',
        sku: 'BAK-4012',
        category: 'Bakery',
        unit: 'pcs',
        reorderLevel: 15,
        unitPrice: 5.9,
        costPrice: 2.4,
        storageZone: 'Bakery Rack',
        notes: 'Daily morning bake delivery.',
        batches: [
          { batchNumber: 'SD-109', initial: 20, remaining: 6, expiryOffset: 1, receivedOffset: -1, supplier: 'Hearthstone Bakery' },
        ],
      },
      {
        key: 'espresso',
        name: 'Single-Origin Cold Brew 500mL',
        sku: 'BEV-5024',
        category: 'Beverages',
        unit: 'pcs',
        reorderLevel: 24,
        unitPrice: 4.95,
        costPrice: 2.3,
        storageZone: 'Beverage Vault',
        notes: 'Chilled glass bottles, 45-day shelf life.',
        batches: [
          { batchNumber: 'CB-772', initial: 48, remaining: 42, expiryOffset: 28, receivedOffset: -6, supplier: 'RoastCraft Co.' },
        ],
      },
      {
        key: 'oliveoil',
        name: 'Extra Virgin Olive Oil 750mL',
        sku: 'PAN-6090',
        category: 'Pantry & Dry Goods',
        unit: 'pcs',
        reorderLevel: 12,
        unitPrice: 16.5,
        costPrice: 10.2,
        storageZone: 'Dry Pantry',
        notes: 'Store away from direct heat and light.',
        batches: [
          { batchNumber: 'OO-312', initial: 36, remaining: 31, expiryOffset: 140, receivedOffset: -12, supplier: 'Solis Imports' },
        ],
      },
      {
        key: 'berries',
        name: 'Frozen Wild Blueberries',
        sku: 'FRZ-7044',
        category: 'Frozen',
        unit: 'packs',
        reorderLevel: 16,
        unitPrice: 7.25,
        costPrice: 4.4,
        storageZone: 'Freezer 1',
        notes: 'Maintain -18°C continuous cold chain.',
        batches: [
          { batchNumber: 'FB-805', initial: 20, remaining: 0, expiryOffset: 90, receivedOffset: -20, supplier: 'Alpine Cold Storage' },
        ],
      },
      {
        key: 'truffle',
        name: 'Black Truffle Aioli',
        sku: 'CND-8015',
        category: 'Condiments',
        unit: 'pcs',
        reorderLevel: 10,
        unitPrice: 8.5,
        costPrice: 4.8,
        storageZone: 'Dry Pantry',
        notes: 'Refrigerate once opened.',
        batches: [
          { batchNumber: 'TA-203', initial: 24, remaining: 19, expiryOffset: 45, receivedOffset: -8, supplier: 'Atelier Provisions' },
        ],
      },
    ];

    const createdProducts: { id: string; data: typeof sampleCatalog[number]; firstBatchId: string; firstBatchNum: string }[] = [];

    for (const item of sampleCatalog) {
      const productId = makeId('prod');
      wb.set(doc(db, 'products', productId), {
        ownerId: uid,
        name: item.name,
        sku: item.sku,
        category: item.category,
        unit: item.unit,
        reorderLevel: item.reorderLevel,
        unitPrice: item.unitPrice,
        costPrice: item.costPrice,
        storageZone: item.storageZone,
        notes: item.notes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      let firstBatchId = '';
      let firstBatchNum = '';

      for (let i = 0; i < item.batches.length; i += 1) {
        const b = item.batches[i];
        const batchId = makeId('batch');
        if (i === 0) {
          firstBatchId = batchId;
          firstBatchNum = b.batchNumber;
        }
        const expiryDate = addDaysToDateStr(todayStr, b.expiryOffset);
        const receivedDate = addDaysToDateStr(todayStr, b.receivedOffset);
        const status =
          b.remaining <= 0 ? 'depleted' : b.expiryOffset < 0 ? 'expired' : 'active';

        wb.set(doc(db, 'batches', batchId), {
          ownerId: uid,
          productId,
          productName: item.name,
          sku: item.sku,
          category: item.category,
          unit: item.unit,
          batchNumber: b.batchNumber,
          initialQuantity: b.initial,
          remainingQuantity: b.remaining,
          expiryDate,
          receivedDate,
          supplier: b.supplier,
          unitCost: item.costPrice,
          status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        wb.set(doc(db, 'movements', makeId('mov')), {
          ownerId: uid,
          productId,
          productName: item.name,
          sku: item.sku,
          batchId,
          batchNumber: b.batchNumber,
          type: 'restock',
          quantityDelta: b.initial,
          quantityAbs: b.initial,
          unit: item.unit,
          reason: `Received from ${b.supplier}`,
          recordedBy: profile?.displayName || 'Manager',
          occurredDate: receivedDate,
          createdAt: serverTimestamp(),
        });
      }

      createdProducts.push({ id: productId, data: item, firstBatchId, firstBatchNum });
    }

    // Seed 7 days of realistic sales & wastage so charts have live DB metrics
    const salesPlan = [
      { idx: 0, dayOffset: -6, qty: 6, customer: 'Bistro Verde', method: 'Card' as PaymentMethod },
      { idx: 4, dayOffset: -5, qty: 10, customer: 'Corner Cafe', method: 'Transfer' as PaymentMethod },
      { idx: 1, dayOffset: -4, qty: 5, customer: 'Walk-in POS', method: 'POS' as PaymentMethod },
      { idx: 5, dayOffset: -3, qty: 4, customer: 'Oak Table Kitchen', method: 'Card' as PaymentMethod },
      { idx: 2, dayOffset: -2, qty: 3, customer: 'Harbor Grill', method: 'Transfer' as PaymentMethod },
      { idx: 3, dayOffset: -1, qty: 8, customer: 'Walk-in POS', method: 'Cash' as PaymentMethod },
      { idx: 0, dayOffset: 0, qty: 7, customer: 'Morning Express', method: 'Card' as PaymentMethod },
      { idx: 4, dayOffset: 0, qty: 12, customer: 'Studio Catering', method: 'POS' as PaymentMethod },
    ];

    salesPlan.forEach((sp, i) => {
      const target = createdProducts[sp.idx];
      const soldDate = addDaysToDateStr(todayStr, sp.dayOffset);
      const totalAmount = Number((sp.qty * target.data.unitPrice).toFixed(2));
      const inv = `INV-${1040 + i}`;

      wb.set(doc(db, 'sales', makeId('sale')), {
        ownerId: uid,
        invoiceNumber: inv,
        productId: target.id,
        productName: target.data.name,
        sku: target.data.sku,
        category: target.data.category,
        batchId: target.firstBatchId,
        batchNumber: target.firstBatchNum,
        quantity: sp.qty,
        unit: target.data.unit,
        unitPrice: target.data.unitPrice,
        totalAmount,
        customerName: sp.customer,
        paymentMethod: sp.method,
        soldDate,
        createdAt: serverTimestamp(),
      });

      wb.set(doc(db, 'movements', makeId('mov')), {
        ownerId: uid,
        productId: target.id,
        productName: target.data.name,
        sku: target.data.sku,
        batchId: target.firstBatchId,
        batchNumber: target.firstBatchNum,
        type: 'sale',
        quantityDelta: -sp.qty,
        quantityAbs: sp.qty,
        unit: target.data.unit,
        reason: `Sale ${inv} (${sp.method})`,
        recordedBy: profile?.displayName || 'Manager',
        occurredDate: soldDate,
        createdAt: serverTimestamp(),
      });
    });

    const wastagePlan = [
      { idx: 1, dayOffset: -5, qty: 2, reason: 'Spoiled' as WastageReason, notes: 'Overripe bruising on lower crate' },
      { idx: 3, dayOffset: -3, qty: 3, reason: 'Expired' as WastageReason, notes: 'End-of-day unsold loaves' },
      { idx: 2, dayOffset: -1, qty: 1.5, reason: 'Expired' as WastageReason, notes: 'Ice pack melt in transit' },
      { idx: 0, dayOffset: 0, qty: 2, reason: 'Damaged' as WastageReason, notes: 'Damaged carton seal on shelf' },
    ];

    wastagePlan.forEach((wp) => {
      const target = createdProducts[wp.idx];
      const wastedDate = addDaysToDateStr(todayStr, wp.dayOffset);
      const estimatedLoss = Number((wp.qty * target.data.costPrice).toFixed(2));

      wb.set(doc(db, 'wastage', makeId('waste')), {
        ownerId: uid,
        productId: target.id,
        productName: target.data.name,
        sku: target.data.sku,
        category: target.data.category,
        batchId: target.firstBatchId,
        batchNumber: target.firstBatchNum,
        quantity: wp.qty,
        unit: target.data.unit,
        estimatedLoss,
        reason: wp.reason,
        notes: wp.notes,
        wastedDate,
        createdAt: serverTimestamp(),
      });

      wb.set(doc(db, 'movements', makeId('mov')), {
        ownerId: uid,
        productId: target.id,
        productName: target.data.name,
        sku: target.data.sku,
        batchId: target.firstBatchId,
        batchNumber: target.firstBatchNum,
        type: 'wastage',
        quantityDelta: -wp.qty,
        quantityAbs: wp.qty,
        unit: target.data.unit,
        reason: `Wastage: ${wp.reason}`,
        recordedBy: profile?.displayName || 'Manager',
        occurredDate: wastedDate,
        createdAt: serverTimestamp(),
      });
    });

    // Seed initial operational notifications
    const notifSamples = [
      {
        type: 'expired' as const,
        title: 'Expired batch flagged: Atlantic Salmon Fillet',
        message: 'Batch SL-411 (4 kg remaining) expired yesterday. Dispose and log wastage.',
        productId: createdProducts[2].id,
        batchId: createdProducts[2].firstBatchId,
      },
      {
        type: 'expiry_urgent' as const,
        title: 'Urgent expiry: Artisan Sourdough Loaf',
        message: 'Batch SD-109 (6 pcs) expires in 1 day. Prioritize FEFO fulfillment.',
        productId: createdProducts[3].id,
        batchId: createdProducts[3].firstBatchId,
      },
      {
        type: 'out_of_stock' as const,
        title: 'Out of stock: Frozen Wild Blueberries',
        message: 'Available usable stock is 0 packs (reorder threshold: 16 packs).',
        productId: createdProducts[6].id,
        batchId: createdProducts[6].firstBatchId,
      },
      {
        type: 'low_stock' as const,
        title: 'Low stock alert: Hass Avocados (Grade A)',
        message: '9 kg remaining, below reorder level of 15 kg.',
        productId: createdProducts[1].id,
        batchId: createdProducts[1].firstBatchId,
      },
    ];

    notifSamples.forEach((n) => {
      wb.set(doc(db, 'notifications', makeId('notif')), {
        ownerId: uid,
        type: n.type,
        title: n.title,
        message: n.message,
        productId: n.productId,
        batchId: n.batchId,
        read: false,
        createdAt: serverTimestamp(),
      });
    });

    try {
      await wb.commit();
      await markDemoSeeded();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'products');
    }
  }, [uid, profile?.displayName, markDemoSeeded]);

  return (
    <InventoryContext.Provider
      value={{
        loading,
        products,
        batches,
        movements,
        sales,
        wastage,
        notifications,
        summaries,
        metrics,
        sevenDaySeries,
        categoryBreakdown,
        unreadNotificationsCount,
        createProduct,
        updateProduct,
        deleteProduct,
        addBatch,
        updateBatch,
        deleteBatch,
        recordSale,
        recordWastage,
        markNotificationRead,
        markAllNotificationsRead,
        seedSampleInventory,
      }}
    >
      {children}
    </InventoryContext.Provider>
  );
}

export function useInventory() {
  const ctx = useContext(InventoryContext);
  if (!ctx) {
    throw new Error('useInventory must be used within InventoryProvider');
  }
  return ctx;
}
