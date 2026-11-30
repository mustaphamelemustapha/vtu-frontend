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

  const canSubmit = Boolean(
    provider &&
    cleanCard &&
    cleanCard.length >= 5 &&
    selectedPackage &&
    packageAmount > 0 &&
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
      <div className="space-y-6 pb-28 md:pb-8">
        
        {/* Header with Live Wallet Balance */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.28em] text-primary">Services</div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground md:text-3xl">Cable TV Subscription</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Instant activation for DStv, GOtv, StarTimes, and Showmax.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-2xl border border-border bg-card/60 px-4 py-2 backdrop-blur-xl shadow-sm">
              <Wallet className="h-4 w-4 text-emerald-400" />
              <div className="text-right">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Balance</div>
                <div className="text-sm font-bold text-foreground">₦{formatMoney(wallet?.balance || 0)}</div>
              </div>
              <Link href="/wallet" className="ml-2 rounded-lg bg-primary/10 p-1.5 text-primary hover:bg-primary/20 transition">
                <Plus className="h-3.5 w-3.5" />
              </Link>
            </div>
            <Button 
              variant="secondary" 
              onClick={() => { loadInitialData(); loadPackages(provider); }} 
              className="border-border bg-background/50 text-muted-foreground hover:bg-card hover:text-foreground backdrop-blur-sm"
            >
              <RefreshCw className={cn('h-4 w-4', (loading || packagesLoading) && 'animate-spin')} />
            </Button>
          </div>
        </div>

        {/* Main 2-Column Grid */}
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          
          {/* Left Column: Form & Providers */}
          <div className="space-y-6">
            <Card className="relative overflow-hidden border-border/40 bg-card/40 backdrop-blur-2xl shadow-xl">
              <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary/5 rounded-full blur-[6rem] -z-10 pointer-events-none" />
              <CardContent className="relative z-10 space-y-8 p-5 md:p-8">
                
                {/* 1. Provider Selection Cards */}
                <section className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-[0.28em] text-muted-foreground">1. Select Provider</div>
                      <p className="text-sm text-muted-foreground mt-0.5">Choose your cable television operator</p>
                    </div>
                    <Badge variant="outline" className="border-primary/20 bg-primary/5 text-primary text-[10px] tracking-wider uppercase font-semibold">
                      Instant Auto-Recharge
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {CABLE_PROVIDERS.map((item) => {
                      const isSelected = provider === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectProvider(item.id)}
                          className={cn(
                            'group relative flex flex-col items-center justify-center p-4 rounded-2xl border text-center transition-all duration-300',
                            isSelected
                              ? cn('bg-card border-2 shadow-xl ring-2', item.activeGlow)
                              : cn('border-border bg-card/30 hover:bg-card/70 hover:scale-[1.02]', item.accentBorder)
                          )}
                        >
                          <div className={cn(
                            'relative h-14 w-14 rounded-2xl flex items-center justify-center p-2 mb-3 bg-gradient-to-br transition-all duration-300',
                            item.color,
                            isSelected ? 'ring-2 ring-primary/40 shadow-inner scale-105' : 'group-hover:scale-105'
                          )}>
                            <Image
                              src={item.logo}
                              alt={item.name}
                              width={48}
                              height={48}
                              className="object-contain max-h-11 max-w-11 drop-shadow-sm"
                            />
                            {isSelected && (
                              <div className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-primary flex items-center justify-center text-primary-foreground shadow-md animate-in zoom-in-50">
                                <Check className="h-3 w-3 stroke-[3]" />
                              </div>
                            )}
                          </div>
                          
                          <span className={cn('text-sm font-bold tracking-tight', isSelected ? 'text-foreground' : 'text-foreground/80')}>
                            {item.name}
                          </span>
                          <span className="text-[10px] text-muted-foreground mt-0.5 line-clamp-1">
                            {item.tagline}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* 2. Smartcard / IUC & Verification */}
                <section className="space-y-4 pt-2 border-t border-border/20">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-[0.28em] text-muted-foreground">2. Customer Account</div>
                      <p className="text-sm text-muted-foreground mt-0.5">Enter the Smartcard or IUC number to verify the account name</p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex gap-2">
                      <div className="relative flex-1 group">
                        <Input
                          value={smartcardNumber}
                          onChange={(e) => handleSmartcardChange(e.target.value)}
                          placeholder="e.g. 7024567890"
                          className="h-12 md:h-14 bg-background/50 backdrop-blur-sm text-lg font-mono tracking-wider border-border focus-visible:ring-primary/50 focus-visible:border-primary/50 transition-all rounded-xl"
                        />
                        <div className="absolute inset-0 -z-10 bg-primary/5 rounded-xl blur-md opacity-0 group-focus-within:opacity-100 transition-opacity" />
                      </div>
                      
                      <Button
                        type="button"
                        onClick={handleVerify}
                        disabled={verifying || !smartcardNumber || smartcardNumber.trim().length < 5}
                        className="h-12 md:h-14 px-5 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 font-semibold gap-2 transition"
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

                    {/* Verification Status Feedback */}
                    <AnimatePresence>
                      {verifiedCustomer && (
                        <motion.div
                          initial={{ opacity: 0, y: -6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          className="flex items-center gap-3 p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                        >
                          <ShieldCheck className="h-5 w-5 text-emerald-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] uppercase tracking-wider font-semibold text-emerald-400">Verified Customer</div>
                            <div className="text-sm font-bold text-white truncate">{verifiedCustomer}</div>
                          </div>
                        </motion.div>
                      )}

                      {verificationError && (
                        <motion.div
                          initial={{ opacity: 0, y: -6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          className="flex items-center gap-3 p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-300 text-sm"
                        >
                          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
                          <span>{verificationError}</span>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </section>

                {/* 3. Package / Bouquet Selection */}
                <section className="space-y-4 pt-2 border-t border-border/20">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-[0.28em] text-muted-foreground">3. Select Bouquet / Package</div>
                      <p className="text-sm text-muted-foreground mt-0.5">Choose your subscription plan</p>
                    </div>
                    {packages.length > 0 && (
                      <span className="text-xs text-muted-foreground font-mono">
                        {packages.length} plans available
                      </span>
                    )}
                  </div>

                  {packagesLoading ? (
                    <div className="flex flex-col items-center justify-center py-12 text-muted-foreground gap-3">
                      <Loader2 className="h-6 w-6 animate-spin text-primary" />
                      <span className="text-sm">Fetching available bouquets...</span>
                    </div>
                  ) : packages.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border/60 bg-secondary/20 p-8 text-center text-sm text-muted-foreground">
                      No packages currently available for this provider.
                    </div>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                      {packages.map((pkg) => {
                        const isSelected = selectedPackage?.code === pkg.code;
                        const price = Number(pkg.amount || 0);
                        return (
                          <button
                            key={pkg.code}
                            type="button"
                            onClick={() => setSelectedPackage(pkg)}
                            className={cn(
                              'group relative flex flex-col justify-between p-4 rounded-2xl border text-left transition-all duration-200',
                              isSelected
                                ? 'border-primary bg-primary/10 shadow-lg shadow-primary/5 ring-1 ring-primary/40'
                                : 'border-border bg-card/40 hover:bg-card/70 hover:border-border'
                            )}
                          >
                            <div className="flex items-start justify-between gap-2 mb-3">
                              <span className={cn('text-sm font-bold tracking-tight line-clamp-1', isSelected ? 'text-foreground' : 'text-foreground/90')}>
                                {pkg.name}
                              </span>
                              {isSelected ? (
                                <div className="h-4 w-4 rounded-full bg-primary flex items-center justify-center text-primary-foreground shrink-0 mt-0.5">
                                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                                </div>
                              ) : (
                                <div className="h-4 w-4 rounded-full border border-border shrink-0 mt-0.5 group-hover:border-white/40" />
                              )}
                            </div>

                            <div className="mt-auto pt-2 border-t border-border/70 flex items-baseline justify-between">
                              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Price</span>
                              <span className="text-base font-extrabold text-emerald-400">
                                ₦{formatMoney(price)}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* 4. Phone Number (Optional / Notification) */}
                <section className="space-y-4 pt-2 border-t border-border/20">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.28em] text-muted-foreground">4. Notification Phone (Optional)</div>
                    <p className="text-sm text-muted-foreground mt-0.5">Phone number to receive SMS confirmation & transaction updates</p>
                  </div>
                  <div className="relative group">
                    <Input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      inputMode="tel"
                      placeholder="08012345678"
                      className="h-12 md:h-14 bg-background/50 backdrop-blur-sm text-lg font-mono tracking-wider border-border focus-visible:ring-primary/50 focus-visible:border-primary/50 transition-all rounded-xl"
                    />
                    <div className="absolute inset-0 -z-10 bg-primary/5 rounded-xl blur-md opacity-0 group-focus-within:opacity-100 transition-opacity" />
                  </div>
                  {phoneError && (
                    <p className="text-xs font-medium text-rose-400">{phoneError}</p>
                  )}
                </section>

              </CardContent>
            </Card>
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
              buttonText={busy ? 'Processing...' : `Pay ₦${formatMoney(packageAmount)}`}
              onConfirm={handleSubmit}
              isBusy={busy}
              disabled={!canSubmit}
              errorMessage={errorMessage}
            />
          </div>

        </div>

      </div>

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
