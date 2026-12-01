'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { 
  Zap, 
  RefreshCw, 
  Wallet, 
  Plus, 
  Check, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  Copy, 
  CheckCheck,
  Building2,
  FileText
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

const DISCO_CATALOG = [
  { id: 'ikeja', name: 'Ikeja Electric', abb: 'IE', logo: '/brand/electricity/ikeja.jpeg', color: 'from-orange-500/20 to-amber-500/10' },
  { id: 'eko', name: 'Eko Electric', abb: 'EKEDC', logo: '/brand/electricity/eco.png', color: 'from-blue-500/20 to-cyan-500/10' },
  { id: 'abuja', name: 'Abuja Electric', abb: 'AEDC', logo: '/brand/electricity/abuja.png', color: 'from-green-500/20 to-emerald-500/10' },
  { id: 'ibadan', name: 'Ibadan Electric', abb: 'IBEDC', logo: '/brand/electricity/ibadan.jpeg', color: 'from-red-500/20 to-rose-500/10' },
  { id: 'kano', name: 'Kano Electric', abb: 'KEDCO', logo: '/brand/electricity/kano.jpeg', color: 'from-yellow-500/20 to-amber-500/10' },
  { id: 'portharcourt', name: 'Port Harcourt', abb: 'PHED', logo: '/brand/electricity/portharcout.jpeg', color: 'from-purple-500/20 to-indigo-500/10' },
  { id: 'jos', name: 'Jos Electric', abb: 'JEDC', logo: '/brand/electricity/jos.jpg', color: 'from-teal-500/20 to-cyan-500/10' },
  { id: 'kaduna', name: 'Kaduna Electric', abb: 'KAEDCO', logo: '/brand/electricity/kaduna.jpeg', color: 'from-sky-500/20 to-blue-500/10' },
  { id: 'enugu', name: 'Enugu Electric', abb: 'EEDC', logo: '/brand/electricity/enugu.jpeg', color: 'from-emerald-500/20 to-teal-500/10' },
  { id: 'benin', name: 'Benin Electric', abb: 'BEDC', logo: '/brand/electricity/benin.webp', color: 'from-amber-500/20 to-orange-500/10' },
  { id: 'aba', name: 'Aba Electric', abb: 'ABEDC', logo: '/brand/electricity/aba.jpeg', color: 'from-blue-600/20 to-indigo-500/10' },
  { id: 'yola', name: 'Yola Electric', abb: 'YEDC', logo: '/brand/electricity/yedc.jpeg', color: 'from-rose-500/20 to-pink-500/10' },
];

const PRESET_AMOUNTS = [1000, 2000, 3000, 5000, 10000, 20000];

function normalizePhone(value) {
  return String(value || '').replace(/\D/g, '');
}

function validNigerianPhone(value) {
  const digits = normalizePhone(value);
  return /^0[789][01]\d{8}$/.test(digits) || /^234[789][01]\d{8}$/.test(digits);
}

export default function ElectricityPage() {
  const [wallet, setWallet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  
  // Selection & form fields
  const [selectedDisco, setSelectedDisco] = useState('ikeja');
  const [meterType, setMeterType] = useState('prepaid');
  const [meterNumber, setMeterNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [amount, setAmount] = useState('');
  
  // Meter verification state
  const [verifying, setVerifying] = useState(false);
  const [verifiedCustomer, setVerifiedCustomer] = useState(null);
  const [verificationError, setVerificationError] = useState('');
  
  // Receipt modal state
  const [receipt, setReceipt] = useState(null);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);

  const load = useCallback(async () => {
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
    load().catch(() => {});
  }, [load]);

  // Reset verification when disco, meterNumber, or meterType changes
  const handleMeterNumberChange = (val) => {
    setMeterNumber(val);
    setVerifiedCustomer(null);
    setVerificationError('');
    if (errorMessage) setErrorMessage('');
  };

  const handleMeterTypeChange = (type) => {
    setMeterType(type);
    setVerifiedCustomer(null);
    setVerificationError('');
  };

  const handleDiscoChange = (discoId) => {
    setSelectedDisco(discoId);
    setVerifiedCustomer(null);
    setVerificationError('');
  };

  // Verify meter customer name
  const verifyMeter = useCallback(async () => {
    const cleanMeter = String(meterNumber || '').trim();
    if (!cleanMeter || cleanMeter.length < 5) {
      setVerificationError('Enter a valid meter number to verify.');
      return;
    }
    setVerifying(true);
    setVerificationError('');
    try {
      const res = await apiFetch('/services/electricity/verify', {
        method: 'POST',
        body: JSON.stringify({
          disco: selectedDisco,
          meter_number: cleanMeter,
          meter_type: meterType,
        }),
      });

      if (res?.ok && res?.customer_name) {
        setVerifiedCustomer({
          name: res.customer_name,
          address: res.customer_address || '',
        });
        setVerificationError('');
      } else {
        setVerifiedCustomer(null);
        setVerificationError(res?.message || 'Meter verification failed. Please check the meter number.');
      }
    } catch (err) {
      setVerifiedCustomer(null);
      setVerificationError(err?.message || 'Unable to verify meter at this time. You can still proceed.');
    } finally {
      setVerifying(false);
    }
  }, [meterNumber, selectedDisco, meterType]);

  const activeDiscoObj = useMemo(() => {
    return DISCO_CATALOG.find((d) => d.id === selectedDisco) || DISCO_CATALOG[0];
  }, [selectedDisco]);

  const parsedAmount = Number.parseFloat(amount || '0');
  const cleanPhone = normalizePhone(phone);
  const cleanMeter = String(meterNumber || '').trim();
  const walletBalance = Number(wallet?.balance ?? 0);

  const phoneError = cleanPhone && !validNigerianPhone(phone) ? 'Enter a valid 11-digit phone number.' : '';
  const meterError = meterNumber && cleanMeter.length < 5 ? 'Meter number must be at least 5 digits.' : '';
  const amountError = amount && (!Number.isFinite(parsedAmount) || parsedAmount < 100) ? 'Minimum purchase is ₦100.' : '';
  const isBalanceInsufficient = Boolean(parsedAmount > 0 && walletBalance < parsedAmount);

  const canSubmit = Boolean(
    selectedDisco &&
    meterType &&
    cleanMeter &&
    !meterError &&
    cleanPhone &&
    !phoneError &&
    Number.isFinite(parsedAmount) &&
    parsedAmount >= 100 &&
    !isBalanceInsufficient &&
    !busy
  );

  const handlePurchase = async () => {
    if (!canSubmit) return;
    setBusy(true);
    setErrorMessage('');
    try {
      const payload = {
        disco: selectedDisco,
        meter_type: meterType,
        meter_number: cleanMeter,
        phone_number: cleanPhone,
        amount: parsedAmount,
      };

      const res = await apiFetch('/services/electricity/purchase', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      const tokenValue = res?.token || res?.meta?.token || '';

      const rec = buildTransactionReceipt({
        service: `${activeDiscoObj.name} Electricity`,
        status: res?.status === 'failed' ? 'failed' : 'success',
        message: res?.message || (tokenValue ? `Electricity Token: ${tokenValue}` : 'Electricity payment successful.'),
        amount: parsedAmount,
        reference: res?.reference || `ELEC-${Date.now()}`,
        phone: cleanPhone,
        customer: verifiedCustomer?.name || cleanMeter,
        meta: [
          { label: 'DisCo', value: activeDiscoObj.name },
          { label: 'Meter Type', value: meterType.toUpperCase() },
          { label: 'Meter Number', value: cleanMeter },
          ...(verifiedCustomer?.name ? [{ label: 'Customer Name', value: verifiedCustomer.name }] : []),
          ...(tokenValue ? [{ label: 'Prepaid Token', value: tokenValue }] : []),
          { label: 'Amount Paid', value: `₦${formatMoney(parsedAmount)}` },
          { label: 'Payment Method', value: 'Wallet Balance' },
        ],
      });

      setReceipt(rec);
      setShowReceiptModal(true);
      load(); // refresh wallet
      setAmount('');
    } catch (err) {
      setErrorMessage(err?.message || 'Electricity payment failed. Please check your balance or verify meter details.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="-mx-4 -my-5 min-h-[calc(100vh-40px)] bg-background px-4 py-5 text-foreground md:-mx-6 md:-my-5 md:px-6 lg:-mx-8 lg:px-8 xl:-mx-10 xl:px-10">
      <div className="space-y-6 pb-40 lg:pb-32 xl:pb-8">
        
        {/* Header with Balance & Fund Button */}
        {/* Main Content Layout */}
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-4">
            {/* 1. Brand Header Banner + Integrated DisCo Selector */}
            <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-primary to-accent p-5 text-primary-foreground shadow-lg shadow-primary/20">
              <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/10" />
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20">
                    <Zap className="h-5 w-5" />
                  </div>
                  <div>
                    <h1 className="text-lg font-extrabold tracking-tight sm:text-xl">Electricity Bills</h1>
                    <p className="text-xs text-primary-foreground/85">Instant prepaid tokens & postpaid DisCo settlement</p>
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
                    aria-label="Refresh electricity providers"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 transition hover:bg-white/25"
                  >
                    <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
                  </button>
                </div>
              </div>

              {/* DisCo Selector Pills inside Banner */}
              <div className="relative z-10 mt-4 grid grid-cols-3 gap-1.5 rounded-2xl bg-black/15 p-1.5 backdrop-blur-sm sm:grid-cols-4 lg:grid-cols-6">
                {DISCO_CATALOG.map((discoItem) => {
                  const isSelected = selectedDisco === discoItem.id;
                  return (
                    <button
                      key={discoItem.id}
                      type="button"
                      onClick={() => handleDiscoChange(discoItem.id)}
                      title={discoItem.name}
                      className={cn(
                        'flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-bold transition',
                        isSelected
                          ? 'bg-white text-slate-950 shadow-sm'
                          : 'text-primary-foreground/90 hover:bg-white/15'
                      )}
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-0.5">
                        <Image
                          src={discoItem.logo}
                          alt={discoItem.name}
                          width={20}
                          height={20}
                          className="h-full w-full object-contain"
                          unoptimized
                        />
                      </span>
                      <span className="truncate">{discoItem.abb}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 2. Meter & Payment Details Card */}
            <section className="space-y-5 rounded-3xl border border-border bg-card p-5 shadow-sm">
              {/* Meter Type (Segmented Toggle) */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Meter Type</div>
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { id: 'prepaid', title: 'Prepaid (Token)', desc: 'Generates recharge token' },
                    { id: 'postpaid', title: 'Postpaid (Bill)', desc: 'Direct bill settlement' }
                  ].map((type) => {
                    const isTypeSelected = meterType === type.id;
                    return (
                      <button
                        key={type.id}
                        type="button"
                        onClick={() => handleMeterTypeChange(type.id)}
                        className={cn(
                          'flex flex-col items-start gap-0.5 rounded-2xl border p-3 text-left transition',
                          isTypeSelected
                            ? 'border-primary bg-primary/10 text-foreground ring-1 ring-primary/40'
                            : 'border-border bg-background text-muted-foreground hover:border-primary/40 hover:bg-secondary/60 hover:text-foreground'
                        )}
                      >
                        <div className="flex w-full items-center justify-between">
                          <span className={cn('text-xs font-bold sm:text-sm', isTypeSelected ? 'text-primary' : 'text-foreground')}>
                            {type.title}
                          </span>
                          {isTypeSelected && <Check className="h-4 w-4 text-primary" />}
                        </div>
                        <span className="text-[11px] text-muted-foreground">{type.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Meter Number & Verification */}
              <div className="space-y-2.5 border-t border-border pt-4">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="meter-number" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Meter Number ({activeDiscoObj.abb})
                  </label>
                  {cleanMeter.length >= 5 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={verifyMeter}
                      disabled={verifying}
                      className="h-7 rounded-xl border-primary/30 bg-primary/5 px-2.5 text-[11px] font-bold text-primary hover:bg-primary/10"
                    >
                      {verifying ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <CheckCircle2 className="mr-1 h-3 w-3" />}
                      {verifying ? 'Verifying...' : 'Verify Meter'}
                    </Button>
                  )}
                </div>

                <Input
                  id="meter-number"
                  type="text"
                  inputMode="numeric"
                  placeholder="e.g. 01234567890"
                  value={meterNumber}
                  onChange={(e) => handleMeterNumberChange(e.target.value)}
                  disabled={busy}
                  className="h-12 rounded-2xl border-border bg-background font-mono text-base tracking-wider focus-visible:border-primary focus-visible:ring-primary/30"
                />

                {verifiedCustomer ? (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-start gap-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-400"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <div className="text-sm font-bold">{verifiedCustomer.name}</div>
                      {verifiedCustomer.address && (
                        <div className="mt-0.5 text-muted-foreground">{verifiedCustomer.address}</div>
                      )}
                    </div>
                  </motion.div>
                ) : verificationError ? (
                  <p className="flex items-center gap-1 text-xs font-medium text-destructive">
                    <AlertCircle className="h-3.5 w-3.5" />
                    {verificationError}
                  </p>
                ) : meterError ? (
                  <p className="text-xs font-medium text-destructive">{meterError}</p>
                ) : (
                  <p className="text-[11px] text-muted-foreground">Enter your 10 to 13-digit meter number and tap Verify Meter.</p>
                )}
              </div>

              {/* Recipient Mobile Number */}
              <div className="space-y-2.5 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <label htmlFor="electricity-phone" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Recipient Mobile Number
                  </label>
                  <span className="text-[11px] text-muted-foreground">SMS token delivery</span>
                </div>
                <Input
                  id="electricity-phone"
                  type="tel"
                  inputMode="tel"
                  placeholder="e.g. 08012345678"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  disabled={busy}
                  className="h-12 rounded-2xl border-border bg-background font-mono text-base tracking-wider focus-visible:border-primary focus-visible:ring-primary/30"
                />
                {phoneError ? (
                  <p className="text-xs font-medium text-destructive">{phoneError}</p>
                ) : null}
              </div>

              {/* Recharge Amount */}
              <div className="space-y-2.5 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <label htmlFor="electricity-amount" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Recharge Amount (NGN)
                  </label>
                  <span className={cn('text-[11px] font-medium', amountError || isBalanceInsufficient ? 'text-destructive' : 'text-muted-foreground')}>
                    {amountError || (isBalanceInsufficient ? `Insufficient balance (₦${formatMoney(walletBalance)})` : 'Min ₦100')}
                  </span>
                </div>
                <Input
                  id="electricity-amount"
                  type="number"
                  inputMode="numeric"
                  placeholder="Enter amount (min ₦100)"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  disabled={busy}
                  className="h-12 rounded-2xl border-border bg-background font-mono text-base tracking-wider focus-visible:border-primary focus-visible:ring-primary/30"
                />
                <div className="grid grid-cols-3 gap-2 pt-1 sm:grid-cols-6">
                  {PRESET_AMOUNTS.map((val) => (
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

          {/* Sticky Order Summary Sidebar */}
          <div className="sticky top-6 h-fit">
            <PremiumReceipt
              title="Electricity Bill Summary"
              items={[
                { label: 'Provider', value: activeDiscoObj.name },
                { label: 'Meter Type', value: meterType.toUpperCase() },
                { label: 'Meter Number', value: cleanMeter || '—' },
                ...(verifiedCustomer?.name ? [{ label: 'Customer Name', value: verifiedCustomer.name }] : []),
                { label: 'Phone', value: cleanPhone || '—' },
                { label: 'Available Balance', value: `₦${formatMoney(walletBalance)}` }
              ]}
              total={parsedAmount > 0 ? formatMoney(parsedAmount) : '0.00'}
              totalLabel="Amount to Pay"
              buttonText={isBalanceInsufficient ? 'Insufficient Balance' : 'Pay Electricity Bill'}
              onConfirm={() => setShowCheckoutModal(true)}
              isBusy={busy}
              disabled={!canSubmit}
              errorMessage={errorMessage}
            />
          </div>

        </div>
      </div>

      <MobileStickyActionBar
        visible={Boolean(cleanMeter || parsedAmount > 0)}
        label={`${activeDiscoObj.abb} • ${meterType.toUpperCase()}${cleanMeter ? ` • ${cleanMeter}` : ''}`}
        amount={parsedAmount > 0 ? parsedAmount : 0}
        walletBalance={walletBalance}
        isBalanceInsufficient={isBalanceInsufficient}
        canSubmit={canSubmit}
        busy={busy}
        buttonText="Pay Bill"
        disabledText="Complete Details"
        onAction={() => setShowCheckoutModal(true)}
      />

      <CheckoutPinModal
        open={showCheckoutModal}
        onClose={() => setShowCheckoutModal(false)}
        eyebrow="Confirm Electricity Payment"
        title={`${activeDiscoObj.name} (${meterType.toUpperCase()})`}
        items={[
          { label: 'Meter Number', value: cleanMeter || '—' },
          ...(verifiedCustomer?.name ? [{ label: 'Customer', value: verifiedCustomer.name }] : []),
          { label: 'Phone', value: cleanPhone || '—' },
        ]}
        total={parsedAmount > 0 ? parsedAmount : 0}
        walletBalance={walletBalance}
        isBalanceInsufficient={isBalanceInsufficient}
        busy={busy}
        onVerifiedPurchase={handlePurchase}
      />

      {/* Modern Transaction Receipt Modal */}
      <TransactionReceiptModal
        open={showReceiptModal}
        receipt={receipt}
        onClose={() => setShowReceiptModal(false)}
      />
    </div>
  );
}
