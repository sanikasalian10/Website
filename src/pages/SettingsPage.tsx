import React, { useEffect, useState } from 'react';
import { LogOut, Palette, Save, Store } from 'lucide-react';
import { ThemeSwitcher } from '../components/ThemeSwitcher';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { CURRENCIES, FIELD_LIMITS, type CurrencyCode } from '../types/finsmart';

export function SettingsPage() {
  const { profile, user, updateShopProfile, logout } = useAuth();
  const { preference, resolvedTheme } = useTheme();
  const { showToast } = useToast();

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [shopName, setShopName] = useState(profile?.shopName || '');
  const [currency, setCurrency] = useState<CurrencyCode>(profile?.currency || 'USD');
  const [lowStockDefault, setLowStockDefault] = useState(
    String(profile?.lowStockThresholdDefault ?? 12),
  );
  const [nearExpiryDays, setNearExpiryDays] = useState(String(profile?.nearExpiryDays ?? 7));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName);
    setShopName(profile.shopName);
    setCurrency(profile.currency);
    setLowStockDefault(String(profile.lowStockThresholdDefault));
    setNearExpiryDays(String(profile.nearExpiryDays));
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopName.trim() || !displayName.trim()) {
      showToast('Missing required fields', 'Shop name and manager name are required.', 'warning');
      return;
    }
    setSaving(true);
    try {
      await updateShopProfile({
        displayName,
        shopName,
        currency,
        lowStockThresholdDefault: Number(lowStockDefault),
        nearExpiryDays: Number(nearExpiryDays),
      });
      showToast('Settings saved', 'Shop preferences updated across your workspace.', 'success');
    } catch (err) {
      showToast('Save failed', err instanceof Error ? err.message : undefined, 'danger');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-[var(--fs-text-primary)]">
          Workspace Settings
        </h2>
        <p className="mt-0.5 text-xs text-[var(--fs-text-secondary)]">
          Configure appearance, shop identity, currency formatting, and expiry alert thresholds
        </p>
      </div>

      {/* Appearance & Theme Settings */}
      <section className="rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-6 shadow-[var(--fs-shadow-card)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--fs-accent-soft)] text-[var(--fs-accent)]">
              <Palette className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-sm font-semibold text-[var(--fs-text-primary)]">
                Interface Theme
              </h3>
              <p className="mt-0.5 text-xs text-[var(--fs-text-secondary)]">
                Choose Dark, Light, or System preference. Active mode:{' '}
                <span className="font-medium capitalize text-[var(--fs-accent)]">{resolvedTheme}</span>{' '}
                {preference === 'system' ? '(following OS)' : ''}
              </p>
            </div>
          </div>
          <ThemeSwitcher />
        </div>
      </section>

      {/* Shop & Threshold Configuration */}
      <form
        onSubmit={handleSave}
        className="rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-6 space-y-5 shadow-[var(--fs-shadow-card)]"
      >
        <div className="flex items-center gap-3 border-b border-[var(--fs-border)] pb-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--fs-bg-elevated)] text-[var(--fs-text-primary)] border border-[var(--fs-border)]">
            <Store className="h-4 w-4" />
          </div>
          <div>
            <h3 className="font-display text-sm font-semibold text-[var(--fs-text-primary)]">
              Store &amp; Alert Thresholds
            </h3>
            <p className="text-xs text-[var(--fs-text-secondary)]">
              Changes apply immediately to dashboard KPIs, charts, and expiry alerts
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-shop" className="block text-xs font-medium text-[var(--fs-text-secondary)]">
              Shop / Facility Name
            </label>
            <input
              id="set-shop"
              type="text"
              maxLength={FIELD_LIMITS.SHOP_NAME_MAX}
              required
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="set-manager" className="block text-xs font-medium text-[var(--fs-text-secondary)]">
              Manager Display Name
            </label>
            <input
              id="set-manager"
              type="text"
              maxLength={FIELD_LIMITS.SHOP_NAME_MAX}
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="set-currency" className="block text-xs font-medium text-[var(--fs-text-secondary)]">
              Reporting Currency
            </label>
            <select
              id="set-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="set-expiry-days" className="block text-xs font-medium text-[var(--fs-text-secondary)]">
              Near-Expiry Alert Window (Days)
            </label>
            <input
              id="set-expiry-days"
              type="number"
              min="1"
              max="365"
              required
              value={nearExpiryDays}
              onChange={(e) => setNearExpiryDays(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 font-mono text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="set-low-stock" className="block text-xs font-medium text-[var(--fs-text-secondary)]">
              Default Low-Stock Reorder Level (for new products)
            </label>
            <input
              id="set-low-stock"
              type="number"
              min="0"
              max="100000"
              required
              value={lowStockDefault}
              onChange={(e) => setLowStockDefault(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[var(--fs-border)] bg-[var(--fs-bg-input)] px-3 py-2 font-mono text-sm text-[var(--fs-text-primary)] focus:border-[var(--fs-accent)] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-end border-t border-[var(--fs-border)] pt-4">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--fs-accent)] px-4 py-2 text-sm font-medium text-[var(--fs-accent-text)] hover:bg-[var(--fs-accent-hover)] transition-colors disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </div>
      </form>

      {/* Account Session */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-[var(--fs-border)] bg-[var(--fs-bg-card)] p-6">
        <div>
          <h3 className="font-display text-sm font-semibold text-[var(--fs-text-primary)]">
            Authenticated Account
          </h3>
          <p className="mt-0.5 text-xs text-[var(--fs-text-secondary)]">
            Signed in as <span className="font-mono">{profile?.email || user?.email}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="inline-flex items-center gap-2 rounded-lg border border-[var(--fs-danger)]/30 bg-[var(--fs-danger-soft)] px-4 py-2 text-xs font-medium text-[var(--fs-danger)] hover:opacity-90 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </section>
    </div>
  );
}
