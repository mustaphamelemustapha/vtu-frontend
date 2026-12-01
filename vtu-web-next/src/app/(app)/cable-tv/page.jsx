'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { 
  Tv2, 
  RefreshCw, 
  Wallet, 
  Plus, 
  Check, 
  ShieldCheck, 
  AlertCircle, 
  Loader2, 
  Search,
  Sparkles,
  Radio
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { PremiumReceipt } from '@/components/service-ui';
import { CheckoutPinModal, MobileStickyActionBar } from '@/components/checkout-pin-modal';
import { TransactionReceiptModal } from '@/components/transaction-receipt-modal';
import { buildTransactionReceipt } from '@/lib/receipt';
import { motion, AnimatePresence } from 'framer-motion';

const CABLE_PROVIDERS = [
  { 
    id: 'dstv', 
    name: 'DStv', 
    tagline: 'Premium entertainment & sports',
    logo: '/brand/networks/dstv.png', 
    color: 'from-sky-500/20 to-blue-600/10',
    accentBorder: 'hover:border-sky-500/50',
    activeGlow: 'border-sky-500 shadow-sky-500/10 ring-sky-500/30'
  },
  { 
    id: 'gotv', 
    name: 'GOtv', 
    tagline: 'Reliable digital family entertainment',
    logo: '/brand/networks/gotv.png', 
    color: 'from-emerald-500/20 to-teal-600/10',
    accentBorder: 'hover:border-emerald-500/50',
    activeGlow: 'border-emerald-500 shadow-emerald-500/10 ring-emerald-500/30'
  },
  { 
    id: 'startimes', 
    name: 'StarTimes', 
    tagline: 'Affordable satellite & terrestrial TV',
    logo: '/brand/networks/startimes.png', 
    color: 'from-orange-500/20 to-amber-600/10',
    accentBorder: 'hover:border-orange-500/50',
    activeGlow: 'border-orange-500 shadow-orange-500/10 ring-orange-500/30'
  },
  { 
    id: 'showmax', 
    name: 'Showmax', 
    tagline: 'Stream Premier League & series',
    logo: '/brand/networks/showmax.png', 
    color: 'from-rose-500/20 to-pink-600/10',
    accentBorder: 'hover:border-rose-500/50',
    activeGlow: 'border-rose-500 shadow-rose-500/10 ring-rose-500/30'
  },
];

function normalizePhone(value) {
  return String(value || '').replace(/\D/g, '');
}

function validNigerianPhone(value) {
  if (!value) return true;
  const digits = normalizePhone(value);
  return /^0[789][01]\d{8}$/.test(digits) || /^234[789][01]\d{8}$/.test(digits);
}

export default function CableTvPage() {
  const [wallet, setWallet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  
  // Selection
  const [provider, setProvider] = useState('gotv');
  const [smartcardNumber, setSmartcardNumber] = useState('');
  const [phone, setPhone] = useState('');
  
  // Package catalog
  const [packages, setPackages] = useState([]);
  const [packagesLoading, setPackagesLoading] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState(null);
  
  // Smartcard verification
  const [verifying, setVerifying] = useState(false);
  const [verifiedCustomer, setVerifiedCustomer] = useState(null);
  const [verificationError, setVerificationError] = useState('');
  
  // Receipt modal state
  const [receipt, setReceipt] = useState(null);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);

  const loadInitialData = useCallback(async () => {
    setLoading(true);
    try {
      const walletRes = await apiFetch('/wallet/me');
      setWallet(walletRes);
    } catch (_) {
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData().catch(() => {});
  }, [loadInitialData]);

  // Load packages whenever provider changes
  const loadPackages = useCallback(async (prov) => {
    if (!prov) return;
    setPackagesLoading(true);
    setSelectedPackage(null);
    try {
      const res = await apiFetch(`/services/cable/packages?provider=${prov}`);
      const list = Array.isArray(res?.packages) ? res.packages : [];
      setPackages(list);
      if (list.length > 0) {
        setSelectedPackage(list[0]);
      }
    } catch (err) {
      console.warn('Failed to load packages:', err);
      setPackages([]);
    } finally {
      setPackagesLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPackages(provider);
  }, [provider, loadPackages]);

  // Handle provider switch
  const handleSelectProvider = (id) => {
    if (id === provider) return;
    setProvider(id);
    setVerifiedCustomer(null);
    setVerificationError('');
  };

  // Handle smartcard input
  const handleSmartcardChange = (val) => {
    setSmartcardNumber(val);
    setVerifiedCustomer(null);
    setVerificationError('');
  };

  // Verify smartcard
  const handleVerify = async () => {
    const cleanCard = String(smartcardNumber || '').trim();
    if (!cleanCard || cleanCard.length < 5) {
      setVerificationError('Please enter a valid smartcard or IUC number (at least 5 digits).');
      return;
    }

    setVerifying(true);
    setVerificationError('');
    setVerifiedCustomer(null);

    try {
      const res = await apiFetch('/services/cable/verify', {
        method: 'POST',
        body: JSON.stringify({
          provider,
          smartcard_number: cleanCard,
        }),
      });

      if (res?.ok && res?.customer_name) {
        setVerifiedCustomer(res.customer_name);
      } else {
        setVerificationError(res?.message || 'Unable to verify smartcard number. Please verify your details.');
      }
    } catch (err) {
      setVerificationError(err?.message || 'Verification service temporarily unavailable.');
    } finally {
      setVerifying(false);
    }
  };

  const selectedProviderInfo = useMemo(() => {
    return CABLE_PROVIDERS.find((p) => p.id === provider) || CABLE_PROVIDERS[0];
  }, [provider]);

  const cleanPhone = normalizePhone(phone);
  const cleanCard = String(smartcardNumber || '').trim();
  const phoneError = cleanPhone && !validNigerianPhone(phone) ? 'Enter a valid Nigerian phone number.' : '';
  const packageAmount = selectedPackage?.amount ? Number(selectedPackage.amount) : 0;

  const walletBalance = Number(wallet?.balance || 0);
  const isBalanceInsufficient = Boolean(selectedPackage && packageAmount > 0 && walletBalance < packageAmount);

  const canSubmit = Boolean(
    provider &&
    cleanCard &&
    cleanCard.length >= 5 &&
    selectedPackage &&
    packageAmount > 0 &&
    !isBalanceInsufficient &&
    !phoneError &&
    !busy
  );

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setBusy(true);
    setErrorMessage('');

    try {
      const res = await apiFetch('/services/cable/purchase', {
        method: 'POST',
        body: JSON.stringify({
          provider,
          smartcard_number: cleanCard,
          phone_number: cleanPhone || '08000000000',
          package_code: String(selectedPackage?.code || selectedPackage?.id || ''),
          amount: packageAmount,
        }),
      });

      const txReceipt = buildTransactionReceipt({
        id: res?.reference || `CABLE-${Date.now()}`,
        reference: res?.reference || `CABLE-${Date.now()}`,
        created_at: new Date().toISOString(),
        service_type: 'cable',
        product_name: `${selectedProviderInfo.name} - ${selectedPackage.name}`,
        target: cleanCard,
        recipient_phone: cleanPhone || '',
        customer_name: verifiedCustomer || '',
        amount: packageAmount,
        total_amount: packageAmount,
        status: res?.status || 'successful',
        provider: selectedProviderInfo.name,
      });

      setReceipt(txReceipt);
      setShowReceiptModal(true);

      // Refresh wallet balance
      try {
        const walletRes = await apiFetch('/wallet/me');
        setWallet(walletRes);
      } catch (_) {}

    } catch (err) {
      setErrorMessage(err?.message || 'Unable to complete cable subscription. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="-mx-4 -my-5 min-h-[calc(100vh-40px)] bg-background px-4 py-5 text-foreground md:-mx-6 md:-my-5 md:px-6 lg:-mx-8 lg:px-8 xl:-mx-10 xl:px-10">
      <div className="space-y-5 pb-40 lg:pb-32 xl:pb-8">
        {/* Main 2-Column Grid */}
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          {/* Left Column: Banner + Form */}
          <div className="space-y-4">
            {/* 1. Brand Header Banner + Integrated Provider Selector */}
            <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-primary to-accent p-5 text-primary-foreground shadow-lg shadow-primary/20">
              <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/10" />
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20">
                    <Tv2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h1 className="text-lg font-extrabold tracking-tight sm:text-xl">Cable TV</h1>
                    <p className="text-xs text-primary-foreground/85">Instant activation for DStv, GOtv, StarTimes & Showmax</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-2 rounded-2xl bg-white/15 px-3 py-1.5 text-xs font-bold backdrop-blur-sm">
                    <Wallet className="h-3.5 w-3.5" />
                    <span className="tabular-nums">₦{formatMoney(wallet?.balance || 0)}</span>
                    <Link href="/wallet" className="ml-1 rounded-lg bg-white/25 px-2 py-0.5 text-[11px] hover:bg-white/35">
                      + Fund
                    </Link>
                  </div>
                  <button
                    type="button"
                    onClick={() => { loadInitialData(); loadPackages(provider); }}
                    aria-label="Refresh cable TV providers"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 transition hover:bg-white/25"
                  >
                    <RefreshCw className={cn('h-4 w-4', (loading || packagesLoading) && 'animate-spin')} />
                  </button>
                </div>
              </div>

              {/* Provider Selector Pills inside Banner */}
              <div className="relative z-10 mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-black/15 p-1.5 backdrop-blur-sm sm:grid-cols-4">
                {CABLE_PROVIDERS.map((item) => {
                  const isSelected = provider === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectProvider(item.id)}
                      className={cn(
                        'flex items-center justify-center gap-2 rounded-xl px-2 py-2 text-xs font-bold transition',
                        isSelected
                          ? 'bg-white text-slate-950 shadow-sm'
                          : 'text-primary-foreground/90 hover:bg-white/15'
                      )}
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-0.5">
                        <Image
                          src={item.logo}
                          alt={item.name}
                          width={20}
                          height={20}
                          className="h-full w-full object-contain"
                          unoptimized
                        />
                      </span>
                      <span className="truncate">{item.name}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 2. Smartcard / IUC & Bouquet Selection */}
            <section className="space-y-5 rounded-3xl border border-border bg-card p-5 shadow-sm">
              {/* Smartcard / IUC & Verification */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="cable-smartcard" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Smartcard / IUC Number ({selectedProviderInfo.name})
                  </label>
                  <span className="text-[11px] text-muted-foreground">Verify account name</span>
                </div>

                <div className="flex gap-2">
                  <Input
                    id="cable-smartcard"
                    value={smartcardNumber}
                    onChange={(e) => handleSmartcardChange(e.target.value)}
                    placeholder="e.g. 7024567890"
                    className="h-12 flex-1 rounded-2xl border-border bg-background font-mono text-base tracking-wider focus-visible:border-primary focus-visible:ring-primary/30"
                  />
                  <Button
                    type="button"
                    onClick={handleVerify}
                    disabled={verifying || !smartcardNumber || smartcardNumber.trim().length < 5}
                    className="h-12 gap-2 rounded-2xl border border-primary/20 bg-primary/10 px-5 font-semibold text-primary hover:bg-primary/20"
                  >
                    {verifying ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span className="hidden sm:inline">Checking</span>
                      </>
                    ) : (
                      <>
                        <Search className="h-4 w-4" />
                        <span>Verify</span>
                      </>
                    )}
                  </Button>
                </div>

                <AnimatePresence>
                  {verifiedCustomer && (
                    <motion.div
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      className="flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-emerald-700 dark:text-emerald-300"
                    >
                      <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-500" />
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Verified Customer</div>
                        <div className="truncate text-sm font-bold text-foreground">{verifiedCustomer}</div>
                      </div>
                    </motion.div>
                  )}

                  {verificationError && (
                    <motion.div
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      className="flex items-center gap-2.5 rounded-2xl border border-destructive/30 bg-destructive/10 p-3 text-xs font-medium text-destructive"
                    >
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>{verificationError}</span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Bouquet Selection */}
              <div className="space-y-3 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Select Bouquet</div>
                  {packages.length > 0 && (
                    <span className="font-mono text-xs text-muted-foreground">
                      {packages.length} plans
                    </span>
                  )}
                </div>

                {packagesLoading ? (
                  <div className="flex flex-col items-center justify-center gap-3 py-10 text-muted-foreground">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                    <span className="text-sm">Fetching available bouquets...</span>
                  </div>
                ) : packages.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-border bg-secondary/30 p-8 text-center text-sm text-muted-foreground">
                    No packages currently available for this provider.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {packages.map((pkg) => {
                      const isSelected = selectedPackage?.code === pkg.code;
                      const price = Number(pkg.amount || 0);
                      return (
                        <button
                          key={pkg.code}
                          type="button"
                          onClick={() => setSelectedPackage(pkg)}
                          className={cn(
                            'group relative flex flex-col items-center justify-between overflow-hidden rounded-2xl border p-3.5 text-center transition',
                            isSelected
                              ? 'border-primary bg-primary/10 ring-2 ring-primary/30 shadow-sm'
                              : 'border-border bg-background hover:border-primary/40 hover:bg-secondary/50'
                          )}
                        >
                          <div className="w-full space-y-1">
                            <div className="text-[10px] font-extrabold uppercase tracking-widest text-primary">
                              {selectedProviderInfo.name}
                            </div>
                            <div className="line-clamp-2 text-xs font-bold text-foreground sm:text-sm">
                              {pkg.name}
                            </div>
                            <div className="pt-1 text-base font-extrabold tabular-nums text-foreground">
                              ₦{formatMoney(price)}
                            </div>
                          </div>
                          {isSelected && (
                            <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">
                              <Check className="h-3 w-3" /> Selected
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Notification Phone */}
              <div className="space-y-2.5 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <label htmlFor="cable-phone" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Notification Phone (Optional)
                  </label>
                  <span className="text-[11px] text-muted-foreground">SMS confirmation</span>
                </div>
                <Input
                  id="cable-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  inputMode="tel"
                  placeholder="08012345678"
                  className="h-12 rounded-2xl border-border bg-background font-mono text-base tracking-wider focus-visible:border-primary focus-visible:ring-primary/30"
                />
                {phoneError && (
                  <p className="text-xs font-medium text-destructive">{phoneError}</p>
                )}
              </div>
            </section>
          </div>

          {/* Right Column: Sticky PremiumReceipt Order Summary */}
          <div className="sticky top-6 h-fit">
            <PremiumReceipt
              title="Subscription Summary"
              items={[
                { label: 'Provider', value: selectedProviderInfo.name },
                { label: 'Smartcard / IUC', value: cleanCard || '—' },
                ...(verifiedCustomer ? [{ label: 'Customer Name', value: verifiedCustomer }] : []),
                { label: 'Bouquet', value: selectedPackage?.name || '—' },
                { label: 'Package Cost', value: `₦${formatMoney(packageAmount)}` },
                { label: 'Wallet Balance', value: `₦${formatMoney(wallet?.balance || 0)}` },
              ]}
              total={formatMoney(packageAmount)}
              totalLabel="Total Amount"
              buttonText={busy ? 'Processing...' : isBalanceInsufficient ? 'Insufficient Balance' : `Pay ₦${formatMoney(packageAmount)}`}
              onConfirm={() => setShowCheckoutModal(true)}
              isBusy={busy}
              disabled={!canSubmit}
              errorMessage={errorMessage}
            />
          </div>

        </div>

      </div>

      <MobileStickyActionBar
        visible={Boolean(selectedPackage)}
        label={`${selectedProviderInfo.name} • ${selectedPackage?.name || ''}`}
        amount={packageAmount}
        walletBalance={walletBalance}
        isBalanceInsufficient={isBalanceInsufficient}
        canSubmit={canSubmit}
        busy={busy}
        buttonText="Subscribe"
        disabledText="Enter IUC"
        onAction={() => setShowCheckoutModal(true)}
      />

      <CheckoutPinModal
        open={showCheckoutModal}
        onClose={() => setShowCheckoutModal(false)}
        eyebrow="Confirm Cable TV Subscription"
        title={`${selectedProviderInfo.name} • ${selectedPackage?.name || ''}`}
        items={[
          { label: 'Smartcard / IUC', value: cleanCard || '—' },
          ...(verifiedCustomer ? [{ label: 'Customer', value: verifiedCustomer }] : []),
        ]}
        total={packageAmount}
        walletBalance={walletBalance}
        isBalanceInsufficient={isBalanceInsufficient}
        busy={busy}
        onVerifiedPurchase={handleSubmit}
      />

      {/* Transaction Receipt Modal */}
      {receipt && (
        <TransactionReceiptModal
          open={showReceiptModal}
          onOpenChange={setShowReceiptModal}
          receipt={receipt}
        />
      )}
    </div>
  );
}
