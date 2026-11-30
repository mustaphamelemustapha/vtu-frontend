'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Clock3,
  Code2,
  Copy,
  Eye,
  EyeOff,
  Gift,
  GraduationCap,
  Landmark,
  LayoutGrid,
  Plus,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Tv2,
  Users,
  Wifi,
  XCircle,
  Zap,
} from 'lucide-react';
import { apiFetch, getProfile } from '@/lib/api';
import { formatDateTime, formatMoney, formatBankDisplayName, getBankAppSearchHint, formatAccountNumber, sortFundingAccounts, getBankStyle } from '@/lib/format';
import { quickActions } from '@/lib/nav';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { MetricCard } from '@/components/metric-card';
import { PageHeader } from '@/components/page-header';
import { buildReferralUrl } from '@/lib/site';
import { LinkBvnNinModal } from '@/components/link-bvn-nin-modal';

function emptyOrRows(value) {
  return Array.isArray(value) ? value : [];
}

const actionDetails = {
  '/buy-data': {
    kicker: 'Most used',
    description: 'Purchase mobile data with a guided flow and clean confirmation.',
    cta: 'Buy data',
    tone: 'from-blue-500/16 via-blue-500/8 to-transparent border-blue-300/70',
    iconTone: 'bg-blue-500 text-white shadow-blue-500/20',
  },
  '/services': {
    kicker: 'Catalog',
    description: 'Browse available VTU services from one organized page.',
    cta: 'Open services',
    tone: 'from-sky-500/14 via-sky-500/7 to-transparent border-sky-300/70',
    iconTone: 'bg-sky-500 text-white shadow-sky-500/20',
  },
  '/wallet': {
    kicker: 'Funding',
    description: 'Check balance, view account details, and fund your wallet.',
    cta: 'Open wallet',
    tone: 'from-emerald-500/14 via-emerald-500/7 to-transparent border-emerald-300/70',
    iconTone: 'bg-emerald-500 text-white shadow-emerald-500/20',
  },
  '/history': {
    kicker: 'Records',
    description: 'Review recent purchases, payments, and transaction status.',
    cta: 'View history',
    tone: 'from-amber-500/14 via-amber-500/7 to-transparent border-amber-300/70',
    iconTone: 'bg-amber-500 text-white shadow-amber-500/20',
  },
  '/referrals': {
    kicker: 'Growth',
    description: 'Share your referral code and track invite activity.',
    cta: 'Open referrals',
    tone: 'from-violet-500/14 via-violet-500/7 to-transparent border-violet-300/70',
    iconTone: 'bg-violet-500 text-white shadow-violet-500/20',
  },
  '/profile': {
    kicker: 'Account',
    description: 'Manage your profile, account details, and security settings.',
    cta: 'View profile',
    tone: 'from-slate-500/12 via-slate-500/6 to-transparent border-border',
    iconTone: 'bg-slate-800 text-white shadow-slate-900/10 dark:bg-slate-200 dark:text-slate-950',
  },
};

export default function DashboardPage() {
  const router = useRouter();
  const profile = getProfile();
  const [summary, setSummary] = useState(null);
  const [fastWallet, setFastWallet] = useState(null);
  const [referrals, setReferrals] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;


  const [refreshing, setRefreshing] = useState(false);
  const [copiedAccountId, setCopiedAccountId] = useState(null);
  const [showKycModal, setShowKycModal] = useState(false);
  const [hideBalance, setHideBalance] = useState(false);

  const load = useCallback(async (quiet = false) => {
    if (!quiet) {
      try {
        const cachedDash = localStorage.getItem('cached_dashboard');
        const cachedRefs = localStorage.getItem('cached_referrals');
        const cachedWallet = localStorage.getItem('cached_wallet');
        let hasCache = false;
        if (cachedDash) { setSummary(JSON.parse(cachedDash)); hasCache = true; }
        if (cachedRefs) { setReferrals(JSON.parse(cachedRefs)); }
        if (cachedWallet) { setFastWallet(JSON.parse(cachedWallet)); hasCache = true; }
        
        if (hasCache) {
          setLoading(false);
          setRefreshing(true);
        } else {
          setLoading(true);
        }
      } catch (e) {
        setLoading(true);
      }
    } else {
      setRefreshing(true);
    }

    apiFetch('/wallet/me').then(val => {
      setFastWallet(val);
      localStorage.setItem('cached_wallet', JSON.stringify(val));
    }).catch(() => {});

    try {
      const [dash, refs] = await Promise.allSettled([
        apiFetch('/dashboard/summary'),
        apiFetch('/referrals/me'),
      ]);
      if (dash.status === 'fulfilled') {
        setSummary(dash.value);
        localStorage.setItem('cached_dashboard', JSON.stringify(dash.value));
      }
      if (refs.status === 'fulfilled') {
        setReferrals(refs.value);
        localStorage.setItem('cached_referrals', JSON.stringify(refs.value));
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const wallet = fastWallet || summary?.wallet || {};
  const txs = emptyOrRows(summary?.transactions);
  
  const paginatedTransactions = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return txs.slice(start, start + itemsPerPage);
  }, [txs, currentPage]);

  const totalPages = Math.ceil(txs.length / itemsPerPage);
  const announcements = emptyOrRows(summary?.announcements).slice(0, 3);
  const bankTransfer = summary?.bank_transfer_accounts || {};
  const sortedFundingAccounts = useMemo(() => sortFundingAccounts(bankTransfer?.accounts || []), [bankTransfer?.accounts]);
  const primaryFundingAccount = sortedFundingAccounts[0] || null;
  const referralCode = referrals?.referral_code || profile?.referral_code || '—';
  const referralLink = buildReferralUrl(referrals?.referral_code || profile?.referral_code || '');
  const quickStats = useMemo(() => [
    { label: 'Wallet balance', value: wallet.balance !== undefined ? `₦${formatMoney(wallet.balance || 0)}` : '₦...', detail: 'Live available balance', icon: CircleDollarSign, tone: 'brand' },
    { label: 'Rewards earned', value: loading && !referrals ? '₦...' : `₦${formatMoney(referrals?.total_earned ?? 0)}`, detail: 'Referral revenue', icon: Gift, tone: 'violet' },
  ], [wallet.balance, referrals?.total_earned, loading, referrals]);

  const copyFundingAccount = useCallback(async (accountNumber) => {
    if (!accountNumber) return;
    try {
      await navigator.clipboard.writeText(String(accountNumber));
      setCopiedAccountId(accountNumber);
      window.setTimeout(() => setCopiedAccountId(null), 1800);
    } catch {
      setCopiedAccountId(null);
    }
  }, []);

  const firstName = String(profile?.full_name || profile?.email || 'User').split(' ')[0];
  const recentTxs = txs.slice(0, 8);

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-8">
      {/* 1. Hero Balance Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-primary to-accent p-5 text-primary-foreground shadow-xl shadow-primary/20 sm:p-7">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-white/10" />

        <div className="relative z-10 flex items-start justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold tracking-tight sm:text-xl">Hi, {firstName}</h1>
            <p className="text-xs text-primary-foreground/80">Welcome back</p>
          </div>
          <button
            type="button"
            onClick={() => load(true)}
            aria-label="Refresh balance and activity"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-primary-foreground transition hover:bg-white/25"
          >
            <RefreshCw className={refreshing ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
          </button>
        </div>

        <div className="relative z-10 mt-5 text-center sm:mt-4">
          <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-primary-foreground/80">
            Main Balance
          </div>
          <div className="mt-1.5 flex items-center justify-center gap-3">
            <span className="text-3xl font-extrabold tracking-tight tabular-nums sm:text-4xl">
              {hideBalance
                ? '••••••••'
                : wallet.balance !== undefined
                  ? `₦${formatMoney(wallet.balance || 0)}`
                  : '₦...'}
            </span>
            <button
              type="button"
              onClick={() => setHideBalance((prev) => !prev)}
              aria-label={hideBalance ? 'Show balance' : 'Hide balance'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-primary-foreground transition hover:bg-white/25"
            >
              {hideBalance ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            </button>
          </div>
          <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-primary-foreground">
            <Gift className="h-3.5 w-3.5" />
            <span>
              REWARDS:{' '}
              {hideBalance
                ? '••••'
                : loading && !referrals
                  ? '₦...'
                  : `₦${formatMoney(referrals?.total_earned ?? 0)}`}
            </span>
          </div>
        </div>
      </section>

      {/* 2. Primary Action Pills */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4">
        <Link
          href="/wallet"
          className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-primary px-4 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-md shadow-primary/20 transition hover:opacity-95 sm:h-13 sm:text-sm"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/20">
            <Plus className="h-3.5 w-3.5" />
          </span>
          <span>Add Money</span>
        </Link>
        <Link
          href="/history"
          className="flex h-12 items-center justify-center gap-2 rounded-2xl border border-primary/20 bg-primary/10 px-4 text-xs font-bold uppercase tracking-wider text-primary transition hover:bg-primary/15 sm:h-13 sm:text-sm"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/15">
            <Clock3 className="h-3.5 w-3.5" />
          </span>
          <span>History</span>
        </Link>
      </section>

      {/* 3. Services Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
            Services
          </h2>
          <Link
            href="/services"
            className="inline-flex items-center gap-0.5 text-xs font-bold uppercase tracking-wider text-primary hover:underline"
          >
            <span>All</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-4 gap-3 rounded-3xl border border-border bg-card p-4 shadow-sm sm:gap-5 sm:p-6">
          {[
            { label: 'Data', href: '/buy-data', icon: Wifi, badge: 'bg-violet-500 text-white shadow-violet-500/25' },
            { label: 'Airtime', href: '/airtime', icon: Smartphone, badge: 'bg-blue-500 text-white shadow-blue-500/25' },
            { label: 'Electricity', href: '/electricity', icon: Zap, badge: 'bg-amber-500 text-white shadow-amber-500/25' },
            { label: 'Cable TV', href: '/cable-tv', icon: Tv2, badge: 'bg-emerald-500 text-white shadow-emerald-500/25' },
            { label: 'Exam PINs', href: '/exam-pins', icon: GraduationCap, badge: 'bg-orange-500 text-white shadow-orange-500/25' },
            { label: 'Referrals', href: '/referrals', icon: Users, badge: 'bg-rose-500 text-white shadow-rose-500/25' },
            { label: 'API Portal', href: '/developer', icon: Code2, badge: 'bg-cyan-500 text-white shadow-cyan-500/25' },
            { label: 'More', href: '/services', icon: LayoutGrid, badge: 'bg-slate-600 text-white shadow-slate-600/25 dark:bg-slate-700' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group flex flex-col items-center gap-2 rounded-2xl p-1.5 text-center transition hover:bg-secondary/70 sm:p-2.5"
              >
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-full shadow-md transition-transform duration-200 group-hover:scale-105 sm:h-14 sm:w-14 ${item.badge}`}
                >
                  <Icon className="h-5 w-5 sm:h-6 sm:w-6" />
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wide text-foreground/90 sm:text-xs">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 4. Instant Top-up Accounts */}
      <section className="space-y-3">
        <div className="flex flex-col gap-2 px-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
              Instant Top-up Accounts
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Transfer to any dedicated bank account below — your wallet credits automatically in seconds.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowKycModal(true)}
              className="h-8 gap-1.5 rounded-xl border-primary/30 bg-primary/5 text-xs font-semibold text-primary shadow-none hover:bg-primary/10"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Link NIN / BVN
            </Button>
            <Link href="/wallet" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
              Wallet &amp; Ledger <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>

        {sortedFundingAccounts.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {sortedFundingAccounts.map((acc, i) => {
              const bankName = formatBankDisplayName(acc.bank_name);
              const searchHint = getBankAppSearchHint(acc.bank_name);
              const formattedAccNum = formatAccountNumber(acc.account_number);
              const style = getBankStyle(acc.bank_name);
              const isCopied = copiedAccountId === acc.account_number;

              return (
                <div
                  key={acc.account_number}
                  className="flex flex-col justify-between rounded-2xl border border-border bg-card p-4 shadow-sm transition hover:border-primary/40"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-bold ${style.iconBg}`}>
                          <Landmark className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold text-foreground">{bankName}</div>
                          <div className="truncate text-[11px] text-muted-foreground">{searchHint}</div>
                        </div>
                      </div>
                      {i === 0 ? (
                        <Badge className="shrink-0 border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-600 shadow-none dark:text-emerald-400">
                          FASTEST
                        </Badge>
                      ) : null}
                    </div>

                    <div className="mt-3.5 flex items-center justify-between gap-2 rounded-xl bg-secondary/70 px-3 py-2.5">
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Account Number</div>
                        <div className="font-mono text-lg font-extrabold tracking-wider text-foreground select-all">
                          {formattedAccNum}
                        </div>
                      </div>
                      <Button
                        variant={isCopied ? 'default' : 'secondary'}
                        size="sm"
                        className={`h-8 rounded-lg px-3 text-xs font-bold ${
                          isCopied ? 'bg-emerald-600 text-white hover:bg-emerald-600' : ''
                        }`}
                        onClick={() => copyFundingAccount(acc.account_number)}
                      >
                        {isCopied ? (
                          <>
                            <Check className="mr-1 h-3.5 w-3.5" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="mr-1 h-3.5 w-3.5" />
                            Copy
                          </>
                        )}
                      </Button>
                    </div>
                  </div>

                  {acc.account_name ? (
                    <div className="mt-2.5 truncate text-[11px] text-muted-foreground">
                      Name: <span className="font-semibold text-foreground/90">{acc.account_name}</span>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-primary/30 bg-primary/5 p-6 text-center text-sm">
            <p className="font-semibold text-foreground">Dedicated Virtual Accounts Not Generated</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {bankTransfer?.message || 'Link your NIN or BVN once to instantly get your dedicated bank accounts.'}
            </p>
            <Button
              size="sm"
              onClick={() => setShowKycModal(true)}
              className="mt-3 gap-1.5 rounded-xl font-bold shadow-sm"
            >
              <ShieldCheck className="h-4 w-4" />
              Link NIN / BVN &amp; Activate Accounts
            </Button>
          </div>
        )}
      </section>

      {/* 5. Recent Activity Ledger */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
            Recent Activity
          </h2>
          <Link
            href="/history"
            className="inline-flex items-center gap-0.5 text-xs font-bold uppercase tracking-wider text-primary hover:underline"
          >
            <span>History</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
          {loading ? (
            <div className="p-6 text-center text-sm text-muted-foreground">Loading transactions...</div>
          ) : recentTxs.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              No recent activity yet. Fund your wallet or buy data to see transactions here.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {recentTxs.map((tx) => {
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
                const subtitleParts = [planLabel, recipient].filter(Boolean);
                const subtitle = subtitleParts.join(' • ') || meta.description || 'Wallet movement';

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
                    className="flex items-center justify-between gap-3 px-4 py-3.5 transition hover:bg-secondary/40 sm:px-5"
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
                          REF: {String(tx.reference || '').slice(0, 18)}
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
        </div>
      </section>

      <LinkBvnNinModal
        open={showKycModal}
        onClose={() => setShowKycModal(false)}
        onSuccess={() => load(true)}
      />
    </div>
  );
}
