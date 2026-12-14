import React, { useState } from 'react';
import { AuthScreen } from './components/auth/AuthScreen';
import { BrandLogo } from './components/BrandLogo';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell } from './components/layout/AppShell';
import { ProductFormModal } from './components/modals/ProductFormModal';
import { AuthProvider, useAuth } from './context/AuthContext';
import { InventoryProvider } from './context/InventoryContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { BatchesPage } from './pages/BatchesPage';
import { DashboardPage } from './pages/DashboardPage';
import { ExpiryPage } from './pages/ExpiryPage';
import { InventoryPage } from './pages/InventoryPage';
import { MovementsPage } from './pages/MovementsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ProductsPage } from './pages/ProductsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SalesHistoryPage } from './pages/SalesHistoryPage';
import { SalesPage } from './pages/SalesPage';
import { SettingsPage } from './pages/SettingsPage';
import { WastagePage } from './pages/WastagePage';
import type { Product, RouteKey } from './types/finsmart';

function FinSmartWorkspace() {
  const { user, authReady } = useAuth();
  const [activeRoute, setActiveRoute] = useState<RouteKey>('dashboard');
  const [globalSearch, setGlobalSearch] = useState('');
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [preselectedProductId, setPreselectedProductId] = useState<string | null>(null);
  const [preselectedWastageBatchId, setPreselectedWastageBatchId] = useState<string | null>(null);

  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--fs-bg-app)] text-[var(--fs-text-primary)] gap-4">
        <BrandLogo size="lg" />
        <p className="text-xs text-[var(--fs-text-secondary)]">Initializing workspace...</p>
      </div>
    );
  }

  if (!user || !user.emailVerified) {
    return <AuthScreen />;
  }

  const openAddProduct = () => {
    setEditingProduct(null);
    setProductModalOpen(true);
  };

  const openEditProduct = (product: Product) => {
    setEditingProduct(product);
    setProductModalOpen(true);
  };

  const handleNavigateToBatches = (productId: string) => {
    setPreselectedProductId(productId);
    setActiveRoute('batches');
  };

  const handleDisposeBatch = (batchId: string) => {
    setPreselectedWastageBatchId(batchId);
    setActiveRoute('wastage');
  };

  const renderPage = () => {
    switch (activeRoute) {
      case 'dashboard':
        return (
          <DashboardPage
            onNavigate={setActiveRoute}
            onOpenAddProduct={openAddProduct}
          />
        );
      case 'inventory':
        return (
          <InventoryPage
            globalSearch={globalSearch}
            onOpenAddProduct={openAddProduct}
            onOpenEditProduct={openEditProduct}
            onNavigateToBatches={handleNavigateToBatches}
            onNavigate={setActiveRoute}
          />
        );
      case 'products':
        return (
          <ProductsPage
            onOpenAddProduct={openAddProduct}
            onOpenEditProduct={openEditProduct}
            onNavigateToBatches={handleNavigateToBatches}
          />
        );
      case 'batches':
        return (
          <BatchesPage
            preselectedProductId={preselectedProductId}
            onClearPreselect={() => setPreselectedProductId(null)}
          />
        );
      case 'movements':
        return <MovementsPage />;
      case 'sales':
        return <SalesPage onNavigate={setActiveRoute} />;
      case 'sales-history':
        return <SalesHistoryPage onNavigate={setActiveRoute} />;
      case 'wastage':
        return <WastagePage preselectedBatchId={preselectedWastageBatchId} />;
      case 'expiry':
        return <ExpiryPage onDisposeBatch={handleDisposeBatch} />;
      case 'notifications':
        return <NotificationsPage onNavigate={setActiveRoute} />;
      case 'reports':
        return <ReportsPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return (
          <DashboardPage
            onNavigate={setActiveRoute}
            onOpenAddProduct={openAddProduct}
          />
        );
    }
  };

  return (
    <InventoryProvider>
      <AppShell
        activeRoute={activeRoute}
        onNavigate={(route) => {
          if (route !== 'batches') setPreselectedProductId(null);
          if (route !== 'wastage') setPreselectedWastageBatchId(null);
          setActiveRoute(route);
        }}
        globalSearch={globalSearch}
        onGlobalSearchChange={(val) => {
          setGlobalSearch(val);
        }}
      >
        {renderPage()}
      </AppShell>

      <ProductFormModal
        open={productModalOpen}
        editingProduct={editingProduct}
        onClose={() => {
          setProductModalOpen(false);
          setEditingProduct(null);
        }}
      />
    </InventoryProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <FinSmartWorkspace />
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
