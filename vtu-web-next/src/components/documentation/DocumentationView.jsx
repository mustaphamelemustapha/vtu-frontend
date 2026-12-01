'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { getActiveBrand } from '@/lib/brand';
import { formatMoney } from '@/lib/format';
import {
  Copy,
  Check,
  Search,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  Key,
  Wallet,
  Wifi,
  Phone,
  Code2,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Layers,
  ArrowRight,
  Download,
  Smartphone,
  ChevronRight,
  Send,
  Zap,
} from 'lucide-react';

/* ── Fallback Plans for Instant Reseller View ── */
const FALLBACK_PLANS = [
  { id: 401, network: 'MTN', plan_name: '500MB SME Data', data_size: '500MB', validity: '30 Days', price: 130, data_type: 'SME' },
  { id: 402, network: 'MTN', plan_name: '1.0 GB SME Data', data_size: '1GB', validity: '30 Days', price: 259, data_type: 'SME' },
  { id: 403, network: 'MTN', plan_name: '2.0 GB SME Data', data_size: '2GB', validity: '30 Days', price: 518, data_type: 'SME' },
  { id: 404, network: 'MTN', plan_name: '3.0 GB SME Data', data_size: '3GB', validity: '30 Days', price: 777, data_type: 'SME' },
  { id: 405, network: 'MTN', plan_name: '5.0 GB SME Data', data_size: '5GB', validity: '30 Days', price: 1295, data_type: 'SME' },
  { id: 406, network: 'MTN', plan_name: '10.0 GB SME Data', data_size: '10GB', validity: '30 Days', price: 2590, data_type: 'SME' },
  { id: 411, network: 'MTN', plan_name: '1.0 GB Corporate Gifting', data_size: '1GB', validity: '30 Days', price: 265, data_type: 'Corporate Gifting' },
  { id: 412, network: 'MTN', plan_name: '2.0 GB Corporate Gifting', data_size: '2GB', validity: '30 Days', price: 530, data_type: 'Corporate Gifting' },
  { id: 413, network: 'MTN', plan_name: '5.0 GB Corporate Gifting', data_size: '5GB', validity: '30 Days', price: 1325, data_type: 'Corporate Gifting' },
  { id: 421, network: 'AIRTEL', plan_name: '500MB Corporate Gifting', data_size: '500MB', validity: '30 Days', price: 135, data_type: 'Corporate Gifting' },
  { id: 422, network: 'AIRTEL', plan_name: '1.0 GB Corporate Gifting', data_size: '1GB', validity: '30 Days', price: 265, data_type: 'Corporate Gifting' },
  { id: 423, network: 'AIRTEL', plan_name: '2.0 GB Corporate Gifting', data_size: '2GB', validity: '30 Days', price: 530, data_type: 'Corporate Gifting' },
  { id: 424, network: 'AIRTEL', plan_name: '5.0 GB Corporate Gifting', data_size: '5GB', validity: '30 Days', price: 1325, data_type: 'Corporate Gifting' },
  { id: 425, network: 'AIRTEL', plan_name: '10.0 GB Corporate Gifting', data_size: '10GB', validity: '30 Days', price: 2650, data_type: 'Corporate Gifting' },
  { id: 431, network: 'GLO', plan_name: '500MB Corporate Gifting', data_size: '500MB', validity: '30 Days', price: 135, data_type: 'Corporate Gifting' },
  { id: 432, network: 'GLO', plan_name: '1.0 GB Corporate Gifting', data_size: '1GB', validity: '30 Days', price: 260, data_type: 'Corporate Gifting' },
  { id: 433, network: 'GLO', plan_name: '2.0 GB Corporate Gifting', data_size: '2GB', validity: '30 Days', price: 520, data_type: 'Corporate Gifting' },
  { id: 434, network: 'GLO', plan_name: '5.0 GB Corporate Gifting', data_size: '5GB', validity: '30 Days', price: 1300, data_type: 'Corporate Gifting' },
  { id: 441, network: '9MOBILE', plan_name: '500MB Corporate Gifting', data_size: '500MB', validity: '30 Days', price: 120, data_type: 'Corporate Gifting' },
  { id: 442, network: '9MOBILE', plan_name: '1.0 GB Corporate Gifting', data_size: '1GB', validity: '30 Days', price: 210, data_type: 'Corporate Gifting' },
  { id: 443, network: '9MOBILE', plan_name: '2.0 GB Corporate Gifting', data_size: '2GB', validity: '30 Days', price: 420, data_type: 'Corporate Gifting' },
  { id: 444, network: '9MOBILE', plan_name: '5.0 GB Corporate Gifting', data_size: '5GB', validity: '30 Days', price: 1050, data_type: 'Corporate Gifting' },
];

const NETWORK_COLORS = {
  MTN: 'bg-amber-400/10 text-amber-500 border-amber-400/30',
  AIRTEL: 'bg-rose-500/10 text-rose-500 border-rose-500/30',
  GLO: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30',
  '9MOBILE': 'bg-teal-500/10 text-teal-400 border-teal-500/30',
};

export default function DocumentationView() {
  const brand = getActiveBrand();
  const [activeTab, setActiveTab] = useState('curl');
  const [webhookTab, setWebhookTab] = useState('javascript');
  const [copiedKey, setCopiedKey] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNetwork, setSelectedNetwork] = useState('ALL');
  const [selectedType, setSelectedType] = useState('ALL');

  // Live data plans
  const [livePlans, setLivePlans] = useState([]);
  const [plansLoading, setPlansLoading] = useState(true);

  const apiBase =
    brand.key === 'mzdata'
      ? 'https://api.mzdata.org/api/v1'
      : brand.key === 'kullomadata'
        ? 'https://api.kullomadata.com/api/v1'
        : 'https://api.meledata.ng/api/v1';
  const siteUrl = brand.url || 'https://meledata.ng';

  // Load public plans
  const fetchPublicPlans = useCallback(async () => {
    setPlansLoading(true);
    try {
      const res = await fetch(`${apiBase}/data/plans`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        const items = Array.isArray(data) ? data : (data?.items || data?.data || data?.plans || []);
        if (items.length > 0) {
          setLivePlans(items);
          return;
        }
      }
    } catch {
      // Fallback silently
    } finally {
      setPlansLoading(false);
    }
  }, [apiBase]);

  useEffect(() => {
    fetchPublicPlans();
  }, [fetchPublicPlans]);

  const allPlans = useMemo(() => {
    const source = livePlans.length > 0 ? livePlans : FALLBACK_PLANS;
    return source.map((p) => {
      const net = String(p.network || 'MTN').toUpperCase();
      let type = p.data_type || 'SME';
      const name = String(p.plan_name || '');
      if (name.toLowerCase().includes('corporate') || name.toLowerCase().includes('c.g') || name.toLowerCase().includes('cg')) {
        type = 'Corporate Gifting';
      } else if (name.toLowerCase().includes('gift')) {
        type = 'Gifting';
      } else if (name.toLowerCase().includes('sme')) {
        type = 'SME';
      }
      return {
        id: p.id,
        network: net,
        plan_name: p.plan_name || `${p.data_size} Data`,
        data_size: p.data_size || '1GB',
        validity: p.validity || '30 Days',
        price: Number(p.api_price || p.price || 0),
        data_type: type,
      };
    });
  }, [livePlans]);

  // Filter plans
  const filteredPlans = useMemo(() => {
    return allPlans.filter((p) => {
      if (selectedNetwork !== 'ALL' && p.network !== selectedNetwork) return false;
      if (selectedType !== 'ALL') {
        if (selectedType === 'SME' && !p.data_type.includes('SME')) return false;
        if (selectedType === 'CG' && !p.data_type.includes('Corporate')) return false;
        if (selectedType === 'GIFTING' && !p.data_type.includes('Gifting')) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = p.plan_name.toLowerCase().includes(q);
        const matchesSize = p.data_size.toLowerCase().includes(q);
        const matchesId = String(p.id).includes(q);
        const matchesNet = p.network.toLowerCase().includes(q);
        return matchesName || matchesSize || matchesId || matchesNet;
      }
      return true;
    });
  }, [allPlans, selectedNetwork, selectedType, searchQuery]);

  const handleCopy = (text, id) => {
    if (!text) return;
    navigator.clipboard.writeText(String(text));
    setCopiedKey(id);
    setTimeout(() => setCopiedKey(''), 2000);
  };

  const copyAllJson = () => {
    const jsonStr = JSON.stringify(filteredPlans, null, 2);
    handleCopy(jsonStr, 'all_json');
  };

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary selection:text-primary-foreground">
      {/* ── Top Header Navigation ── */}
      <header className="sticky top-0 z-50 border-b border-border bg-card/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-card ring-1 ring-border shadow-sm">
                <img src={brand.icon} alt={brand.name} className="h-full w-full rounded-xl object-contain" />
              </div>
              <div className="flex flex-col">
                <span className="font-extrabold tracking-tight text-foreground text-base leading-none">
                  {brand.name}
                </span>
                <span className="text-[10px] font-bold tracking-widest uppercase text-primary mt-0.5">
                  API Docs &amp; Reseller Hub
                </span>
              </div>
            </Link>

            <nav className="hidden md:flex items-center gap-5 text-xs font-semibold text-muted-foreground">
              <a href="#quick-setup" className="hover:text-foreground transition-colors">Integration Guide</a>
              <a href="#plan-ids" className="hover:text-primary text-primary transition-colors flex items-center gap-1">
                <Zap className="h-3.5 w-3.5 text-amber-400" /> Plan IDs
              </a>
              <a href="#data-endpoint" className="hover:text-foreground transition-colors">Data & Airtime</a>
              <a href="#webhooks" className="hover:text-foreground transition-colors">Webhooks</a>
              <a href="#sandbox" className="hover:text-foreground transition-colors">Sandbox</a>
            </nav>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {brand.whatsappLink && (
              <a
                href={brand.whatsappLink}
                target="_blank"
                rel="noreferrer"
                className="hidden sm:inline-flex items-center gap-1.5 h-9 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 text-xs font-bold text-emerald-400 hover:bg-emerald-500/20 transition-all"
              >
                <Smartphone className="h-3.5 w-3.5" />
                WhatsApp API Help
              </a>
            )}
            <Link
              href="/login"
              className="h-9 rounded-xl border border-border bg-secondary px-3.5 text-xs font-bold text-foreground hover:bg-secondary transition-all flex items-center"
            >
              Sign In
            </Link>
            <Link
              href="/developer"
              className="h-9 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground px-4 text-xs font-bold shadow-md shadow-primary/20 transition-all flex items-center gap-1.5"
            >
              <Key className="h-3.5 w-3.5" />
              Get API Key
            </Link>
          </div>
        </div>
      </header>

      {/* ── Main Layout with Sidebar ── */}
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:grid lg:grid-cols-[250px_1fr] gap-10">
        {/* ── Left Navigation Sidebar ── */}
        <aside className="hidden lg:block space-y-8 sticky top-24 h-fit max-h-[calc(100vh-7rem)] overflow-y-auto pr-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-2 px-2">
              Getting Started
            </div>
            <div className="space-y-1">
              <a href="#quick-setup" className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-foreground hover:text-foreground hover:bg-secondary transition-colors">
                <Zap className="h-3.5 w-3.5 text-amber-400" />
                3-Step Connection Guide
              </a>
              <a href="#authentication" className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors">
                <Key className="h-3.5 w-3.5" />
                Authentication & Headers
              </a>
              <a href="#base-urls" className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors">
                <ExternalLink className="h-3.5 w-3.5" />
                Base URLs
              </a>
            </div>
          </div>

          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-primary mb-2 px-2 flex items-center justify-between">
              <span>Live Plan Catalog</span>
              <span className="text-[9px] bg-primary/15 text-primary px-1.5 py-0.5 rounded-md font-mono">Live</span>
            </div>
            <div className="space-y-1">
              <a href="#plan-ids" className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-bold text-white bg-primary/10 border border-primary/30">
                <Layers className="h-3.5 w-3.5 text-primary" />
                Plan IDs & Pricing Table
              </a>
            </div>
          </div>

          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-2 px-2">
              Core Endpoints
            </div>
            <div className="space-y-1">
              <a href="#balance-endpoint" className="flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors">
                <span className="flex items-center gap-2">
                  <Wallet className="h-3.5 w-3.5 text-emerald-400" />
                  Check Wallet Balance
                </span>
                <span className="text-[9px] font-mono px-1 rounded bg-emerald-500/20 text-emerald-400">GET</span>
              </a>
              <a href="#plans-endpoint" className="flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors">
                <span className="flex items-center gap-2">
                  <Layers className="h-3.5 w-3.5 text-cyan-400" />
                  Fetch Live Plans (API)
                </span>
                <span className="text-[9px] font-mono px-1 rounded bg-emerald-500/20 text-emerald-400">GET</span>
              </a>
              <a href="#data-endpoint" className="flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors">
                <span className="flex items-center gap-2">
                  <Wifi className="h-3.5 w-3.5 text-primary" />
                  Purchase Data Bundle
                </span>
                <span className="text-[9px] font-mono px-1 rounded bg-primary/15 text-primary">POST</span>
              </a>
              <a href="#airtime-endpoint" className="flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors">
                <span className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-purple-400" />
                  Purchase Airtime
                </span>
                <span className="text-[9px] font-mono px-1 rounded bg-primary/15 text-primary">POST</span>
              </a>
              <a href="#status-endpoint" className="flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors">
                <span className="flex items-center gap-2">
                  <RefreshCw className="h-3.5 w-3.5 text-amber-400" />
                  Query Transaction
                </span>
                <span className="text-[9px] font-mono px-1 rounded bg-emerald-500/20 text-emerald-400">GET</span>
              </a>
            </div>
          </div>

          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-2 px-2">
              Advanced & Support
            </div>
            <div className="space-y-1">
              <a href="#webhooks" className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors">
                <Send className="h-3.5 w-3.5 text-emerald-400" />
                Webhooks & Signatures
              </a>
              <a href="#sandbox" className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors">
                <ShieldCheck className="h-3.5 w-3.5 text-sky-400" />
                Sandbox Testing Mode
              </a>
              <a href="#error-codes" className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors">
                <AlertCircle className="h-3.5 w-3.5" />
                Error & Status Codes
              </a>
              <a href="#faq" className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors">
                <HelpCircle className="h-3.5 w-3.5" />
                Frequently Asked Questions
              </a>
            </div>
          </div>
        </aside>

        {/* ── Main Content Area ── */}
        <main className="min-w-0 space-y-10">
          {/* ━━━ HERO SECTION ━━━ */}
          <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-primary to-accent p-6 text-primary-foreground shadow-lg shadow-primary/20 sm:p-8">
            <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/10" />
            <div className="relative z-10">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-bold backdrop-blur-sm mb-4">
                <Zap className="h-3.5 w-3.5" /> Official API &amp; Reseller Integration Guide
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight sm:text-4xl">
                Connect to {brand.name} API
              </h1>
              <p className="mt-3 max-w-2xl text-xs leading-relaxed text-primary-foreground/85 sm:text-sm">
                Vend automated MTN, Airtel, Glo, and 9mobile data bundles and airtime directly from your WordPress VTU plugin, custom script, or portal. Simple setup, instant automated delivery, and low wholesale prices.
              </p>

              {/* Quick Copy Base URL */}
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <div className="flex max-w-full items-center gap-2 rounded-2xl bg-black/20 px-3.5 py-2 font-mono text-xs backdrop-blur-sm">
                  <span className="font-bold text-primary-foreground/75">BASE URL:</span>
                  <span className="truncate font-semibold">{apiBase}/developer</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(`${apiBase}/developer`, 'base_url')}
                    className="ml-1 shrink-0 text-primary-foreground/80 transition hover:text-white"
                    title="Copy Base URL"
                  >
                    {copiedKey === 'base_url' ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
                  </button>
                </div>

                <Link
                  href="/developer"
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-white px-4 py-2 text-xs font-bold text-slate-950 shadow-sm transition hover:bg-white/90"
                >
                  <Key className="h-3.5 w-3.5 text-primary" /> Copy My API Key
                </Link>
              </div>
            </div>
          </section>

          {/* ━━━ SECTION 1: COMPLETE INTEGRATION PROCESS ━━━ */}
          <section id="quick-setup" className="scroll-mt-24">
            <div className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                    <Code2 className="h-4 w-4" /> Quick Start
                  </div>
                  <h2 className="mt-1 text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">
                    Integrate {brand.name} API in 5 Steps
                  </h2>
                </div>
                <Link
                  href="/developer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-sm transition hover:bg-primary/90"
                >
                  Open Developer Portal <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                {[
                  {
                    step: '1',
                    title: 'Activate Developer Access',
                    body: (
                      <>
                        Sign in and open <Link href="/developer" className="font-semibold text-primary hover:underline">Developer API</Link> to request or activate API access.
                      </>
                    ),
                  },
                  {
                    step: '2',
                    title: 'Generate Live & Sandbox Keys',
                    body: (
                      <>
                        Click <strong>Generate API Keys</strong> and save your <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground">mele_live_...</code> and <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground">mele_test_...</code> keys.
                      </>
                    ),
                  },
                  {
                    step: '3',
                    title: 'Test Free in Sandbox',
                    body: (
                      <>
                        Use <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground">mele_test_...</code> with a virtual <strong>₦1,000,000</strong> balance — no live funding needed.
                      </>
                    ),
                  },
                  {
                    step: '4',
                    title: 'Configure Webhook & Plan IDs',
                    body: (
                      <>
                        Set your HTTPS Webhook URL on <Link href="/developer" className="font-semibold text-primary hover:underline">/developer</Link> and sync plan IDs from <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground">GET /data/plans</code>.
                      </>
                    ),
                  },
                  {
                    step: '5',
                    title: 'Fund Wallet & Go Live',
                    span: true,
                    body: (
                      <>
                        Fund your {brand.name} wallet via your virtual account, switch your Authorization header to <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground">mele_live_...</code>, and start vending.
                      </>
                    ),
                  },
                ].map((item) => (
                  <div
                    key={item.step}
                    className={`flex items-start gap-3.5 rounded-2xl border border-border bg-background p-4 ${item.span ? 'md:col-span-2' : ''}`}
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary text-xs font-extrabold text-primary-foreground">
                      {item.step}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <h3 className="text-sm font-bold text-foreground">{item.title}</h3>
                      <p className="text-xs leading-relaxed text-muted-foreground">{item.body}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* ━━━ BASE URLS ━━━ */}
          <section id="base-urls" className="scroll-mt-24 space-y-4">
            <div>
              <h2 className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">
                <ExternalLink className="h-5 w-5 text-primary" /> Base URLs &amp; Environments
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                Both Live and Sandbox use the same Base URL — your API key prefix selects the environment automatically.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 rounded-2xl border border-emerald-500/30 bg-card p-4 shadow-sm">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Production (Live Vending)
                </div>
                <div className="break-all font-mono text-xs font-semibold text-foreground">{apiBase}/developer</div>
                <div className="text-xs text-muted-foreground">
                  Key prefix: <code className="rounded bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">mele_live_...</code> (Debits real wallet)
                </div>
              </div>
              <div className="space-y-2 rounded-2xl border border-sky-500/30 bg-card p-4 shadow-sm">
                <div className="text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                  Sandbox (Free Testing)
                </div>
                <div className="break-all font-mono text-xs font-semibold text-foreground">{apiBase}/developer</div>
                <div className="text-xs text-muted-foreground">
                  Key prefix: <code className="rounded bg-sky-500/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-sky-600 dark:text-sky-400">mele_test_...</code> (₦1,000,000 virtual wallet)
                </div>
              </div>
            </div>
          </section>

          {/* ━━━ SECTION 2: LIVE PLAN IDs & PRICING TABLE (THE STAR) ━━━ */}
          <section id="plan-ids" className="scroll-mt-24">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-400 mb-1">
                  <Zap className="h-3.5 w-3.5" /> Reseller Mapping Catalog
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-foreground">
                  Live Plan IDs & Pricing
                </h2>
                <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                  Click the <strong>Copy ID</strong> button on any plan to paste the ID directly into your VTU portal or plugin.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={copyAllJson}
                  className="h-9 px-3 rounded-xl border border-border bg-secondary hover:bg-secondary text-foreground text-xs font-bold transition-all flex items-center gap-1.5"
                  title="Copy full plan catalog as JSON"
                >
                  {copiedKey === 'all_json' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Download className="h-3.5 w-3.5" />}
                  Copy JSON Catalog
                </button>
                <button
                  type="button"
                  onClick={fetchPublicPlans}
                  className="h-9 w-9 rounded-xl border border-border bg-secondary hover:bg-secondary text-foreground flex items-center justify-center transition-all"
                  title="Refresh live plan catalog"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${plansLoading ? 'animate-spin text-primary' : ''}`} />
                </button>
              </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="rounded-2xl border border-border bg-card p-3 sm:p-4 mb-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between shadow-sm">
              {/* Network Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                {['ALL', 'MTN', 'AIRTEL', 'GLO', '9MOBILE'].map((net) => {
                  const netKey = net.toLowerCase();
                  const isActive = selectedNetwork === net;
                  return (
                    <button
                      key={net}
                      type="button"
                      onClick={() => setSelectedNetwork(net)}
                      className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-xl text-xs font-bold transition-all ${
                        isActive
                          ? 'bg-primary text-primary-foreground shadow-sm'
                          : 'bg-secondary text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {net !== 'ALL' && (
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-0.5">
                          <img src={`/brand/networks/${netKey}.png`} alt={net} className="h-full w-full object-contain" />
                        </span>
                      )}
                      {net}
                    </button>
                  );
                })}
              </div>

              {/* Type Pills & Search */}
              <div className="flex items-center gap-2">
                <div className="hidden sm:flex items-center gap-1 border border-border rounded-xl bg-secondary/60 p-0.5">
                  {[
                    { key: 'ALL', label: 'All Types' },
                    { key: 'SME', label: 'SME' },
                    { key: 'CG', label: 'Corp Gift' },
                  ].map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setSelectedType(t.key)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                        selectedType === t.key
                          ? 'bg-card text-foreground shadow-sm'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="relative flex-1 sm:w-60">
                  <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Search 1GB, 2GB, SME..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="h-8 w-full rounded-xl border border-border bg-background pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary font-medium"
                  />
                </div>
              </div>
            </div>

            {/* Catalog Table */}
            <div className="rounded-3xl border border-border bg-card overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border bg-secondary/70 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="py-3 px-4">Network</th>
                      <th className="py-3 px-4">Type</th>
                      <th className="py-3 px-4">Plan Name & Size</th>
                      <th className="py-3 px-4">PLAN ID (For Your Script)</th>
                      <th className="py-3 px-4">Validity</th>
                      <th className="py-3 px-4 text-right">Reseller Price</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border font-medium">
                    {filteredPlans.map((plan) => (
                      <tr key={plan.id} className="hover:bg-secondary/40 transition-colors">
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10px] font-extrabold border uppercase tracking-wider ${
                              NETWORK_COLORS[plan.network] || 'bg-secondary text-muted-foreground border-border'
                            }`}
                          >
                            <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-0.5">
                              <img src={`/brand/networks/${String(plan.network || 'mtn').toLowerCase()}.png`} alt={plan.network} className="h-full w-full object-contain" />
                            </span>
                            {plan.network}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-[11px] text-muted-foreground font-mono">
                            {plan.data_type}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-bold text-foreground">
                          {plan.plan_name}
                        </td>
                        <td className="py-3 px-4">
                          <div className="inline-flex items-center gap-1.5">
                            <span className="font-mono font-extrabold text-primary bg-primary/10 border border-primary/25 px-2.5 py-1 rounded-md text-xs">
                              {plan.id}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy(plan.id, `plan_${plan.id}`)}
                              className="h-7 px-2 rounded-md bg-secondary hover:bg-secondary/80 text-foreground transition-colors flex items-center gap-1 text-[11px] font-semibold"
                              title={`Copy Plan ID ${plan.id}`}
                            >
                              {copiedKey === `plan_${plan.id}` ? (
                                <>
                                  <Check className="h-3 w-3 text-emerald-400" />
                                  <span className="text-emerald-400">Copied!</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-muted-foreground">
                          {plan.validity}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-emerald-400 text-sm">
                          ₦{formatMoney(plan.price)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {filteredPlans.length === 0 && (
                <div className="p-8 text-center text-muted-foreground text-xs">
                  No data plans found matching &quot;{searchQuery}&quot;. Clear search or switch network filter.
                </div>
              )}
            </div>
          </section>

          {/* ━━━ SECTION 3: AUTHENTICATION ━━━ */}
          <section id="authentication" className="scroll-mt-24 space-y-4">
            <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
              <Key className="h-5 w-5 text-primary" /> Authentication
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Every request to the {brand.name} developer endpoints requires your API Key. Pass it in your HTTP headers using either the standard <code className="bg-secondary border border-border px-1.5 py-0.5 rounded text-foreground font-mono text-xs">Authorization</code> header or the <code className="bg-secondary border border-border px-1.5 py-0.5 rounded text-foreground font-mono text-xs">X-API-Key</code> header:
            </p>

            <div className="rounded-2xl border border-border bg-card p-4 font-mono text-xs text-foreground space-y-2">
              <div className="flex items-center justify-between pb-2 border-b border-border text-[11px] text-muted-foreground uppercase font-bold">
                <span>Standard Header Formats</span>
                <button
                  type="button"
                  onClick={() => handleCopy('Authorization: Token YOUR_API_KEY', 'auth_header')}
                  className="text-muted-foreground hover:text-foreground flex items-center gap-1"
                >
                  {copiedKey === 'auth_header' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  Copy
                </button>
              </div>
              <div className="text-primary">Authorization: Token YOUR_API_KEY</div>
              <div className="text-muted-foreground">Authorization: Bearer YOUR_API_KEY</div>
              <div className="text-muted-foreground">X-API-Key: YOUR_API_KEY</div>
            </div>
          </section>

          {/* ━━━ SECTION 4: CHECK BALANCE ENDPOINT ━━━ */}
          <section id="balance-endpoint" className="scroll-mt-24 space-y-4">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 font-mono text-xs font-bold">GET</span>
              <h2 className="text-xl sm:text-2xl font-bold text-foreground">Check Wallet Balance</h2>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Check your available wallet balance to ensure you have sufficient funds before dispatching orders.
            </p>

            <div className="rounded-xl border border-border bg-card px-4 py-2.5 font-mono text-xs text-foreground flex items-center justify-between">
              <div>
                <span className="text-emerald-400 font-bold mr-2">GET</span>
                <span>{apiBase}/developer/user</span>
                <span className="text-muted-foreground ml-2">(or /developer/wallet)</span>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(`${apiBase}/developer/user`, 'balance_url')}
                className="text-muted-foreground hover:text-foreground"
              >
                {copiedKey === 'balance_url' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>

            {/* Response Box */}
            <div className="rounded-2xl border border-border bg-card p-4 font-mono text-xs">
              <div className="text-[11px] font-bold uppercase text-muted-foreground mb-2">Sample 200 Success Response</div>
              <pre className="text-emerald-400 overflow-x-auto whitespace-pre">
{`{
  "status": "success",
  "user": {
    "username": "reseller@example.com",
    "wallet_balance": 45200.00
  },
  "data": {
    "balance": 45200.00,
    "currency": "NGN"
  }
}`}
              </pre>
            </div>
          </section>

          {/* ━━━ SECTION 4B: FETCH LIVE PLANS ENDPOINT ━━━ */}
          <section id="plans-endpoint" className="scroll-mt-24 space-y-4">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 font-mono text-xs font-bold">GET</span>
              <h2 className="text-xl sm:text-2xl font-bold text-foreground">Fetch Live Data Plans &amp; Your API Prices</h2>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Programmatically pull all active data bundles, plan IDs, and your exact reseller rates so your platform stays automatically synced.
            </p>
            <div className="rounded-xl border border-border bg-card px-4 py-2.5 font-mono text-xs text-foreground flex items-center justify-between">
              <div>
                <span className="text-emerald-400 font-bold mr-2">GET</span>
                <span>{apiBase}/developer/data/plans</span>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(`${apiBase}/developer/data/plans`, 'plans_url')}
                className="text-muted-foreground hover:text-foreground"
              >
                {copiedKey === 'plans_url' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
            <div className="rounded-2xl border border-border bg-card p-4 font-mono text-xs">
              <div className="text-[11px] font-bold uppercase text-muted-foreground mb-2">Sample 200 Success Response</div>
              <pre className="text-emerald-400 overflow-x-auto whitespace-pre">
{`{
  "status": true,
  "message": "Data plans retrieved successfully",
  "data": {
    "plans": [
      {
        "plan_id": 402,
        "plan_code": "1001",
        "network": "MTN",
        "plan_name": "1.0 GB SME Data",
        "data_size": "1GB",
        "validity": "30 Days",
        "price": 259.0
      }
    ]
  }
}`}
              </pre>
            </div>
          </section>

          {/* ━━━ SECTION 5: PURCHASE DATA ENDPOINT ━━━ */}
          <section id="data-endpoint" className="scroll-mt-24 space-y-4">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-primary/10 border border-primary/25 text-primary font-mono text-xs font-bold">POST</span>
              <h2 className="text-xl sm:text-2xl font-bold text-foreground">Purchase Data Bundle</h2>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Vends a specific data plan to the recipient&apos;s phone number. Delivery takes between 2 to 10 seconds.
            </p>

            <div className="rounded-xl border border-border bg-card px-4 py-2.5 font-mono text-xs text-foreground flex items-center justify-between">
              <div>
                <span className="text-primary font-bold mr-2">POST</span>
                <span>{apiBase}/developer/data</span>
                <span className="text-muted-foreground ml-2">(or /developer/data/purchase)</span>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(`${apiBase}/developer/data`, 'data_post_url')}
                className="text-muted-foreground hover:text-foreground"
              >
                {copiedKey === 'data_post_url' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>

            {/* Request Parameters Table */}
            <div className="rounded-2xl border border-border bg-card overflow-hidden">
              <div className="p-3 bg-secondary/60 border-b border-border text-xs font-bold text-foreground uppercase tracking-wider">
                Request Body (JSON)
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border text-[11px] text-muted-foreground uppercase">
                    <tr>
                      <th className="p-3">Field</th>
                      <th className="p-3">Type</th>
                      <th className="p-3">Required</th>
                      <th className="p-3">Description & Aliases</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border font-medium">
                    <tr>
                      <td className="p-3 font-mono text-primary">phone</td>
                      <td className="p-3 text-muted-foreground">String</td>
                      <td className="p-3"><span className="text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded text-[10px] font-bold">YES</span></td>
                      <td className="p-3 text-foreground">Recipient 11-digit phone number (e.g. <code className="text-muted-foreground font-mono">08012345678</code>). Aliases: <code className="text-muted-foreground font-mono">phone_number</code>, <code className="text-muted-foreground font-mono">mobile_number</code>.</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-mono text-primary">plan</td>
                      <td className="p-3 text-muted-foreground">Integer</td>
                      <td className="p-3"><span className="text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded text-[10px] font-bold">YES</span></td>
                      <td className="p-3 text-foreground">The numerical <strong>Plan ID</strong> from the catalog table above (e.g. <code className="text-muted-foreground font-mono">402</code>). Alias: <code className="text-muted-foreground font-mono">plan_id</code>.</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-mono text-primary">network</td>
                      <td className="p-3 text-muted-foreground">String / Int</td>
                      <td className="p-3"><span className="text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded text-[10px] font-bold">YES</span></td>
                      <td className="p-3 text-foreground">Network identifier: <code className="text-muted-foreground font-mono">1</code> or <code className="text-muted-foreground font-mono">&quot;MTN&quot;</code>, <code className="text-muted-foreground font-mono">2</code> or <code className="text-muted-foreground font-mono">&quot;GLO&quot;</code>, <code className="text-muted-foreground font-mono">3</code> or <code className="text-muted-foreground font-mono">&quot;9MOBILE&quot;</code>, <code className="text-muted-foreground font-mono">4</code> or <code className="text-muted-foreground font-mono">&quot;AIRTEL&quot;</code>.</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-mono text-primary">bypass</td>
                      <td className="p-3 text-muted-foreground">Boolean</td>
                      <td className="p-3"><span className="text-muted-foreground text-[10px]">Optional</span></td>
                      <td className="p-3 text-foreground">Set to <code className="text-muted-foreground font-mono">true</code> if number is ported across carriers. Alias: <code className="text-muted-foreground font-mono">Ported_number</code>.</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-mono text-primary">request-id</td>
                      <td className="p-3 text-muted-foreground">String</td>
                      <td className="p-3"><span className="text-muted-foreground text-[10px]">Optional</span></td>
                      <td className="p-3 text-foreground">Unique reference string from your portal for idempotency. Alias: <code className="text-muted-foreground font-mono">reference</code>.</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Code Tabs */}
            <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-lg">
              <div className="flex items-center justify-between border-b border-border bg-slate-950 text-slate-100 px-4 py-2">
                <div className="flex items-center gap-1">
                  {['curl', 'php', 'python', 'javascript'].map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setActiveTab(lang)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold uppercase transition-all ${
                        activeTab === lang
                          ? 'bg-primary text-white'
                          : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
                      }`}
                    >
                      {lang === 'javascript' ? 'Node.JS' : lang}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const code = activeTab === 'curl'
                      ? `curl -X POST "${apiBase}/developer/data" \\\n  -H "Authorization: Token YOUR_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{\n    "network": "MTN",\n    "phone": "08012345678",\n    "plan": 402,\n    "request-id": "ORD_${Date.now()}"\n  }'`
                      : activeTab === 'php'
                      ? `<?php\n$ch = curl_init('${apiBase}/developer/data');\ncurl_setopt_array($ch, [\n  CURLOPT_RETURNTRANSFER => true,\n  CURLOPT_POST => true,\n  CURLOPT_HTTPHEADER => [\n    'Authorization: Token YOUR_API_KEY',\n    'Content-Type: application/json'\n  ],\n  CURLOPT_POSTFIELDS => json_encode([\n    'network' => 'MTN',\n    'phone' => '08012345678',\n    'plan' => 402,\n    'request-id' => 'ORD_' . time()\n  ])\n]);\n$response = json_decode(curl_exec($ch), true);\ncurl_close($ch);\nprint_r($response);`
                      : activeTab === 'python'
                      ? `import requests\n\nurl = "${apiBase}/developer/data"\nheaders = {\n    "Authorization": "Token YOUR_API_KEY",\n    "Content-Type": "application/json"\n}\npayload = {\n    "network": "MTN",\n    "phone": "08012345678",\n    "plan": 402,\n    "request-id": "ORD_12345"\n}\nresponse = requests.post(url, json=payload, headers=headers)\nprint(response.json())`
                      : `const res = await fetch('${apiBase}/developer/data', {\n  method: 'POST',\n  headers: {\n    'Authorization': 'Token YOUR_API_KEY',\n    'Content-Type': 'application/json'\n  },\n  body: JSON.stringify({\n    network: 'MTN',\n    phone: '08012345678',\n    plan: 402,\n    'request-id': 'ORD_' + Date.now()\n  })\n});\nconst data = await res.json();\nconsole.log(data);`;
                    handleCopy(code, 'tab_code');
                  }}
                  className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 font-semibold"
                >
                  {copiedKey === 'tab_code' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  Copy Code
                </button>
              </div>

              <div className="p-4 font-mono text-xs text-foreground overflow-x-auto leading-relaxed">
                {activeTab === 'curl' && (
                  <pre>{`curl -X POST "${apiBase}/developer/data" \\
  -H "Authorization: Token YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "network": "MTN",
    "phone": "08012345678",
    "plan": 402,
    "request-id": "ORD_17849201"
  }'`}</pre>
                )}
                {activeTab === 'php' && (
                  <pre>{`<?php
$ch = curl_init('${apiBase}/developer/data');
curl_setopt_array($ch, [
  CURLOPT_RETURNTRANSFER => true,
  CURLOPT_POST => true,
  CURLOPT_HTTPHEADER => [
    'Authorization: Token YOUR_API_KEY',
    'Content-Type: application/json'
  ],
  CURLOPT_POSTFIELDS => json_encode([
    'network' => 'MTN',
    'phone' => '08012345678',
    'plan' => 402,
    'request-id' => 'ORD_' . time()
  ])
]);
$response = json_decode(curl_exec($ch), true);
curl_close($ch);
print_r($response);`}</pre>
                )}
                {activeTab === 'python' && (
                  <pre>{`import requests

url = "${apiBase}/developer/data"
headers = {
    "Authorization": "Token YOUR_API_KEY",
    "Content-Type": "application/json"
}
payload = {
    "network": "MTN",
    "phone": "08012345678",
    "plan": 402,
    "request-id": "ORD_12345"
}

response = requests.post(url, json=payload, headers=headers)
print(response.json())`}</pre>
                )}
                {activeTab === 'javascript' && (
                  <pre>{`const res = await fetch('${apiBase}/developer/data', {
  method: 'POST',
  headers: {
    'Authorization': 'Token YOUR_API_KEY',
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    network: 'MTN',
    phone: '08012345678',
    plan: 402,
    'request-id': 'ORD_' + Date.now()
  })
});

const data = await res.json();
console.log(data);`}</pre>
                )}
              </div>
            </div>

            {/* Sample Success Response */}
            <div className="rounded-2xl border border-border bg-card p-4 font-mono text-xs">
              <div className="text-[11px] font-bold uppercase text-muted-foreground mb-2">Sample 200 Success Response</div>
              <pre className="text-emerald-400 overflow-x-auto whitespace-pre">
{`{
  "status": true,
  "message": "Transaction successful",
  "data": {
    "status": "success",
    "reference": "ORD_17849201",
    "amount": 259.0,
    "network": "MTN",
    "phone_number": "08012345678"
  }
}`}
              </pre>
            </div>
          </section>

          {/* ━━━ SECTION 6: PURCHASE AIRTIME ENDPOINT ━━━ */}
          <section id="airtime-endpoint" className="scroll-mt-24 space-y-4">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-purple-500/10 border border-purple-500/25 text-purple-400 font-mono text-xs font-bold">POST</span>
              <h2 className="text-xl sm:text-2xl font-bold text-foreground">Purchase Airtime Topup</h2>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Instant airtime recharge for MTN, Airtel, Glo, and 9mobile with wholesale discount.
            </p>

            <div className="rounded-xl border border-border bg-card px-4 py-2.5 font-mono text-xs text-foreground flex items-center justify-between">
              <div>
                <span className="text-purple-400 font-bold mr-2">POST</span>
                <span>{apiBase}/developer/topup</span>
                <span className="text-muted-foreground ml-2">(or /developer/airtime/purchase)</span>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(`${apiBase}/developer/topup`, 'airtime_url')}
                className="text-muted-foreground hover:text-foreground"
              >
                {copiedKey === 'airtime_url' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>

            <div className="rounded-2xl border border-border bg-card p-4 font-mono text-xs">
              <div className="text-[11px] font-bold uppercase text-muted-foreground mb-2">Sample Request Payload</div>
              <pre className="text-foreground overflow-x-auto whitespace-pre">
{`{
  "network": "MTN",
  "phone": "08012345678",
  "amount": 500,
  "reference": "AIR_992182"
}`}
              </pre>
            </div>
          </section>

          {/* ━━━ SECTION 7: QUERY STATUS ENDPOINT ━━━ */}
          <section id="status-endpoint" className="scroll-mt-24 space-y-4">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 font-mono text-xs font-bold">GET</span>
              <h2 className="text-xl sm:text-2xl font-bold text-foreground">Query Data &amp; Airtime Transaction Status</h2>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Check the real-time status of any <strong>Data</strong> or <strong>Airtime</strong> transaction using the <code className="text-foreground font-mono">reference</code> / <code className="text-foreground font-mono">request-id</code> you submitted at purchase time.
            </p>

            <div className="rounded-xl border border-border bg-card px-4 py-2.5 font-mono text-xs text-foreground flex items-center justify-between">
              <div className="space-y-1">
                <div>
                  <span className="text-emerald-400 font-bold mr-2">GET</span>
                  <span>{apiBase}/developer/airtime/status?ref=YOUR_REFERENCE</span>
                </div>
                <div className="text-[11px] text-muted-foreground">
                  Aliases: <code className="text-muted-foreground">/developer/data/status?ref=...</code> or <code className="text-muted-foreground">/developer/transaction/status?ref=...</code>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(`${apiBase}/developer/transaction/status?ref=YOUR_REFERENCE`, 'status_url')}
                className="text-muted-foreground hover:text-foreground"
              >
                {copiedKey === 'status_url' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>

            <div className="rounded-2xl border border-border bg-card p-4 font-mono text-xs">
              <div className="text-[11px] font-bold uppercase text-muted-foreground mb-2">Sample 200 Success Response</div>
              <pre className="text-emerald-400 overflow-x-auto whitespace-pre">
{`{
  "status": true,
  "message": "Transaction found",
  "data": {
    "reference": "ORD_17849201",
    "status": "delivered",
    "network": "mtn",
    "mobile_number": "08012345678",
    "plan": "1001",
    "amount_charged": 259.0,
    "message": "Data plan delivered to 08012345678 successfully.",
    "livemode": true,
    "mode": "live"
  }
}`}
              </pre>
            </div>
          </section>

          {/* ━━━ SECTION 7B: WEBHOOKS & SIGNATURE VERIFICATION ━━━ */}
          <section id="webhooks" className="scroll-mt-24 space-y-5">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 font-mono text-xs font-bold">WEBHOOK</span>
              <h2 className="text-xl sm:text-2xl font-bold text-foreground">Webhooks &amp; Callback Verification</h2>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Whenever a pending Data or Airtime transaction finishes (<code className="text-emerald-400 font-mono">delivered</code> or <code className="text-rose-400 font-mono">failed</code>), {brand.name} dispatches an HTTP <code className="text-foreground font-mono">POST</code> JSON callback to your configured Webhook URL.
            </p>

            <div className="rounded-xl border border-border bg-card px-4 py-2.5 font-mono text-xs text-foreground space-y-1">
              <div>
                <span className="text-primary font-bold mr-2">POST</span>
                <span>{apiBase}/developer/webhook/config</span>
                <span className="text-muted-foreground ml-2">(or configure inside <Link href="/developer" className="text-primary underline">/developer</Link>)</span>
              </div>
              <div className="text-[11px] text-muted-foreground">
                Body: <code className="text-foreground">{`{"webhook_url": "https://your-domain.com/webhooks/vtu"}`}</code> — returns your <code className="text-amber-300">webhook_secret</code> (<code className="text-amber-300">whsec_...</code>).
              </div>
            </div>

            <div className="grid lg:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-border bg-card p-4 font-mono text-xs">
                <div className="text-[11px] font-bold uppercase text-muted-foreground mb-2">Incoming Webhook Payload</div>
                <pre className="text-emerald-400 overflow-x-auto whitespace-pre">
{`{
  "event": "transaction.updated",
  "data": {
    "reference": "YOUR_CLIENT_REFERENCE",
    "status": "delivered",
    "amount": 259.0,
    "network": "MTN",
    "mobile_number": "08012345678",
    "timestamp": "2026-11-30T21:10:00Z"
  }
}`}
                </pre>
              </div>

              <div className="rounded-2xl border border-border bg-card p-4 space-y-2.5 text-xs">
                <div className="text-[11px] font-bold uppercase text-amber-400 font-mono">Authenticity Verification (HMAC-SHA512)</div>
                <p className="text-muted-foreground leading-relaxed">
                  Every callback includes the <code className="text-foreground font-mono">X-Mele-Signature</code> HTTP header. Compute an <strong>HMAC-SHA512</strong> hex digest of the raw JSON body using your <code className="text-amber-300 font-mono">webhook_secret</code> (<code className="text-amber-300 font-mono">whsec_...</code>) and compare safely.
                </p>
                <div className="rounded-lg bg-secondary/80 border border-border p-2.5 font-mono text-[11px] text-foreground">
                  Header: <span className="text-primary">X-Mele-Signature</span><br />
                  Algorithm: <span className="text-emerald-400">HMAC-SHA512 (hex)</span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-border bg-slate-950 text-slate-100 px-4 py-2">
                <div className="flex items-center gap-1">
                  {['javascript', 'php', 'python'].map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setWebhookTab(lang)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold uppercase transition-all ${
                        webhookTab === lang
                          ? 'bg-emerald-600 text-white'
                          : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
                      }`}
                    >
                      {lang === 'javascript' ? 'Node.JS' : lang}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const code = webhookTab === 'javascript'
                      ? `const crypto = require('crypto');\n\napp.post('/webhooks/vtu', (req, res) => {\n  const secret = process.env.WEBHOOK_SECRET; // whsec_...\n  const sig = req.headers['x-mele-signature'];\n  const expected = crypto\n    .createHmac('sha512', secret)\n    .update(JSON.stringify(req.body))\n    .digest('hex');\n  if (sig !== expected) return res.status(401).send('Invalid signature');\n\n  const { reference, status } = req.body.data;\n  // Update order status in your database\n  res.status(200).json({ status: 'ok' });\n});`
                      : webhookTab === 'php'
                      ? `<?php\n$secret = getenv('WEBHOOK_SECRET'); // whsec_...\n$raw = file_get_contents('php://input');\n$sig = $_SERVER['HTTP_X_MELE_SIGNATURE'] ?? '';\n$expected = hash_hmac('sha512', $raw, $secret);\nif (!hash_equals($expected, $sig)) {\n  http_response_code(401);\n  exit('Invalid signature');\n}\n$event = json_decode($raw, true);\n// Handle $event['data']['reference'] and $event['data']['status']\nhttp_response_code(200);`
                      : `import hmac, hashlib, os\n\ndef verify_webhook(raw_body: bytes, signature: str) -> bool:\n    secret = os.environ["WEBHOOK_SECRET"].encode("utf-8")\n    expected = hmac.new(secret, raw_body, hashlib.sha512).hexdigest()\n    return hmac.compare_digest(expected, signature or "")`;
                    handleCopy(code, 'wh_code');
                  }}
                  className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 font-semibold"
                >
                  {copiedKey === 'wh_code' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  Copy Code
                </button>
              </div>
              <div className="p-4 font-mono text-xs text-foreground overflow-x-auto leading-relaxed">
                {webhookTab === 'javascript' && (
                  <pre>{`const crypto = require('crypto');

app.post('/webhooks/vtu', (req, res) => {
  const secret = process.env.WEBHOOK_SECRET; // whsec_...
  const sig = req.headers['x-mele-signature'];
  const expected = crypto
    .createHmac('sha512', secret)
    .update(JSON.stringify(req.body))
    .digest('hex');
  if (sig !== expected) return res.status(401).send('Invalid signature');

  const { reference, status } = req.body.data;
  // Update order status in your database
  res.status(200).json({ status: 'ok' });
});`}</pre>
                )}
                {webhookTab === 'php' && (
                  <pre>{`<?php
$secret = getenv('WEBHOOK_SECRET'); // whsec_...
$raw = file_get_contents('php://input');
$sig = $_SERVER['HTTP_X_MELE_SIGNATURE'] ?? '';
$expected = hash_hmac('sha512', $raw, $secret);
if (!hash_equals($expected, $sig)) {
  http_response_code(401);
  exit('Invalid signature');
}
$event = json_decode($raw, true);
// Handle $event['data']['reference'] and $event['data']['status']
http_response_code(200);`}</pre>
                )}
                {webhookTab === 'python' && (
                  <pre>{`import hmac, hashlib, os

def verify_webhook(raw_body: bytes, signature: str) -> bool:
    secret = os.environ["WEBHOOK_SECRET"].encode("utf-8")
    expected = hmac.new(secret, raw_body, hashlib.sha512).hexdigest()
    return hmac.compare_digest(expected, signature or "")`}</pre>
                )}
              </div>
            </div>
          </section>

          {/* ━━━ SECTION 7C: SANDBOX TESTING MODE ━━━ */}
          <section id="sandbox" className="scroll-mt-24 space-y-4">
            <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-sky-400" /> Sandbox Testing Mode (No Funding Needed)
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Test your entire integration (balance check, data, airtime, and status queries) without depositing real funds:
            </p>
            <div className="grid sm:grid-cols-3 gap-4 text-xs">
              <div className="rounded-2xl border border-sky-500/25 bg-card p-4 space-y-1.5">
                <div className="font-bold text-sky-400">1. Use Test Secret Key</div>
                <p className="text-muted-foreground leading-relaxed">
                  Replace <code className="text-foreground font-mono">mele_live_</code> with <code className="text-sky-300 font-mono">mele_test_</code> (or use the Test Key shown on <Link href="/developer" className="text-primary underline">/developer</Link>).
                </p>
              </div>
              <div className="rounded-2xl border border-emerald-500/25 bg-card p-4 space-y-1.5">
                <div className="font-bold text-emerald-400">2. Simulate Success</div>
                <p className="text-muted-foreground leading-relaxed">
                  Starts with <strong>₦1,000,000</strong> virtual balance. Any standard phone number (e.g. <code className="text-foreground font-mono">08012345678</code>) returns <code className="text-emerald-400 font-mono">delivered</code>.
                </p>
              </div>
              <div className="rounded-2xl border border-rose-500/25 bg-card p-4 space-y-1.5">
                <div className="font-bold text-rose-400">3. Simulate Failure</div>
                <p className="text-muted-foreground leading-relaxed">
                  Send a phone number ending in <code className="text-rose-300 font-mono">0000</code> (e.g. <code className="text-foreground font-mono">08012340000</code>) to simulate a carrier timeout / <code className="text-rose-400 font-mono">failed</code> response.
                </p>
              </div>
            </div>
          </section>

          {/* ━━━ SECTION 8: ERROR & STATUS CODES ━━━ */}
          <section id="error-codes" className="scroll-mt-24 space-y-4">
            <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-amber-400" /> HTTP Status & Error Codes
            </h2>
            <div className="rounded-2xl border border-border bg-card overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-secondary/60 text-[11px] font-bold text-muted-foreground uppercase">
                  <tr>
                    <th className="p-3">Status Code</th>
                    <th className="p-3">Meaning</th>
                    <th className="p-3">How to Resolve</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-medium">
                  <tr>
                    <td className="p-3 font-mono font-bold text-emerald-400">200 OK</td>
                    <td className="p-3 text-foreground">Transaction Successful or Processing</td>
                    <td className="p-3 text-muted-foreground">Order placed and dispatched to telecom network.</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-mono font-bold text-amber-400">400 Bad Request</td>
                    <td className="p-3 text-foreground">Insufficient Wallet Balance or Invalid Phone</td>
                    <td className="p-3 text-muted-foreground">Fund your {brand.name} wallet or verify phone number is 11 digits.</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-mono font-bold text-rose-400">401 Unauthorized</td>
                    <td className="p-3 text-foreground">Invalid or Missing API Key</td>
                    <td className="p-3 text-muted-foreground">Verify your <code className="text-foreground font-mono">Authorization: Token ...</code> header.</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-mono font-bold text-rose-400">404 Not Found</td>
                    <td className="p-3 text-foreground">Plan ID Not Found</td>
                    <td className="p-3 text-muted-foreground">Check the Plan IDs table above and ensure the plan ID is correct for the network.</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-mono font-bold text-purple-400">429 Rate Limited</td>
                    <td className="p-3 text-foreground">Too Many Requests</td>
                    <td className="p-3 text-muted-foreground">Maximum 30 requests per minute per IP/account.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* ━━━ SECTION 9: RESELLER FAQ ━━━ */}
          <section id="faq" className="scroll-mt-24 space-y-4">
            <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-primary" /> Reseller Frequently Asked Questions
            </h2>
            <div className="space-y-3">
              {[
                {
                  q: 'Do I get debited if an order fails?',
                  a: 'No. If a telecom network rejects an order or times out, the system automatically marks the transaction as failed and refunds your wallet balance immediately with 0 deduction.',
                },
                {
                  q: 'Where do I find my API Key?',
                  a: `Log into your ${brand.name} account, open the Developer / API page, and click "Generate API Key". Your live and test secret keys will be displayed once.`,
                },
                {
                  q: 'Can I test without spending real money?',
                  a: 'Yes! Use your Test Secret Key (prefixed with mele_test_..., or mele_test_pub_... for public key). Test mode provides a simulated ₦1,000,000 sandbox wallet without charging real funds.',
                },
                {
                  q: 'Which WordPress / VTU plugins are compatible?',
                  a: 'Any WordPress VTU plugin or script that supports standard token headers and custom plan ID mapping (such as Monster VTU, Smart Recharge, VTU Auto, or Telecomabode-compatible integrations) works out of the box.',
                },
              ].map((item, idx) => (
                <div key={idx} className="rounded-2xl border border-border bg-card p-5 space-y-1.5">
                  <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
                    <ChevronRight className="h-4 w-4 text-primary shrink-0" />
                    {item.q}
                  </h3>
                  <p className="text-xs text-muted-foreground pl-6 leading-relaxed">
                    {item.a}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* ━━━ FOOTER CTA ━━━ */}
          <div className="rounded-3xl border border-border bg-gradient-to-r from-blue-900/30 via-zinc-900 to-zinc-900 p-8 text-center sm:text-left flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-foreground">Need help connecting your website?</h3>
              <p className="text-xs text-muted-foreground">Our integration team is available to assist you with API keys, plan IDs, and plugin setup.</p>
            </div>
            <div className="flex items-center gap-3">
              {brand.whatsappLink && (
                <a
                  href={brand.whatsappLink}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-2.5 text-xs font-bold transition-all shadow-md shadow-emerald-600/20"
                >
                  Chat with Onboarding Team
                </a>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

