import React, { useCallback, useEffect, useState } from 'react';
import { Search, ArrowLeftRight } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { EmptyState, LoadingSpinner, StatusBadge } from '../components/UIPrimitives';
import { formatDate, formatMoney, getErrorMessage } from '../utils/formatters';

export default function TransactionsPage() {
  const { settings } = useAuth();
  const { showToast } = useToast();
  const sym = settings.currency_symbol || '₹';

  const [txns, setTxns] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [txnType, setTxnType] = useState('ALL');

  useEffect(() => {
    api.get('/customers').then((res) => setCustomers(res.data)).catch(() => {});
  }, []);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/transactions', {
        params: {
          search: search || undefined,
          customer_id: customerId || undefined,
          transaction_type: txnType === 'ALL' ? undefined : txnType,
        },
      });
      setTxns(res.data);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load transactions'), 'error');
    } finally {
      setLoading(false);
    }
  }, [search, customerId, txnType, showToast]);

  useEffect(() => {
    const t = setTimeout(loadTransactions, 200);
    return () => clearTimeout(t);
  }, [loadTransactions]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Transactions Ledger</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Complete immutable audit trail of loan disbursements, collections, adjustments, and reversals
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search description, customer, or loan..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
          />
        </div>
        <select
          value={customerId}
          onChange={(e) => setCustomerId(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
        >
          <option value="">All Customers</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>{c.full_name} ({c.customer_code})</option>
          ))}
        </select>
        <select
          value={txnType}
          onChange={(e) => setTxnType(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
        >
          <option value="ALL">All Transaction Types</option>
          <option value="LOAN_DISBURSEMENT">Loan Disbursement</option>
          <option value="PAYMENT_RECEIVED">Payment Received</option>
          <option value="PAYMENT_ADJUSTMENT">Payment Adjustment</option>
          <option value="PAYMENT_REVERSAL">Payment Reversal</option>
          <option value="INTEREST_CHANGE">Interest Change</option>
        </select>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading transactions..." />
      ) : txns.length === 0 ? (
        <EmptyState
          icon={ArrowLeftRight}
          title="No transactions found"
          subtitle="Transactions appear automatically when loans are disbursed or payments are collected."
        />
      ) : (
        <>
          {/* Mobile Transaction Cards */}
          <div className="space-y-3 md:hidden">
            {txns.map((t) => {
              const isCredit = Number(t.credit_amount) > 0;
              return (
                <div
                  key={t.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-sm truncate">{t.customer_name}</p>
                      <p className="text-[11px] text-slate-400">
                        {t.finance_code} • {formatDate(t.transaction_date, settings.date_format)}
                      </p>
                    </div>
                    <StatusBadge status={t.transaction_type} />
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{t.description}</p>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <span className={`font-bold ${isCredit ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {isCredit ? `+${formatMoney(t.credit_amount, sym)}` : `-${formatMoney(t.debit_amount, sym)}`}
                    </span>
                    <span className="font-semibold">Balance: {formatMoney(t.running_balance, sym)}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-left text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Finance ID</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3 text-right">Debit</th>
                    <th className="px-4 py-3 text-right">Credit</th>
                    <th className="px-4 py-3 text-right">Running Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {txns.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 text-xs whitespace-nowrap">{formatDate(t.transaction_date, settings.date_format)}</td>
                      <td className="px-4 py-3 font-medium">{t.customer_name}</td>
                      <td className="px-4 py-3 font-mono text-xs text-emerald-600">{t.finance_code}</td>
                      <td className="px-4 py-3"><StatusBadge status={t.transaction_type} /></td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 max-w-md">{t.description}</td>
                      <td className="px-4 py-3 text-right font-medium text-rose-600">
                        {Number(t.debit_amount) > 0 ? formatMoney(t.debit_amount, sym) : '-'}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-emerald-600">
                        {Number(t.credit_amount) > 0 ? formatMoney(t.credit_amount, sym) : '-'}
                      </td>
                      <td className="px-4 py-3 text-right font-bold">{formatMoney(t.running_balance, sym)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
