import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Phone, MapPin, Mail, Calendar, Plus, CheckCircle2, History } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { EmptyState, LoadingSpinner, StatusBadge } from '../components/UIPrimitives';
import { formatDate, formatMoney, getErrorMessage } from '../utils/formatters';

export default function CustomerDetailPage() {
  const { customerId } = useParams();
  const { settings } = useAuth();
  const { showToast } = useToast();
  const sym = settings.currency_symbol || '₹';

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedFinanceId, setSelectedFinanceId] = useState('ALL');

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/customers/${customerId}/profile`);
      setProfile(res.data);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load customer finance profile'), 'error');
    } finally {
      setLoading(false);
    }
  }, [customerId, showToast]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  if (loading) return <LoadingSpinner label="Loading customer finance dashboard..." />;
  if (!profile) return <EmptyState title="Customer not found" />;

  const { customer, finance_records: loans, transactions } = profile;
  const visibleTxns =
    selectedFinanceId === 'ALL'
      ? transactions
      : transactions.filter((t) => t.finance_record_id === selectedFinanceId);

  const metrics = [
    { label: 'Total Principal Amount', value: formatMoney(profile.total_principal_amount, sym) },
    { label: 'Total Interest Generated', value: formatMoney(profile.total_interest_generated, sym) },
    { label: 'Total Amount With Interest', value: formatMoney(profile.total_amount_with_interest, sym) },
    { label: 'Total Amount Without Interest', value: formatMoney(profile.total_amount_without_interest, sym) },
    { label: 'Total Amount Paid', value: formatMoney(profile.total_amount_paid, sym), accent: 'text-emerald-600' },
    { label: 'Remaining Principal', value: formatMoney(profile.remaining_principal, sym) },
    { label: 'Remaining Interest', value: formatMoney(profile.remaining_interest, sym) },
    { label: 'Total Outstanding Balance', value: formatMoney(profile.total_outstanding_balance, sym), accent: 'text-rose-600' },
    { label: 'Finance Start Date', value: formatDate(profile.finance_start_date, settings.date_format) },
    { label: 'Finance Duration', value: profile.finance_duration || '-' },
    { label: 'Next Collection Date', value: formatDate(profile.next_collection_date, settings.date_format), accent: 'text-amber-600' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/customers"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">{customer.full_name}</h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                {customer.customer_code}
              </span>
            </div>
            <div className="flex flex-wrap gap-4 mt-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1"><Phone className="w-3.5 h-3.5" /> {customer.mobile_number}</span>
              <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {customer.address}</span>
              {customer.email && <span className="flex items-center gap-1"><Mail className="w-3.5 h-3.5" /> {customer.email}</span>}
              <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> Joined {formatDate(customer.joining_date, settings.date_format)}</span>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <Link
            to={`/collections?customerId=${customer.id}`}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Attendance Collection
          </Link>
          <Link
            to={`/finance?customerId=${customer.id}`}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Add Finance Record
          </Link>
        </div>
      </div>

      {/* 11-Metric Customer Financial Summary Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {metrics.map((m) => (
          <div
            key={m.label}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {m.label}
            </p>
            <p className={`mt-1.5 text-lg font-bold ${m.accent || ''}`}>{m.value}</p>
          </div>
        ))}
      </div>

      {/* Finance Records List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
        <h2 className="text-base font-bold mb-4">Customer Finance Records ({loans.length})</h2>
        {loans.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">No finance records created for this customer yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {loans.map((loan) => (
              <div
                key={loan.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-mono text-xs font-bold text-emerald-600">{loan.finance_code}</span>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {loan.interest_rate}% {loan.interest_type} ({loan.interest_calculation_method}) • {loan.duration_value} {loan.duration_unit.toLowerCase()}
                    </p>
                  </div>
                  <StatusBadge status={loan.status} />
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <span className="text-slate-500">Principal</span>
                    <p className="font-bold">{formatMoney(loan.principal_amount, sym)}</p>
                  </div>
                  <div>
                    <span className="text-slate-500">Paid</span>
                    <p className="font-bold text-emerald-600">{formatMoney(loan.total_amount_paid, sym)}</p>
                  </div>
                  <div>
                    <span className="text-slate-500">Outstanding</span>
                    <p className="font-bold text-rose-600">{formatMoney(loan.outstanding_balance, sym)}</p>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-500">
                    Next Due: {formatDate(loan.next_collection_date, settings.date_format)} ({formatMoney(loan.next_collection_amount, sym)})
                  </span>
                  <Link
                    to={`/collections?customerId=${customer.id}&financeId=${loan.id}`}
                    className="font-semibold text-emerald-600 hover:underline"
                  >
                    Collect Schedule →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Transaction History */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-emerald-600" />
            <h2 className="text-base font-bold">Detailed Transaction History</h2>
          </div>
          <select
            value={selectedFinanceId}
            onChange={(e) => setSelectedFinanceId(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium"
          >
            <option value="ALL">All Finance Records</option>
            {loans.map((l) => (
              <option key={l.id} value={l.id}>
                {l.finance_code} ({formatMoney(l.principal_amount, sym)})
              </option>
            ))}
          </select>
        </div>

        {visibleTxns.length === 0 ? (
          <p className="text-sm text-slate-500 py-8 text-center">No transactions for selected filter.</p>
        ) : (
          <>
            {/* Mobile Transaction Cards */}
            <div className="space-y-2.5 md:hidden">
              {visibleTxns.map((t) => {
                const isCredit = Number(t.credit_amount) > 0;
                return (
                  <div key={t.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span className="font-mono text-emerald-600">{t.finance_code}</span>
                      <span className="text-slate-400">{formatDate(t.transaction_date, settings.date_format)}</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">{t.description}</p>
                    <div className="flex justify-between pt-1">
                      <span className={`font-bold ${isCredit ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {isCredit ? `+${formatMoney(t.credit_amount, sym)}` : `-${formatMoney(t.debit_amount, sym)}`}
                      </span>
                      <span className="font-bold">Bal: {formatMoney(t.running_balance, sym)}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">Finance ID</th>
                    <th className="py-2 pr-3">Description</th>
                    <th className="py-2 pr-3 text-right">Debit</th>
                    <th className="py-2 pr-3 text-right">Credit</th>
                    <th className="py-2 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {visibleTxns.map((t) => (
                    <tr key={t.id}>
                      <td className="py-2.5 pr-3 text-xs">{formatDate(t.transaction_date, settings.date_format)}</td>
                      <td className="py-2.5 pr-3 font-mono text-xs">{t.finance_code}</td>
                      <td className="py-2.5 pr-3 text-xs">{t.description}</td>
                      <td className="py-2.5 pr-3 text-right text-rose-600 font-medium">
                        {Number(t.debit_amount) > 0 ? formatMoney(t.debit_amount, sym) : '-'}
                      </td>
                      <td className="py-2.5 pr-3 text-right text-emerald-600 font-medium">
                        {Number(t.credit_amount) > 0 ? formatMoney(t.credit_amount, sym) : '-'}
                      </td>
                      <td className="py-2.5 text-right font-bold">{formatMoney(t.running_balance, sym)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
