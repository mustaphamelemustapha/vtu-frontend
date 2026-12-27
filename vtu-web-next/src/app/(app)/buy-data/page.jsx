'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, RefreshCw, Wallet, Plus, AlertTriangle, ShieldCheck, Loader2, Wifi, Check, Search, Lock, X } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { NetworkCard, PremiumReceipt, PlanCard } from '@/components/service-ui';
import { TransactionReceiptModal } from '@/components/transaction-receipt-modal';
import { buildTransactionReceipt, downloadReceipt, shareReceipt } from '@/lib/receipt';
import { AnimatePresence, motion } from 'framer-motion';

const NETWORK_ORDER = ['mtn', 'airtel', 'glo', '9mobile'];
const NETWORK_TABS = [
  { key: 'mtn', label: 'MTN' },
  { key: 'airtel', label: 'Airtel' },
  { key: 'glo', label: 'Glo' },
  { key: '9mobile', label: '9mobile' },
];

function normalizeNetwork(value) {
  const raw = String(value || '').trim().toLowerCase();
  if (!raw) return '';
  if (raw.includes('9mobile') || raw.includes('etisalat') || raw === '9') return '9mobile';
  if (raw.includes('mtn')) return 'mtn';
  if (raw.includes('airtel')) return 'airtel';
  if (raw.includes('glo') || raw.includes('globacom')) return 'glo';
  return raw;
}

function networkLabel(value) {
  const normalized = normalizeNetwork(value);
  if (!normalized) return 'Other';
  if (normalized === '9mobile') return '9mobile';
  return normalized.toUpperCase();
}

function phoneDigits(value) {
  return String(value || '').replace(/\D/g, '');
}

function isValidNigerianPhone(value) {
  const digits = phoneDigits(value);
  return /^0[789][01]\d{8}$/.test(digits) || /^234[789][01]\d{8}$/.test(digits);
}

function sanitizePlanText(value) {
  const text = String(value ?? '');
  if (!text.trim()) return '';
  return text
    .replace(/\(\s*direct\s+data\s*\)/gi, '')
    .replace(/\bdirect\s+data\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/^\-\s*/g, '')
    .replace(/\s*\-$/g, '')
    .trim();
}

function planPrice(plan) {
  const value = Number.parseFloat(plan?.price ?? '');
  return Number.isFinite(value) ? value : Number.POSITIVE_INFINITY;
}

function normalizePlan(raw) {
  const plan = { ...(raw || {}) };
  plan.plan_name = sanitizePlanText(plan.plan_name);
  plan.data_size = sanitizePlanText(plan.data_size);
  plan.network = normalizeNetwork(plan.network || plan.provider || plan.plan_code || '');
  return plan;
}

function curatePlans(rows) {
  const grouped = new Map();
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const normalized = normalizePlan(row);
    const key = normalized.network || 'other';
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(normalized);
  }

  const curatedGroups = [];
  const keys = [...NETWORK_ORDER, ...Array.from(grouped.keys()).filter((key) => !NETWORK_ORDER.includes(key) && key !== 'other'), 'other'];
  
  for (const networkKey of keys) {
    const items = grouped.get(networkKey);
    if (!items || !items.length) continue;
    
    curatedGroups.push({
      network: networkKey,
      plans: [...items].sort((a, b) => planPrice(a) - planPrice(b)),
    });
  }
  return curatedGroups;
}

const NETWORK_BALANCE_CODES = {
  mtn: '*323*4# OR *323#',
  airtel: '*323#',
  glo: '*323#',
  '9mobile': '*323#',
};

function getPlanCategories(plan) {
  const cats = new Set();
  const rawTypes = String(plan?.data_type || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const tag of rawTypes) {
    const low = tag.toLowerCase();
    if (low === 'sme') cats.add('SME');
    else if (low.includes('corp') || low === 'cg' || low === 'c.g') cats.add('Corporate');
    else if (low.includes('gift')) cats.add('Gifting');
    else if (low.includes('week')) cats.add('Weekly');
    else if (low.includes('day') || low === 'daily') cats.add('Daily');
    else if (low.includes('month')) cats.add('Monthly');
    else cats.add(tag);
  }

  const text = `${plan?.plan_name || ''} ${plan?.data_type || ''} ${plan?.validity || ''}`.toLowerCase();
  if (text.includes('sme')) cats.add('SME');
  if (text.includes('corp') || text.includes('cg') || text.includes('c.g')) cats.add('Corporate');
  if (text.includes('gift')) cats.add('Gifting');
  if (text.includes('week') || text.includes('7 day') || text.includes('7d')) cats.add('Weekly');
  if (text.includes('day') || text.includes('daily') || text.includes('1d') || text.includes('2d')) cats.add('Daily');
  if (text.includes('month') || text.includes('30')) cats.add('Monthly');
  if (cats.size === 0) cats.add('Other');
  return Array.from(cats);
}

function getPlanCategory(plan) {
  return getPlanCategories(plan)[0] || 'Other';
}

export default function BuyDataPage() {
  const [plans, setPlans] = useState([]);
  const [wallet, setWallet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeNetwork, setActiveNetwork] = useState('mtn');
  const [activeCategory, setActiveCategory] = useState('All');
  const [phone, setPhone] = useState('');
  const [planSearch, setPlanSearch] = useState('');
  const [recentPhones, setRecentPhones] = useState([]);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('axis_recent_data_phones') || '[]');
      if (Array.isArray(saved)) setRecentPhones(saved.slice(0, 5));
    } catch {}
  }, []);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [verifyingPin, setVerifyingPin] = useState(false);
  const [pinNotSet, setPinNotSet] = useState(false);

  const loadWallet = useCallback(async () => {
    try {
      const walletRes = await apiFetch('/wallet/me');
      setWallet(walletRes);
    } catch (_) {}
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [plansRes, walletRes] = await Promise.allSettled([
        apiFetch('/data/plans'),
        apiFetch('/wallet/me'),
      ]);
      
      let list = [];
      if (plansRes.status === 'fulfilled') {
        const val = plansRes.value;
        list = Array.isArray(val) ? val : (val?.items || val?.data || val?.plans || []);
      } else {
        console.error('Data plans fetch error:', plansRes.reason);
      }
      
      if (!list || list.length === 0) {
        try {
          const adminPlans = await apiFetch('/admin/data-plans');
          if (Array.isArray(adminPlans) && adminPlans.length > 0) {
            list = adminPlans
              .filter(p => p.is_active !== false)
              .map(p => ({
                ...p,
                price: p.display_price ?? p.base_price ?? 0,
              }));
          }
        } catch (_) {}
      }
      setPlans(Array.isArray(list) ? list : []);
      if (walletRes.status === 'fulfilled') setWallet(walletRes.value);
    } catch (err) {
      console.error('Failed to load data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const planGroups = useMemo(() => curatePlans(plans), [plans]);

  useEffect(() => {
    if (planGroups.length > 0) {
      const currentGroup = planGroups.find((group) => group.network === activeNetwork);
      if (!currentGroup || !currentGroup.plans.length) {
        const firstWithPlans = planGroups.find((group) => group.plans && group.plans.length > 0);
        if (firstWithPlans) {
          setActiveNetwork(firstWithPlans.network);
        }
      }
    }
  }, [activeNetwork, planGroups]);

  const activeGroup = useMemo(() => {
    return planGroups.find((group) => group.network === activeNetwork) || null;
  }, [activeNetwork, planGroups]);

  const categoryTabs = useMemo(() => {
    const list = activeGroup?.plans || [];
    const cats = new Set();
    for (const p of list) {
      for (const cat of getPlanCategories(p)) {
        if (cat !== 'Other') cats.add(cat);
      }
    }
    return ['All', ...Array.from(cats)];
  }, [activeGroup]);

  const visiblePlans = useMemo(() => {
    const list = activeGroup?.plans || [];
    const q = planSearch.trim().toLowerCase();
    return list.filter((p) => {
      if (activeCategory !== 'All' && !getPlanCategories(p).includes(activeCategory)) return false;
      if (!q) return true;
      const text = `${p.data_size || ''} ${p.plan_name || ''} ${p.validity || ''}`.toLowerCase();
      return text.includes(q);
    });
  }, [activeGroup, activeCategory, planSearch]);

  const walletBalance = Number(wallet?.balance ?? 0);
  const summaryNetwork = selected?.network || activeNetwork;
  const summaryPlanName = selected?.plan_name || selected?.plan_code || '—';
  const summaryPrice = Number(selected?.price || 0);
  const normalizedPhone = phoneDigits(phone);
  const phoneError = normalizedPhone && !isValidNigerianPhone(phone) ? 'Enter a valid Nigerian phone number.' : '';
  const isBalanceInsufficient = Boolean(selected && walletBalance < summaryPrice);
  const canSubmit = Boolean(selected && normalizedPhone && !phoneError && !busy && !isBalanceInsufficient);

  const purchase = async () => {
    if (!selected || !normalizedPhone || phoneError) return;
    if (isBalanceInsufficient) {
      setErrorMessage(`Insufficient wallet balance. You need ₦${formatMoney(summaryPrice)} but have ₦${formatMoney(walletBalance)}. Please fund your wallet.`);
      return;
    }
    setBusy(true);
    setErrorMessage('');
    try {
      const payload = {
        plan_code: selected.plan_code,
        phone_number: normalizedPhone,
        network: selected.network,
      };
      const res = await apiFetch('/data/purchase', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      if (res?.status === 'failed') {
        throw new Error(res?.message || 'Data purchase could not be delivered.');
      }

      const rec = buildTransactionReceipt({
        service: `${networkLabel(selected.network)} Data`,
        status: 'success',
        message: res?.message || 'Your data bundle has been successfully delivered.',
        amount: summaryPrice,
        reference: res?.reference || `DATA-${Date.now()}`,
        phone: normalizedPhone,
        customer: normalizedPhone,
        meta: [
          { label: 'Network', value: networkLabel(selected.network) },
          { label: 'Plan Name', value: selected.plan_name || selected.data_size },
          { label: 'Recipient Phone', value: normalizedPhone },
          { label: 'Amount Paid', value: `₦${formatMoney(summaryPrice)}` },
          { label: 'Status', value: 'Delivered / Successful' },
          { label: 'Payment Method', value: 'Wallet Balance' },
        ],
      });
      setReceipt(rec);
      setShowReceiptModal(true);
      try {
        const next = [normalizedPhone, ...recentPhones.filter((p) => p !== normalizedPhone)].slice(0, 5);
        setRecentPhones(next);
        localStorage.setItem('axis_recent_data_phones', JSON.stringify(next));
      } catch {}
      loadWallet();
    } catch (err) {
      setErrorMessage(err?.message || 'Data purchase failed. Please check your balance.');
    } finally {
      setBusy(false);
    }
  };

  const openCheckoutModal = useCallback(() => {
    setPin('');
    setPinError('');
    setPinNotSet(false);
    setErrorMessage('');
    setShowCheckoutModal(true);
  }, []);

  const verifyPinAndPurchase = async (event) => {
    if (event) event.preventDefault();
    if (!selected || !normalizedPhone || phoneError || busy || verifyingPin) return;
    if (isBalanceInsufficient) {
      setPinError(`Insufficient balance (₦${formatMoney(walletBalance)} available).`);
      return;
    }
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
      await purchase();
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
      <div className="space-y-5 pb-36 md:pb-8">
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-4">
            {/* 1. Brand Header Banner + Integrated Network Selector */}
            <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-primary to-accent p-5 text-primary-foreground shadow-lg shadow-primary/20">
              <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/10" />
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20">
                    <Wifi className="h-5 w-5" />
                  </div>
                  <div>
                    <h1 className="text-lg font-extrabold tracking-tight sm:text-xl">Data Bundle</h1>
                    <p className="text-xs text-primary-foreground/85">Buy instant internet data bundles</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-2 rounded-2xl bg-white/15 px-3 py-1.5 text-xs font-bold backdrop-blur-sm">
                    <Wallet className="h-3.5 w-3.5" />
                    <span className="tabular-nums">₦{formatMoney(walletBalance)}</span>
                    <Link href="/wallet" className="ml-1 rounded-lg bg-white/25 px-2 py-0.5 text-[11px] hover:bg-white/35">
                      + Fund
                    </Link>
                  </div>
                  <button
                    type="button"
                    onClick={() => load()}
                    aria-label="Refresh data plans"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 transition hover:bg-white/25"
                  >
                    <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
                  </button>
                </div>
              </div>

              {/* Network Selector Pills inside Banner */}
              <div className="relative z-10 mt-4 grid grid-cols-4 gap-1.5 rounded-2xl bg-black/15 p-1.5 backdrop-blur-sm sm:gap-2">
                {NETWORK_TABS.map((tab) => {
                  const isActive = activeNetwork === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => {
                        setActiveNetwork(tab.key);
                        setActiveCategory('All');
                        setSelected(null);
                        if (errorMessage) setErrorMessage('');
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
                          src={`/brand/networks/${tab.key}.png`}
                          alt={tab.label}
                          width={20}
                          height={20}
                          className="h-full w-full object-contain"
                          unoptimized
                        />
                      </span>
                      <span className="truncate">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 2. Full-width Phone Number Input */}
            <section className="space-y-2">
              <div className="relative">
                <Input
                  type="tel"
                  placeholder="090 0000 0000"
                  value={phone}
                  onChange={(e) => {
                    const nextPhone = e.target.value;
                    setPhone(nextPhone);
                    if (errorMessage) setErrorMessage('');
                    if (selected && isValidNigerianPhone(nextPhone)) {
                      openCheckoutModal();
                    }
                  }}
                  disabled={busy}
                  className="h-13 rounded-2xl border-border bg-card px-4 font-mono text-lg font-bold tracking-wider text-foreground placeholder:text-muted-foreground/60 focus-visible:border-primary focus-visible:ring-primary/20"
                />
              </div>
              {phoneError ? (
                <p className="px-1 text-xs font-medium text-destructive">{phoneError}</p>
              ) : null}
              {recentPhones.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {recentPhones.map((entry) => (
                    <button
                      key={entry}
                      type="button"
                      onClick={() => {
                        setPhone(entry);
                        if (errorMessage) setErrorMessage('');
                        if (selected && isValidNigerianPhone(entry)) {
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

            {/* 3. Data Balance Check Dial Strip */}
            <section className="flex items-center gap-3 overflow-hidden rounded-2xl border border-border bg-card p-1.5 pr-4 shadow-sm">
              <div className="shrink-0 rounded-xl bg-primary px-3 py-1.5 text-[11px] font-bold leading-tight text-primary-foreground">
                <div>Balance?</div>
                <div className="text-[10px] font-medium opacity-85">Dial code</div>
              </div>
              <div className="font-mono text-xs font-extrabold tracking-wide text-rose-500 sm:text-sm">
                {NETWORK_BALANCE_CODES[activeNetwork] || '*323#'}
              </div>
            </section>

            {/* 4. Category Tabs + Quick Filter */}
            <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                {categoryTabs.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={cn(
                      'rounded-xl border px-3 py-1.5 text-xs font-bold transition',
                      activeCategory === cat
                        ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                        : 'border-border bg-card text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <div className="relative w-full sm:w-44">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="text"
                  value={planSearch}
                  onChange={(e) => setPlanSearch(e.target.value)}
                  placeholder="Filter 1GB, SME..."
                  className="h-9 rounded-xl border-border bg-card pl-8 text-xs"
                />
              </div>
            </section>

            {/* 5. Sharp Centered Plan Cards Grid */}
            <section>
              {loading ? (
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <div key={idx} className="h-28 animate-pulse rounded-2xl border border-border bg-secondary/50" />
                  ))}
                </div>
              ) : !visiblePlans.length ? (
                <div className="rounded-2xl border border-dashed border-border bg-card px-4 py-10 text-center text-sm text-muted-foreground">
                  No bundles match your filter for {networkLabel(activeNetwork)}.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                  {visiblePlans.map((plan) => {
                    const isActive = selected?.plan_code === plan.plan_code;
                    const catLabel = getPlanCategory(plan).toUpperCase();
                    const validityLabel = String(plan.validity || '30 DAYS').toUpperCase();
                    return (
                      <button
                        key={plan.plan_code}
                        type="button"
                        onClick={() => {
                          setSelected(plan);
                          if (errorMessage) setErrorMessage('');
                          if (normalizedPhone && !phoneError) {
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
                          <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                        <div className="flex flex-1 flex-col items-center justify-center px-3 py-4">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                            {validityLabel}
                          </span>
                          <span className="mt-1 text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">
                            {plan.data_size || plan.plan_name}
                          </span>
                          <span className="mt-1 text-sm font-bold tabular-nums text-muted-foreground">
                            ₦{Number(plan.price || 0).toLocaleString()}
                          </span>
                        </div>
                        <div
                          className={cn(
                            'w-full py-1.5 text-[10px] font-bold uppercase tracking-wider',
                            isActive
                              ? 'bg-primary text-primary-foreground'
                              : 'bg-primary/10 text-primary'
                          )}
                        >
                          {catLabel !== 'OTHER' ? catLabel : networkLabel(activeNetwork)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Sticky Summary / Checkout Sidebar */}
          <div className="sticky top-6 h-fit space-y-4">
            <PremiumReceipt
              title={`${networkLabel(summaryNetwork)} Data`}
              items={[
                { label: 'Network', value: networkLabel(summaryNetwork) },
                { label: 'Plan', value: summaryPlanName },
                { label: 'Recipient', value: phone.trim() || '—' },
                { label: 'Your Balance', value: `₦${formatMoney(walletBalance)}` },
              ]}
              total={formatMoney(summaryPrice || 0)}
              totalLabel="Total Cost"
              buttonText={
                isBalanceInsufficient
                  ? `Insufficient Balance (₦${formatMoney(walletBalance)})`
                  : 'Confirm & Purchase'
              }
              onConfirm={openCheckoutModal}
              isBusy={busy}
              disabled={!canSubmit}
              errorMessage={errorMessage}
            />

            {/* Prominent Insufficient Balance Warning Card with 1-Click Fund Button */}
            {isBalanceInsufficient && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="overflow-hidden rounded-[24px] border border-amber-500/30 bg-amber-500/10 p-5 backdrop-blur-xl"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400">
                    <AlertTriangle className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-sm font-bold text-foreground">Insufficient Balance</h4>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      You need <span className="font-bold text-foreground">₦{formatMoney(summaryPrice - walletBalance)}</span> more to purchase this bundle.
                    </p>
                  </div>
                </div>

                <Link
                  href="/wallet"
                  className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-amber-600 text-xs font-bold text-white shadow-md hover:bg-amber-700 transition active:scale-[0.98]"
                >
                  <Wallet className="h-4 w-4" />
                  Fund Wallet to Complete Order
                </Link>
              </motion.div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile & Tablet Sticky Action Bar (sits cleanly above the bottom navigation taskbar) */}
      {selected && (
        <div
          className="fixed inset-x-0 bottom-[calc(58px+env(safe-area-inset-bottom))] z-[45] border-t border-border bg-card/95 px-4 py-3 shadow-[0_-12px_32px_rgba(0,0,0,0.2)] backdrop-blur-md lg:bottom-0 xl:hidden"
        >
          <div className="mx-auto flex max-w-lg items-center gap-3">
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-medium text-muted-foreground">
                {networkLabel(summaryNetwork)} • {summaryPlanName}
              </div>
              <div className="mt-0.5 text-lg font-extrabold tracking-tight tabular-nums text-foreground">
                ₦{formatMoney(summaryPrice || 0)}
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
                ) : !normalizedPhone || phoneError ? (
                  'Enter Phone'
                ) : (
                  <>
                    Buy Data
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
        {showCheckoutModal && selected && (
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
                    Confirm Data Purchase
                  </div>
                  <h3 className="mt-1 text-lg font-extrabold text-foreground">
                    {networkLabel(summaryNetwork)} • {summaryPlanName}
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
                  <span className="font-mono font-bold text-foreground">{normalizedPhone}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Wallet Balance</span>
                  <span className="font-semibold tabular-nums text-foreground">₦{formatMoney(walletBalance)}</span>
                </div>
                <div className="flex items-center justify-between border-t border-dashed border-border pt-2.5">
                  <span className="font-semibold text-muted-foreground">Total Cost</span>
                  <span className="text-2xl font-extrabold tabular-nums text-primary">₦{formatMoney(summaryPrice || 0)}</span>
                </div>
              </div>

              {isBalanceInsufficient ? (
                <div className="mt-4 space-y-3">
                  <p className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs font-medium text-amber-600 dark:text-amber-400">
                    Insufficient balance. You need ₦{formatMoney(summaryPrice - walletBalance)} more to complete this purchase.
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
                    <label htmlFor="checkout-pin" className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <Lock className="h-3.5 w-3.5 text-primary" />
                        Enter 4-Digit PIN
                      </span>
                      <Link href="/reset-pin" className="text-[11px] font-semibold text-primary hover:underline">
                        Forgot PIN?
                      </Link>
                    </label>
                    <Input
                      id="checkout-pin"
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
                        Confirm & Pay ₦{formatMoney(summaryPrice || 0)}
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

      {/* Processing / Ongoing Transaction Loading Overlay */}
      <AnimatePresence>
        {busy && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[300] flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 10 }}
              className="w-full max-w-sm rounded-[32px] border border-border/60 bg-card p-7 shadow-2xl text-center space-y-5"
            >
              <div className="relative mx-auto flex h-20 w-20 items-center justify-center">
                <div className="absolute inset-0 rounded-full bg-primary/20 animate-ping" />
                <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-primary/80 shadow-lg shadow-primary/25">
                  <Loader2 className="h-8 w-8 text-primary-foreground animate-spin" />
                </div>
              </div>
              <div className="space-y-1.5">
                <h3 className="text-xl font-bold tracking-tight text-foreground">Processing Data Purchase</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Delivering <span className="font-semibold text-foreground">{summaryPlanName}</span> to{' '}
                  <span className="font-semibold text-foreground font-mono">{normalizedPhone}</span>...
                </p>
              </div>
              <div className="rounded-2xl bg-secondary/60 p-3 text-[11px] font-medium text-muted-foreground flex items-center justify-center gap-1.5 border border-border/40">
                <ShieldCheck className="h-4 w-4 text-emerald-500 shrink-0" />
                <span>256-bit encrypted telecom routing. Please hold on.</span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Beautiful Success & Order Receipt Modal */}
      <TransactionReceiptModal
        open={showReceiptModal}
        receipt={receipt}
        onClose={() => {
          setShowReceiptModal(false);
          setSelected(null);
          setPhone('');
        }}
        onDownload={(node) => downloadReceipt(receipt, node)}
        onShare={(node) => shareReceipt(receipt, node)}
      />
    </div>
  );
}
