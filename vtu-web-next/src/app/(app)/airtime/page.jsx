'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Smartphone, Wallet } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { PremiumReceipt } from '@/components/service-ui';

function stringifyList(items) {
  return Array.isArray(items) ? items.map((item) => String(item || '').trim()).filter(Boolean) : [];
}

function normalizePhone(value) {
  return String(value || '').replace(/\D/g, '');
}

function validNigerianPhone(value) {
  const digits = normalizePhone(value);
  return /^0[789][01]\d{8}$/.test(digits) || /^234[789][01]\d{8}$/.test(digits);
}

const QUICK_AMOUNTS = [100, 200, 500, 1000, 2000, 5000];
const RECENT_KEY = 'axis_recent_airtime_phones';

export default function AirtimePage() {
  const [catalog, setCatalog] = useState(null);
  const [wallet, setWallet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [network, setNetwork] = useState('');
  const [phone, setPhone] = useState('');
  const [amount, setAmount] = useState('');
  const [recentPhones, setRecentPhones] = useState([]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
      if (Array.isArray(saved)) setRecentPhones(saved.slice(0, 5));
    } catch {}
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [catalogRes, walletRes] = await Promise.allSettled([apiFetch('/services/catalog'), apiFetch('/wallet/me')]);
      if (catalogRes.status === 'fulfilled') setCatalog(catalogRes.value);
      if (walletRes.status === 'fulfilled') setWallet(walletRes.value);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const networks = stringifyList(catalog?.airtime_networks).map((item) => item.toLowerCase());

  useEffect(() => {
    if (!network && networks.length) setNetwork(networks[0]);
  }, [network, networks]);

  const walletBalance = Number(wallet?.balance ?? 0);
  const parsedAmount = Number.parseFloat(amount || '0');
  const cleanPhone = normalizePhone(phone);
  const phoneError = cleanPhone && !validNigerianPhone(phone) ? 'Enter a valid Nigerian phone number.' : '';
  const amountError = amount && (!Number.isFinite(parsedAmount) || parsedAmount <= 0) ? 'Enter a valid airtime amount.' : '';
  const isBalanceInsufficient = Boolean(wallet && Number.isFinite(parsedAmount) && parsedAmount > walletBalance);
  const canSubmit = Boolean(network && cleanPhone && !phoneError && Number.isFinite(parsedAmount) && parsedAmount > 0 && !busy && !isBalanceInsufficient);

  const submit = async () => {
    if (!canSubmit) return;
    setBusy(true);
    setMessage('');
    try {
      const res = await apiFetch('/services/airtime/purchase', {
        method: 'POST',
        body: JSON.stringify({ network, phone_number: cleanPhone, amount: parsedAmount }),
      });
      setMessage(`Airtime delivered! Reference: ${res?.reference || '—'}`);
      try {
        const next = [cleanPhone, ...recentPhones.filter((p) => p !== cleanPhone)].slice(0, 5);
        setRecentPhones(next);
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {}
      setAmount('');
      load();
    } catch (err) {
      setMessage(err?.message || 'Unable to complete airtime purchase right now.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="-mx-4 -my-5 min-h-[calc(100vh-40px)] bg-background px-4 py-5 text-foreground md:-mx-6 md:-my-5 md:px-6 lg:-mx-8 lg:px-8 xl:-mx-10 xl:px-10">
      <div className="space-y-5 pb-36 md:pb-8">
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-4">
            {/* 1. Brand Header Banner + Integrated Network Selector */}
            <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-primary to-accent p-5 text-primary-foreground shadow-lg shadow-primary/20">
              <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/10" />
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20">
                    <Smartphone className="h-5 w-5" />
                  </div>
                  <div>
                    <h1 className="text-lg font-extrabold tracking-tight sm:text-xl">Airtime Top-up</h1>
                    <p className="text-xs text-primary-foreground/85">Instant airtime recharge for all Nigerian networks</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-2 rounded-2xl bg-white/15 px-3 py-1.5 text-xs font-bold backdrop-blur-sm">
                    <Wallet className="h-3.5 w-3.5" />
                    <span className="tabular-nums">{wallet ? `₦${formatMoney(walletBalance)}` : '₦...'}</span>
                    <Link href="/wallet" className="ml-1 rounded-lg bg-white/25 px-2 py-0.5 text-[11px] hover:bg-white/35">
                      + Fund
                    </Link>
                  </div>
                  <button
                    type="button"
                    onClick={load}
                    aria-label="Refresh airtime networks"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 transition hover:bg-white/25"
                  >
                    <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
                  </button>
                </div>
              </div>

              {/* Network Selector Pills inside Banner */}
              <div className="relative z-10 mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-black/15 p-1.5 backdrop-blur-sm sm:grid-cols-4">
                {networks.map((item) => {
                  const isActive = network === item;
                  const label = item === '9mobile' ? '9mobile' : item.toUpperCase();
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setNetwork(item)}
                      className={cn(
                        'flex items-center justify-center gap-2 rounded-xl px-2 py-2 text-xs font-bold transition',
                        isActive
                          ? 'bg-white text-slate-950 shadow-sm'
                          : 'text-primary-foreground/90 hover:bg-white/15'
                      )}
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-0.5">
                        <Image
                          src={`/brand/networks/${item}.png`}
                          alt={label}
                          width={20}
                          height={20}
                          className="h-full w-full object-contain"
                          unoptimized
                        />
                      </span>
                      <span className="truncate">{label}</span>
                    </button>
                  );
                })}
                {!networks.length ? (
                  <div className="col-span-full rounded-xl bg-white/10 px-3 py-2 text-center text-xs text-primary-foreground/85">
                    Loading networks...
                  </div>
                ) : null}
              </div>
            </section>

            {/* 2. Phone & Amount Card */}
            <section className="space-y-5 rounded-3xl border border-border bg-card p-5 shadow-sm">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="airtime-phone" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Recipient Phone Number
                  </label>
                  <span className="text-[11px] font-medium text-muted-foreground">Format: 080... or 234...</span>
                </div>
                <Input
                  id="airtime-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  inputMode="tel"
                  placeholder="08012345678"
                  className="h-12 rounded-2xl border-border bg-background font-mono text-base tracking-wider focus-visible:border-primary focus-visible:ring-primary/30"
                />
                {phoneError ? <p className="text-xs font-medium text-destructive">{phoneError}</p> : null}

                {recentPhones.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[11px] font-medium text-muted-foreground">Recent:</span>
                    {recentPhones.map((entry) => (
                      <button
                        key={entry}
                        type="button"
                        onClick={() => setPhone(entry)}
                        className="rounded-full border border-border bg-secondary/50 px-2.5 py-1 font-mono text-[11px] font-medium text-foreground transition hover:border-primary/40 hover:bg-secondary"
                      >
                        {entry}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2.5 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <label htmlFor="airtime-amount" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Amount (NGN)
                  </label>
                  <span className={cn('text-[11px] font-medium', amountError || isBalanceInsufficient ? 'text-destructive' : 'text-muted-foreground')}>
                    {amountError || (isBalanceInsufficient ? `Insufficient balance (₦${formatMoney(walletBalance)})` : 'Tap a quick amount or type')}
                  </span>
                </div>
                <Input
                  id="airtime-amount"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  inputMode="decimal"
                  placeholder="500"
                  className="h-12 rounded-2xl border-border bg-background font-mono text-base tracking-wider focus-visible:border-primary focus-visible:ring-primary/30"
                />
                <div className="grid grid-cols-3 gap-2 pt-1 sm:grid-cols-6">
                  {QUICK_AMOUNTS.map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setAmount(String(val))}
                      className={cn(
                        'rounded-2xl border py-2.5 text-xs font-bold tabular-nums transition',
                        Number(amount) === val
                          ? 'border-primary bg-primary text-primary-foreground shadow-sm shadow-primary/20'
                          : 'border-border bg-background text-foreground hover:border-primary/40 hover:bg-secondary'
                      )}
                    >
                      ₦{val.toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          </div>

          <div className="sticky top-6 h-fit">
            <PremiumReceipt
              title="Airtime purchase"
              items={[
                { label: 'Network', value: network ? (network === '9mobile' ? '9mobile' : network.toUpperCase()) : '—' },
                { label: 'Phone', value: cleanPhone || '—' },
                { label: 'Amount', value: `₦${Number.isFinite(parsedAmount) && parsedAmount > 0 ? formatMoney(parsedAmount) : '0.00'}` },
                { label: 'Wallet balance', value: `₦${formatMoney(wallet?.balance || 0)}` }
              ]}
              total={Number.isFinite(parsedAmount) && parsedAmount > 0 ? formatMoney(parsedAmount) : '0.00'}
              totalLabel="Total Cost"
              buttonText="Buy Airtime"
              onConfirm={submit}
              isBusy={busy}
              disabled={!canSubmit}
              errorMessage={message}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
