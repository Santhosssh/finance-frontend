import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight, Pencil, RotateCcw, CalendarCheck2, X } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import PaymentActionModal from '../components/PaymentActionModal';
import { EmptyState, LoadingSpinner, StatusBadge } from '../components/UIPrimitives';
import { formatDate, formatMoney, getErrorMessage } from '../utils/formatters';

function shiftDate(dateStr, days) {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

export default function CollectionsPage() {
  const { settings } = useAuth();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const sym = settings.currency_symbol || '₹';

  const initialTab = searchParams.get('tab') || 'attendance';
  const [activeTab, setActiveTab] = useState(initialTab);

  // Filters
  const [customers, setCustomers] = useState([]);
  const [finances, setFinances] = useState([]);
  const [customerId, setCustomerId] = useState(searchParams.get('customerId') || '');
  const [financeId, setFinanceId] = useState(searchParams.get('financeId') || '');
  const [viewMode, setViewMode] = useState('month'); // week, month, custom, all
  const [refDate, setRefDate] = useState(new Date().toISOString().split('T')[0]);
  const [customStart, setCustomStart] = useState(new Date().toISOString().split('T')[0]);
  const [customEnd, setCustomEnd] = useState(new Date().toISOString().split('T')[0]);

  const [monthlyYear, setMonthlyYear] = useState(new Date().getFullYear());
  const [monthlyMonth, setMonthlyMonth] = useState(new Date().getMonth() + 1);

  const [registerData, setRegisterData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [collectTarget, setCollectTarget] = useState(null);
  const [editPayTarget, setEditPayTarget] = useState(null);
  const [editPayForm, setEditPayForm] = useState({
    amount: '',
    payment_date: '',
    payment_method: 'CASH',
    reference_number: '',
    reason: '',
  });
  const [reverseTarget, setReverseTarget] = useState(null);
  const [reverseReason, setReverseReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    Promise.all([api.get('/customers'), api.get('/finance')])
      .then(([cRes, fRes]) => {
        setCustomers(cRes.data);
        setFinances(fRes.data);
      })
      .catch(() => {});
  }, []);

  const loadRegister = useCallback(async () => {
    setLoading(true);
    try {
      let res;
      if (activeTab === 'weekly') {
        res = await api.get('/collections/weekly', {
          params: {
            week_date: refDate,
            customer_id: customerId || undefined,
          },
        });
      } else if (activeTab === 'monthly') {
        res = await api.get('/collections/monthly', {
          params: {
            year: monthlyYear,
            month: monthlyMonth,
            customer_id: customerId || undefined,
          },
        });
      } else {
        res = await api.get('/collections/attendance', {
          params: {
            customer_id: customerId || undefined,
            finance_record_id: financeId || undefined,
            view: viewMode,
            reference_date: refDate,
            start_date: viewMode === 'custom' ? customStart : undefined,
            end_date: viewMode === 'custom' ? customEnd : undefined,
          },
        });
      }
      setRegisterData(res.data);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load collection schedule'), 'error');
    } finally {
      setLoading(false);
    }
  }, [activeTab, customerId, financeId, viewMode, refDate, customStart, customEnd, monthlyYear, monthlyMonth, showToast]);

  useEffect(() => {
    loadRegister();
  }, [loadRegister]);

  const filteredFinances = customerId ? finances.filter((f) => f.customer_id === customerId) : finances;

  const openEditPayment = async (paymentId) => {
    try {
      const res = await api.get('/collections/payments', { params: {} });
      const found = res.data.find((p) => p.id === paymentId);
      if (!found) {
        showToast('Payment details not found', 'error');
        return;
      }
      setEditPayTarget(found);
      setEditPayForm({
        amount: String(Number(found.amount)),
        payment_date: found.payment_date,
        payment_method: found.payment_method,
        reference_number: found.reference_number || '',
        reason: '',
      });
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load payment'), 'error');
    }
  };

  const handleEditPaymentSubmit = async (e) => {
    e.preventDefault();
    if (!editPayTarget) return;
    setSubmitting(true);
    try {
      await api.put(`/collections/payments/${editPayTarget.id}`, {
        amount: Number(editPayForm.amount).toFixed(2),
        payment_date: editPayForm.payment_date,
        payment_method: editPayForm.payment_method,
        reference_number: editPayForm.reference_number || null,
        reason: editPayForm.reason,
      });
      showToast('Payment entry updated with audit log');
      setEditPayTarget(null);
      loadRegister();
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to update payment'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReverseSubmit = async (e) => {
    e.preventDefault();
    if (!reverseTarget) return;
    setSubmitting(true);
    try {
      await api.post(`/collections/payments/${reverseTarget.latest_payment_id}/reverse`, {
        reason: reverseReason,
      });
      showToast('Payment reversed and loan balance restored');
      setReverseTarget(null);
      setReverseReason('');
      loadRegister();
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to reverse payment'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const navigateMonth = (delta) => {
    const d = new Date(monthlyYear, monthlyMonth - 1 + delta, 1);
    setMonthlyYear(d.getFullYear());
    setMonthlyMonth(d.getMonth() + 1);
  };

  const items = registerData?.items || [];
  const summary = registerData?.summary || { total_expected: '0.00', total_received: '0.00', total_pending: '0.00' };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Payment Collections</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Attendance-style register for daily, weekly, and monthly collection schedules
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 self-start">
          {[
            { id: 'attendance', label: 'Attendance Register' },
            { id: 'weekly', label: 'Weekly View' },
            { id: 'monthly', label: 'Monthly View' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === tab.id
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filter & Date Navigation Controls */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Customer</label>
            <select
              value={customerId}
              onChange={(e) => {
                setCustomerId(e.target.value);
                setFinanceId('');
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              <option value="">All Customers</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.full_name} ({c.customer_code})
                </option>
              ))}
            </select>
          </div>

          {activeTab === 'attendance' && (
            <>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Finance Record</label>
                <select
                  value={financeId}
                  onChange={(e) => setFinanceId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                >
                  <option value="">All Finance Records</option>
                  {filteredFinances.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.finance_code} — {f.customer_name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">View Range</label>
                <select
                  value={viewMode}
                  onChange={(e) => setViewMode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                >
                  <option value="week">Week View</option>
                  <option value="month">Month View</option>
                  <option value="custom">Custom Date Range</option>
                  <option value="all">All Dates</option>
                </select>
              </div>
              {viewMode !== 'custom' && viewMode !== 'all' ? (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Reference Date</label>
                  <input
                    type="date"
                    value={refDate}
                    onChange={(e) => setRefDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
              ) : viewMode === 'custom' ? (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">From</label>
                    <input
                      type="date"
                      value={customStart}
                      onChange={(e) => setCustomStart(e.target.value)}
                      className="w-full px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">To</label>
                    <input
                      type="date"
                      value={customEnd}
                      onChange={(e) => setCustomEnd(e.target.value)}
                      className="w-full px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                    />
                  </div>
                </div>
              ) : null}
            </>
          )}

          {activeTab === 'weekly' && (
            <div className="sm:col-span-2 lg:col-span-3 flex items-end justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setRefDate((d) => shiftDate(d, -7))}
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs font-semibold">
                  {registerData?.start_date ? `${formatDate(registerData.start_date, settings.date_format)} — ${formatDate(registerData.end_date, settings.date_format)}` : 'Current Week'}
                </div>
                <button
                  onClick={() => setRefDate((d) => shiftDate(d, 7))}
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <button
                onClick={() => setRefDate(new Date().toISOString().split('T')[0])}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                This Week
              </button>
            </div>
          )}

          {activeTab === 'monthly' && (
            <div className="sm:col-span-2 lg:col-span-3 flex items-end justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => navigateMonth(-1)}
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="px-4 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-sm font-bold">
                  {new Date(monthlyYear, monthlyMonth - 1, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' })}
                </div>
                <button
                  onClick={() => navigateMonth(1)}
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <button
                onClick={() => {
                  const t = new Date();
                  setMonthlyYear(t.getFullYear());
                  setMonthlyMonth(t.getMonth() + 1);
                }}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Current Month
              </button>
            </div>
          )}
        </div>

        {/* Totals Strip */}
        <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-center sm:text-left">
          <div>
            <span className="text-[11px] text-slate-500">Total Expected</span>
            <p className="text-base font-bold">{formatMoney(summary.total_expected, sym)}</p>
          </div>
          <div>
            <span className="text-[11px] text-emerald-600">Total Received</span>
            <p className="text-base font-bold text-emerald-600">{formatMoney(summary.total_received, sym)}</p>
          </div>
          <div>
            <span className="text-[11px] text-amber-600">Pending Amount</span>
            <p className="text-base font-bold text-amber-600">{formatMoney(summary.total_pending, sym)}</p>
          </div>
        </div>
      </div>

      {/* Attendance Table */}
      {loading ? (
        <LoadingSpinner label="Loading collection register..." />
      ) : items.length === 0 ? (
        <EmptyState
          icon={CalendarCheck2}
          title="No collection dates in this view"
          subtitle="Adjust the date filter or create a new finance agreement to generate schedules."
        />
      ) : (
        <>
          {/* Mobile Attendance / Collection Cards */}
          <div className="space-y-3 md:hidden">
            {items.map((row) => {
              const isPaid = row.status === 'PAID';
              return (
                <div
                  key={row.schedule_id}
                  className={`rounded-2xl border p-4 shadow-sm space-y-3 ${
                    isPaid
                      ? 'bg-emerald-50/50 border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-900'
                      : row.status === 'OVERDUE'
                      ? 'bg-red-50/50 border-red-200 dark:bg-red-950/20 dark:border-red-900'
                      : 'bg-white border-slate-200 dark:bg-slate-900 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-500">
                        {formatDate(row.date, settings.date_format)} • Inst #{row.installment_number}
                      </p>
                      <p className="font-bold text-base truncate">{row.customer_name}</p>
                      <p className="text-xs text-slate-500">{row.finance_code} • {row.customer_mobile}</p>
                    </div>
                    <StatusBadge status={row.status} />
                  </div>

                  <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-white/80 dark:bg-slate-950/50 text-xs">
                    <div>
                      <span className="text-slate-500">Expected</span>
                      <p className="font-bold">{formatMoney(row.expected_amount, sym)}</p>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-500">Received</span>
                      <p className="font-bold text-emerald-600 dark:text-emerald-400">
                        {formatMoney(row.received_amount, sym)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => !isPaid && setCollectTarget(row)}
                      disabled={isPaid}
                      className={`flex-1 py-2.5 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs font-semibold ${
                        isPaid
                          ? 'bg-emerald-600 text-white opacity-90 cursor-default'
                          : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      }`}
                    >
                      <Check className="w-4 h-4" /> {isPaid ? 'Paid' : 'Mark Payment Received'}
                    </button>
                    {row.latest_payment_id && (
                      <>
                        <button
                          onClick={() => openEditPayment(row.latest_payment_id)}
                          className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                          aria-label="Edit payment"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setReverseTarget(row)}
                          className="p-2.5 rounded-xl border border-red-200 dark:border-red-900 text-red-600 bg-white dark:bg-slate-900"
                          aria-label="Reverse payment"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Attendance Table */}
          <div className="hidden md:block bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-left text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Customer / Loan</th>
                    <th className="px-4 py-3 text-right">Expected Amount</th>
                    <th className="px-4 py-3 text-right">Received Amount</th>
                    <th className="px-4 py-3 text-center">Status</th>
                    <th className="px-4 py-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {items.map((row) => {
                    const isPaid = row.status === 'PAID';
                    const rowBg = isPaid
                      ? 'bg-emerald-50/40 dark:bg-emerald-950/15'
                      : row.status === 'OVERDUE'
                      ? 'bg-red-50/40 dark:bg-red-950/15'
                      : '';
                    return (
                      <tr key={row.schedule_id} className={rowBg}>
                        <td className="px-4 py-3 font-medium whitespace-nowrap">
                          {formatDate(row.date, settings.date_format)}
                          <p className="text-[11px] text-slate-400">Inst #{row.installment_number}</p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold">{row.customer_name}</p>
                          <p className="text-xs text-slate-400">
                            {row.finance_code} • {row.customer_mobile}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-right font-medium">{formatMoney(row.expected_amount, sym)}</td>
                        <td className="px-4 py-3 text-right font-bold text-emerald-600 dark:text-emerald-400">
                          {formatMoney(row.received_amount, sym)}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <StatusBadge status={row.status} />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => !isPaid && setCollectTarget(row)}
                              disabled={isPaid}
                              title={isPaid ? 'Paid' : 'Mark Payment Received'}
                              className={`w-8 h-8 rounded-lg inline-flex items-center justify-center border transition-all ${
                                isPaid
                                  ? 'bg-emerald-600 border-emerald-600 text-white cursor-default'
                                  : 'border-slate-300 dark:border-slate-600 text-slate-500 hover:border-emerald-600 hover:bg-emerald-50 hover:text-emerald-700'
                              }`}
                            >
                              <Check className="w-4 h-4" />
                            </button>

                            {row.latest_payment_id && (
                              <>
                                <button
                                  onClick={() => openEditPayment(row.latest_payment_id)}
                                  title={`Edit Receipt ${row.latest_receipt_number}`}
                                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => setReverseTarget(row)}
                                  title={`Reverse Receipt ${row.latest_receipt_number}`}
                                  className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                                >
                                  <RotateCcw className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Record Payment Modal */}
      <PaymentActionModal
        open={Boolean(collectTarget)}
        item={collectTarget}
        onClose={() => setCollectTarget(null)}
        onSaved={loadRegister}
      />

      {/* Edit Payment Modal */}
      {editPayTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-lg font-bold">Edit Payment ({editPayTarget.receipt_number})</h3>
              <button onClick={() => setEditPayTarget(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleEditPaymentSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Corrected Amount ({sym}) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={editPayForm.amount}
                  onChange={(e) => setEditPayForm({ ...editPayForm, amount: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-semibold"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Date *</label>
                  <input
                    type="date"
                    required
                    value={editPayForm.payment_date}
                    onChange={(e) => setEditPayForm({ ...editPayForm, payment_date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Method</label>
                  <select
                    value={editPayForm.payment_method}
                    onChange={(e) => setEditPayForm({ ...editPayForm, payment_method: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="CHEQUE">Cheque</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Audit Reason *</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={editPayForm.reason}
                  onChange={(e) => setEditPayForm({ ...editPayForm, reason: e.target.value })}
                  placeholder="Why is this payment being corrected?"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditPayTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
                >
                  {submitting ? 'Saving...' : 'Update Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reverse Payment Modal */}
      {reverseTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-lg font-bold text-red-600">Reverse Payment ({reverseTarget.latest_receipt_number})</h3>
              <button onClick={() => setReverseTarget(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleReverseSubmit} className="mt-4 space-y-4">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                This marks the receipt as <strong>REVERSED</strong> in the audit ledger and restores the customer&apos;s outstanding balance. Historical records are preserved.
              </p>
              <div>
                <label className="block text-xs font-semibold mb-1">Reversal Reason *</label>
                <textarea
                  rows={2}
                  required
                  minLength={3}
                  value={reverseReason}
                  onChange={(e) => setReverseReason(e.target.value)}
                  placeholder="e.g. Cheque bounced / Wrong entry"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setReverseTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold"
                >
                  {submitting ? 'Reversing...' : 'Confirm Reversal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
