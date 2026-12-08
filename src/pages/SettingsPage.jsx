import React, { useEffect, useState } from 'react';
import { LogOut, Save, ShieldCheck, Sun, Moon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../utils/formatters';

export default function SettingsPage() {
  const { user, settings, updateUserSettings, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    business_name: '',
    business_address: '',
    currency_code: 'INR',
    currency_symbol: '₹',
    date_format: 'DD/MM/YYYY',
    default_interest_rate: '2.0',
    default_interest_type: 'MONTHLY',
    default_calculation_method: 'SIMPLE',
    default_collection_frequency: 'MONTHLY',
    theme: 'light',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings) {
      setForm({
        business_name: settings.business_name || '',
        business_address: settings.business_address || '',
        currency_code: settings.currency_code || 'INR',
        currency_symbol: settings.currency_symbol || '₹',
        date_format: settings.date_format || 'DD/MM/YYYY',
        default_interest_rate: String(Number(settings.default_interest_rate || 2)),
        default_interest_type: settings.default_interest_type || 'MONTHLY',
        default_calculation_method: settings.default_calculation_method || 'SIMPLE',
        default_collection_frequency: settings.default_collection_frequency || 'MONTHLY',
        theme: settings.theme || 'light',
      });
    }
  }, [settings]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateUserSettings({
        ...form,
        default_interest_rate: Number(form.default_interest_rate || 0).toString(),
      });
      showToast('Settings saved successfully');
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to save settings'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Manage your Google account profile, business defaults, currency, and display theme
        </p>
      </div>

      {/* Google Account & User Profile Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {user?.avatar_url ? (
            <img src={user.avatar_url} alt={user.full_name} className="w-14 h-14 rounded-2xl object-cover border" />
          ) : (
            <div className="w-14 h-14 rounded-2xl bg-emerald-600 text-white flex items-center justify-center text-xl font-bold">
              {user?.full_name?.[0]?.toUpperCase() || 'U'}
            </div>
          )}
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold">{user?.full_name}</h2>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                <ShieldCheck className="w-3.5 h-3.5" /> {user?.google_id ? 'Google Connected' : 'Local Account'}
              </span>
            </div>
            <p className="text-sm text-slate-500">{user?.email}</p>
            <p className="text-xs font-mono text-slate-400 mt-0.5">
              {user?.google_id ? `Google Account ID: ${user.google_id}` : `Account ID: ${user?.id}`}
            </p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950/40 text-sm font-semibold self-start sm:self-center"
        >
          <LogOut className="w-4 h-4" /> Logout
        </button>
      </div>

      {/* Business, Interest & Appearance Settings Form */}
      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-6"
      >
        <div className="space-y-4">
          <h3 className="text-base font-bold border-b border-slate-100 dark:border-slate-800 pb-2">
            Business Information
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Business Name *</label>
              <input
                type="text"
                required
                value={form.business_name}
                onChange={(e) => setForm({ ...form, business_name: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Business Address</label>
              <input
                type="text"
                value={form.business_address}
                onChange={(e) => setForm({ ...form, business_address: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Currency Code</label>
              <input
                type="text"
                value={form.currency_code}
                onChange={(e) => setForm({ ...form, currency_code: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Currency Symbol</label>
              <input
                type="text"
                value={form.currency_symbol}
                onChange={(e) => setForm({ ...form, currency_symbol: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Date Format</label>
              <select
                value={form.date_format}
                onChange={(e) => setForm({ ...form, date_format: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD</option>
              </select>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <h3 className="text-base font-bold border-b border-slate-100 dark:border-slate-800 pb-2">
            Default Interest & Collection Settings
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Default Interest Rate (%)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.default_interest_rate}
                onChange={(e) => setForm({ ...form, default_interest_rate: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Default Interest Type</label>
              <select
                value={form.default_interest_type}
                onChange={(e) => setForm({ ...form, default_interest_type: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                <option value="DAILY">Daily</option>
                <option value="WEEKLY">Weekly</option>
                <option value="MONTHLY">Monthly</option>
                <option value="YEARLY">Yearly</option>
                <option value="CUSTOM">Custom</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Calculation Method</label>
              <select
                value={form.default_calculation_method}
                onChange={(e) => setForm({ ...form, default_calculation_method: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                <option value="SIMPLE">Simple Interest</option>
                <option value="COMPOUND">Compound Interest</option>
                <option value="FLAT">Flat Interest</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Collection Frequency</label>
              <select
                value={form.default_collection_frequency}
                onChange={(e) => setForm({ ...form, default_collection_frequency: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                <option value="DAILY">Daily</option>
                <option value="WEEKLY">Weekly</option>
                <option value="MONTHLY">Monthly</option>
              </select>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="text-base font-bold border-b border-slate-100 dark:border-slate-800 pb-2">
            Theme Settings
          </h3>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setForm({ ...form, theme: 'light' })}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-semibold ${
                form.theme === 'light'
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <Sun className="w-4 h-4" /> Light Theme
            </button>
            <button
              type="button"
              onClick={() => setForm({ ...form, theme: 'dark' })}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-semibold ${
                form.theme === 'dark'
                  ? 'border-emerald-600 bg-emerald-950/60 text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <Moon className="w-4 h-4" /> Dark Theme
            </button>
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving Settings...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
