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

  const canSubmit = Boolean(
    selectedExam &&
    quantity >= 1 &&
    quantity <= 10 &&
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
      <div className="space-y-6 pb-28 md:pb-8">
        
        {/* Header with Live Wallet Balance */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.28em] text-primary">Services</div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground md:text-3xl">Exam PINs & Result Checkers</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Generate genuine, instant result checker tokens for WAEC, NECO, NABTEB, and JAMB.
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
              onClick={loadInitialData} 
              className="border-border bg-background/50 text-muted-foreground hover:bg-card hover:text-foreground backdrop-blur-sm"
            >
              <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
            </Button>
          </div>
        </div>

        {/* Recently Generated PINs Banner (if any) */}
        {purchasedPins.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 backdrop-blur-xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                <ShieldCheck className="h-5 w-5" />
                <span>Generated {currentExamInfo.name} PINs</span>
              </div>
              <span className="text-xs text-emerald-300/80">Available in your transaction history</span>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {purchasedPins.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between rounded-xl bg-background/80 border border-emerald-500/20 px-4 py-3">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      PIN #{idx + 1} {item.serial ? `(SN: ${item.serial})` : ''}
                    </div>
                    <div className="text-base font-mono font-bold text-foreground tracking-wider select-all">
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
                      <CheckCheck className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* Main 2-Column Grid */}
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          
          {/* Left Column: Form & Exam Selectors */}
          <div className="space-y-6">
            <Card className="relative overflow-hidden border-border/40 bg-card/40 backdrop-blur-2xl shadow-xl">
              <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary/5 rounded-full blur-[6rem] -z-10 pointer-events-none" />
              <CardContent className="relative z-10 space-y-8 p-5 md:p-8">
                
                {/* 1. Exam Body Selection */}
                <section className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-[0.28em] text-muted-foreground">1. Examination Body</div>
                      <p className="text-sm text-muted-foreground mt-0.5">Select the examination agency to generate PIN</p>
                    </div>
                    <Badge variant="outline" className="border-primary/20 bg-primary/5 text-primary text-[10px] tracking-wider uppercase font-semibold">
                      Official E-PINs
                    </Badge>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {EXAM_CATALOG.map((item) => {
                      const isSelected = selectedExam === item.id;
                      const price = examPrices[item.id] || item.defaultPrice;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedExam(item.id)}
                          className={cn(
                            'group relative flex flex-col justify-between p-5 rounded-2xl border text-left transition-all duration-300',
                            isSelected
                              ? cn('bg-card border-2 shadow-xl ring-2', item.activeGlow)
                              : cn('border-border bg-card/30 hover:bg-card/70 hover:scale-[1.01]', item.accentBorder)
                          )}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-3">
                              <div className={cn(
                                'h-10 w-10 rounded-xl flex items-center justify-center font-black tracking-wider text-sm bg-gradient-to-br transition-all duration-300',
                                item.color,
                                isSelected ? 'ring-2 ring-primary/40 shadow-inner scale-105' : 'group-hover:scale-105'
                              )}>
                                {item.name.substring(0, 3)}
                              </div>
                              <Badge variant="outline" className={cn('text-[10px] uppercase font-semibold tracking-wider', item.badgeColor)}>
                                {item.badge}
                              </Badge>
                            </div>

                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className={cn('text-base font-bold tracking-tight', isSelected ? 'text-foreground' : 'text-foreground/90')}>
                                  {item.name} Result Checker
                                </span>
                                {isSelected && (
                                  <div className="h-4 w-4 rounded-full bg-primary flex items-center justify-center text-primary-foreground shadow-sm">
                                    <Check className="h-2.5 w-2.5 stroke-[3]" />
                                  </div>
                                )}
                              </div>
                              <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                                {item.description}
                              </p>
                            </div>
                          </div>

                          <div className="mt-4 pt-3 border-t border-border/70 flex items-baseline justify-between">
                            <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Unit Price</span>
                            <span className="text-base font-extrabold text-emerald-400">
                              ₦{formatMoney(price)}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* 2. Quantity Selector */}
                <section className="space-y-4 pt-2 border-t border-border/20">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-[0.28em] text-muted-foreground">2. Quantity</div>
                      <p className="text-sm text-muted-foreground mt-0.5">Select how many PINs you want to generate (1 - 10)</p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {/* Stepper Input */}
                    <div className="flex items-center gap-3">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        disabled={quantity <= 1}
                        className="h-12 w-12 rounded-xl border-border bg-background/50 hover:bg-card text-foreground"
                      >
                        <Minus className="h-5 w-5" />
                      </Button>

                      <div className="relative flex-1 group">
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
                          className="h-12 md:h-14 bg-background/50 backdrop-blur-sm text-center text-xl font-bold font-mono tracking-wider border-border focus-visible:ring-primary/50 focus-visible:border-primary/50 transition-all rounded-xl"
                        />
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                        disabled={quantity >= 10}
                        className="h-12 w-12 rounded-xl border-border bg-background/50 hover:bg-card text-foreground"
                      >
                        <Plus className="h-5 w-5" />
                      </Button>
                    </div>

                    {/* Quick Preset Quantity Chips */}
                    <div className="flex flex-wrap gap-2 pt-1">
                      {PRESET_QUANTITIES.map((amt) => {
                        const isSelected = quantity === amt;
                        return (
                          <button
                            key={amt}
                            type="button"
                            onClick={() => setQuantity(amt)}
                            className={cn(
                              'px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all duration-200',
                              isSelected
                                ? 'border-primary bg-primary/20 text-primary font-bold shadow-sm'
                                : 'border-border bg-card/30 text-muted-foreground hover:bg-card hover:text-foreground'
                            )}
                          >
                            {amt} {amt === 1 ? 'PIN' : 'PINs'}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </section>

                {/* 3. Phone Number (Optional) */}
                <section className="space-y-4 pt-2 border-t border-border/20">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.28em] text-muted-foreground">3. Recipient Phone (Optional)</div>
                    <p className="text-sm text-muted-foreground mt-0.5">Phone number to receive the PIN via SMS</p>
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
              buttonText={busy ? 'Generating PIN...' : `Buy ${quantity} ${quantity === 1 ? 'PIN' : 'PINs'} (₦${formatMoney(totalAmount)})`}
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
