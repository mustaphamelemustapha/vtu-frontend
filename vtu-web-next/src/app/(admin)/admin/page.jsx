'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CircleDollarSign, CreditCard, Gift, Headphones, Layers3, ReceiptText, RefreshCw, ShieldAlert, SlidersHorizontal, TrendingUp, Users, Wallet, Calendar as CalendarIcon } from 'lucide-react';
import { adminGetAnalytics, adminGetTransactions, adminGetReports } from '@/lib/api';
import { formatMoney, formatDateTime } from '@/lib/format';
import { asMoney, percent, safeList, startCase } from '@/lib/admin-utils';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { AdminMetricCard } from '@/components/admin/admin-metric-card';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { StatusBadge } from '@/components/admin/status-badge';
import { PremiumDataTable } from '@/components/admin/premium-data-table';
import { ProfitMetricsCard } from '@/components/admin/profit-metrics-card';
import { AnalyticsChart } from '@/components/admin/analytics-chart';
import { ProviderBalancesWidget } from '@/components/admin/provider-balances-widget';
import { motion } from 'framer-motion';

export default function AdminOverviewPage() {
  const [analytics, setAnalytics] = useState(null);
  const [recentTx, setRecentTx] = useState([]);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [txDate, setTxDate] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [analyticsRes, txRes, reportsRes] = await Promise.allSettled([
        adminGetAnalytics(),
        adminGetTransactions({ page: 1, page_size: 10, from_date: txDate || undefined, to_date: txDate || undefined }),
        adminGetReports({ page: 1, page_size: 10 }),
      ]);

      if (analyticsRes.status === 'fulfilled') setAnalytics(analyticsRes.value);
      if (txRes.status === 'fulfilled') setRecentTx(safeList(txRes.value?.items));
      if (reportsRes.status === 'fulfilled') setReports(safeList(reportsRes.value?.items));
    } finally {
      setLoading(false);
    }
  }, [txDate]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const statusCounts = useMemo(() => {
    const initial = { success: 0, failed: 0, pending: 0 };
    for (const row of recentTx) {
      const status = String(row?.status || '').toLowerCase();
      if (status.includes('success')) initial.success += 1;
      else if (status.includes('fail')) initial.failed += 1;
      else initial.pending += 1;
    }
    return initial;
  }, [recentTx]);

  // Extract all time revenue from the newly added endpoint property, or fallback
  const totalRevenueAllTime = analytics?.profit_period_estimates?.all_time?.revenue || analytics?.total_revenue || 0;
  const totalProfitAllTime = analytics?.profit_period_estimates?.all_time?.profit_estimate || (analytics?.gross_profit_estimate || 0) + (analytics?.service_profit_estimate || 0);

  const mainMetrics = [
    { 
      label: 'Total Platform Revenue', 
      value: `₦${formatMoney(totalRevenueAllTime)}`, 
      detail: 'All-time gross revenue across all services', 
      icon: CircleDollarSign, 
      tone: 'success' 
    },
    { 
      label: 'Estimated Profit', 
      value: `₦${formatMoney(totalProfitAllTime)}`, 
      detail: 'All-time gross profit margin', 
      icon: TrendingUp, 
      tone: 'brand' 
    },
    { 
      label: 'Active Users', 
      value: Number(analytics?.active_users !== undefined ? analytics.active_users : (analytics?.total_users || 0)).toLocaleString('en-NG'), 
      detail: `Out of ${Number(analytics?.total_users || 0).toLocaleString('en-NG')} total registered accounts`, 
      icon: Users, 
      tone: 'brand' 
    },
    { 
      label: 'Today\'s Activity', 
      value: String(analytics?.daily_transactions || 0), 
      detail: `${analytics?.today_successful_tx || 0} success, ${analytics?.today_failed_tx || 0} failed`, 
      icon: RefreshCw, 
      tone: 'warning' 
    },
  ];

  const secondaryMetrics = [
    { label: 'Data Revenue', value: `₦${formatMoney(analytics?.data_revenue || 0)}`, detail: 'Current period' },
    { label: 'Service Revenue', value: `₦${formatMoney(analytics?.service_revenue || 0)}`, detail: 'Current period' },
    { 
      label: 'API Health', 
      value: percent(
        ((analytics?.api_success || 0) + (analytics?.api_failed || 0)) > 0
          ? ((analytics?.api_success || 0) / ((analytics?.api_success || 0) + (analytics?.api_failed || 0))) * 100
          : 100
      ), 
      detail: 'Success rate' 
    },
    { label: 'Support Issues', value: String(analytics?.reports_open ?? reports.length), detail: 'Open tickets' },
  ];

  const transactionColumns = [
    { key: 'reference', label: 'Reference', render: (row) => <span className="font-mono text-xs">{row.reference || 'N/A'}</span> },
    { key: 'user', label: 'User', render: (row) => <span className="text-sm">{row.user_email || `User #${row.user_id}`}</span> },
    { key: 'tx_type', label: 'Type', render: (row) => startCase(row.tx_type) },
    { key: 'amount', label: 'Amount', render: (row) => <span className="font-semibold">₦{formatMoney(row.amount || 0)}</span> },
    { key: 'created_at', label: 'Date', render: (row) => <span className="text-muted-foreground">{formatDateTime(row.created_at)}</span> },
    { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
  ];

  const DateFilter = (
    <div className="relative">
      <CalendarIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground pointer-events-none" />
      <input 
        type="date" 
        value={txDate} 
        onChange={(e) => setTxDate(e.target.value)} 
        className="h-10 rounded-xl border border-border bg-card pl-10 pr-3 text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/40" 
      />
    </div>
  );

  return (
    <div className="space-y-6 pb-8">
      <AdminPageHeader
        eyebrow="Dashboard"
        title="Command Center"
        description="Real-time operations, transaction monitoring, and platform analytics."
        actions={(
          <Button variant="outline" className="rounded-xl border-border bg-card hover:bg-secondary" onClick={load} disabled={loading}>
            <RefreshCw className={cn('mr-2 h-4 w-4', loading && 'animate-spin')} />
            Refresh Data
          </Button>
        )}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {mainMetrics.map((item, idx) => (
          <motion.div
            key={item.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: idx * 0.04 }}
          >
            <AdminMetricCard {...item} />
          </motion.div>
        ))}
      </div>

      {/* Quick Operations & Attention Queue */}
      <div className="space-y-3">
        {((analytics?.reports_open ?? reports.length) > 0 || (analytics?.today_failed_tx || 0) > 0 || statusCounts.pending > 0) && (
          <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs font-semibold text-amber-700 dark:text-amber-300">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span className="mr-1">Needs attention:</span>
            {(analytics?.reports_open ?? reports.length) > 0 && (
              <Link
                href="/admin/support"
                className="rounded-lg bg-amber-500/20 px-2.5 py-1 hover:bg-amber-500/30 transition"
              >
                {analytics?.reports_open ?? reports.length} Open Support Tickets →
              </Link>
            )}
            {statusCounts.pending > 0 && (
              <Link
                href="/admin/transactions?status=pending"
                className="rounded-lg bg-amber-500/20 px-2.5 py-1 hover:bg-amber-500/30 transition"
              >
                {statusCounts.pending} Pending Transactions →
              </Link>
            )}
            {(analytics?.today_failed_tx || 0) > 0 && (
              <Link
                href="/admin/transactions?status=failed"
                className="rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-300 px-2.5 py-1 hover:bg-rose-500/25 transition"
              >
                {analytics?.today_failed_tx} Failed Today →
              </Link>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: 'Wallets', href: '/admin/wallets', icon: Wallet },
            { label: 'Users & KYC', href: '/admin/users', icon: Users },
            { label: 'Transactions', href: '/admin/transactions', icon: ReceiptText },
            { label: 'Data Plans', href: '/admin/data-plans', icon: Layers3 },
            { label: 'Integrations', href: '/admin/integrations', icon: SlidersHorizontal },
            { label: 'Support Inbox', href: '/admin/support', icon: Headphones },
          ].map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.href}
                href={action.href}
                className="flex items-center gap-2.5 rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs font-semibold text-foreground shadow-sm transition hover:border-primary/40 hover:bg-secondary/60"
              >
                <Icon className="h-4 w-4 shrink-0 text-primary" />
                <span className="truncate">{action.label}</span>
              </Link>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {secondaryMetrics.map((item) => (
          <div
            key={item.label}
            className="flex flex-col justify-between gap-1 rounded-2xl border border-border bg-card p-3.5 shadow-sm sm:flex-row sm:items-center sm:p-4"
          >
            <div className="min-w-0">
              <div className="truncate text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{item.label}</div>
              <div className="mt-1 text-base font-extrabold tabular-nums text-foreground">{item.value}</div>
            </div>
            <div className="text-[11px] font-medium text-muted-foreground sm:text-right">{item.detail}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="h-full">
          <ProfitMetricsCard profitData={analytics?.profit_period_estimates} />
        </div>
        <div className="h-full">
          <AnalyticsChart data={analytics?.monthly_trends} />
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-bold tracking-tight text-foreground">Recent Transactions</h3>
              <p className="text-sm text-muted-foreground">Latest operations touching payment rails.</p>
            </div>
            <Button asChild variant="ghost" size="sm" className="font-semibold text-primary hover:bg-primary/10">
              <Link href="/admin/transactions">View All</Link>
            </Button>
          </div>
          <PremiumDataTable 
            data={recentTx} 
            columns={transactionColumns} 
            searchKey="reference"
            emptyMessage="Transactions will appear here once admin endpoints return data."
            headerActions={DateFilter}
          />
        </div>
        
        <div className="min-w-0">
          <ProviderBalancesWidget />
        </div>
      </div>
    </div>
  );
}
