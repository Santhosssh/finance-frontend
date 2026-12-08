import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Landmark,
  Percent,
  CheckCircle2,
  AlertCircle,
  Briefcase,
  Calendar,
  ArrowRight,
  Check,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { EmptyState, LoadingSpinner, StatusBadge, SummaryCard } from '../components/UIPrimitives';
import PaymentActionModal from '../components/PaymentActionModal';
import { formatDate, formatMoney, getErrorMessage } from '../utils/formatters';

export default function DashboardPage() {
  const { settings } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedSchedule, setSelectedSchedule] = useState(null);

  const sym = settings.currency_symbol || '₹';

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/dashboard');
      setData(res.data);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load dashboard'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading && !data) return <LoadingSpinner label="Loading finance dashboard..." />;
  if (!data) return <EmptyState title="Unable to load dashboard" />;

  const { cards, weekly_collection_summary: weekSum, monthly_collection_summary: monthSum, charts } = data;
  const maxChartVal = Math.max(
    1,
    ...(charts?.monthly_collections || []).flatMap((m) => [m.expected, m.collected])
  );
  const maxOutVal = Math.max(
    1,
    ...(charts?.outstanding_by_customer || []).map((c) => c.outstanding)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real-time overview of your customers, loans, and collection schedules
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/customers"
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            + Add Customer
          </Link>
          <Link
            to="/finance"
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
          >
            + New Finance
          </Link>
        </div>
      </div>

      {/* 6 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <SummaryCard
          title="Total Customers"
          value={cards.total_customers}
          icon={Users}
          accent="blue"
        />
        <SummaryCard
          title="Total Principal Amount"
          value={formatMoney(cards.total_principal_amount, sym)}
          icon={Landmark}
          accent="indigo"
        />
        <SummaryCard
          title="Total Interest Amount"
          value={formatMoney(cards.total_interest_amount, sym)}
          icon={Percent}
          accent="amber"
        />
        <SummaryCard
          title="Total Amount Received"
          value={formatMoney(cards.total_amount_received, sym)}
          icon={CheckCircle2}
          accent="emerald"
        />
        <SummaryCard
          title="Total Outstanding Balance"
          value={formatMoney(cards.total_outstanding_balance, sym)}
          icon={AlertCircle}
          accent="rose"
        />
        <SummaryCard
          title="Total Active Loans"
          value={cards.total_active_loans}
          icon={Briefcase}
          accent="teal"
        />
      </div>

      {/* Weekly & Monthly Summary Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-600" />
              <h2 className="font-bold text-base">Weekly Collection Summary</h2>
            </div>
            <Link to="/collections?tab=weekly" className="text-xs font-semibold text-emerald-600 hover:underline flex items-center gap-1">
              Open Weekly <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
            {formatDate(weekSum.start_date, settings.date_format)} — {formatDate(weekSum.end_date, settings.date_format)}
          </p>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <p className="text-[11px] text-slate-500">Expected</p>
              <p className="text-sm font-bold mt-1">{formatMoney(weekSum.expected, sym)}</p>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40">
              <p className="text-[11px] text-emerald-700 dark:text-emerald-300">Received</p>
              <p className="text-sm font-bold text-emerald-700 dark:text-emerald-300 mt-1">{formatMoney(weekSum.received, sym)}</p>
            </div>
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40">
              <p className="text-[11px] text-amber-700 dark:text-amber-300">Pending</p>
              <p className="text-sm font-bold text-amber-700 dark:text-amber-300 mt-1">{formatMoney(weekSum.pending, sym)}</p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-600" />
              <h2 className="font-bold text-base">Monthly Collection Summary</h2>
            </div>
            <Link to="/collections?tab=monthly" className="text-xs font-semibold text-emerald-600 hover:underline flex items-center gap-1">
              Open Monthly <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">{monthSum.month}</p>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <p className="text-[11px] text-slate-500">Expected</p>
              <p className="text-sm font-bold mt-1">{formatMoney(monthSum.expected, sym)}</p>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40">
              <p className="text-[11px] text-emerald-700 dark:text-emerald-300">Received</p>
              <p className="text-sm font-bold text-emerald-700 dark:text-emerald-300 mt-1">{formatMoney(monthSum.received, sym)}</p>
            </div>
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40">
              <p className="text-[11px] text-amber-700 dark:text-amber-300">Pending</p>
              <p className="text-sm font-bold text-amber-700 dark:text-amber-300 mt-1">{formatMoney(monthSum.pending, sym)}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Monthly Collections Chart */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-base">Monthly Collections vs Expected</h2>
            <div className="flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-slate-300 dark:bg-slate-600 inline-block" /> Expected
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" /> Collected
              </span>
            </div>
          </div>
          <div className="h-52 flex items-end gap-3 pt-4">
            {(charts?.monthly_collections || []).map((m) => {
              const expPct = Math.round((m.expected / maxChartVal) * 100);
              const colPct = Math.round((m.collected / maxChartVal) * 100);
              return (
                <div key={m.month} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                  <div className="w-full flex items-end justify-center gap-1.5 flex-1">
                    <div
                      title={`Expected: ${formatMoney(m.expected, sym)}`}
                      style={{ height: `${Math.max(expPct, 4)}%` }}
                      className="w-4 sm:w-5 rounded-t-md bg-slate-200 dark:bg-slate-700 transition-all"
                    />
                    <div
                      title={`Collected: ${formatMoney(m.collected, sym)}`}
                      style={{ height: `${Math.max(colPct, 4)}%` }}
                      className="w-4 sm:w-5 rounded-t-md bg-emerald-500 transition-all"
                    />
                  </div>
                  <span className="text-[11px] font-medium text-slate-500 truncate max-w-full">
                    {m.month.split(' ')[0]}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Outstanding Balance Chart */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <h2 className="font-bold text-base mb-4">Top Outstanding Balances</h2>
          {charts?.outstanding_by_customer?.length ? (
            <div className="space-y-3.5">
              {charts.outstanding_by_customer.map((item) => {
                const widthPct = Math.max(Math.round((item.outstanding / maxOutVal) * 100), 6);
                return (
                  <div key={item.name} className="space-y-1">
                    <div className="flex justify-between text-xs font-medium">
                      <span className="truncate pr-2">{item.name}</span>
                      <span className="font-bold">{formatMoney(item.outstanding, sym)}</span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        style={{ width: `${widthPct}%` }}
                        className="h-full rounded-full bg-rose-500"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-slate-500 py-10 text-center">No outstanding balances yet.</p>
          )}
        </div>
      </div>

      {/* Upcoming Collections & Recent Transactions */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-base">Upcoming Collections</h2>
            <Link to="/collections" className="text-xs font-semibold text-emerald-600 hover:underline">
              Attendance Register
            </Link>
          </div>
          {data.upcoming_collections.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No pending collection schedules.</p>
          ) : (
            <>
              {/* Mobile card layout */}
              <div className="space-y-3 md:hidden">
                {data.upcoming_collections.map((item) => (
                  <div
                    key={item.schedule_id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <Link to={`/customers/${item.customer_id}`} className="font-semibold text-sm block truncate">
                        {item.customer_name}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {item.finance_code} • {formatDate(item.due_date, settings.date_format)}
                      </p>
                      <div className="mt-1 flex items-center gap-2">
                        <span className="font-bold text-sm">{formatMoney(item.pending_amount, sym)}</span>
                        <StatusBadge status={item.status} />
                      </div>
                    </div>
                    <button
                      onClick={() => setSelectedSchedule(item)}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0"
                    >
                      <Check className="w-4 h-4" /> Collect
                    </button>
                  </div>
                ))}
              </div>

              {/* Desktop table layout */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                      <th className="pb-2">Customer</th>
                      <th className="pb-2">Due Date</th>
                      <th className="pb-2 text-right">Pending</th>
                      <th className="pb-2 text-center">Status</th>
                      <th className="pb-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.upcoming_collections.map((item) => (
                      <tr key={item.schedule_id}>
                        <td className="py-2.5 pr-2">
                          <Link to={`/customers/${item.customer_id}`} className="font-semibold hover:text-emerald-600">
                            {item.customer_name}
                          </Link>
                          <p className="text-[11px] text-slate-400">{item.finance_code}</p>
                        </td>
                        <td className="py-2.5 text-xs">{formatDate(item.due_date, settings.date_format)}</td>
                        <td className="py-2.5 text-right font-semibold">{formatMoney(item.pending_amount, sym)}</td>
                        <td className="py-2.5 text-center"><StatusBadge status={item.status} /></td>
                        <td className="py-2.5 text-right">
                          <button
                            onClick={() => setSelectedSchedule(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                          >
                            <Check className="w-3.5 h-3.5" /> Collect
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-base">Recent Transactions</h2>
            <Link to="/transactions" className="text-xs font-semibold text-emerald-600 hover:underline">
              View All
            </Link>
          </div>
          {data.recent_transactions.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No transactions recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {data.recent_transactions.map((t) => {
                const isCredit = Number(t.credit_amount) > 0;
                return (
                  <div key={t.id} className="flex items-center justify-between gap-3 py-2 border-b last:border-b-0 border-slate-100 dark:border-slate-800">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{t.customer_name}</p>
                      <p className="text-xs text-slate-500 truncate">{t.description}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className={`text-sm font-bold ${isCredit ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {isCredit ? '+' : '-'}{formatMoney(isCredit ? t.credit_amount : t.debit_amount, sym)}
                      </p>
                      <p className="text-[11px] text-slate-400">{formatDate(t.date, settings.date_format)}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Recent Customers */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-base">Recent Customers</h2>
          <Link to="/customers" className="text-xs font-semibold text-emerald-600 hover:underline">
            Manage Customers
          </Link>
        </div>
        {data.recent_customers.length === 0 ? (
          <p className="text-sm text-slate-500 py-4">No customers added yet.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {data.recent_customers.map((c) => (
              <Link
                key={c.id}
                to={`/customers/${c.id}`}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-emerald-500 transition-colors"
              >
                <p className="text-xs font-mono text-emerald-600">{c.customer_code}</p>
                <p className="font-bold text-sm mt-0.5 truncate">{c.full_name}</p>
                <p className="text-xs text-slate-500 mt-0.5">{c.mobile_number}</p>
              </Link>
            ))}
          </div>
        )}
      </div>

      <PaymentActionModal
        open={Boolean(selectedSchedule)}
        item={selectedSchedule}
        onClose={() => setSelectedSchedule(null)}
        onSaved={loadDashboard}
      />
    </div>
  );
}
