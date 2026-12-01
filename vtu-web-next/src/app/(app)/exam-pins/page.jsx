'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { 
  GraduationCap, 
  RefreshCw, 
  Wallet, 
  Plus, 
  Check, 
  Copy, 
  CheckCheck,
  Minus,
  Sparkles,
  BookOpen,
  Award,
  ShieldCheck,
  AlertCircle,
  Loader2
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

const EXAM_CATALOG = [
  {
    id: 'waec',
    name: 'WAEC',
    fullName: 'West African Examinations Council',
    description: 'Instant WASSCE / May-June & GCE Result Checker PIN',
    defaultPrice: 3500,
    badge: 'Senior Secondary',
    color: 'from-blue-600/25 to-indigo-600/10',
    accentBorder: 'hover:border-blue-500/50',
    activeGlow: 'border-blue-500 shadow-blue-500/10 ring-blue-500/30 text-blue-400',
    badgeColor: 'bg-blue-500/10 text-blue-400 border-blue-500/30'
  },
  {
    id: 'neco',
    name: 'NECO',
    fullName: 'National Examinations Council',
    description: 'SSCE Internal & External Result Token PIN',
    defaultPrice: 2250,
    badge: 'National Council',
    color: 'from-emerald-600/25 to-teal-600/10',
    accentBorder: 'hover:border-emerald-500/50',
    activeGlow: 'border-emerald-500 shadow-emerald-500/10 ring-emerald-500/30 text-emerald-400',
    badgeColor: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
  },
  {
    id: 'nabteb',
    name: 'NABTEB',
    fullName: 'National Business and Technical Examinations Board',
    description: 'National Technical Certificate & Business PIN',
    defaultPrice: 1000,
    badge: 'Technical & Business',
    color: 'from-violet-600/25 to-purple-600/10',
    accentBorder: 'hover:border-violet-500/50',
    activeGlow: 'border-violet-500 shadow-violet-500/10 ring-violet-500/30 text-violet-400',
    badgeColor: 'bg-violet-500/10 text-violet-400 border-violet-500/30'
  },
  {
    id: 'jamb',
    name: 'JAMB',
    fullName: 'Joint Admissions and Matriculation Board',
    description: 'UTME & Direct Entry Registration / Result e-PIN',
    defaultPrice: 1050,
    badge: 'Tertiary Entrance',
    color: 'from-amber-600/25 to-yellow-600/10',
    accentBorder: 'hover:border-amber-500/50',
    activeGlow: 'border-amber-500 shadow-amber-500/10 ring-amber-500/30 text-amber-400',
    badgeColor: 'bg-amber-500/10 text-amber-400 border-amber-500/30'
  },
];

const PRESET_QUANTITIES = [1, 2, 3, 5, 10];

function normalizePhone(value) {
  return String(value || '').replace(/\D/g, '');
}

function validNigerianPhone(value) {
  if (!value) return true;
  const digits = normalizePhone(value);
  return /^0[789][01]\d{8}$/.test(digits) || /^234[789][01]\d{8}$/.test(digits);
}

export default function ExamPinsPage() {
  const [wallet, setWallet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  
  // Selection
  const [selectedExam, setSelectedExam] = useState('waec');
  const [quantity, setQuantity] = useState(1);
  const [phone, setPhone] = useState('');
  
  // Dynamic prices from backend
  const [examPrices, setExamPrices] = useState({
    waec: 3500,
    neco: 2250,
    nabteb: 1000,
    jamb: 1050,
  });
  
  // Success states
  const [purchasedPins, setPurchasedPins] = useState([]);
  const [copiedPinIndex, setCopiedPinIndex] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);

  const loadInitialData = useCallback(async () => {
    setLoading(true);
    try {
      const [walletRes, catalogRes] = await Promise.allSettled([
        apiFetch('/wallet/me'),
        apiFetch('/services/catalog')
      ]);

      if (walletRes.status === 'fulfilled') setWallet(walletRes.value);

      // Check prices for each exam body
      for (const exam of EXAM_CATALOG) {
        try {
          const res = await apiFetch(`/services/exam/packages?exam=${exam.id}`);
          if (Array.isArray(res?.packages) && res.packages.length > 0) {
            const firstAmount = Number(res.packages[0]?.amount);
            if (Number.isFinite(firstAmount) && firstAmount > 0) {
              setExamPrices((prev) => ({ ...prev, [exam.id]: firstAmount }));
            }
          }
        } catch (_) {}
      }

    } catch (_) {
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData().catch(() => {});
  }, [loadInitialData]);

  const currentExamInfo = useMemo(() => {
    return EXAM_CATALOG.find((e) => e.id === selectedExam) || EXAM_CATALOG[0];
  }, [selectedExam]);

  const unitPrice = examPrices[selectedExam] || currentExamInfo.defaultPrice;
  const totalAmount = unitPrice * quantity;

  const cleanPhone = normalizePhone(phone);
  const phoneError = cleanPhone && !validNigerianPhone(phone) ? 'Enter a valid Nigerian phone number.' : '';

  const walletBalance = Number(wallet?.balance || 0);
  const isBalanceInsufficient = Boolean(wallet && totalAmount > 0 && walletBalance < totalAmount);

  const canSubmit = Boolean(
    selectedExam &&
    quantity >= 1 &&
    quantity <= 10 &&
    !isBalanceInsufficient &&
    !phoneError &&
    !busy
  );

  const handleCopyPin = (pinStr, index) => {
    if (!pinStr) return;
    navigator.clipboard.writeText(pinStr);
    setCopiedPinIndex(index);
    setTimeout(() => setCopiedPinIndex(null), 2500);
  };

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setBusy(true);
    setErrorMessage('');

    try {
      const res = await apiFetch('/services/exam/purchase', {
        method: 'POST',
        body: JSON.stringify({
          exam: selectedExam,
          quantity,
          phone_number: cleanPhone || null,
        }),
      });

      // Extract PINs from response
      const pinsList = [];
      if (Array.isArray(res?.pins)) {
        for (const item of res.pins) {
          if (typeof item === 'object' && item !== null) {
            pinsList.push({
              pin: item.pin || item.token || item.serial || '',
              serial: item.serial || '',
            });
          } else if (typeof item === 'string') {
            pinsList.push({ pin: item, serial: '' });
          }
        }
      } else if (res?.token) {
        pinsList.push({ pin: res.token, serial: '' });
      }

      setPurchasedPins(pinsList);

      const txReceipt = buildTransactionReceipt({
        id: res?.reference || `EXAM-${Date.now()}`,
        reference: res?.reference || `EXAM-${Date.now()}`,
        created_at: new Date().toISOString(),
        service_type: 'exam',
        product_name: `${currentExamInfo.name} Result Checker PIN (${quantity} qty)`,
        target: cleanPhone || 'Self Purchase',
        recipient_phone: cleanPhone || '',
        amount: totalAmount,
        total_amount: totalAmount,
        status: res?.status || 'successful',
        provider: currentExamInfo.name,
      });

      setReceipt(txReceipt);
      setShowReceiptModal(true);

      // Refresh wallet
      try {
        const walletRes = await apiFetch('/wallet/me');
        setWallet(walletRes);
      } catch (_) {}

    } catch (err) {
      setErrorMessage(err?.message || 'Unable to purchase exam PIN. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="-mx-4 -my-5 min-h-[calc(100vh-40px)] bg-background px-4 py-5 text-foreground md:-mx-6 md:-my-5 md:px-6 lg:-mx-8 lg:px-8 xl:-mx-10 xl:px-10">
      <div className="space-y-5 pb-40 lg:pb-32 xl:pb-8">
        {/* Main 2-Column Grid */}
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          {/* Left Column: Banner + Generated PINs + Form */}
          <div className="space-y-4">
            {/* 1. Brand Header Banner + Integrated Exam Board Selector */}
            <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-primary to-accent p-5 text-primary-foreground shadow-lg shadow-primary/20">
              <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/10" />
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20">
                    <GraduationCap className="h-5 w-5" />
                  </div>
                  <div>
                    <h1 className="text-lg font-extrabold tracking-tight sm:text-xl">Exam PINs</h1>
                    <p className="text-xs text-primary-foreground/85">Instant result checker tokens for WAEC, NECO, NABTEB & JAMB</p>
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
                    onClick={loadInitialData}
                    aria-label="Refresh exam PIN prices"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 transition hover:bg-white/25"
                  >
                    <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
                  </button>
                </div>
              </div>

              {/* Exam Board Selector Pills inside Banner */}
              <div className="relative z-10 mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-black/15 p-1.5 backdrop-blur-sm sm:grid-cols-4">
                {EXAM_CATALOG.map((item) => {
                  const isSelected = selectedExam === item.id;
                  const price = examPrices[item.id] || item.defaultPrice;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedExam(item.id)}
                      className={cn(
                        'flex flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-2 text-center transition',
                        isSelected
                          ? 'bg-white text-slate-950 shadow-sm'
                          : 'text-primary-foreground/90 hover:bg-white/15'
                      )}
                    >
                      <span className="text-xs font-extrabold tracking-wide">{item.name}</span>
                      <span className={cn('text-[11px] font-bold tabular-nums', isSelected ? 'text-primary' : 'text-primary-foreground/80')}>
                        ₦{formatMoney(price)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Recently Generated PINs Banner (if any) */}
            {purchasedPins.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-3 rounded-3xl border border-emerald-500/30 bg-emerald-500/10 p-5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-bold text-emerald-600 dark:text-emerald-400">
                    <ShieldCheck className="h-5 w-5" />
                    <span>Generated {currentExamInfo.name} PINs</span>
                  </div>
                  <span className="text-xs text-muted-foreground">Saved to history</span>
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  {purchasedPins.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between rounded-2xl border border-emerald-500/20 bg-card px-4 py-3">
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                          PIN #{idx + 1} {item.serial ? `(SN: ${item.serial})` : ''}
                        </div>
                        <div className="select-all font-mono text-base font-bold tracking-wider text-foreground">
                          {item.pin}
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleCopyPin(item.pin, idx)}
                        className="h-8 px-2.5 text-xs text-primary hover:bg-primary/10"
                      >
                        {copiedPinIndex === idx ? (
                          <CheckCheck className="h-4 w-4 text-emerald-500" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {/* 2. Selected Exam Info + Quantity & Phone Card */}
            <section className="space-y-5 rounded-3xl border border-border bg-card p-5 shadow-sm">
              {/* Selected Exam Summary Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-secondary/40 px-4 py-3">
                <div>
                  <div className="text-sm font-bold text-foreground">{currentExamInfo.name} Result Checker</div>
                  <div className="text-xs text-muted-foreground">{currentExamInfo.description}</div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Unit Price</div>
                  <div className="text-base font-extrabold tabular-nums text-primary">
                    ₦{formatMoney(examPrices[currentExamInfo.id] || currentExamInfo.defaultPrice)}
                  </div>
                </div>
              </div>

              {/* Quantity Selector */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Quantity (1 - 10)</div>
                  <span className="text-[11px] text-muted-foreground">Tap preset or step</span>
                </div>

                <div className="flex items-center gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={quantity <= 1}
                    className="h-12 w-12 rounded-2xl border-border bg-background text-foreground hover:bg-secondary"
                  >
                    <Minus className="h-5 w-5" />
                  </Button>

                  <Input
                    type="number"
                    min={1}
                    max={10}
                    value={quantity}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (Number.isFinite(val)) {
                        setQuantity(Math.min(10, Math.max(1, val)));
                      } else if (e.target.value === '') {
                        setQuantity(1);
                      }
                    }}
                    className="h-12 flex-1 rounded-2xl border-border bg-background text-center font-mono text-xl font-bold tracking-wider focus-visible:border-primary focus-visible:ring-primary/30"
                  />

                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                    disabled={quantity >= 10}
                    className="h-12 w-12 rounded-2xl border-border bg-background text-foreground hover:bg-secondary"
                  >
                    <Plus className="h-5 w-5" />
                  </Button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {PRESET_QUANTITIES.map((amt) => {
                    const isSelected = quantity === amt;
                    return (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setQuantity(amt)}
                        className={cn(
                          'rounded-2xl border px-3.5 py-2 text-xs font-bold transition',
                          isSelected
                            ? 'border-primary bg-primary text-primary-foreground shadow-sm shadow-primary/20'
                            : 'border-border bg-background text-foreground hover:border-primary/40 hover:bg-secondary'
                        )}
                      >
                        {amt} {amt === 1 ? 'PIN' : 'PINs'}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Recipient Phone (Optional) */}
              <div className="space-y-2.5 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <label htmlFor="exam-phone" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Recipient Phone (Optional)
                  </label>
                  <span className="text-[11px] text-muted-foreground">SMS PIN delivery</span>
                </div>
                <Input
                  id="exam-phone"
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
              title="Purchase Summary"
              items={[
                { label: 'Examination Body', value: currentExamInfo.name },
                { label: 'Package', value: `${currentExamInfo.name} Result Checker` },
                { label: 'Quantity', value: `${quantity} ${quantity === 1 ? 'PIN' : 'PINs'}` },
                { label: 'Unit Price', value: `₦${formatMoney(unitPrice)}` },
                { label: 'Wallet Balance', value: `₦${formatMoney(wallet?.balance || 0)}` },
              ]}
              total={formatMoney(totalAmount)}
              totalLabel="Total Cost"
              buttonText={busy ? 'Generating PIN...' : isBalanceInsufficient ? 'Insufficient Balance' : `Buy ${quantity} ${quantity === 1 ? 'PIN' : 'PINs'} (₦${formatMoney(totalAmount)})`}
              onConfirm={() => setShowCheckoutModal(true)}
              isBusy={busy}
              disabled={!canSubmit}
              errorMessage={errorMessage}
            />
          </div>

        </div>

      </div>

      <MobileStickyActionBar
        visible={Boolean(selectedExam && totalAmount > 0)}
        label={`${currentExamInfo.name} • ${quantity} ${quantity === 1 ? 'PIN' : 'PINs'}`}
        amount={totalAmount}
        walletBalance={walletBalance}
        isBalanceInsufficient={isBalanceInsufficient}
        canSubmit={canSubmit}
        busy={busy}
        buttonText={`Buy ${quantity} ${quantity === 1 ? 'PIN' : 'PINs'}`}
        disabledText="Complete Details"
        onAction={() => setShowCheckoutModal(true)}
      />

      <CheckoutPinModal
        open={showCheckoutModal}
        onClose={() => setShowCheckoutModal(false)}
        eyebrow="Confirm Exam PIN Purchase"
        title={`${currentExamInfo.name} Result Checker`}
        items={[
          { label: 'Quantity', value: `${quantity} ${quantity === 1 ? 'PIN' : 'PINs'}` },
          { label: 'Unit Price', value: `₦${formatMoney(unitPrice)}` },
          ...(cleanPhone ? [{ label: 'Recipient', value: cleanPhone }] : []),
        ]}
        total={totalAmount}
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
