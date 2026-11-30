'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw, Wallet } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/page-header';
import { cn } from '@/lib/utils';
import { NetworkCard, PremiumReceipt } from '@/components/service-ui';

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

const QUICK_AMOUNTS = [100, 200, 500, 1000, 2000, 5000];
const RECENT_KEY = 'axis_recent_airtime_phones';

export default function AirtimePage() {
  const [catalog, setCatalog] = useState(null);
  const [wallet, setWallet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [network, setNetwork] = useState('');
  const [phone, setPhone] = useState('');
  const [amount, setAmount] = useState('');
  const [recentPhones, setRecentPhones] = useState([]);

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

  const networks = stringifyList(catalog?.airtime_networks).map((item) => item.toLowerCase());

  useEffect(() => {
    if (!network && networks.length) setNetwork(networks[0]);
  }, [network, networks]);

  const walletBalance = Number(wallet?.balance ?? 0);
  const parsedAmount = Number.parseFloat(amount || '0');
  const cleanPhone = normalizePhone(phone);
  const phoneError = cleanPhone && !validNigerianPhone(phone) ? 'Enter a valid Nigerian phone number.' : '';
  const amountError = amount && (!Number.isFinite(parsedAmount) || parsedAmount <= 0) ? 'Enter a valid airtime amount.' : '';
  const isBalanceInsufficient = Boolean(wallet && Number.isFinite(parsedAmount) && parsedAmount > walletBalance);
  const canSubmit = Boolean(network && cleanPhone && !phoneError && Number.isFinite(parsedAmount) && parsedAmount > 0 && !busy && !isBalanceInsufficient);

  const submit = async () => {
    if (!canSubmit) return;
    setBusy(true);
    setMessage('');
    try {
      const res = await apiFetch('/services/airtime/purchase', {
        method: 'POST',
        body: JSON.stringify({ network, phone_number: cleanPhone, amount: parsedAmount }),
      });
      setMessage(`Airtime delivered! Reference: ${res?.reference || '—'}`);
      try {
        const next = [cleanPhone, ...recentPhones.filter((p) => p !== cleanPhone)].slice(0, 5);
        setRecentPhones(next);
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {}
      setAmount('');
      load();
    } catch (err) {
      setMessage(err?.message || 'Unable to complete airtime purchase right now.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="-mx-4 -my-5 min-h-[calc(100vh-40px)] bg-background px-4 py-5 text-foreground md:-mx-6 md:-my-5 md:px-6 lg:-mx-8 lg:px-8 xl:-mx-10 xl:px-10">
      <div className="space-y-6 pb-28 md:pb-8">
      <PageHeader
        eyebrow="Services"
        title="Airtime"
        description="Top up supported Nigerian networks instantly from your wallet."
        actions={(
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 rounded-2xl border border-border bg-card px-3.5 py-2 text-xs shadow-sm">
              <Wallet className="h-4 w-4 text-primary" />
              <span className="text-muted-foreground">Balance:</span>
              <span className="font-bold tabular-nums text-foreground">
                {wallet ? `₦${formatMoney(walletBalance)}` : '₦...'}
              </span>
              <Link href="/wallet" className="ml-1 inline-flex items-center gap-0.5 rounded-lg bg-primary/10 px-2 py-0.5 font-semibold text-primary hover:bg-primary/20">
                <Plus className="h-3 w-3" /> Fund
              </Link>
            </div>
            <Button variant="secondary" onClick={load} className="border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground">
              <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
              Refresh
            </Button>
          </div>
        )}
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card className="relative overflow-hidden border-border/40 bg-card/40 backdrop-blur-2xl shadow-xl">
          <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary/5 rounded-full blur-[6rem] -z-10 pointer-events-none" />
          <CardContent className="relative z-10 space-y-6 p-5 md:space-y-8 md:p-8">
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.28em] text-muted-foreground">Select network</div>
                  <div className="mt-2 text-sm text-muted-foreground">Choose your network to purchase airtime.</div>
                </div>
                <Badge className="border-border bg-secondary text-muted-foreground">Live catalog</Badge>
              </div>
              <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                {networks.map((item) => {
                  const active = network === item;
                  return (
                    <NetworkCard
                      key={item}
                      networkKey={item}
                      label={item === '9mobile' ? '9mobile' : item.toUpperCase()}
                      selected={active}
                      onClick={() => setNetwork(item)}
                    />
                  );
                })}
                {!networks.length ? (
                  <div className="rounded-[22px] border border-dashed border-border bg-secondary px-4 py-3 text-sm text-muted-foreground sm:col-span-2 lg:col-span-4">
                    Network catalog is still loading.
                  </div>
                ) : null}
              </div>
            </section>

            <section className="grid gap-6 md:grid-cols-2">
              <div className="space-y-4">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.28em] text-muted-foreground">Phone number</div>
                  <div className="mt-2 text-sm text-muted-foreground">Enter the recipient phone number.</div>
                </div>
                <div className="relative group">
                  <Input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    inputMode="tel"
                    placeholder="08012345678"
                    className="h-[52px] md:h-14 bg-background/50 backdrop-blur-sm text-lg font-mono tracking-wider border-border focus-visible:ring-primary/50 focus-visible:border-primary/50 transition-all rounded-xl"
                  />
                  <div className="absolute inset-0 -z-10 bg-primary/5 rounded-xl blur-md opacity-0 group-focus-within:opacity-100 transition-opacity" />
                </div>
                <p className={cn('text-xs font-medium', phoneError ? 'text-rose-400' : 'text-muted-foreground')}>
                  {phoneError || 'Format: 080... or 234...'}
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.28em] text-muted-foreground">Amount (NGN)</div>
                  <div className="mt-2 text-sm text-muted-foreground">Enter the airtime amount to charge.</div>
                </div>
                <div className="relative group">
                  <Input 
                    value={amount} 
                    onChange={(e) => setAmount(e.target.value)} 
                    inputMode="decimal" 
                    placeholder="500" 
                    className="h-[52px] md:h-14 bg-background/50 backdrop-blur-sm text-lg font-mono tracking-wider border-border focus-visible:ring-primary/50 focus-visible:border-primary/50 transition-all rounded-xl"
                  />
                  <div className="absolute inset-0 -z-10 bg-primary/5 rounded-xl blur-md opacity-0 group-focus-within:opacity-100 transition-opacity" />
                </div>
                <p className={cn('text-xs font-medium', amountError || isBalanceInsufficient ? 'text-destructive' : 'text-muted-foreground')}>
                  {amountError || (isBalanceInsufficient ? `Insufficient balance (₦${formatMoney(walletBalance)} available)` : 'Tap a quick amount or type your own.')}
                </p>
                <div className="flex flex-wrap gap-2">
                  {QUICK_AMOUNTS.map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setAmount(String(val))}
                      className={cn(
                        'rounded-xl border px-3 py-1.5 text-xs font-bold tabular-nums transition',
                        Number(amount) === val
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-card text-foreground hover:border-primary/40 hover:bg-secondary'
                      )}
                    >
                      ₦{val.toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {recentPhones.length > 0 && (
              <section className="space-y-3 pt-1">
                <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">Recent recipients</div>
                <div className="flex flex-wrap gap-2">
                  {recentPhones.map((entry) => (
                    <button
                      key={entry}
                      type="button"
                      onClick={() => setPhone(entry)}
                      className="rounded-full border border-border bg-card px-3 py-1.5 font-mono text-xs font-medium text-foreground transition hover:border-primary/40 hover:bg-secondary"
                    >
                      {entry}
                    </button>
                  ))}
                </div>
              </section>
            )}
          </CardContent>
        </Card>

        <div className="sticky top-6 h-fit">
          <PremiumReceipt
            title="Airtime purchase"
            items={[
              { label: 'Network', value: network ? (network === '9mobile' ? '9mobile' : network.toUpperCase()) : '—' },
              { label: 'Phone', value: cleanPhone || '—' },
              { label: 'Amount', value: `₦${Number.isFinite(parsedAmount) && parsedAmount > 0 ? formatMoney(parsedAmount) : '0.00'}` },
              { label: 'Wallet balance', value: `₦${formatMoney(wallet?.balance || 0)}` }
            ]}
            total={Number.isFinite(parsedAmount) && parsedAmount > 0 ? formatMoney(parsedAmount) : '0.00'}
            totalLabel="Total Cost"
            buttonText="Buy Airtime"
            onConfirm={submit}
            isBusy={busy}
            disabled={!canSubmit}
            errorMessage={message}
          />
        </div>
      </div>
    </div>
    </div>
  );
}
