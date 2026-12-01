'use client';

import Link from 'next/link';
import { useState } from 'react';
import { KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react';
import { apiFetch, getProfile } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function SecurityPage() {
  const profile = getProfile() || {};
  const [password, setPassword] = useState({ current_password: '', new_password: '' });
  const [busy, setBusy] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const [pinForm, setPinForm] = useState({ pin: '', confirm_pin: '' });
  const [pinBusy, setPinBusy] = useState(false);
  const [pinMessage, setPinMessage] = useState({ type: '', text: '' });

  const handleChangePassword = async (e) => {
    if (e) e.preventDefault();
    if (!password.current_password || !password.new_password) {
      setMessage({ type: 'error', text: 'Enter both your current and new password.' });
      return;
    }
    setBusy(true);
    setMessage({ type: '', text: '' });
    try {
      await apiFetch('/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(password),
      });
      setPassword({ current_password: '', new_password: '' });
      setMessage({ type: 'success', text: 'Password updated successfully.' });
    } catch (err) {
      setMessage({ type: 'error', text: err?.message || 'Unable to update password right now.' });
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async () => {
    if (!profile?.email) return;
    setResetBusy(true);
    setMessage({ type: '', text: '' });
    try {
      await apiFetch('/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: profile.email }),
      });
      setMessage({ type: 'success', text: 'Password reset email has been sent.' });
    } catch (err) {
      setMessage({ type: 'error', text: err?.message || 'Unable to send reset email right now.' });
    } finally {
      setResetBusy(false);
    }
  };

  const handleSetupPin = async (e) => {
    if (e) e.preventDefault();
    const p1 = pinForm.pin.replace(/\D/g, '').slice(0, 4);
    const p2 = pinForm.confirm_pin.replace(/\D/g, '').slice(0, 4);
    if (p1.length !== 4 || p2.length !== 4) {
      setPinMessage({ type: 'error', text: 'PIN must be exactly 4 digits.' });
      return;
    }
    if (p1 !== p2) {
      setPinMessage({ type: 'error', text: 'PINs do not match.' });
      return;
    }
    setPinBusy(true);
    setPinMessage({ type: '', text: '' });
    try {
      await apiFetch('/security/pin/setup', {
        method: 'POST',
        body: JSON.stringify({ pin: p1, confirm_pin: p2 }),
      });
      setPinForm({ pin: '', confirm_pin: '' });
      setPinMessage({ type: 'success', text: '4-digit transaction PIN created successfully.' });
    } catch (err) {
      setPinMessage({ type: 'error', text: err?.message || 'Unable to set PIN. If already set, use Reset PIN.' });
    } finally {
      setPinBusy(false);
    }
  };

  return (
    <div className="-mx-4 -my-5 min-h-[calc(100vh-40px)] bg-background px-4 py-5 text-foreground md:-mx-6 md:-my-5 md:px-6 lg:-mx-8 lg:px-8 xl:-mx-10 xl:px-10">
      <div className="space-y-5 pb-28 md:pb-8">
        {/* Brand Header Banner */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-primary to-accent p-5 text-primary-foreground shadow-lg shadow-primary/20 sm:p-6">
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold tracking-tight sm:text-xl">Security Center</h1>
                <p className="text-xs text-primary-foreground/85">Manage your password and 4-digit transaction PIN</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleResetPassword}
              disabled={!profile?.email || resetBusy}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-white px-3.5 py-2 text-xs font-bold text-slate-950 shadow-sm transition hover:bg-white/90 disabled:opacity-60"
            >
              <Mail className="h-3.5 w-3.5 text-primary" />
              {resetBusy ? 'Sending...' : 'Email Reset Link'}
            </button>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Change Password Card */}
          <form onSubmit={handleChangePassword} className="min-w-0 space-y-4 rounded-3xl border border-border bg-card p-5 shadow-sm">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <KeyRound className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-extrabold tracking-tight text-foreground">Change Password</h2>
                <p className="text-xs text-muted-foreground">Use your current password to set a new one</p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <label htmlFor="sec-current-pw" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Current Password
                </label>
                <Input
                  id="sec-current-pw"
                  type="password"
                  value={password.current_password}
                  onChange={(e) => setPassword((prev) => ({ ...prev, current_password: e.target.value }))}
                  placeholder="Enter current password"
                  className="h-11 rounded-2xl border-border bg-background"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="sec-new-pw" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  New Password
                </label>
                <Input
                  id="sec-new-pw"
                  type="password"
                  value={password.new_password}
                  onChange={(e) => setPassword((prev) => ({ ...prev, new_password: e.target.value }))}
                  placeholder="Enter new password"
                  className="h-11 rounded-2xl border-border bg-background"
                />
              </div>
            </div>

            {message.text ? (
              <p className={cn('text-xs font-semibold', message.type === 'error' ? 'text-destructive' : 'text-emerald-500')}>
                {message.text}
              </p>
            ) : null}

            <Button type="submit" disabled={busy} className="h-11 w-full rounded-2xl text-xs font-bold sm:w-auto sm:px-6">
              <KeyRound className="mr-1.5 h-3.5 w-3.5" />
              {busy ? 'Updating...' : 'Update Password'}
            </Button>
          </form>

          {/* 4-Digit Transaction PIN Card */}
          <form onSubmit={handleSetupPin} className="min-w-0 space-y-4 rounded-3xl border border-border bg-card p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Lock className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold tracking-tight text-foreground">Transaction PIN</h2>
                  <p className="text-xs text-muted-foreground">Set your 4-digit PIN for purchases</p>
                </div>
              </div>
              <Link
                href="/reset-pin"
                className="rounded-xl border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary transition hover:bg-primary/20"
              >
                Reset PIN
              </Link>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="sec-pin" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  4-Digit PIN
                </label>
                <Input
                  id="sec-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={pinForm.pin}
                  onChange={(e) => setPinForm((prev) => ({ ...prev, pin: e.target.value.replace(/\D/g, '').slice(0, 4) }))}
                  placeholder="••••"
                  className="h-11 rounded-2xl border-border bg-background text-center font-mono text-lg tracking-[0.4em]"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="sec-confirm-pin" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Confirm PIN
                </label>
                <Input
                  id="sec-confirm-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={pinForm.confirm_pin}
                  onChange={(e) => setPinForm((prev) => ({ ...prev, confirm_pin: e.target.value.replace(/\D/g, '').slice(0, 4) }))}
                  placeholder="••••"
                  className="h-11 rounded-2xl border-border bg-background text-center font-mono text-lg tracking-[0.4em]"
                />
              </div>
            </div>

            {pinMessage.text ? (
              <p className={cn('text-xs font-semibold', pinMessage.type === 'error' ? 'text-destructive' : 'text-emerald-500')}>
                {pinMessage.text}
              </p>
            ) : null}

            <Button type="submit" disabled={pinBusy} className="h-11 w-full rounded-2xl text-xs font-bold sm:w-auto sm:px-6">
              <Lock className="mr-1.5 h-3.5 w-3.5" />
              {pinBusy ? 'Saving PIN...' : 'Set 4-Digit PIN'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
