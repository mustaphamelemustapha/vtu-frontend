'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, CheckCircle2, Clock, RefreshCw, Search, XCircle } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/page-header';

export default function HistoryPage() {
  const [transactions, setTransactions] = useState([]);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const q = params.get('search') || '';
      if (q) setSearchQuery(q);
    } catch {}
  }, []);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return transactions;
    return transactions.filter((tx) => {
      const meta = tx.meta || {};
      const haystack = [
        tx.reference,
        tx.tx_type,
        tx.network,
        tx.customer,
        tx.recipient_phone,
        tx.status,
        meta.recipient_phone,
        meta.phone_number,
        meta.phone,
        meta.plan_name,
        meta.package_name,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [transactions, searchQuery]);

  const paginatedTransactions = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredTransactions.slice(start, start + itemsPerPage);
  }, [filteredTransactions, currentPage]);

  const totalPages = Math.ceil(filteredTransactions.length / itemsPerPage);


  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [txRes, reportRes] = await Promise.allSettled([
        apiFetch('/transactions/me'),
        apiFetch('/transactions/reports/me'),
      ]);
      if (txRes.status === 'fulfilled') setTransactions(Array.isArray(txRes.value) ? txRes.value : []);
      if (reportRes.status === 'fulfilled') setReports(Array.isArray(reportRes.value) ? reportRes.value : []);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  // Auto-refresh if there are pending transactions
  useEffect(() => {
    const hasPending = transactions.some((tx) => String(tx.status || '').toLowerCase() === 'pending');
    if (!hasPending) return;

    const interval = setInterval(() => {
      load(true).catch(() => {});
    }, 5000);

    return () => clearInterval(interval);
  }, [transactions, load]);

  const summary = useMemo(() => {
    const success = transactions.filter((item) => String(item.status || '').toLowerCase() === 'success').length;
    const pending = transactions.filter((item) => String(item.status || '').toLowerCase() === 'pending').length;
    const total = transactions.reduce((sum, item) => sum + Number(item.amount || 0), 0);
    return { success, pending, total };
  }, [transactions]);

  return (
    <div className="-mx-4 -my-5 min-h-[calc(100vh-40px)] bg-background px-4 py-5 text-foreground md:-mx-6 md:-my-5 md:px-6 lg:-mx-8 lg:px-8 xl:-mx-10 xl:px-10">
      <div className="space-y-6 pb-28 md:pb-8">
      <PageHeader
        eyebrow="History"
        title="Operations timeline"
        description="A clean audit trail for wallet funding, data purchases, and service activity."
        actions={(
          <Button variant="secondary" onClick={() => load()} className="border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground">
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        )}
      />

      <div className="grid gap-4 md:grid-cols-3">
        {[
          { label: 'Successful', value: String(summary.success) },
          { label: 'Pending', value: String(summary.pending) },
          { label: 'Volume', value: `₦${formatMoney(summary.total)}` },
        ].map((item) => (
          <div key={item.label} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">{item.label}</div>
            <div className="mt-2 text-3xl font-extrabold tabular-nums text-foreground">{item.value}</div>
          </div>
        ))}
      </div>

      <Card className="overflow-hidden border border-border bg-card shadow-sm">
        <CardHeader className="flex flex-col gap-3 border-b border-border/70 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-lg font-bold tracking-tight">Transactions</CardTitle>
            <CardDescription>Latest movements from your wallet and service ledger.</CardDescription>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search phone, plan, or ref..."
              className="h-9 w-full rounded-xl border border-border bg-background pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? <div className="p-6 text-center text-sm text-muted-foreground">Loading history...</div> : null}
          {filteredTransactions.length === 0 && !loading ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              {searchQuery ? 'No matching transactions found.' : 'No transactions yet.'}
            </div>
          ) : null}
          
          {filteredTransactions.length > 0 && (
            <div className="divide-y divide-border">
              {paginatedTransactions.map((tx) => {
                const statusLower = String(tx.status || 'pending').toLowerCase();
                const isSuccess = statusLower === 'success' || statusLower === 'delivered' || statusLower === 'completed';
                const isPending = statusLower === 'pending' || statusLower === 'processing';

                const tType = String(tx.tx_type || '').toLowerCase();
                const meta = tx.meta || {};
                const isCredit = tType === 'wallet_fund' || tType === 'fund' || tType === 'referral_bonus' || tType === 'referral' || tType === 'cashback' || tType === 'refund';

                let title = 'Transaction';
                if (tType === 'wallet_fund' || tType === 'fund') title = 'Wallet Funding';
                else if (tType === 'referral_bonus' || tType === 'referral') title = 'Referral Bonus';
                else if (tType === 'data') title = `${(tx.network || meta.network || '').toString().toUpperCase()} Data`.trim();
                else if (tType === 'airtime') title = `${(tx.network || meta.network || '').toString().toUpperCase()} Airtime`.trim();
                else if (tType === 'electricity') title = 'Electricity';
                else if (tType === 'cable') title = 'Cable TV';
                else if (tType === 'exam' || tType === 'exam_pin') title = 'Exam PIN';
                else if (tType) title = tType.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

                const recipient = tx.customer || tx.recipient_phone || meta.recipient_phone || meta.phone_number || meta.phone || meta.smartcard_number || meta.meter_number || '';
                const planLabel = meta.plan_name || meta.package_name || tx.data_plan_code || '';
                const subtitle = [planLabel, recipient].filter(Boolean).join(' • ') || meta.description || 'Wallet movement';

                const d = new Date(tx.created_at || tx.timestamp);
                const dateStr = !isNaN(d.getTime())
                  ? `${d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}, ${d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}`
                  : '—';

                const StatusIcon = isSuccess ? CheckCircle2 : isPending ? Clock : XCircle;
                const statusBadgeClass = isSuccess
                  ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                  : isPending
                    ? 'bg-amber-500/12 text-amber-600 dark:text-amber-400'
                    : 'bg-destructive/12 text-destructive';

                return (
                  <div
                    key={tx.reference || tx.id}
                    className="flex items-center justify-between gap-3 px-4 py-3.5 transition hover:bg-secondary/40 sm:px-6"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          isCredit
                            ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                            : 'bg-primary/10 text-primary'
                        }`}
                      >
                        {isCredit ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-foreground">{title}</div>
                        <div className="truncate text-xs text-muted-foreground">{subtitle}</div>
                        <div className="mt-0.5 truncate font-mono text-[10px] text-muted-foreground/80">
                          REF: {String(tx.reference || '').slice(0, 20)}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <div
                        className={`text-sm font-extrabold tabular-nums ${
                          isCredit ? 'text-emerald-600 dark:text-emerald-400' : 'text-foreground'
                        }`}
                      >
                        {isCredit ? '+' : '-'}₦{formatMoney(tx.amount || 0)}
                      </div>
                      <div className={`mt-1 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold capitalize ${statusBadgeClass}`}>
                        <StatusIcon className="h-3 w-3" />
                        <span>{statusLower}</span>
                      </div>
                      <div className="mt-0.5 text-[10px] text-muted-foreground">{dateStr}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-border px-4 py-3 sm:px-6">
              <Button 
                variant="outline" 
                size="sm" 
                disabled={currentPage === 1} 
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                className="bg-card hover:bg-secondary"
              >
                Previous
              </Button>
              <div className="text-xs font-semibold text-muted-foreground">
                Page {currentPage} of {totalPages}
              </div>
              <Button 
                variant="outline" 
                size="sm" 
                disabled={currentPage === totalPages} 
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                className="bg-card hover:bg-secondary"
              >
                Next
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="mt-6 overflow-hidden border border-border bg-card shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg font-bold tracking-tight">Reports</CardTitle>
          <CardDescription>Service-level issue tracking and support history.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {reports.length === 0 ? <div className="text-sm text-muted-foreground">No support reports yet.</div> : null}
          {reports.map((report) => (
            <div key={report.id} className="rounded-2xl border border-border bg-secondary/40 p-5">
              <div className="flex items-center justify-between gap-3">
                <div className="text-sm font-bold text-foreground uppercase tracking-wide">Report #{report.id}</div>
                <Badge className="px-2 py-0.5 text-[10px] font-black uppercase tracking-widest bg-opacity-10 shadow-none border-transparent" tone={String(report.status || '').toLowerCase() === 'resolved' ? 'success' : 'warning'}>{report.status || 'open'}</Badge>
              </div>
              <div className="mt-3 rounded-xl bg-card p-3 text-[13px] font-medium leading-relaxed text-muted-foreground">{report.message || report.summary || 'Support report details available in backend.'}</div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
    </div>
  );
}
