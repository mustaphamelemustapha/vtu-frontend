'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Code2,
  Copy,
  Gift,
  GraduationCap,
  Menu,
  MessageCircle,
  Moon,
  Plus,
  Search,
  ShieldCheck,
  Smartphone,
  Sun,
  Tv2,
  Wallet,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { getActiveBrand } from '@/lib/brand';
import { apiFetch } from '@/lib/api';

function useBrand() {
  const [brand, setBrand] = useState(() => getActiveBrand());
  useEffect(() => {
    setBrand(getActiveBrand());
  }, []);
  return brand;
}

const navLinks = [
  { label: 'Services', href: '#services' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'Live Pricing', href: '#pricing' },
  { label: 'FAQ', href: '#faq' },
];

const FALLBACK_PLANS = {
  mtn: [
    { id: 546, name: '500MB (SME)', size: '500MB', days: '30d', type: 'SME', price: 130 },
    { id: 530, name: '1GB (SME)', size: '1GB', days: '30d', type: 'SME', price: 259 },
    { id: 531, name: '2GB (SME)', size: '2GB', days: '30d', type: 'SME', price: 518 },
    { id: 539, name: '3GB (SME)', size: '3GB', days: '30d', type: 'SME', price: 777 },
    { id: 529, name: '5GB (SME)', size: '5GB', days: '30d', type: 'SME', price: 1295 },
    { id: 591, name: '10GB (SME)', size: '10GB', days: '30d', type: 'SME', price: 2590 },
  ],
  airtel: [
    { id: 448, name: '600MB (SME)', size: '600MB', days: '30d', type: 'SME', price: 160 },
    { id: 571, name: '1GB (GIFTING)', size: '1GB', days: '30d', type: 'GIFT', price: 265 },
    { id: 451, name: '1.5GB (SME)', size: '1.5GB', days: '30d', type: 'SME', price: 395 },
    { id: 454, name: '2GB (SME)', size: '2GB', days: '30d', type: 'SME', price: 530 },
    { id: 455, name: '5GB (SME)', size: '5GB', days: '30d', type: 'SME', price: 1325 },
    { id: 449, name: '10GB (SME)', size: '10GB', days: '30d', type: 'SME', price: 2650 },
  ],
  glo: [
    { id: 570, name: '500MB (C.G)', size: '500MB', days: '30d', type: 'C.G', price: 135 },
    { id: 587, name: '1GB (C.G)', size: '1GB', days: '30d', type: 'C.G', price: 260 },
    { id: 588, name: '2GB (C.G)', size: '2GB', days: '30d', type: 'C.G', price: 520 },
    { id: 589, name: '3GB (C.G)', size: '3GB', days: '30d', type: 'C.G', price: 780 },
    { id: 590, name: '5GB (C.G)', size: '5GB', days: '30d', type: 'C.G', price: 1300 },
    { id: 580, name: '10GB (C.G)', size: '10GB', days: '30d', type: 'C.G', price: 2600 },
  ],
  '9mobile': [
    { id: 510, name: '500MB (C.G)', size: '500MB', days: '30d', type: 'C.G', price: 115 },
    { id: 595, name: '1GB (Corp)', size: '1GB', days: '30d', type: 'Corp', price: 210 },
    { id: 512, name: '2GB (C.G)', size: '2GB', days: '30d', type: 'C.G', price: 420 },
    { id: 513, name: '3GB (C.G)', size: '3GB', days: '30d', type: 'C.G', price: 630 },
    { id: 514, name: '5GB (C.G)', size: '5GB', days: '30d', type: 'C.G', price: 1050 },
    { id: 515, name: '10GB (C.G)', size: '10GB', days: '30d', type: 'C.G', price: 2100 },
  ],
};

const NETWORK_META = {
  mtn: { name: 'MTN Nigeria', short: 'MTN', dot: 'bg-amber-400', badge: 'bg-amber-400 text-slate-950' },
  airtel: { name: 'Airtel Nigeria', short: 'Airtel', dot: 'bg-rose-500', badge: 'bg-rose-600 text-white' },
  glo: { name: 'Glo Nigeria', short: 'Glo', dot: 'bg-emerald-500', badge: 'bg-emerald-600 text-white' },
  '9mobile': { name: '9mobile', short: '9mobile', dot: 'bg-teal-600', badge: 'bg-teal-700 text-white' },
};

function parseApiPlans(rawPlans) {
  const result = { mtn: [], airtel: [], glo: [], '9mobile': [] };
  if (!Array.isArray(rawPlans)) return result;

  rawPlans.forEach((p) => {
    const net = String(p.network || '').toLowerCase().trim();
    let key = null;
    if (net.includes('mtn')) key = 'mtn';
    else if (net.includes('airtel')) key = 'airtel';
    else if (net.includes('glo')) key = 'glo';
    else if (net.includes('9mobile') || net.includes('etisalat')) key = '9mobile';

    const rawApiPrice = p.api_price !== null && p.api_price !== undefined ? Number(p.api_price) : null;
    const finalPrice = rawApiPrice !== null && !isNaN(rawApiPrice) && rawApiPrice > 0
      ? rawApiPrice
      : Number(p.price || 0);

    if (key && p.id && finalPrice > 0) {
      result[key].push({
        id: p.id,
        name: p.plan_name || `${p.data_size || ''} Plan`,
        size: p.data_size || p.plan_name || 'Bundle',
        days: p.validity ? p.validity.replace(/days?/i, 'd').trim() : '30d',
        type: p.data_type || (p.plan_name?.includes('SME') ? 'SME' : p.plan_name?.includes('GIFT') ? 'GIFT' : 'C.G'),
        price: finalPrice,
      });
    }
  });

  Object.keys(result).forEach((k) => {
    result[k].sort((a, b) => a.price - b.price);
  });

  return result;
}

function toggleTheme() {
  const isDark = document.documentElement.classList.contains('dark');
  const next = isDark ? 'light' : 'dark';
  document.documentElement.classList.remove('light', 'dark');
  document.documentElement.classList.add(next);
  try {
    localStorage.setItem('axis-theme', next);
  } catch {}
}

function BrandLogo() {
  const brand = useBrand();
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl bg-secondary ring-1 ring-border">
        <img src={brand.icon} alt={brand.name} className="h-full w-full object-contain" />
      </div>
      <span className="text-base font-bold tracking-tight text-foreground">{brand.name}</span>
    </div>
  );
}

function Header() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border/80 bg-card/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="shrink-0">
            <BrandLogo />
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-muted-foreground lg:flex">
            {navLinks.map((item) => (
              <a key={item.label} href={item.href} className="transition hover:text-foreground">
                {item.label}
              </a>
            ))}
            <Link href="/documentation" className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline">
              <Code2 className="h-3.5 w-3.5" />
              <span>API Docs</span>
            </Link>
          </nav>

          <div className="hidden items-center gap-2.5 sm:flex">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition hover:bg-secondary hover:text-foreground"
            >
              <Sun className="hidden h-4 w-4 text-amber-500 dark:block" />
              <Moon className="block h-4 w-4 text-primary dark:hidden" />
            </button>
            <Button asChild variant="ghost" className="h-9 rounded-full px-4 text-sm font-semibold text-foreground hover:bg-secondary">
              <Link href="/login">Sign In</Link>
            </Button>
            <Button asChild className="h-9 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/20 hover:opacity-95">
              <Link href="/register">Get Started</Link>
            </Button>
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-background text-muted-foreground sm:hidden"
            >
              <Sun className="hidden h-4 w-4 text-amber-500 dark:block" />
              <Moon className="block h-4 w-4 text-primary dark:hidden" />
            </button>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border text-foreground"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 lg:hidden"
          >
            <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={() => setOpen(false)} />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="relative ml-auto flex h-full w-72 flex-col border-l border-border bg-card p-5 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-border pb-4">
                <BrandLogo />
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close menu"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border text-muted-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <nav className="mt-5 flex flex-col gap-1">
                {navLinks.map((item) => (
                  <a
                    key={item.label}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="rounded-xl px-3 py-2.5 text-sm font-medium text-foreground hover:bg-secondary"
                  >
                    {item.label}
                  </a>
                ))}
                <Link
                  href="/documentation"
                  onClick={() => setOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-sm font-semibold text-primary hover:bg-secondary"
                >
                  Developer API &amp; Docs
                </Link>
              </nav>
              <div className="mt-auto grid gap-2.5 pt-6">
                <Button asChild variant="outline" className="h-11 rounded-xl">
                  <Link href="/login">Sign In</Link>
                </Button>
                <Button asChild className="h-11 rounded-xl bg-primary text-primary-foreground">
                  <Link href="/register">Create Free Account</Link>
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function Hero() {
  const brand = useBrand();
  return (
    <section className="relative overflow-hidden border-b border-border bg-background">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-primary/8 via-primary/3 to-transparent" />

      <div className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          {/* Left Copy */}
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3.5 py-1.5 text-xs font-semibold text-primary">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              <span>{brand.name} • Instant Telecom &amp; Bill Switch</span>
            </div>

            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-[3.25rem] lg:leading-[1.12]">
              Fast Data, Airtime &amp; Utility Payments for Nigeria.
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Buy affordable MTN, Airtel, Glo, and 9mobile data bundles in seconds, fund your wallet with dedicated virtual accounts, or plug into our REST API at wholesale rates.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button asChild className="h-12 rounded-full bg-primary px-7 text-sm font-semibold text-primary-foreground shadow-md shadow-primary/20 hover:opacity-95">
                <Link href="/register" className="inline-flex items-center gap-2">
                  <span>Create Free Account</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" className="h-12 rounded-full border-border bg-card px-6 text-sm font-semibold text-foreground hover:bg-secondary">
                <Link href="/documentation" className="inline-flex items-center gap-2">
                  <Code2 className="h-4 w-4 text-primary" />
                  <span>Developer API Docs</span>
                </Link>
              </Button>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs font-semibold text-muted-foreground sm:text-sm">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Sub-Second Delivery
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Auto Virtual Accounts
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Instant Auto-Refund
              </span>
            </div>
          </div>

          {/* Right Product Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-border bg-card p-5 shadow-xl shadow-black/5 dark:shadow-black/30">
              <div className="rounded-2xl bg-gradient-to-br from-primary via-primary to-accent p-5 text-primary-foreground">
                <div className="flex items-center justify-between text-xs font-medium text-primary-foreground/85">
                  <span>Wallet Balance</span>
                  <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">Live</span>
                </div>
                <div className="mt-2 text-3xl font-extrabold tracking-tight tabular-nums">₦24,850.00</div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="flex items-center justify-center gap-1.5 rounded-xl bg-white/20 py-2 text-xs font-bold">
                    <Plus className="h-3.5 w-3.5" /> Add Money
                  </div>
                  <div className="flex items-center justify-center gap-1.5 rounded-xl bg-white/15 py-2 text-xs font-bold">
                    <Wallet className="h-3.5 w-3.5" /> History
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-4 gap-2 text-center">
                {[
                  { label: 'Data', icon: Wifi, bg: 'bg-violet-500' },
                  { label: 'Airtime', icon: Smartphone, bg: 'bg-blue-500' },
                  { label: 'Power', icon: Zap, bg: 'bg-amber-500' },
                  { label: 'Cable', icon: Tv2, bg: 'bg-emerald-500' },
                ].map((s) => {
                  const Icon = s.icon;
                  return (
                    <div key={s.label} className="flex flex-col items-center gap-1.5 rounded-xl bg-secondary/50 py-2.5">
                      <div className={`flex h-9 w-9 items-center justify-center rounded-full text-white ${s.bg}`}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <span className="text-[11px] font-bold text-foreground">{s.label}</span>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 space-y-2 border-t border-border pt-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-foreground">MTN 2GB SME • 0803...4192</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">Delivered</span>
                </div>
                <div className="flex items-center justify-between text-muted-foreground">
                  <span>Instant Wallet Credit (PalmPay)</span>
                  <span className="font-bold text-foreground">+₦5,000</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function ServicesSection() {
  const items = [
    { icon: Wifi, title: 'Mobile Data', text: 'SME, Corporate Gifting, and Direct bundles across MTN, Airtel, Glo & 9mobile.', badge: 'bg-violet-500' },
    { icon: Smartphone, title: 'Airtime Top-Up', text: 'Instant VTU recharge for personal lines or bulk customer distribution.', badge: 'bg-blue-500' },
    { icon: Zap, title: 'Electricity Bills', text: 'Pay prepaid & postpaid meter bills across all Nigerian DISCOs with instant tokens.', badge: 'bg-amber-500' },
    { icon: Tv2, title: 'Cable TV', text: 'Renew DStv, GOtv, and StarTimes bouquets immediately without delays.', badge: 'bg-emerald-500' },
    { icon: GraduationCap, title: 'Exam PINs', text: 'Generate WAEC, NECO, and NABTEB result checker PINs straight from your wallet.', badge: 'bg-orange-500' },
    { icon: Code2, title: 'Developer REST API', text: 'Clean JSON endpoints, sandbox test balance, and webhook callbacks for VTU apps.', badge: 'bg-cyan-600' },
  ];

  return (
    <section id="services" className="bg-background px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="max-w-2xl">
          <div className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Services</div>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            Everything you need in one place
          </h2>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">
            Built for everyday buyers, high-volume resellers, and software developers.
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-border bg-card p-6 shadow-sm transition hover:border-primary/40 hover:shadow-md"
              >
                <div className={`flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-sm ${item.badge}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-foreground">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function HowItWorksSection() {
  const steps = [
    { num: '01', title: 'Create Your Account', desc: 'Sign up in 30 seconds with your name, email, and phone number.' },
    { num: '02', title: 'Fund Virtual Account', desc: 'Transfer to your dedicated bank account — your wallet credits automatically.' },
    { num: '03', title: 'Vend & Track Receipts', desc: 'Buy data, airtime, or bills with instant delivery and downloadable receipts.' },
  ];

  return (
    <section id="how-it-works" className="border-y border-border bg-secondary/40 px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="max-w-2xl">
          <div className="text-xs font-bold uppercase tracking-[0.18em] text-primary">How It Works</div>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            Get started in three simple steps
          </h2>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {steps.map((s) => (
            <div key={s.num} className="rounded-2xl border border-border bg-card p-6 shadow-sm">
              <div className="font-mono text-2xl font-extrabold text-primary">{s.num}</div>
              <h3 className="mt-3 text-lg font-bold text-foreground">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function PricingPreviewSection() {
  const brand = useBrand();
  const [plans, setPlans] = useState(FALLBACK_PLANS);
  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [isLive, setIsLive] = useState(false);

  useEffect(() => {
    let mounted = true;
    apiFetch('/data/plans?role=developer', { cache: 'no-store' })
      .then((raw) => {
        const list = Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : [];
        if (list.length > 0 && mounted) {
          const parsed = parseApiPlans(list);
          if (Object.values(parsed).some((arr) => arr.length > 0)) {
            setPlans(parsed);
            setIsLive(true);
          }
        }
      })
      .catch(() => {});
    return () => { mounted = false; };
  }, []);

  const copyId = (id) => {
    navigator.clipboard?.writeText(String(id));
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const networks = ['mtn', 'airtel', 'glo', '9mobile'];
  const visibleNetworks = activeTab === 'all' ? networks : [activeTab];

  return (
    <section id="pricing" className="bg-background px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-primary">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span>{isLive ? 'Live Wholesale Catalog' : 'Verified Rate Card'}</span>
            </div>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
              Transparent Pricing &amp; Plan IDs
            </h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Click any Plan ID to copy it for API integration or quick purchase on {brand.name}.
            </p>
          </div>

          <div className="relative w-full md:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search 1GB, SME, 530..."
              className="h-10 w-full rounded-xl border border-border bg-card pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
              activeTab === 'all'
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-card text-muted-foreground hover:text-foreground'
            }`}
          >
            All Networks
          </button>
          {networks.map((net) => (
            <button
              key={net}
              type="button"
              onClick={() => setActiveTab(net)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                activeTab === net
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card text-muted-foreground hover:text-foreground'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${NETWORK_META[net].dot}`} />
              <span>{NETWORK_META[net].short}</span>
            </button>
          ))}
        </div>

        <div className={`mt-6 grid gap-5 ${activeTab === 'all' ? 'md:grid-cols-2 lg:grid-cols-4' : 'grid-cols-1 max-w-2xl'}`}>
          {visibleNetworks.map((net) => {
            const meta = NETWORK_META[net];
            const filtered = (plans[net] || []).filter((p) => {
              if (!searchQuery.trim()) return true;
              const q = searchQuery.toLowerCase();
              return p.name.toLowerCase().includes(q) || String(p.id).includes(q) || p.size.toLowerCase().includes(q);
            });
            const list = activeTab === 'all' ? filtered.slice(0, 6) : filtered;

            return (
              <div key={net} className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
                <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase ${meta.badge}`}>
                      {meta.short}
                    </span>
                    <span className="text-sm font-bold text-foreground">{meta.name}</span>
                  </div>
                </div>
                <div className="divide-y divide-border">
                  {list.length === 0 ? (
                    <div className="p-4 text-center text-xs text-muted-foreground">No matching plans</div>
                  ) : (
                    list.map((p) => (
                      <div key={p.id} className="flex items-center justify-between gap-2 px-4 py-2.5 text-sm">
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-foreground">{p.size} <span className="text-xs font-normal text-muted-foreground">({p.days})</span></div>
                          <button
                            type="button"
                            onClick={() => copyId(p.id)}
                            className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] text-primary hover:underline"
                          >
                            {copiedId === p.id ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                            <span>ID: {p.id}</span>
                          </button>
                        </div>
                        <div className="shrink-0 font-extrabold tabular-nums text-foreground">
                          ₦{Number(p.price).toLocaleString()}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Clean Developer Callout */}
        <div className="mt-10 flex flex-col items-start justify-between gap-5 rounded-3xl border border-primary/20 bg-primary/5 p-6 sm:flex-row sm:items-center sm:p-8">
          <div className="max-w-xl">
            <div className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Developer API &amp; Sandbox</div>
            <h3 className="mt-1.5 text-xl font-bold text-foreground">Building a VTU app or bot?</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Get instant API keys, ₦1,000,000 free sandbox credits, and webhook callbacks to automate data and airtime vending.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button asChild className="rounded-full bg-primary px-6 text-primary-foreground">
              <Link href="/documentation">Read API Docs</Link>
            </Button>
            <Button asChild variant="outline" className="rounded-full border-border bg-card text-foreground">
              <Link href="/register">Get API Key</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

function FaqSection() {
  const [openIndex, setOpenIndex] = useState(0);
  const faqs = [
    { q: 'How fast is wallet funding?', a: 'Transfers to your dedicated virtual account reflect automatically within seconds.' },
    { q: 'What happens if a transaction fails?', a: 'Failed transactions are automatically refunded straight back to your wallet balance.' },
    { q: 'Can developers integrate via API?', a: 'Yes. Create an account, open the Developer API tab, and use your Live or Sandbox keys with our REST API.' },
    { q: 'Do you support transaction receipts?', a: 'Yes, every purchase generates a verifiable receipt and reference ID in your History.' },
  ];

  return (
    <section id="faq" className="border-t border-border bg-secondary/30 px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <div className="text-center">
          <div className="text-xs font-bold uppercase tracking-[0.18em] text-primary">FAQ</div>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            Common Questions
          </h2>
        </div>

        <div className="mt-8 space-y-3">
          {faqs.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div key={item.q} className="overflow-hidden rounded-2xl border border-border bg-card">
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? -1 : idx)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                >
                  <span className="text-sm font-bold text-foreground sm:text-base">{item.q}</span>
                  <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && (
                  <div className="border-t border-border/70 px-5 py-3.5 text-sm leading-relaxed text-muted-foreground">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function Footer() {
  const brand = useBrand();
  return (
    <footer className="border-t border-border bg-card px-4 py-12 text-muted-foreground sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <BrandLogo />
            <p className="mt-3 text-sm leading-relaxed">
              {brand.name} delivers instant airtime, data bundles, and utility payments across Nigeria.
            </p>
            <a href={`mailto:${brand.supportEmail}`} className="mt-3 inline-block text-sm font-medium text-primary hover:underline">
              {brand.supportEmail}
            </a>
          </div>
          <div>
            <div className="text-sm font-bold text-foreground">Platform</div>
            <div className="mt-3 space-y-2 text-sm">
              <div><a href="#services" className="hover:text-foreground">Services</a></div>
              <div><a href="#pricing" className="hover:text-foreground">Live Pricing</a></div>
              <div><Link href="/documentation" className="hover:text-foreground">Developer Docs</Link></div>
              <div><Link href="/login" className="hover:text-foreground">Sign In</Link></div>
            </div>
          </div>
          <div>
            <div className="text-sm font-bold text-foreground">Legal</div>
            <div className="mt-3 space-y-2 text-sm">
              <div><Link href="/terms" className="hover:text-foreground">Terms &amp; Conditions</Link></div>
              <div><Link href="/privacy" className="hover:text-foreground">Privacy Policy</Link></div>
            </div>
          </div>
        </div>
        <Separator className="my-8 bg-border" />
        <div className="flex flex-col items-center justify-between gap-2 text-xs sm:flex-row">
          <div>© 2026 {brand.name}. Powered by {brand.publisher}.</div>
          <div>Nigerian VTU &amp; Bill Payment Infrastructure</div>
        </div>
      </div>
    </footer>
  );
}

function FloatingWhatsApp() {
  const brand = useBrand();
  if (!brand.whatsappLink) return null;

  return (
    <a
      href={brand.whatsappLink}
      target="_blank"
      rel="noopener noreferrer"
      className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-full border border-white/20 bg-[#25D366] p-3 text-white shadow-xl transition hover:scale-105 hover:bg-[#20ba59] sm:bottom-6 sm:right-6 sm:px-4 sm:py-3"
      aria-label="Chat on WhatsApp"
    >
      <MessageCircle className="h-5 w-5 shrink-0 fill-current" />
      <span className="hidden text-xs font-bold tracking-wide sm:inline-block">Chat with Support</span>
    </a>
  );
}

export function LandingPage() {
  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-background text-foreground">
      <Header />
      <Hero />
      <ServicesSection />
      <HowItWorksSection />
      <PricingPreviewSection />
      <FaqSection />
      <Footer />
      <FloatingWhatsApp />
    </div>
  );
}
