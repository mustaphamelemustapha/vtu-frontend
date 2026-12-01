'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Check, Loader2, Lock, RefreshCw, ShieldCheck, Smartphone, Wallet, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { apiFetch } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { PremiumReceipt } from '@/components/service-ui';
import { TransactionReceiptModal } from '@/components/transaction-receipt-modal';
import { buildTransactionReceipt, downloadReceipt, shareReceipt } from '@/lib/receipt';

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

const NETWORK_TABS = [
  { key: 'mtn', label: 'MTN' },
  { key: 'airtel', label: 'Airtel' },
  { key: 'glo', label: 'Glo' },
  { key: '9mobile', label: '9mobile' },
];

const QUICK_AMOUNTS = [100, 200, 500, 1000, 2000, 5000];
const RECENT_KEY = 'axis_recent_airtime_phones';

export default function AirtimePage() {
  const [catalog, setCatalog] = useState(null);
  const [wallet, setWallet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [network, setNetwork] = useState('mtn');
  const [phone, setPhone] = useState('');
  const [amount, setAmount] = useState('');
  const [recentPhones, setRecentPhones] = useState([]);
  const [receipt, setReceipt] = useState(null);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [verifyingPin, setVerifyingPin] = useState(false);
  const [pinNotSet, setPinNotSet] = useState(false);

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

  const catalogNetworks = stringifyList(catalog?.airtime_networks).map((item) => item.toLowerCase());
  const networks = catalogNetworks.length ? catalogNetworks : NETWORK_TABS.map((t) => t.key);

  useEffect(() => {
    if (networks.length && !networks.includes(network)) {
      setNetwork(networks[0]);
    }
  }, [network, networks]);

  const walletBalance = Number(wallet?.balance ?? 0);
  const parsedAmount = Number.parseFloat(amount || '0');
  const cleanPhone = normalizePhone(phone);
  const phoneError = cleanPhone && !validNigerianPhone(phone) ? 'Enter a valid Nigerian phone number.' : '';
  const amountError = amount && (!Number.isFinite(parsedAmount) || parsedAmount <= 0) ? 'Enter a valid airtime amount.' : '';
  const isBalanceInsufficient = Boolean(wallet && Number.isFinite(parsedAmount) && parsedAmount > walletBalance);
  const canSubmit = Boolean(network && cleanPhone && !phoneError && Number.isFinite(parsedAmount) && parsedAmount > 0 && !busy && !isBalanceInsufficient);
  const networkLabel = network === '9mobile' ? '9mobile' : (network || 'MTN').toUpperCase();

  const openCheckoutModal = useCallback(() => {
    setPin('');
    setPinError('');
    setPinNotSet(false);
    setMessage('');
    setShowCheckoutModal(true);
  }, []);

  const submit = async () => {
    if (!canSubmit) return;
    setBusy(true);
    setMessage('');
    try {
      const res = await apiFetch('/services/airtime/purchase', {
        method: 'POST',
        body: JSON.stringify({ network, phone_number: cleanPhone, amount: parsedAmount }),
      });
      const rec = buildTransactionReceipt({
        service: `${networkLabel} Airtime`,
        status: 'success',
        message: res?.message || 'Your airtime recharge was delivered instantly.',
        amount: parsedAmount,
        reference: res?.reference || `AIR-${Date.now()}`,
        phone: cleanPhone,
        customer: cleanPhone,
        meta: [
          { label: 'Network', value: networkLabel },
          { label: 'Recipient Phone', value: cleanPhone },
          { label: 'Amount Paid', value: `₦${formatMoney(parsedAmount)}` },
          { label: 'Status', value: 'Delivered / Successful' },
          { label: 'Payment Method', value: 'Wallet Balance' },
        ],
      });
      setReceipt(rec);
      setShowReceiptModal(true);
      try {
        const next = [cleanPhone, ...recentPhones.filter((p) => p !== cleanPhone)].slice(0, 5);
        setRecentPhones(next);
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {}
      load();
    } catch (err) {
      setMessage(err?.message || 'Unable to complete airtime purchase right now.');
    } finally {
      setBusy(false);
    }
  };

  const verifyPinAndPurchase = async (event) => {
    if (event) event.preventDefault();
    if (!canSubmit || verifyingPin) return;
    const cleanPin = pin.replace(/\D/g, '').slice(0, 4);
    if (cleanPin.length !== 4) {
      setPinError('Enter your 4-digit transaction PIN.');
      return;
    }
    setVerifyingPin(true);
    setPinError('');
    setPinNotSet(false);
    try {
      await apiFetch('/security/pin/verify', {
        method: 'POST',
        body: JSON.stringify({ pin: cleanPin }),
      });
      setShowCheckoutModal(false);
      setPin('');
      await submit();
    } catch (err) {
      const msg = String(err?.message || '');
      if (err?.status === 404 || msg.toLowerCase().includes('not set')) {
        setPinNotSet(true);
        setPinError('Transaction PIN is not set yet. Set your 4-digit PIN in Security first.');
      } else {
        setPinError(msg || 'Incorrect PIN, try again.');
      }
    } finally {
      setVerifyingPin(false);
    }
  };

  return (
    <div className="-mx-4 -my-5 min-h-[calc(100vh-40px)] bg-background px-4 py-5 text-foreground md:-mx-6 md:-my-5 md:px-6 lg:-mx-8 lg:px-8 xl:-mx-10 xl:px-10">
      <div className="space-y-5 pb-40 lg:pb-32 xl:pb-8">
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
                    <p className="text-xs text-primary-foreground/85">Buy instant airtime recharge</p>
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
              <div className="relative z-10 mt-4 grid grid-cols-4 gap-1.5 rounded-2xl bg-black/15 p-1.5 backdrop-blur-sm sm:gap-2">
                {networks.map((item) => {
                  const isActive = network === item;
                  const label = item === '9mobile' ? '9mobile' : item.toUpperCase();
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => {
                        setNetwork(item);
                        if (message) setMessage('');
                      }}
                      className={cn(
                        'flex flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[11px] font-bold transition sm:flex-row sm:gap-2 sm:px-2 sm:text-xs',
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
              </div>
            </section>

            {/* 2. Full-width Phone Number Input */}
            <section className="space-y-2">
              <Input
                id="airtime-phone"
                type="tel"
                inputMode="tel"
                placeholder="090 0000 0000"
                value={phone}
                onChange={(e) => {
                  const nextPhone = e.target.value;
                  setPhone(nextPhone);
                  if (message) setMessage('');
                  if (Number.isFinite(parsedAmount) && parsedAmount > 0 && validNigerianPhone(nextPhone) && !isBalanceInsufficient) {
                    openCheckoutModal();
                  }
                }}
                disabled={busy}
                className="h-13 rounded-2xl border-border bg-card px-4 font-mono text-lg font-bold tracking-wider text-foreground placeholder:text-muted-foreground/60 focus-visible:border-primary focus-visible:ring-primary/20"
              />
              {phoneError ? <p className="px-1 text-xs font-medium text-destructive">{phoneError}</p> : null}
              {recentPhones.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {recentPhones.map((entry) => (
                    <button
                      key={entry}
                      type="button"
                      onClick={() => {
                        setPhone(entry);
                        if (message) setMessage('');
                        if (Number.isFinite(parsedAmount) && parsedAmount > 0 && validNigerianPhone(entry) && !isBalanceInsufficient) {
                          openCheckoutModal();
                        }
                      }}
                      className="rounded-full border border-border bg-card px-3 py-1 font-mono text-xs font-medium text-foreground transition hover:border-primary/40 hover:bg-secondary"
                    >
                      {entry}
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* 3. Airtime Balance Check Dial Strip */}
            <section className="flex items-center gap-3 overflow-hidden rounded-2xl border border-border bg-card p-1.5 pr-4 shadow-sm">
              <div className="shrink-0 rounded-xl bg-primary px-3 py-1.5 text-[11px] font-bold leading-tight text-primary-foreground">
                <div>Balance?</div>
                <div className="text-[10px] font-medium opacity-85">Dial code</div>
              </div>
              <div className="font-mono text-xs font-extrabold tracking-wide text-rose-500 sm:text-sm">
                *310#
              </div>
            </section>

            {/* 4. Custom Amount Input + Sharp Quick Amount Cards */}
            <section className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Select or Enter Amount</span>
                <span className={cn('text-xs font-medium', amountError || isBalanceInsufficient ? 'text-destructive' : 'text-muted-foreground')}>
                  {amountError || (isBalanceInsufficient ? `Insufficient balance (₦${formatMoney(walletBalance)})` : 'NGN')}
                </span>
              </div>

              <Input
                id="airtime-amount"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (message) setMessage('');
                }}
                inputMode="decimal"
                placeholder="Enter amount (e.g. 500)"
                disabled={busy}
                className="h-13 rounded-2xl border-border bg-card px-4 font-mono text-lg font-bold tracking-wider text-foreground placeholder:text-muted-foreground/60 focus-visible:border-primary focus-visible:ring-primary/20"
              />

              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
                {QUICK_AMOUNTS.map((val) => {
                  const isActive = Number(amount) === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => {
                        setAmount(String(val));
                        if (message) setMessage('');
                        if (cleanPhone && !phoneError && walletBalance >= val) {
                          openCheckoutModal();
                        }
                      }}
                      className={cn(
                        'group relative flex flex-col overflow-hidden rounded-2xl border text-center transition-all duration-150',
                        isActive
                          ? 'border-primary bg-primary/5 ring-2 ring-primary/30 shadow-md'
                          : 'border-border bg-card hover:border-primary/40 hover:shadow-sm'
                      )}
                    >
                      {isActive && (
                        <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                          <Check className="h-2.5 w-2.5" />
                        </span>
                      )}
                      <div className="flex flex-1 flex-col items-center justify-center px-2 py-3.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                          Instant
                        </span>
                        <span className="mt-0.5 text-lg font-extrabold tracking-tight tabular-nums text-foreground">
                          ₦{val.toLocaleString()}
                        </span>
                      </div>
                      <div
                        className={cn(
                          'w-full py-1 text-[10px] font-bold uppercase tracking-wider',
                          isActive ? 'bg-primary text-primary-foreground' : 'bg-primary/10 text-primary'
                        )}
                      >
                        {networkLabel}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          <div className="sticky top-6 h-fit">
            <PremiumReceipt
              title={`${networkLabel} Airtime`}
              items={[
                { label: 'Network', value: networkLabel },
                { label: 'Phone', value: cleanPhone || '—' },
                { label: 'Amount', value: `₦${Number.isFinite(parsedAmount) && parsedAmount > 0 ? formatMoney(parsedAmount) : '0.00'}` },
                { label: 'Wallet balance', value: `₦${formatMoney(walletBalance)}` }
              ]}
              total={Number.isFinite(parsedAmount) && parsedAmount > 0 ? formatMoney(parsedAmount) : '0.00'}
              totalLabel="Total Cost"
              buttonText={
                isBalanceInsufficient
                  ? `Insufficient Balance (₦${formatMoney(walletBalance)})`
                  : 'Confirm & Purchase'
              }
              onConfirm={openCheckoutModal}
              isBusy={busy}
              disabled={!canSubmit}
              errorMessage={message}
            />
          </div>
        </div>
      </div>

      {/* Mobile & Tablet Sticky Action Bar (above footer taskbar) */}
      {(Number.isFinite(parsedAmount) && parsedAmount > 0) && (
        <div className="fixed inset-x-0 bottom-[calc(58px+env(safe-area-inset-bottom))] z-[45] border-t border-border bg-card/95 px-4 py-3 shadow-[0_-12px_32px_rgba(0,0,0,0.2)] backdrop-blur-md lg:bottom-0 xl:hidden">
          <div className="mx-auto flex max-w-lg items-center gap-3">
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-medium text-muted-foreground">
                {networkLabel} Airtime {cleanPhone ? `• ${cleanPhone}` : ''}
              </div>
              <div className="mt-0.5 text-lg font-extrabold tracking-tight tabular-nums text-foreground">
                ₦{formatMoney(parsedAmount)}
              </div>
            </div>
            {isBalanceInsufficient ? (
              <Link
                href="/wallet"
                className="flex h-11 shrink-0 items-center gap-1.5 rounded-2xl bg-amber-600 px-4 text-xs font-bold text-white shadow-lg shadow-amber-600/25 transition hover:bg-amber-700"
              >
                <Wallet className="h-4 w-4" />
                Fund Wallet
              </Link>
            ) : (
              <Button
                className="h-11 shrink-0 rounded-2xl bg-primary px-5 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/25 transition hover:bg-primary/90 active:scale-[0.98]"
                onClick={openCheckoutModal}
                disabled={!canSubmit}
              >
                {busy ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Processing...
                  </>
                ) : !cleanPhone || phoneError ? (
                  'Enter Phone'
                ) : (
                  <>
                    Buy Airtime
                    <ArrowRight className="ml-1.5 h-4 w-4" />
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Order Confirmation & 4-Digit PIN Modal */}
      <AnimatePresence>
        {showCheckoutModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
            onClick={() => !verifyingPin && !busy && setShowCheckoutModal(false)}
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-3xl border border-border bg-card p-6 shadow-2xl sm:rounded-3xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-primary">
                    Confirm Airtime Purchase
                  </div>
                  <h3 className="mt-1 text-lg font-extrabold text-foreground">
                    {networkLabel} Airtime
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCheckoutModal(false)}
                  disabled={verifyingPin || busy}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-secondary text-muted-foreground transition hover:text-foreground"
                  aria-label="Close checkout"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 space-y-2.5 rounded-2xl border border-border bg-secondary/40 p-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Recipient</span>
                  <span className="font-mono font-bold text-foreground">{cleanPhone || '—'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Wallet Balance</span>
                  <span className="font-semibold tabular-nums text-foreground">₦{formatMoney(walletBalance)}</span>
                </div>
                <div className="flex items-center justify-between border-t border-dashed border-border pt-2.5">
                  <span className="font-semibold text-muted-foreground">Total Cost</span>
                  <span className="text-2xl font-extrabold tabular-nums text-primary">₦{formatMoney(parsedAmount || 0)}</span>
                </div>
              </div>

              {isBalanceInsufficient ? (
                <div className="mt-4 space-y-3">
                  <p className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs font-medium text-amber-600 dark:text-amber-400">
                    Insufficient balance. You need ₦{formatMoney(parsedAmount - walletBalance)} more to complete this purchase.
                  </p>
                  <Link
                    href="/wallet"
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-amber-600 text-sm font-bold text-white shadow-md hover:bg-amber-700"
                  >
                    <Wallet className="h-4 w-4" />
                    Fund Wallet
                  </Link>
                </div>
              ) : (
                <form onSubmit={verifyPinAndPurchase} className="mt-4 space-y-4">
                  <div className="space-y-2">
                    <label htmlFor="airtime-checkout-pin" className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <Lock className="h-3.5 w-3.5 text-primary" />
                        Enter 4-Digit PIN
                      </span>
                      <Link href="/reset-pin" className="text-[11px] font-semibold text-primary hover:underline">
                        Forgot PIN?
                      </Link>
                    </label>
                    <Input
                      id="airtime-checkout-pin"
                      type="password"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      autoFocus
                      maxLength={4}
                      placeholder="••••"
                      value={pin}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                        setPin(digits);
                        if (pinError) setPinError('');
                      }}
                      disabled={verifyingPin || busy}
                      className="h-13 rounded-2xl border-border bg-background text-center font-mono text-2xl font-extrabold tracking-[0.6em] focus-visible:border-primary focus-visible:ring-primary/30"
                    />
                  </div>

                  {pinError && (
                    <div className="rounded-2xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive">
                      <div>{pinError}</div>
                      {pinNotSet && (
                        <Link href="/reset-pin" className="mt-1 inline-block font-bold underline">
                          Set Transaction PIN →
                        </Link>
                      )}
                    </div>
                  )}

                  <Button
                    type="submit"
                    disabled={pin.length !== 4 || verifyingPin || busy}
                    className="h-12 w-full rounded-2xl bg-primary text-sm font-bold text-primary-foreground shadow-lg shadow-primary/25 transition hover:bg-primary/90 active:scale-[0.98]"
                  >
                    {verifyingPin || busy ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        {verifyingPin ? 'Verifying PIN...' : 'Processing...'}
                      </>
                    ) : (
                      <>
                        Confirm & Pay ₦{formatMoney(parsedAmount || 0)}
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </>
                    )}
                  </Button>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Processing Overlay */}
      <AnimatePresence>
        {busy && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[300] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 10 }}
              className="w-full max-w-sm space-y-5 rounded-[32px] border border-border/60 bg-card p-7 text-center shadow-2xl"
            >
              <div className="relative mx-auto flex h-20 w-20 items-center justify-center">
                <div className="absolute inset-0 animate-ping rounded-full bg-primary/20" />
                <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-primary/80 shadow-lg shadow-primary/25">
                  <Loader2 className="h-8 w-8 animate-spin text-primary-foreground" />
                </div>
              </div>
              <div className="space-y-1.5">
                <h3 className="text-xl font-bold tracking-tight text-foreground">Processing Airtime Purchase</h3>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Sending <span className="font-semibold text-foreground">₦{formatMoney(parsedAmount || 0)}</span> {networkLabel} airtime to{' '}
                  <span className="font-mono font-semibold text-foreground">{cleanPhone}</span>...
                </p>
              </div>
              <div className="flex items-center justify-center gap-1.5 rounded-2xl border border-border/40 bg-secondary/60 p-3 text-[11px] font-medium text-muted-foreground">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-500" />
                <span>256-bit encrypted telecom routing. Please hold on.</span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Receipt Modal */}
      <TransactionReceiptModal
        open={showReceiptModal}
        receipt={receipt}
        onClose={() => {
          setShowReceiptModal(false);
          setAmount('');
          setPhone('');
        }}
        onDownload={(node) => downloadReceipt(receipt, node)}
        onShare={(node) => shareReceipt(receipt, node)}
      />
    </div>
  );
}
