'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Loader2, Lock, Wallet, X } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export function MobileStickyActionBar({
  visible,
  label,
  amount,
  walletBalance,
  isBalanceInsufficient,
  canSubmit,
  busy,
  buttonText,
  disabledText = 'Complete Details',
  onAction,
}) {
  if (!visible) return null;
  const numAmount = Number(amount || 0);

  return (
    <div className="fixed inset-x-0 bottom-[calc(58px+env(safe-area-inset-bottom))] z-[45] border-t border-border bg-card/95 px-4 py-3 shadow-[0_-12px_32px_rgba(0,0,0,0.2)] backdrop-blur-md lg:bottom-0 xl:hidden">
      <div className="mx-auto flex max-w-lg items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-medium text-muted-foreground">{label}</div>
          <div className="mt-0.5 text-lg font-extrabold tracking-tight tabular-nums text-foreground">
            ₦{formatMoney(numAmount)}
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
            onClick={onAction}
            disabled={!canSubmit || busy}
          >
            {busy ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Processing...
              </>
            ) : !canSubmit ? (
              disabledText
            ) : (
              <>
                {buttonText}
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </>
            )}
          </Button>
        )}
      </div>
    </div>
  );
}

export function CheckoutPinModal({
  open,
  onClose,
  eyebrow = 'Confirm Purchase',
  title,
  items = [],
  total = 0,
  walletBalance = 0,
  isBalanceInsufficient = false,
  busy = false,
  onVerifiedPurchase,
}) {
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [verifyingPin, setVerifyingPin] = useState(false);
  const [pinNotSet, setPinNotSet] = useState(false);

  useEffect(() => {
    if (open) {
      setPin('');
      setConfirmPin('');
      setPinError('');
      setPinNotSet(false);
    }
  }, [open]);

  const numTotal = Number(total || 0);

  const handleSubmit = async (event) => {
    if (event) event.preventDefault();
    if (busy || verifyingPin || isBalanceInsufficient) return;

    const cleanPin = pin.replace(/\D/g, '').slice(0, 4);
    if (cleanPin.length !== 4) {
      setPinError('Enter your 4-digit transaction PIN.');
      return;
    }

    setVerifyingPin(true);
    setPinError('');
    try {
      if (pinNotSet) {
        const cleanConfirm = confirmPin.replace(/\D/g, '').slice(0, 4);
        if (cleanConfirm !== cleanPin) {
          setPinError('PINs do not match. Enter the same 4-digit PIN twice.');
          return;
        }
        await apiFetch('/security/pin/setup', {
          method: 'POST',
          body: JSON.stringify({ pin: cleanPin, confirm_pin: cleanConfirm }),
        });
      } else {
        await apiFetch('/security/pin/verify', {
          method: 'POST',
          body: JSON.stringify({ pin: cleanPin }),
        });
      }
      onClose();
      setPin('');
      setConfirmPin('');
      setPinNotSet(false);
      await onVerifiedPurchase();
    } catch (err) {
      const msg = String(err?.message || '');
      if (err?.status === 404 || msg.toLowerCase().includes('not set')) {
        setPinNotSet(true);
        setConfirmPin('');
        setPinError('No transaction PIN set yet. Confirm your new 4-digit PIN below to create it and pay.');
      } else {
        setPinError(msg || 'Incorrect PIN, try again.');
      }
    } finally {
      setVerifyingPin(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => !verifyingPin && !busy && onClose()}
        >
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl border border-border bg-card p-6 shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-primary">{eyebrow}</div>
                <h3 className="mt-1 truncate text-lg font-extrabold text-foreground">{title}</h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={verifyingPin || busy}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-muted-foreground transition hover:text-foreground"
                aria-label="Close checkout"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 rounded-2xl border border-border bg-secondary/40 p-4 text-sm">
              {items.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">{item.label}</span>
                  <span className="max-w-[60%] truncate text-right font-semibold text-foreground">{item.value || '—'}</span>
                </div>
              ))}
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Wallet Balance</span>
                <span className="font-semibold tabular-nums text-foreground">₦{formatMoney(walletBalance)}</span>
              </div>
              <div className="flex items-center justify-between border-t border-dashed border-border pt-2.5">
                <span className="font-semibold text-muted-foreground">Total Cost</span>
                <span className="text-2xl font-extrabold tabular-nums text-primary">₦{formatMoney(numTotal)}</span>
              </div>
            </div>

            {isBalanceInsufficient ? (
              <div className="mt-4 space-y-3">
                <p className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs font-medium text-amber-600 dark:text-amber-400">
                  Insufficient balance. You need ₦{formatMoney(Math.max(0, numTotal - walletBalance))} more to complete this purchase.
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
              <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                <div className="space-y-2">
                  <label htmlFor="shared-checkout-pin" className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <Lock className="h-3.5 w-3.5 text-primary" />
                      Enter 4-Digit PIN
                    </span>
                    <Link href="/reset-pin" className="text-[11px] font-semibold text-primary hover:underline">
                      Forgot PIN?
                    </Link>
                  </label>
                  <Input
                    id="shared-checkout-pin"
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

                {pinNotSet && (
                  <div className="space-y-2">
                    <label htmlFor="shared-checkout-confirm-pin" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Confirm New 4-Digit PIN
                    </label>
                    <Input
                      id="shared-checkout-confirm-pin"
                      type="password"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={4}
                      placeholder="••••"
                      value={confirmPin}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                        setConfirmPin(digits);
                        if (pinError) setPinError('');
                      }}
                      disabled={verifyingPin || busy}
                      className="h-13 rounded-2xl border-border bg-background text-center font-mono text-2xl font-extrabold tracking-[0.6em] focus-visible:border-primary focus-visible:ring-primary/30"
                    />
                  </div>
                )}

                {pinError && (
                  <div className="rounded-2xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive">
                    <div>{pinError}</div>
                    {pinNotSet && (
                      <Link href="/security" className="mt-1 inline-block font-bold underline">
                        Or go to Security Settings →
                      </Link>
                    )}
                  </div>
                )}

                <Button
                  type="submit"
                  disabled={pin.length !== 4 || (pinNotSet && confirmPin.length !== 4) || verifyingPin || busy}
                  className="h-12 w-full rounded-2xl bg-primary text-sm font-bold text-primary-foreground shadow-lg shadow-primary/25 transition hover:bg-primary/90 active:scale-[0.98]"
                >
                  {verifyingPin || busy ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {verifyingPin ? (pinNotSet ? 'Saving PIN...' : 'Verifying PIN...') : 'Processing...'}
                    </>
                  ) : (
                    <>
                      {pinNotSet ? `Save PIN & Pay ₦${formatMoney(numTotal)}` : `Confirm & Pay ₦${formatMoney(numTotal)}`}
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
  );
}
