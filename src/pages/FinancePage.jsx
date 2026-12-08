import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search, SlidersHorizontal, History, Trash2, X, Wallet, CheckCircle2 } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import ConfirmDialog from '../components/ConfirmDialog';
import { EmptyState, LoadingSpinner, StatusBadge } from '../components/UIPrimitives';
import { formatDate, formatMoney, getErrorMessage } from '../utils/formatters';

const INTEREST_CATEGORIES = [
  {
    id: 'cat1',
    title: 'Weekly 4% Plan',
    subtitle: '4% / week • 10 weeks',
    patch: {
      principal_amount: '100000',
      interest_rate: '4.0',
      interest_type: 'WEEKLY',
      interest_calculation_method: 'SIMPLE',
      duration_value: '10',
      duration_unit: 'WEEKS',
      collection_frequency: 'WEEKLY',
      fixed_installment_amount: '',
    },
  },
  {
    id: 'cat2',
    title: 'Weekly 3% Plan',
    subtitle: '3% / week • 10 weeks',
    patch: {
      principal_amount: '50000',
      interest_rate: '3.0',
      interest_type: 'WEEKLY',
      interest_calculation_method: 'SIMPLE',
      duration_value: '10',
      duration_unit: 'WEEKS',
      collection_frequency: 'WEEKLY',
      fixed_installment_amount: '',
    },
  },
  {
    id: 'cat3',
    title: 'Fixed Weekly Installment',
    subtitle: 'Fixed ₹/week • 48 weeks',
    patch: {
      principal_amount: '50000',
      interest_rate: '0',
      interest_type: 'WEEKLY',
      interest_calculation_method: 'FIXED_INSTALLMENT',
      duration_value: '48',
      duration_unit: 'WEEKS',
      collection_frequency: 'WEEKLY',
      fixed_installment_amount: '1500',
    },
  },
  {
    id: 'custom',
    title: 'Monthly / Custom Rate',
    subtitle: 'Daily, Monthly, Yearly or Custom',
    patch: {
      interest_rate: '2.0',
      interest_type: 'MONTHLY',
      interest_calculation_method: 'SIMPLE',
      duration_value: '6',
      duration_unit: 'MONTHS',
      collection_frequency: 'MONTHLY',
      fixed_installment_amount: '',
    },
  },
];

export default function FinancePage() {
  const { settings } = useAuth();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const sym = settings.currency_symbol || '₹';

  const [records, setRecords] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedCategory, setSelectedCategory] = useState('custom');

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    customer_id: searchParams.get('customerId') || '',
    principal_amount: '10000',
    interest_rate: settings.default_interest_rate || '2.0',
    interest_type: settings.default_interest_type || 'MONTHLY',
    interest_calculation_method: settings.default_calculation_method || 'SIMPLE',
    custom_period_days: '15',
    fixed_installment_amount: '1500',
    start_date: new Date().toISOString().split('T')[0],
    duration_value: '6',
    duration_unit: 'MONTHS',
    collection_frequency: settings.default_collection_frequency || 'MONTHLY',
    notes: '',
  });
  const [preview, setPreview] = useState(null);
  const [previewError, setPreviewError] = useState('');
  const [saving, setSaving] = useState(false);

  const [detailModal, setDetailModal] = useState(null);
  const [interestModal, setInterestModal] = useState(null);
  const [intForm, setIntForm] = useState({
    interest_rate: '',
    interest_type: 'MONTHLY',
    interest_calculation_method: 'SIMPLE',
    custom_period_days: '15',
    effective_date: new Date().toISOString().split('T')[0],
    reason: '',
  });

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [finRes, custRes] = await Promise.all([
        api.get('/finance', {
          params: {
            search: search || undefined,
            status_filter: statusFilter === 'ALL' ? undefined : statusFilter,
          },
        }),
        api.get('/customers'),
      ]);
      setRecords(finRes.data);
      setCustomers(custRes.data);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load finance records'), 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, showToast]);

  useEffect(() => {
    const t = setTimeout(loadData, 200);
    return () => clearTimeout(t);
  }, [loadData]);

  useEffect(() => {
    const cid = searchParams.get('customerId');
    if (cid) {
      setForm((prev) => ({ ...prev, customer_id: cid }));
      setCreateOpen(true);
    }
  }, [searchParams]);

  const applyCategory = (cat) => {
    setSelectedCategory(cat.id);
    setForm((prev) => ({
      ...prev,
      ...cat.patch,
    }));
  };

  const refreshPreview = useCallback(async (currForm) => {
    if (!currForm.customer_id || !currForm.principal_amount || Number(currForm.principal_amount) <= 0 || !currForm.duration_value) {
      setPreview(null);
      setPreviewError('');
      return;
    }
    try {
      const res = await api.post('/finance/preview', {
        ...currForm,
        principal_amount: Number(currForm.principal_amount).toFixed(2),
        interest_rate: Number(currForm.interest_rate || 0).toString(),
        duration_value: Number(currForm.duration_value),
        custom_period_days: currForm.interest_type === 'CUSTOM' ? Number(currForm.custom_period_days || 15) : null,
        fixed_installment_amount:
          currForm.interest_calculation_method === 'FIXED_INSTALLMENT'
            ? Number(currForm.fixed_installment_amount || 0).toFixed(2)
            : null,
      });
      setPreview(res.data);
      setPreviewError('');
    } catch (err) {
      setPreview(null);
      setPreviewError(getErrorMessage(err, ''));
    }
  }, []);

  useEffect(() => {
    if (createOpen) {
      const t = setTimeout(() => refreshPreview(form), 250);
      return () => clearTimeout(t);
    }
  }, [createOpen, form, refreshPreview]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.customer_id) {
      showToast('Please select a customer', 'error');
      return;
    }
    setSaving(true);
    try {
      await api.post('/finance', {
        ...form,
        principal_amount: Number(form.principal_amount).toFixed(2),
        interest_rate: Number(form.interest_rate || 0).toString(),
        duration_value: Number(form.duration_value),
        custom_period_days: form.interest_type === 'CUSTOM' ? Number(form.custom_period_days || 15) : null,
        fixed_installment_amount:
          form.interest_calculation_method === 'FIXED_INSTALLMENT'
            ? Number(form.fixed_installment_amount || 0).toFixed(2)
            : null,
        notes: form.notes.trim() || null,
      });
      showToast('Finance record & collection schedule created!');
      setCreateOpen(false);
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to create finance record'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const openDetailModal = async (financeId) => {
    try {
      const res = await api.get(`/finance/${financeId}`);
      setDetailModal(res.data);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load agreement history'), 'error');
    }
  };

  const openEditInterest = (rec) => {
    setInterestModal(rec);
    setIntForm({
      interest_rate: String(Number(rec.interest_rate)),
      interest_type: rec.interest_type,
      interest_calculation_method: rec.interest_calculation_method === 'FIXED_INSTALLMENT' ? 'SIMPLE' : rec.interest_calculation_method,
      custom_period_days: String(rec.custom_period_days || 15),
      effective_date: new Date().toISOString().split('T')[0],
      reason: '',
    });
  };

  const handleUpdateInterest = async (e) => {
    e.preventDefault();
    if (!interestModal) return;
    setSaving(true);
    try {
      await api.put(`/finance/${interestModal.id}/interest`, {
        interest_rate: Number(intForm.interest_rate).toString(),
        interest_type: intForm.interest_type,
        interest_calculation_method: intForm.interest_calculation_method,
        custom_period_days: intForm.interest_type === 'CUSTOM' ? Number(intForm.custom_period_days || 15) : null,
        effective_date: intForm.effective_date,
        reason: intForm.reason,
      });
      showToast('Interest settings updated forward; historical transactions preserved.');
      setInterestModal(null);
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to update interest settings'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/finance/${deleteTarget.id}`);
      showToast('Finance record deleted');
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      showToast(getErrorMessage(err, 'Cannot delete finance record'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Finance / Loans</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Create multiple finance agreements with category presets and immutable change logs
          </p>
        </div>
        <button
          onClick={() => {
            setForm((prev) => ({
              ...prev,
              customer_id: prev.customer_id || customers[0]?.id || '',
            }));
            setCreateOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm"
        >
          <Plus className="w-4 h-4" /> New Finance Record
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Finance ID, customer name, or mobile..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="OVERDUE">Overdue</option>
          <option value="CLOSED">Closed</option>
        </select>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading finance agreements..." />
      ) : records.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="No finance records found"
          subtitle="Create a loan or finance agreement for a customer to generate automated schedules."
        />
      ) : (
        <>
          {/* Mobile Loan Cards */}
          <div className="space-y-3 md:hidden">
            {records.map((r) => (
              <div
                key={r.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono text-xs font-bold text-emerald-600">{r.finance_code}</span>
                    <Link to={`/customers/${r.customer_id}`} className="block font-bold text-base truncate">
                      {r.customer_name}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {r.interest_calculation_method === 'FIXED_INSTALLMENT'
                        ? `Fixed ${formatMoney(r.fixed_installment_amount, sym)} / ${r.collection_frequency.toLowerCase()}`
                        : `${Number(r.interest_rate)}% ${r.interest_type} (${r.interest_calculation_method})`}
                    </p>
                  </div>
                  <StatusBadge status={r.status} />
                </div>

                <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs">
                  <div>
                    <span className="text-slate-500">Principal</span>
                    <p className="font-bold">{formatMoney(r.principal_amount, sym)}</p>
                  </div>
                  <div>
                    <span className="text-slate-500">Paid</span>
                    <p className="font-bold text-emerald-600">{formatMoney(r.total_amount_paid, sym)}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-500">Balance</span>
                    <p className="font-bold text-rose-600 dark:text-rose-400">{formatMoney(r.outstanding_balance, sym)}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Due: {formatDate(r.due_date, settings.date_format)}</span>
                  <span>Next: {formatDate(r.next_collection_date, settings.date_format)}</span>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <Link
                    to={`/collections?customerId=${r.customer_id}&financeId=${r.id}`}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Collect
                  </Link>
                  <button
                    onClick={() => openDetailModal(r.id)}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700"
                    aria-label="Agreement history"
                  >
                    <History className="w-4 h-4" />
                  </button>
                  {r.status !== 'CLOSED' && (
                    <button
                      onClick={() => openEditInterest(r)}
                      className="p-2.5 rounded-xl border border-amber-200 dark:border-amber-800 text-amber-600"
                      aria-label="Edit interest"
                    >
                      <SlidersHorizontal className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    onClick={() => setDeleteTarget(r)}
                    className="p-2.5 rounded-xl border border-red-200 dark:border-red-900 text-red-600"
                    aria-label="Delete finance record"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop / Tablet Table */}
          <div className="hidden md:block bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-left text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Finance ID</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Interest Terms</th>
                    <th className="px-4 py-3 text-right">Principal</th>
                    <th className="px-4 py-3 text-right">Interest</th>
                    <th className="px-4 py-3 text-right">Paid</th>
                    <th className="px-4 py-3 text-right">Outstanding</th>
                    <th className="px-4 py-3 text-center">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {records.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-emerald-600">
                        {r.finance_code}
                        <p className="text-[11px] font-sans text-slate-400">
                          Due {formatDate(r.due_date, settings.date_format)}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <Link to={`/customers/${r.customer_id}`} className="font-semibold hover:text-emerald-600">
                          {r.customer_name}
                        </Link>
                        <p className="text-xs text-slate-400">{r.customer_code}</p>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {r.interest_calculation_method === 'FIXED_INSTALLMENT' ? (
                          <span className="font-semibold">Fixed {formatMoney(r.fixed_installment_amount, sym)}</span>
                        ) : (
                          <>
                            <span className="font-semibold">{Number(r.interest_rate)}%</span> {r.interest_type}
                          </>
                        )}
                        <p className="text-slate-400">
                          {r.interest_calculation_method} • {r.collection_frequency}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right font-medium">{formatMoney(r.principal_amount, sym)}</td>
                      <td className="px-4 py-3 text-right font-medium">{formatMoney(r.total_interest, sym)}</td>
                      <td className="px-4 py-3 text-right text-emerald-600 font-medium">{formatMoney(r.total_amount_paid, sym)}</td>
                      <td className="px-4 py-3 text-right font-bold text-rose-600 dark:text-rose-400">
                        {formatMoney(r.outstanding_balance, sym)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            to={`/collections?customerId=${r.customer_id}&financeId=${r.id}`}
                            className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50"
                            title="Attendance Collection"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </Link>
                          <button
                            onClick={() => openDetailModal(r.id)}
                            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Original Agreement & History"
                          >
                            <History className="w-4 h-4" />
                          </button>
                          {r.status !== 'CLOSED' && (
                            <button
                              onClick={() => openEditInterest(r)}
                              className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/50"
                              title="Edit Interest Settings"
                            >
                              <SlidersHorizontal className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => setDeleteTarget(r)}
                            className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Create Finance Record Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-3 sm:p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full p-5 sm:p-6 shadow-xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-lg font-bold">Create Finance / Loan Record</h3>
              <button onClick={() => setCreateOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              {/* Interest Category Selection Cards */}
              <div>
                <label className="block text-xs font-semibold mb-2">Interest Category Selection</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {INTEREST_CATEGORIES.map((cat) => {
                    const active = selectedCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => applyCategory(cat)}
                        className={`text-left p-3 rounded-xl border transition-all ${
                          active
                            ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40 ring-1 ring-emerald-500'
                            : 'border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                        }`}
                      >
                        <p className="text-xs font-bold">{cat.title}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{cat.subtitle}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Customer *</label>
                  <select
                    required
                    value={form.customer_id}
                    onChange={(e) => setForm({ ...form, customer_id: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    <option value="">Select Customer</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.full_name} ({c.customer_code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Principal Amount ({sym}) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={form.principal_amount}
                    onChange={(e) => setForm({ ...form, principal_amount: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Calculation Method *</label>
                  <select
                    value={form.interest_calculation_method}
                    onChange={(e) => setForm({ ...form, interest_calculation_method: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    <option value="SIMPLE">Simple Interest</option>
                    <option value="COMPOUND">Compound Interest</option>
                    <option value="FLAT">Flat Interest</option>
                    <option value="FIXED_INSTALLMENT">Fixed Periodic Payment</option>
                  </select>
                </div>

                {form.interest_calculation_method === 'FIXED_INSTALLMENT' ? (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold mb-1">
                      Installment Payment per Period ({sym}) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      required
                      value={form.fixed_installment_amount}
                      onChange={(e) => setForm({ ...form, fixed_installment_amount: e.target.value })}
                      placeholder="e.g. 1500"
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-semibold"
                    />
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Interest Rate (%) *</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        value={form.interest_rate}
                        onChange={(e) => setForm({ ...form, interest_rate: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Interest Option *</label>
                      <select
                        value={form.interest_type}
                        onChange={(e) => setForm({ ...form, interest_type: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                      >
                        <option value="DAILY">Daily Interest</option>
                        <option value="WEEKLY">Weekly Interest</option>
                        <option value="MONTHLY">Monthly Interest</option>
                        <option value="YEARLY">Yearly Interest</option>
                        <option value="CUSTOM">Custom Interest</option>
                      </select>
                    </div>
                  </>
                )}
              </div>

              {form.interest_type === 'CUSTOM' && form.interest_calculation_method !== 'FIXED_INSTALLMENT' && (
                <div>
                  <label className="block text-xs font-semibold mb-1">Custom Interest Period (Days per cycle) *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={form.custom_period_days}
                    onChange={(e) => setForm({ ...form, custom_period_days: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Start Date *</label>
                  <input
                    type="date"
                    required
                    value={form.start_date}
                    onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Duration *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={form.duration_value}
                    onChange={(e) => setForm({ ...form, duration_value: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Unit *</label>
                  <select
                    value={form.duration_unit}
                    onChange={(e) => setForm({ ...form, duration_unit: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    <option value="DAYS">Days</option>
                    <option value="WEEKS">Weeks</option>
                    <option value="MONTHS">Months</option>
                    <option value="YEARS">Years</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Collection Freq *</label>
                  <select
                    value={form.collection_frequency}
                    onChange={(e) => setForm({ ...form, collection_frequency: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    <option value="DAILY">Daily</option>
                    <option value="WEEKLY">Weekly</option>
                    <option value="MONTHLY">Monthly</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Notes (Optional)</label>
                <input
                  type="text"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>

              {previewError && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
                  {previewError}
                </div>
              )}

              {preview && (
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500">Total Interest</span>
                    <p className="font-bold text-sm">{formatMoney(preview.total_interest, sym)}</p>
                  </div>
                  <div>
                    <span className="text-slate-500">Total Payable</span>
                    <p className="font-bold text-sm text-emerald-700 dark:text-emerald-300">
                      {formatMoney(preview.total_amount_with_interest, sym)}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Schedule</span>
                    <p className="font-bold text-sm">
                      {preview.installments_count} × {formatMoney(preview.installment_amount, sym)}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Due Date</span>
                    <p className="font-bold text-sm">{formatDate(preview.due_date, settings.date_format)}</p>
                  </div>
                </div>
              )}

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || Boolean(previewError)}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-50"
                >
                  {saving ? 'Creating...' : 'Create Finance Agreement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Interest Modal */}
      {interestModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-lg font-bold">Edit Interest Settings ({interestModal.finance_code})</h3>
                <p className="text-xs text-slate-500">
                  Original agreement & past transactions remain preserved in audit history.
                </p>
              </div>
              <button onClick={() => setInterestModal(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleUpdateInterest} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">New Rate (%) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={intForm.interest_rate}
                    onChange={(e) => setIntForm({ ...intForm, interest_rate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Effective Date *</label>
                  <input
                    type="date"
                    required
                    value={intForm.effective_date}
                    onChange={(e) => setIntForm({ ...intForm, effective_date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Interest Type *</label>
                  <select
                    value={intForm.interest_type}
                    onChange={(e) => setIntForm({ ...intForm, interest_type: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    <option value="DAILY">Daily</option>
                    <option value="WEEKLY">Weekly</option>
                    <option value="MONTHLY">Monthly</option>
                    <option value="YEARLY">Yearly</option>
                    <option value="CUSTOM">Custom</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Calculation Method *</label>
                  <select
                    value={intForm.interest_calculation_method}
                    onChange={(e) => setIntForm({ ...intForm, interest_calculation_method: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    <option value="SIMPLE">Simple</option>
                    <option value="COMPOUND">Compound</option>
                    <option value="FLAT">Flat</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Reason for Change (Required for Audit Log) *</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={intForm.reason}
                  onChange={(e) => setIntForm({ ...intForm, reason: e.target.value })}
                  placeholder="e.g. Revised rate agreed with borrower"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setInterestModal(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold"
                >
                  {saving ? 'Updating...' : 'Update Interest Forward'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Agreement Snapshot & Interest History Modal */}
      {detailModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full p-6 shadow-xl max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-lg font-bold">Agreement & Interest Audit ({detailModal.finance_code})</h3>
                <p className="text-xs text-slate-500">{detailModal.customer_name}</p>
              </div>
              <button onClick={() => setDetailModal(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-2 text-xs">
              <p className="font-bold uppercase tracking-wide text-slate-500">Original Agreement Snapshot (Immutable)</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <span className="text-slate-500">Original Principal</span>
                  <p className="font-bold text-sm">{formatMoney(detailModal.original_principal_amount, sym)}</p>
                </div>
                <div>
                  <span className="text-slate-500">Original Terms</span>
                  <p className="font-bold text-sm">
                    {Number(detailModal.original_interest_rate)}% {detailModal.original_interest_type} ({detailModal.original_calculation_method})
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Original Total Payable</span>
                  <p className="font-bold text-sm">{formatMoney(detailModal.original_total_payable, sym)}</p>
                </div>
              </div>
            </div>

            <div>
              <h4 className="font-bold text-sm mb-2">Interest Change History ({detailModal.interest_history?.length || 0})</h4>
              {detailModal.interest_history?.length ? (
                <div className="space-y-2">
                  {detailModal.interest_history.map((h) => (
                    <div key={h.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs space-y-1">
                      <div className="flex flex-wrap justify-between gap-1 font-semibold">
                        <span>
                          {Number(h.previous_rate)}% ({h.previous_interest_type}) → {Number(h.new_rate)}% ({h.new_interest_type})
                        </span>
                        <span className="text-slate-400">Effective {formatDate(h.effective_date, settings.date_format)}</span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-300">Reason: {h.reason}</p>
                      <p className="text-slate-400">
                        Outstanding: {formatMoney(h.previous_outstanding_balance, sym)} → {formatMoney(h.new_outstanding_balance, sym)}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">No interest rate changes recorded.</p>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Finance Record"
        message={`Delete ${deleteTarget?.finance_code}? Finance records with existing payments cannot be deleted.`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
