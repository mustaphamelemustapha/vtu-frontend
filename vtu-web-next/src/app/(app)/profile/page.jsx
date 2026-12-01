'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Code2, Copy, KeyRound, Lock, LogOut, RefreshCw, Share2, ShieldCheck, Headphones, User } from 'lucide-react';
import { apiFetch, clearAuth, getProfile, setProfile } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { buildReferralUrl } from '@/lib/site';
import { getActiveBrand } from '@/lib/brand';

export default function ProfilePage() {
  const router = useRouter();
  const brand = getActiveBrand();
  const [profile, setProfileState] = useState(() => getProfile() || {});
  const [referrals, setReferrals] = useState(null);
  const [saving, setSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState({ type: '', text: '' });
  const [password, setPassword] = useState({ current_password: '', new_password: '' });
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState({ type: '', text: '' });
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, refRes] = await Promise.allSettled([
        apiFetch('/auth/me'),
        apiFetch('/referrals/me')
      ]);
      if (meRes.status === 'fulfilled' && meRes.value) {
        setProfile(meRes.value);
        setProfileState(meRes.value);
      }
      if (refRes.status === 'fulfilled') setReferrals(refRes.value);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const saveDetails = async (e) => {
    if (e) e.preventDefault();
    setSaving(true);
    setProfileMsg({ type: '', text: '' });
    try {
      const data = await apiFetch('/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: profile?.full_name || '',
          phone_number: profile?.phone_number || null,
        }),
      });
      setProfile(data);
      setProfileState(data);
      setProfileMsg({ type: 'success', text: 'Profile details updated.' });
    } catch (err) {
      setProfileMsg({ type: 'error', text: err?.message || 'Unable to update profile.' });
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (e) => {
    if (e) e.preventDefault();
    if (!password.current_password || !password.new_password) {
      setPwMsg({ type: 'error', text: 'Enter both your current and new password.' });
      return;
    }
    setPwBusy(true);
    setPwMsg({ type: '', text: '' });
    try {
      await apiFetch('/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(password),
      });
      setPassword({ current_password: '', new_password: '' });
      setPwMsg({ type: 'success', text: 'Password updated successfully.' });
    } catch (err) {
      setPwMsg({ type: 'error', text: err?.message || 'Unable to update password.' });
    } finally {
      setPwBusy(false);
    }
  };

  const referralCode = referrals?.referral_code || profile?.referral_code || '';
  const referralUrl = buildReferralUrl(referralCode);

  const copyReferral = async () => {
    if (!referralUrl && !referralCode) return;
    await navigator.clipboard.writeText(String(referralUrl || referralCode));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const displayName = profile?.full_name || profile?.email || 'Account';
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'U';

  return (
    <div className="-mx-4 -my-5 min-h-[calc(100vh-40px)] bg-background px-4 py-5 text-foreground md:-mx-6 md:-my-5 md:px-6 lg:-mx-8 lg:px-8 xl:-mx-10 xl:px-10">
      <div className="space-y-5 pb-28 md:pb-8">
        {/* 1. Brand Header Banner */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-primary to-accent p-5 text-primary-foreground shadow-lg shadow-primary/20 sm:p-6">
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-lg font-extrabold tracking-tight">
                {initials}
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-extrabold tracking-tight sm:text-xl">{displayName}</h1>
                <p className="truncate text-xs text-primary-foreground/85">{profile?.email || 'Manage your account'}</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => load()}
                aria-label="Refresh profile"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 transition hover:bg-white/25"
              >
                <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
              </button>
              <button
                type="button"
                onClick={() => {
                  clearAuth();
                  router.replace('/');
                }}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-white/15 px-3.5 py-2 text-xs font-bold transition hover:bg-white/25"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </div>
          </div>

          <div className="relative z-10 mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-black/15 p-2 backdrop-blur-sm">
            {[
              { label: 'Referrals', value: String(referrals?.total_referrals ?? 0) },
              { label: 'Earned', value: `₦${formatMoney(referrals?.total_earned || 0)}` },
              { label: 'Role', value: String(profile?.role || 'user').toUpperCase() },
            ].map((item) => (
              <div key={item.label} className="rounded-xl bg-white/10 px-2.5 py-2 text-center">
                <div className="text-[10px] font-bold uppercase tracking-wider text-primary-foreground/75">{item.label}</div>
                <div className="mt-0.5 truncate text-xs font-extrabold tabular-nums sm:text-base">{item.value}</div>
              </div>
            ))}
          </div>
        </section>

        {/* 2. Main Responsive Grid */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Account Details */}
          <form onSubmit={saveDetails} className="min-w-0 space-y-4 rounded-3xl border border-border bg-card p-5 shadow-sm">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <User className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-extrabold tracking-tight text-foreground">Account Details</h2>
                <p className="text-xs text-muted-foreground">Update your display name and phone number</p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <label htmlFor="profile-name" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Full Name
                </label>
                <Input
                  id="profile-name"
                  value={profile?.full_name || ''}
                  onChange={(e) => setProfileState((prev) => ({ ...(prev || {}), full_name: e.target.value }))}
                  className="h-11 rounded-2xl border-border bg-background"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="profile-email" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Email
                  </label>
                  <Input
                    id="profile-email"
                    value={profile?.email || ''}
                    readOnly
                    className="h-11 rounded-2xl border-border bg-secondary/50 text-muted-foreground"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="profile-phone" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Phone Number
                  </label>
                  <Input
                    id="profile-phone"
                    inputMode="tel"
                    value={profile?.phone_number || ''}
                    onChange={(e) => setProfileState((prev) => ({ ...(prev || {}), phone_number: e.target.value }))}
                    className="h-11 rounded-2xl border-border bg-background font-mono"
                  />
                </div>
              </div>
            </div>

            {profileMsg.text ? (
              <p className={cn('text-xs font-semibold', profileMsg.type === 'error' ? 'text-destructive' : 'text-emerald-500')}>
                {profileMsg.text}
              </p>
            ) : null}

            <Button type="submit" disabled={saving} className="h-11 w-full rounded-2xl text-xs font-bold sm:w-auto sm:px-6">
              {saving ? 'Saving...' : 'Save Details'}
            </Button>
          </form>

          {/* Security & Transaction PIN */}
          <div className="min-w-0 space-y-4 rounded-3xl border border-border bg-card p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold tracking-tight text-foreground">Security &amp; PIN</h2>
                  <p className="text-xs text-muted-foreground">Password and 4-digit transaction PIN</p>
                </div>
              </div>
              <Link
                href="/reset-pin"
                className="inline-flex items-center gap-1 rounded-xl border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary transition hover:bg-primary/20"
              >
                <Lock className="h-3.5 w-3.5" />
                Reset PIN
              </Link>
            </div>

            <form onSubmit={changePassword} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="current-pw" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Current Password
                  </label>
                  <Input
                    id="current-pw"
                    type="password"
                    placeholder="••••••••"
                    value={password.current_password}
                    onChange={(e) => setPassword((prev) => ({ ...prev, current_password: e.target.value }))}
                    className="h-11 rounded-2xl border-border bg-background"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="new-pw" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    New Password
                  </label>
                  <Input
                    id="new-pw"
                    type="password"
                    placeholder="••••••••"
                    value={password.new_password}
                    onChange={(e) => setPassword((prev) => ({ ...prev, new_password: e.target.value }))}
                    className="h-11 rounded-2xl border-border bg-background"
                  />
                </div>
              </div>

              {pwMsg.text ? (
                <p className={cn('text-xs font-semibold', pwMsg.type === 'error' ? 'text-destructive' : 'text-emerald-500')}>
                  {pwMsg.text}
                </p>
              ) : null}

              <Button type="submit" disabled={pwBusy} className="h-11 w-full rounded-2xl text-xs font-bold sm:w-auto sm:px-6">
                <KeyRound className="mr-1.5 h-3.5 w-3.5" />
                {pwBusy ? 'Updating...' : 'Update Password'}
              </Button>
            </form>
          </div>
        </div>

        {/* 3. Referral Quick-Share & Workspace Shortcuts */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <section className="min-w-0 space-y-3 rounded-3xl border border-border bg-card p-5 shadow-sm lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold tracking-tight text-foreground">Referral Code &amp; Link</h2>
                <p className="text-xs text-muted-foreground">Earn 2% on your friends&apos; first wallet deposit</p>
              </div>
              <Link href="/referrals" className="text-xs font-bold text-primary hover:underline">
                Open Referrals →
              </Link>
            </div>

            <div className="flex flex-col gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Your Code</div>
                <div className="font-mono text-2xl font-extrabold tracking-tight text-foreground">{referralCode || '—'}</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={copyReferral} className="h-10 rounded-xl border border-border bg-background text-xs font-bold">
                  {copied ? <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-500" /> : <Copy className="mr-1.5 h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy Link'}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => referralUrl && window.open(referralUrl, '_blank', 'noopener,noreferrer')}
                  disabled={!referralUrl}
                  className="h-10 rounded-xl border border-border bg-background text-xs font-bold"
                >
                  <Share2 className="mr-1.5 h-3.5 w-3.5" />
                  Share
                </Button>
              </div>
            </div>

            {referralUrl ? (
              <div className="break-all rounded-2xl border border-border bg-secondary/40 px-3.5 py-2.5 font-mono text-[11px] text-muted-foreground">
                {referralUrl}
              </div>
            ) : null}
          </section>

          <section className="flex flex-col justify-between space-y-4 rounded-3xl border border-border bg-card p-5 shadow-sm">
            <div className="space-y-2">
              <h2 className="text-base font-extrabold tracking-tight text-foreground">Tools &amp; Support</h2>
              <p className="text-xs text-muted-foreground">Connect via {brand.name} API or reach support.</p>
            </div>
            <div className="space-y-2.5">
              <Button variant="outline" className="h-11 w-full justify-start rounded-2xl text-xs font-bold" onClick={() => router.push('/developer')}>
                <Code2 className="mr-2 h-4 w-4 text-primary" />
                Developer API Portal
              </Button>
              <Button variant="outline" className="h-11 w-full justify-start rounded-2xl text-xs font-bold" onClick={() => router.push('/support')}>
                <Headphones className="mr-2 h-4 w-4 text-primary" />
                Contact Support
              </Button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
