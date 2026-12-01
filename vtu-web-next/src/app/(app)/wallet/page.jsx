'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Copy, RefreshCw, Wallet2, ChevronLeft, ChevronRight, Landmark, Sparkles } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { formatDateTime, formatMoney, formatBankDisplayName, getBankAppSearchHint, formatAccountNumber, sortFundingAccounts, getBankStyle } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { LinkBvnNinModal } from '@/components/link-bvn-nin-modal';

export default function WalletPage() {
  const [wallet, setWallet] = useState(null);
  const [ledger, setLedger] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [ledgerFilter, setLedgerFilter] = useState('all');
  const [showKycModal, setShowKycModal] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [walletRes, ledgerRes, accountRes] = await Promise.allSettled([
        apiFetch('/wallet/me'),
        apiFetch('/wallet/ledger'),
        apiFetch('/wallet/bank-transfer-accounts'),
      ]);
      if (walletRes.status === 'fulfilled') setWallet(walletRes.value);
      if (ledgerRes.status === 'fulfilled') setLedger(Array.isArray(ledgerRes.value) ? ledgerRes.value : []);
      if (accountRes.status === 'fulfilled') {
        const accs = Array.isArray(accountRes.value?.accounts) ? accountRes.value.accounts : [];
        setAccounts(accs);
        setActiveIndex(0);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const sortedAccounts = useMemo(() => sortFundingAccounts(accounts), [accounts]);
  const activeAccount = sortedAccounts[activeIndex] || sortedAccounts[0];

  const filteredLedger = useMemo(() => {
    if (ledgerFilter === 'all') return ledger;
    return ledger.filter((item) => String(item.entry_type || '').toLowerCase() === ledgerFilter);
  }, [ledger, ledgerFilter]);

  const copy = async (value) => {
    if (!value) return;
    await navigator.clipboard.writeText(String(value));
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="-mx-4 -my-5 min-h-[calc(100vh-40px)] bg-background px-4 py-5 text-foreground md:-mx-6 md:-my-5 md:px-6 lg:-mx-8 lg:px-8 xl:-mx-10 xl:px-10">
      <div className="space-y-5 pb-28 md:pb-8">
        {/* 1. Brand Header Banner */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-primary to-accent p-5 text-primary-foreground shadow-lg shadow-primary/20 sm:p-6">
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
          <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20">
                <Wallet2 className="h-6 w-6" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-primary-foreground/80">
                  Available Balance
                </div>
                <div className="text-3xl font-extrabold tracking-tight tabular-nums sm:text-4xl">
                  ₦{formatMoney(wallet?.balance || 0)}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowKycModal(true)}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-white px-3.5 py-2 text-xs font-bold text-slate-950 shadow-sm transition hover:bg-white/90"
              >
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                Link NIN / BVN
              </button>
              <button
                type="button"
                onClick={() => load()}
                aria-label="Refresh wallet"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 transition hover:bg-white/25"
              >
                <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
              </button>
            </div>
          </div>

          <div className="relative z-10 mt-5 grid grid-cols-3 gap-2 rounded-2xl bg-black/15 p-2 backdrop-blur-sm">
            {[
              { label: 'Ledger Entries', value: String(ledger.length) },
              { label: 'Bank Accounts', value: String(accounts.length) },
              { label: 'Wallet Status', value: String(wallet?.status || 'active').toUpperCase() },
            ].map((item) => (
              <div key={item.label} className="rounded-xl bg-white/10 px-3 py-2 text-center">
                <div className="text-[10px] font-bold uppercase tracking-wider text-primary-foreground/75">{item.label}</div>
                <div className="mt-0.5 text-sm font-extrabold tabular-nums sm:text-base">{item.value}</div>
              </div>
            ))}
          </div>
        </section>

        {/* 2. Main Grid: Funding Accounts + Ledger */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[400px_minmax(0,1fr)]">
          {/* Instant Funding Accounts */}
          <section className="h-fit min-w-0 space-y-4 rounded-3xl border border-border bg-card p-4 shadow-sm sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold tracking-tight text-foreground">Instant Funding Accounts</h2>
                <p className="text-xs text-muted-foreground">24/7 automated bank transfer accounts</p>
              </div>
              {sortedAccounts.length > 1 && (
                <div className="flex items-center gap-1 rounded-full border border-border bg-background p-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 rounded-full"
                    disabled={activeIndex === 0}
                    onClick={() => { setActiveIndex((prev) => Math.max(0, prev - 1)); setCopied(false); }}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="select-none px-1 text-xs font-bold tabular-nums">
                    {activeIndex + 1}/{sortedAccounts.length}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 rounded-full"
                    disabled={activeIndex === sortedAccounts.length - 1}
                    onClick={() => { setActiveIndex((prev) => Math.min(sortedAccounts.length - 1, prev + 1)); setCopied(false); }}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>

            {sortedAccounts.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {sortedAccounts.map((acc, idx) => {
                  const style = getBankStyle(acc.bank_name);
                  const isSelected = activeIndex === idx;
                  return (
                    <button
                      key={acc.account_number}
                      type="button"
                      onClick={() => { setActiveIndex(idx); setCopied(false); }}
                      className={cn(
                        'flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition',
                        isSelected
                          ? `${style.badgeBg} ${style.borderAccent} shadow-sm ring-1 ring-primary/30`
                          : 'border-border bg-secondary/40 text-muted-foreground hover:bg-secondary'
                      )}
                    >
                      <span className={cn('h-2 w-2 rounded-full', isSelected ? 'bg-primary' : 'bg-muted-foreground/40')} />
                      {style.shortName}
                    </button>
                  );
                })}
              </div>
            )}

            {activeAccount ? (() => {
              const bankName = formatBankDisplayName(activeAccount.bank_name);
              const searchHint = getBankAppSearchHint(activeAccount.bank_name);
              const formattedAccNum = formatAccountNumber(activeAccount.account_number);
              const style = getBankStyle(activeAccount.bank_name);

              return (
                <div className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/5 via-secondary/30 to-transparent p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl font-bold shadow-inner ${style.iconBg}`}>
                        <Landmark className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Bank Name</div>
                        <div className="truncate text-base font-extrabold text-foreground">{bankName}</div>
                      </div>
                    </div>
                    <span className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      Active
                    </span>
                  </div>

                  <div className="mt-3 rounded-xl border border-border bg-background/70 px-3 py-2 text-xs font-medium text-muted-foreground">
                    {searchHint}
                  </div>

                  <div className="mt-4">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Account Number</div>
                    <div className="mt-1 select-all break-all font-mono text-2xl font-black tracking-[0.08em] text-foreground sm:text-3xl sm:tracking-[0.12em]">
                      {formattedAccNum}
                    </div>
                  </div>

                  <div className="mt-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Account Name: <span className="text-primary">{String(activeAccount.account_name || 'Digital Wallet').toUpperCase()}</span>
                  </div>

                  <Button
                    variant={copied ? 'default' : 'secondary'}
                    className={cn(
                      'mt-5 h-11 w-full rounded-2xl text-xs font-bold transition',
                      copied ? 'bg-emerald-600 text-white hover:bg-emerald-600' : 'border border-border bg-background hover:bg-secondary'
                    )}
                    onClick={() => copy(activeAccount.account_number)}
                  >
                    {copied ? (
                      <>
                        <Check className="mr-2 h-4 w-4" />
                        Copied to Clipboard!
                      </>
                    ) : (
                      <>
                        <Copy className="mr-2 h-4 w-4" />
                        Copy Account Number
                      </>
                    )}
                  </Button>
                </div>
              );
            })() : (
              <div className="space-y-3 rounded-2xl border border-dashed border-border bg-secondary/30 p-6 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <Landmark className="h-6 w-6" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-foreground">Activate Virtual Accounts</h4>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Link your NIN or BVN to generate automated 24/7 PalmPay, Moniepoint, and Titan accounts.
                  </p>
                </div>
                <Button onClick={() => setShowKycModal(true)} className="h-10 gap-1.5 rounded-2xl bg-primary px-5 text-xs font-bold">
                  <Sparkles className="h-3.5 w-3.5" />
                  Add NIN / BVN &amp; Activate
                </Button>
              </div>
            )}

            {sortedAccounts.length > 0 && (
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-secondary/30 p-3.5">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                    Need more bank rails?
                  </div>
                  <p className="truncate text-[11px] text-muted-foreground">Link NIN or BVN for additional accounts.</p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowKycModal(true)}
                  className="h-8 shrink-0 rounded-xl border-primary/30 text-xs font-bold text-primary hover:bg-primary/10"
                >
                  Link ID
                </Button>
              </div>
            )}

            <div className="rounded-2xl border border-primary/15 bg-primary/5 p-3.5 text-[11px] leading-relaxed text-muted-foreground">
              <strong className="text-foreground">Privacy Guarantee:</strong> We never store your raw BVN or NIN in plaintext. Verification is routed directly to CBN-licensed banking partners.
            </div>
          </section>

          {/* Wallet Ledger */}
          <section className="min-w-0 space-y-4 rounded-3xl border border-border bg-card p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold tracking-tight text-foreground">Wallet Ledger</h2>
                <p className="text-xs text-muted-foreground">Chronological credits and debits</p>
              </div>
              <div className="flex items-center gap-1.5">
                {[
                  { key: 'all', label: 'All' },
                  { key: 'credit', label: 'Credits' },
                  { key: 'debit', label: 'Debits' },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setLedgerFilter(tab.key)}
                    className={cn(
                      'rounded-xl border px-3 py-1.5 text-xs font-bold transition',
                      ledgerFilter === tab.key
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-background text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredLedger.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-secondary/20 p-8 text-center text-sm text-muted-foreground">
                No ledger records found.
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredLedger.map((item) => {
                  const isCredit = String(item.entry_type || '').toLowerCase() === 'credit';
                  return (
                    <div
                      key={item.id || item.reference}
                      className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-border bg-background p-3.5 transition hover:border-primary/30 sm:p-4"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="break-words text-sm font-bold text-foreground line-clamp-2">
                          {item.description || item.reference || 'Wallet entry'}
                        </div>
                        <div className="mt-1 text-[11px] text-muted-foreground">{formatDateTime(item.created_at)}</div>
                      </div>
                      <div className={cn('shrink-0 font-mono text-sm font-extrabold tabular-nums', isCredit ? 'text-emerald-500' : 'text-rose-500')}>
                        {isCredit ? '+' : '-'}₦{formatMoney(item.amount || 0)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Link BVN / NIN Modal */}
      <LinkBvnNinModal
        open={showKycModal}
        onClose={() => setShowKycModal(false)}
        onSuccess={(newAccounts) => {
          setAccounts(newAccounts);
          setActiveIndex(0);
          load();
        }}
      />
    </div>
  );
}
