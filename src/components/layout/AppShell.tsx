import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  Boxes,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClockAlert,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Search,
  Settings,
  ShoppingCart,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useInventory } from '../../context/InventoryContext';
import type { RouteKey } from '../../types/finsmart';
import { BrandLogo } from '../BrandLogo';
import { ThemeSwitcher } from '../ThemeSwitcher';

export interface NavItem {
  key: RouteKey;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  group: 'core' | 'operations' | 'insights';
}

export const NAV_ITEMS: NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard, group: 'core' },
  { key: 'inventory', label: 'Inventory', Icon: Boxes, group: 'core' },
  { key: 'products', label: 'Products', Icon: Package, group: 'core' },
  { key: 'batches', label: 'Batches', Icon: FileSpreadsheet, group: 'core' },
  { key: 'movements', label: 'Stock Movements', Icon: ArrowLeftRight, group: 'operations' },
  { key: 'sales', label: 'Sales', Icon: ShoppingCart, group: 'operations' },
  { key: 'sales-history', label: 'Sales History', Icon: History, group: 'operations' },
  { key: 'wastage', label: 'Wastage', Icon: Trash2, group: 'operations' },
  { key: 'expiry', label: 'Expiry Tracking', Icon: ClockAlert, group: 'insights' },
  { key: 'notifications', label: 'Notifications', Icon: Bell, group: 'insights' },
  { key: 'reports', label: 'Reports', Icon: BarChart3, group: 'insights' },
  { key: 'settings', label: 'Settings', Icon: Settings, group: 'insights' },
];

interface AppShellProps {
  activeRoute: RouteKey;
  onNavigate: (route: RouteKey) => void;
  globalSearch: string;
  onGlobalSearchChange: (val: string) => void;
  children: React.ReactNode;
}

export function AppShell({
  activeRoute,
  onNavigate,
  globalSearch,
  onGlobalSearchChange,
  children,
}: AppShellProps) {
  const { user, profile, logout } = useAuth();
  const { unreadNotificationsCount, metrics } = useInventory();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const mobileDrawerRef = useRef<HTMLDivElement>(null);
  const mobileCloseBtnRef = useRef<HTMLButtonElement>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);

  const activeItem = NAV_ITEMS.find((i) => i.key === activeRoute) ?? NAV_ITEMS[0];
  const alertBadgeCount = unreadNotificationsCount + metrics.expiredBatchesCount;

  useEffect(() => {
    if (!mobileOpen) return;
    mobileCloseBtnRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mobileOpen]);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAccountMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [accountMenuOpen]);

  const handleNavClick = (key: RouteKey) => {
    onNavigate(key);
    setMobileOpen(false);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && activeRoute !== 'inventory' && globalSearch.trim()) {
      onNavigate('inventory');
    }
  };

  const renderSidebarContent = (isMobile: boolean) => {
    const isCollapsed = !isMobile && collapsed;
    return (
      <div className="flex h-full flex-col bg-[var(--fs-bg-sidebar)] border-r border-[var(--fs-border)] fs-transition">
        {/* Brand Row */}
        <div
          className={`flex h-14 items-center border-b border-[var(--fs-border)] px-3.5 ${
            isCollapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            className="flex items-center rounded-md focus-visible:outline-none"
            aria-label="FinSmart Dashboard"
          >
            <BrandLogo collapsed={isCollapsed} size="sm" />
          </button>

          {!isMobile && !isCollapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="rounded-md p-1.5 text-[var(--fs-text-muted)] hover:bg-[var(--fs-bg-elevated)] hover:text-[var(--fs-text-primary)] transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}

          {isMobile && (
            <button
              ref={mobileCloseBtnRef}
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="rounded-md p-1.5 text-[var(--fs-text-muted)] hover:bg-[var(--fs-bg-elevated)] hover:text-[var(--fs-text-primary)]"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {!isMobile && isCollapsed && (
          <div className="flex justify-center border-b border-[var(--fs-border)] py-2">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="rounded-md p-1.5 text-[var(--fs-text-muted)] hover:bg-[var(--fs-bg-elevated)] hover:text-[var(--fs-text-primary)] transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map(({ key, label, Icon }) => {
            const active = activeRoute === key;
            const showCount = key === 'notifications' && alertBadgeCount > 0;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleNavClick(key)}
                title={isCollapsed ? label : undefined}
                aria-current={active ? 'page' : undefined}
                className={`group relative flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  isCollapsed ? 'justify-center' : 'justify-between'
                } ${
                  active
                    ? 'bg-[var(--fs-accent-soft)] text-[var(--fs-accent)]'
                    : 'text-[var(--fs-text-secondary)] hover:bg-[var(--fs-bg-elevated)] hover:text-[var(--fs-text-primary)]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active
                        ? 'text-[var(--fs-accent)]'
                        : 'text-[var(--fs-text-muted)] group-hover:text-[var(--fs-text-primary)]'
                    }`}
                  />
                  {!isCollapsed && <span className="truncate">{label}</span>}
                </span>

                {!isCollapsed && showCount && (
                  <span className="font-mono tabular-nums rounded px-1.5 py-0.5 text-[11px] font-semibold bg-[var(--fs-danger-soft)] text-[var(--fs-danger)]">
                    {alertBadgeCount}
                  </span>
                )}

                {isCollapsed && (
                  <span className="pointer-events-none absolute left-full ml-2 hidden rounded-md border border-[var(--fs-border)] bg-[var(--fs-bg-card)] px-2.5 py-1 text-xs font-medium text-[var(--fs-text-primary)] shadow-md group-hover:block z-50 whitespace-nowrap">
                    {label}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Shop Footer Card inside Sidebar */}
        {!isCollapsed && (
          <div className="border-t border-[var(--fs-border)] p-3">
            <div className="rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-card)] px-3 py-2.5">
              <p className="text-[11px] text-[var(--fs-text-muted)]">Active Workspace</p>
              <p className="mt-0.5 truncate text-xs font-semibold text-[var(--fs-text-primary)]">
                {profile?.shopName || 'FinSmart Market'}
              </p>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-[var(--fs-bg-app)] text-[var(--fs-text-primary)] fs-transition">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ${
          collapsed ? 'w-[68px]' : 'w-[240px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderSidebarContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label="Navigation drawer">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <div ref={mobileDrawerRef} className="relative z-10 w-[264px] max-w-[82vw] h-full">
            {renderSidebarContent(true)}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact Top Navigation */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[var(--fs-border)] bg-[var(--fs-bg-sidebar)]/95 px-4 sm:px-6 backdrop-blur-sm fs-transition">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-elevated)] p-2 text-[var(--fs-text-primary)]"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-[var(--fs-text-muted)]">FinSmart</span>
              <span className="hidden sm:inline text-[var(--fs-text-muted)]">/</span>
              <h1 className="font-display font-semibold text-[var(--fs-text-primary)] truncate">
                {activeItem.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Global Search */}
            <div className="relative hidden md:block w-56 lg:w-64">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--fs-text-muted)]" />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => onGlobalSearchChange(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search SKU or product..."
                aria-label="Global inventory search"
                className="w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] py-1.5 pl-8 pr-3 text-xs text-[var(--fs-text-primary)] placeholder:text-[var(--fs-text-muted)] focus:border-[var(--fs-accent)] focus:outline-none"
              />
            </div>

            {/* Notification Bell */}
            <button
              type="button"
              onClick={() => onNavigate('notifications')}
              aria-label={`Notifications (${alertBadgeCount} active)`}
              className="relative rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-elevated)] p-2 text-[var(--fs-text-secondary)] hover:text-[var(--fs-text-primary)] hover:border-[var(--fs-border-strong)] transition-colors"
            >
              <Bell className="h-4 w-4" />
              {alertBadgeCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded bg-[var(--fs-danger)] px-1 font-mono text-[10px] font-semibold text-white">
                  {alertBadgeCount > 9 ? '9+' : alertBadgeCount}
                </span>
              )}
            </button>

            {/* Theme Switcher */}
            <ThemeSwitcher compact />

            {/* Profile & Account Menu */}
            <div ref={accountMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setAccountMenuOpen((prev) => !prev)}
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
                className="flex items-center gap-2 rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--fs-text-primary)] hover:border-[var(--fs-border-strong)] transition-colors"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded bg-[var(--fs-accent-soft)] text-[var(--fs-accent)]">
                  <UserIcon className="h-3.5 w-3.5" />
                </span>
                <span className="hidden sm:inline max-w-[110px] truncate">
                  {profile?.displayName || user?.displayName || 'Manager'}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[var(--fs-text-muted)]" />
              </button>

              {accountMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-1.5 shadow-xl z-50"
                >
                  <div className="border-b border-[var(--fs-border)] px-3 py-2">
                    <p className="truncate text-xs font-semibold text-[var(--fs-text-primary)]">
                      {profile?.displayName || 'Store Manager'}
                    </p>
                    <p className="truncate text-[11px] text-[var(--fs-text-muted)]">
                      {profile?.email || user?.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      onNavigate('settings');
                    }}
                    className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[var(--fs-text-secondary)] hover:bg-[var(--fs-bg-elevated)] hover:text-[var(--fs-text-primary)]"
                  >
                    <Settings className="h-3.5 w-3.5" />
                    <span>Workspace Settings</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      void logout();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[var(--fs-danger)] hover:bg-[var(--fs-danger-soft)]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
