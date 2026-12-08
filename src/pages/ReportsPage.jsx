import React, { useCallback, useEffect, useState } from 'react';
import { FileDown, FileSpreadsheet, FileBarChart2 } from 'lucide-react';
import api from '../api/client';
import { useToast } from '../context/ToastContext';
import { EmptyState, LoadingSpinner } from '../components/UIPrimitives';
import { getErrorMessage } from '../utils/formatters';

const REPORT_OPTIONS = [
  { id: 'customer_wise', label: 'Customer-wise Financial Report' },
  { id: 'daily_collection', label: 'Daily Collection Report' },
  { id: 'weekly_collection', label: 'Weekly Collection Report' },
  { id: 'monthly_collection', label: 'Monthly Collection Report' },
  { id: 'total_interest', label: 'Total Interest Report' },
  { id: 'outstanding_balance', label: 'Outstanding Balance Report' },
  { id: 'payment_history', label: 'Payment History Report' },
];

export default function ReportsPage() {
  const { showToast } = useToast();
  const [reportType, setReportType] = useState('customer_wise');
  const [customers, setCustomers] = useState([]);
  const [customerId, setCustomerId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState('');

  useEffect(() => {
    api.get('/customers').then((res) => setCustomers(res.data)).catch(() => {});
  }, []);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/reports/${reportType}`, {
        params: {
          customer_id: customerId || undefined,
          start_date: startDate || undefined,
          end_date: endDate || undefined,
        },
      });
      setReportData(res.data);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to generate report'), 'error');
    } finally {
      setLoading(false);
    }
  }, [reportType, customerId, startDate, endDate, showToast]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleExport = async (format) => {
    setExporting(format);
    try {
      const res = await api.get(`/reports/${reportType}/export/${format}`, {
        params: {
          customer_id: customerId || undefined,
          start_date: startDate || undefined,
          end_date: endDate || undefined,
        },
        responseType: 'blob',
      });
      const ext = format === 'pdf' ? 'pdf' : 'xlsx';
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${reportType}_report.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showToast(`Exported ${ext.toUpperCase()} report successfully`);
    } catch (err) {
      showToast(getErrorMessage(err, `Failed to export ${format}`), 'error');
    } finally {
      setExporting('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Reports & Exports</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Generate financial statements and export formatted PDF or Excel (.xlsx) files
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => handleExport('pdf')}
            disabled={Boolean(exporting)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold disabled:opacity-60"
          >
            <FileDown className="w-4 h-4" />
            {exporting === 'pdf' ? 'Exporting PDF...' : 'Export PDF'}
          </button>
          <button
            onClick={() => handleExport('excel')}
            disabled={Boolean(exporting)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-60"
          >
            <FileSpreadsheet className="w-4 h-4" />
            {exporting === 'excel' ? 'Exporting Excel...' : 'Export Excel'}
          </button>
        </div>
      </div>

      {/* Report Selection & Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Report Type</label>
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-medium"
          >
            {REPORT_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>{opt.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Customer Filter</label>
          <select
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          >
            <option value="">All Customers</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>{c.full_name} ({c.customer_code})</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Start Date</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">End Date</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Building report..." />
      ) : !reportData ? (
        <EmptyState icon={FileBarChart2} title="No report data" />
      ) : (
        <div className="space-y-4">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {Object.entries(reportData.summary || {}).map(([k, v]) => (
              <div key={k} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
                <p className="text-[11px] text-slate-500 uppercase font-semibold">{k}</p>
                <p className="text-base font-bold mt-1">{v}</p>
              </div>
            ))}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="font-bold text-base">{reportData.title}</h2>
              <span className="text-xs text-slate-400">{reportData.rows.length} rows</span>
            </div>
            {reportData.rows.length === 0 ? (
              <p className="text-sm text-slate-500 py-10 text-center">No records matched the selected report filters.</p>
            ) : (
              <>
                {/* Mobile Report Cards */}
                <div className="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
                  {reportData.rows.map((row, rIdx) => (
                    <div key={rIdx} className="p-4 space-y-1.5 text-xs">
                      {row.map((cell, cIdx) => (
                        <div key={cIdx} className="flex items-center justify-between gap-2">
                          <span className="text-slate-500 font-medium">{reportData.headers[cIdx]}</span>
                          <span className="font-semibold text-right truncate max-w-[60%]">{cell}</span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-left text-xs uppercase text-slate-500">
                      <tr>
                        {reportData.headers.map((h) => (
                          <th key={h} className="px-4 py-3 whitespace-nowrap">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {reportData.rows.map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="px-4 py-2.5 text-xs whitespace-nowrap">{cell}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
