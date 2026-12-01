'use client';

import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  CircleDollarSign,
  Clock3,
  Code2,
  BookOpen,
  GraduationCap,
  Gauge,
  Headphones,
  LogOut,
  Menu,
  Moon,
  Package2,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Tv2,
  UserCircle2,
  Users,
  Wallet,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import { appNav } from '@/lib/nav';
import { clearAuth, apiFetch, getProfile, getToken, setProfile } from '@/lib/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { getActiveBrand } from '@/lib/brand';
import { BrandLoader } from '@/components/brand-loader';

function brandInitials(profile) {
  const brand = getActiveBrand();
  const name = String(profile?.full_name || profile?.email || brand.name).trim();
  const parts = name.split(/\s+/).filter(Boolean);
  const letters = parts.slice(0, 2).map((part) => part[0]).join('');
  return (letters || 'KD').toUpperCase();
}

const mobilePrimaryMenu = [
  { label: 'Dashboard', href: '/dashboard', icon: Gauge },
  { label: 'Data', href: '/buy-data', icon: Package2 },
  { label: 'Airtime', href: '/airtime', icon: Smartphone },
  { label: 'Cable TV', href: '/cable-tv', icon: Tv2 },
  { label: 'Electricity', href: '/electricity', icon: Zap },
  { label: 'Education', href: '/exam-pins', icon: GraduationCap },
  { label: 'Wallet', href: '/wallet', icon: CircleDollarSign },
  { label: 'Referrals', href: '/referrals', icon: Users },
  { label: 'Transaction history', href: '/history', icon: Clock3 },
  { label: 'Developer API', href: '/developer', icon: Code2 },
  { label: 'Documentation', href: '/developer/docs', icon: BookOpen },
];

const mobileSettingsMenu = [
  { label: 'Profile', href: '/profile', icon: UserCircle2 },
  { label: 'Security', href: '/profile#security', icon: ShieldCheck },
  { label: 'Support', href: '/support', icon: Headphones },
];

function MobileMenuLink({ item, activePath }) {
  const Icon = item.icon;
  const active = !item.external && (activePath === item.href || activePath.startsWith(`${item.href}/`));
  const className = cn(
    'group flex items-center gap-2.5 rounded-xl border px-2.5 py-2.5 font-medium transition',
    active
      ? 'border-primary/30 bg-primary/10 text-foreground shadow-sm'
      : 'border-transparent text-muted-foreground hover:border-border hover:bg-secondary hover:text-foreground'
  );
  const content = (
    <>
      <span
        className={cn(
          'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition',
          active
            ? 'border-primary/25 bg-primary text-primary-foreground'
            : 'border-border bg-card text-muted-foreground group-hover:text-primary'
        )}
      >
        <Icon className="h-3.5 w-3.5" />
      </span>
      <span className="min-w-0 truncate text-[13px]">{item.label}</span>
    </>
  );

  if (item.external) {
    return (
      <a href={item.href} className={className} target="_blank" rel="noopener noreferrer">
        {content}
      </a>
    );
  }

  return (
    <Link href={item.href} className={className}>
      {content}
    </Link>
  );
}

export function AppShell({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const [ready, setReady] = useState(false);
  const [profile, setProfileState] = useState(getProfile());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState('light');
  
  const isAmbassador = profile?.role === 'ambassador' || profile?.role === 'admin';
  const isAgent = profile?.role === 'agent' || isAmbassador;
  const desktopNav = useMemo(() => {
    const nav = [...appNav];
    const insertIdx = nav.findIndex(n => n.label === 'Referrals');
    if (isAmbassador) {
      if (insertIdx !== -1) {
        nav.splice(insertIdx + 1, 0, { label: 'Ambassador Hub', href: '/ambassador', icon: Users });
      } else {
        nav.push({ label: 'Ambassador Hub', href: '/ambassador', icon: Users });
      }
    }
    if (isAgent) {
      nav.push({ label: 'Agent Hub', href: '/agent', icon: Users });
    }
    return nav;
  }, [isAmbassador, isAgent]);

  const mobileNav = useMemo(() => {
    const nav = [...mobilePrimaryMenu];
    const insertIdx = nav.findIndex(n => n.label === 'Referrals');
    if (isAmbassador) {
      if (insertIdx !== -1) {
        nav.splice(insertIdx + 1, 0, { label: 'Ambassador Hub', href: '/ambassador', icon: Users });
      } else {
        nav.push({ label: 'Ambassador Hub', href: '/ambassador', icon: Users });
      }
    }
    if (isAgent) {
      nav.push({ label: 'Agent Hub', href: '/agent', icon: Users });
    }
    return nav;
  }, [isAmbassador, isAgent]);

  const handleSignOut = useCallback(() => {
    clearAuth();
    router.replace('/');
  }, [router]);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace('/');
      return;
    }

    let mounted = true;
    (async () => {
      try {
        const me = await apiFetch('/auth/me');
        if (!mounted) return;
        setProfile(me);
        setProfileState(me);
      } catch {
        clearAuth();
        router.replace('/');
      } finally {
        if (mounted) setReady(true);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [router]);

  useEffect(() => {
    const current = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    setTheme(current);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileMenuOpen]);

  const activePath = useMemo(() => pathname || '/dashboard', [pathname]);
  const activePage = useMemo(
    () => appNav.find((item) => activePath === item.href || activePath.startsWith(`${item.href}/`)),
    [activePath]
  );

  const toggleTheme = useCallback(() => {
    setTheme((current) => {
      const next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.classList.remove('light', 'dark');
      document.documentElement.classList.add(next);
      window.localStorage.setItem('axis-theme', next);
      return next;
    });
  }, []);

  const brand = getActiveBrand();

  if (!ready) {
    return (
      <BrandLoader
        message={`Loading ${brand.name}`}
        subtitle="Synchronizing your account and wallet balance..."
      />
    );
  }

  const initials = brandInitials(profile);

  return (
    <div className="axis-shell min-h-screen">
      <aside className="hidden border-r border-border bg-card p-3.5 text-card-foreground lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:flex lg:w-[268px] lg:flex-col lg:overflow-hidden">
        <div className="shrink-0">
          <Link href="/dashboard" className="flex items-center gap-3 rounded-2xl border border-border bg-secondary/70 px-3 py-2.5 transition hover:bg-secondary">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-card ring-1 ring-border">
              <img src={brand.icon} alt={brand.name} className="h-full w-full object-contain rounded-xl" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold tracking-tight text-foreground">{brand.name}</div>
              <div className="truncate text-[11px] text-muted-foreground">{brand.tagline}</div>
            </div>
          </Link>

          <Link
            href="/wallet"
            className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-md shadow-primary/20 transition hover:opacity-95"
          >
            <Plus className="h-4 w-4" />
            <span>Fund Wallet</span>
          </Link>
        </div>

        <nav aria-label="Main navigation" className="mt-3 min-h-0 flex-1 space-y-0.5 overflow-y-auto pr-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {desktopNav
            .filter((item) => !['/developer', '/developer/docs', '/documentation', '/docs'].includes(item.href))
            .map((item) => {
              const Icon = item.icon;
              const active = activePath === item.href || activePath.startsWith(`${item.href}/`);
              if (item.external) {
                return (
                  <a
                    key={item.href}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                  >
                    <Icon className="h-4 w-4 text-muted-foreground" />
                    <span>{item.label}</span>
                  </a>
                );
              }
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] transition',
                    active
                      ? 'bg-primary text-primary-foreground font-semibold shadow-sm shadow-primary/20'
                      : 'font-medium text-muted-foreground hover:bg-secondary hover:text-foreground'
                  )}
                >
                  <Icon className={cn('h-4 w-4', active ? 'text-primary-foreground' : 'text-muted-foreground')} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
        </nav>

        <div className="mt-2 shrink-0 space-y-1.5 border-t border-border pt-2.5">
          <Link
            href="/developer"
            aria-current={activePath === '/developer' ? 'page' : undefined}
            className={cn(
              'flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-semibold transition',
              activePath === '/developer'
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-primary/25 bg-primary/5 text-primary hover:bg-primary/10'
            )}
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>API Portal / Developer</span>
          </Link>
          <Link
            href="/developer/docs"
            aria-current={activePath === '/developer/docs' || activePath === '/documentation' ? 'page' : undefined}
            className={cn(
              'flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-semibold transition',
              activePath === '/developer/docs' || activePath === '/documentation'
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-primary/25 bg-primary/5 text-primary hover:bg-primary/10'
            )}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Documentation</span>
          </Link>

          <div className="space-y-0.5 border-t border-border pt-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-secondary hover:text-foreground"
            >
              <Sun className="hidden h-3.5 w-3.5 text-amber-500 dark:block" />
              <Moon className="block h-3.5 w-3.5 text-primary dark:hidden" />
              <span className="dark:hidden">Dark Mode</span>
              <span className="hidden dark:inline">Light Mode</span>
            </button>
            <Link
              href="/support"
              aria-current={activePath === '/support' ? 'page' : undefined}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3 py-1.5 text-xs font-medium transition',
                activePath === '/support'
                  ? 'bg-secondary text-foreground font-semibold'
                  : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
              )}
            >
              <Headphones className="h-3.5 w-3.5" />
              <span>Help &amp; Support</span>
            </Link>
            {profile?.role === 'admin' && (
              <Link
                href="/admin"
                className="flex items-center gap-3 rounded-xl bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/15"
              >
                <Settings2 className="h-3.5 w-3.5" />
                <span>Admin Dashboard</span>
              </Link>
            )}
            <button
              type="button"
              onClick={handleSignOut}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-1.5 text-xs font-semibold text-destructive transition hover:bg-destructive/10"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      <main className="min-w-0 overflow-x-hidden bg-background lg:pl-[268px]">
        <header
          className="sticky top-0 z-30 border-b border-border bg-background/92 backdrop-blur-xl"
        >
          <div className="flex items-center gap-2 px-3 py-2.5 md:px-6 md:py-3 lg:px-8">
            <Button
              variant="secondary"
              size="icon"
              className={cn(
                'h-9 w-9 shrink-0 rounded-xl md:hidden',
                'border-border bg-card text-foreground hover:bg-secondary'
              )}
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              title="Menu"
            >
              <Menu className="h-4 w-4" />
            </Button>
            <div className="min-w-0 flex-1 md:hidden">
              <div className="truncate text-sm font-semibold text-foreground">
                {activePage?.label || brand.name}
              </div>
              <div className="truncate text-[11px] text-muted-foreground">
                {brand.name}
              </div>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const inputEl = e.currentTarget.elements.namedItem('quicknav');
                const q = String(inputEl?.value || '').trim().toLowerCase();
                if (!q) return;
                if (q.includes('data') || q.includes('mtn') || q.includes('glo') || q.includes('airtel')) router.push('/buy-data');
                else if (q.includes('airtime') || q.includes('recharge')) router.push('/airtime');
                else if (q.includes('elec') || q.includes('power') || q.includes('meter') || q.includes('nepa')) router.push('/electricity');
                else if (q.includes('cable') || q.includes('dstv') || q.includes('gotv') || q.includes('tv')) router.push('/cable-tv');
                else if (q.includes('exam') || q.includes('waec') || q.includes('neco') || q.includes('pin')) router.push('/exam-pins');
                else if (q.includes('fund') || q.includes('wallet') || q.includes('bank') || q.includes('deposit')) router.push('/wallet');
                else if (q.includes('ref')) router.push('/referrals');
                else if (q.includes('api') || q.includes('dev') || q.includes('key')) router.push('/developer');
                else if (q.includes('doc')) router.push('/developer/docs');
                else if (q.includes('help') || q.includes('support')) router.push('/support');
                else if (q.includes('prof') || q.includes('pass')) router.push('/profile');
                else router.push(`/history?search=${encodeURIComponent(q)}`);
                if (inputEl) inputEl.value = '';
              }}
              className="hidden h-10 flex-1 items-center gap-2.5 rounded-xl border border-border bg-card px-3.5 md:flex focus-within:border-primary"
            >
              <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
              <input
                name="quicknav"
                type="text"
                placeholder="Jump to Data, Airtime, Wallet, or search phone/ref..."
                className="h-full w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
            </form>
            <Button
              variant="secondary"
              size="icon"
              className="h-9 w-9 rounded-xl border-border bg-card text-foreground hover:bg-secondary"
              onClick={() => router.push('/notifications')}
              aria-label="Open notifications"
              title="Notifications"
            >
              <Bell className="h-4 w-4" />
            </Button>
            <Button
              variant="secondary"
              size="icon"
              className="hidden h-9 w-9 rounded-xl border-border bg-card text-foreground hover:bg-secondary md:inline-flex"
              onClick={() => router.push('/profile')}
              aria-label="Open profile"
              title="Profile"
            >
              <Settings2 className="h-4 w-4" />
            </Button>
            <Button
              variant="secondary"
              size="icon"
              className="h-9 w-9 shrink-0 rounded-xl border-border bg-card text-foreground hover:bg-secondary"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              title="Toggle light/dark mode"
            >
              <Sun className="hidden h-4 w-4 text-amber-500 dark:block" />
              <Moon className="block h-4 w-4 text-primary dark:hidden" />
            </Button>
          </div>
        </header>
        <div className="px-4 py-5 pb-24 md:px-6 lg:px-8 lg:pb-8 xl:px-10">{children}</div>
      </main>

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 px-2 py-1.5 backdrop-blur-md lg:hidden pb-[max(0.375rem,env(safe-area-inset-bottom))]"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 items-center gap-1">
          {[
            { label: 'Home', href: '/dashboard', icon: Gauge },
            { label: 'Data', href: '/buy-data', icon: Wifi },
            { label: 'Wallet', href: '/wallet', icon: Wallet, primary: true },
            { label: 'History', href: '/history', icon: Clock3 },
          ].map((item) => {
            const Icon = item.icon;
            const active = activePath === item.href || activePath.startsWith(`${item.href}/`);
            if (item.primary) {
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className="flex flex-col items-center justify-center gap-0.5 rounded-2xl bg-primary px-2 py-1.5 text-[11px] font-semibold text-primary-foreground shadow-sm shadow-primary/25 transition hover:opacity-95"
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            }
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 text-[11px] font-medium transition',
                  active ? 'text-primary font-semibold' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 text-[11px] font-medium text-muted-foreground transition hover:text-foreground"
          >
            <Menu className="h-4 w-4" />
            <span>More</span>
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {mobileMenuOpen ? (
          <motion.div
            className="fixed inset-0 z-50 overflow-hidden lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
          >
            <motion.button
              type="button"
              className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close menu overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            />
            <motion.aside
              className="relative flex h-dvh w-[68vw] min-w-[256px] max-w-[300px] flex-col overflow-hidden border-r border-border bg-card text-card-foreground shadow-2xl"
              initial={{ x: '-104%' }}
              animate={{ x: 0 }}
              exit={{ x: '-104%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 34 }}
            >
              <div className="shrink-0 border-b border-border p-3">
                <div className="rounded-2xl border border-border bg-gradient-to-br from-secondary via-card to-primary/5 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-card ring-1 ring-border">
                        <img src={brand.icon} alt={brand.name} className="h-full w-full object-contain rounded-xl" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold tracking-tight text-foreground">{brand.name}</div>
                        <div className="truncate text-[11px] text-muted-foreground">{profile.full_name || profile.email || 'Wallet workspace'}</div>
                      </div>
                    </div>
                    <Button
                      variant="secondary"
                      size="icon"
                      className="h-8 w-8 shrink-0 rounded-xl"
                      onClick={() => setMobileMenuOpen(false)}
                      aria-label="Close menu"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="mt-3 inline-flex h-8 items-center gap-2 rounded-xl border border-primary/20 bg-primary/10 px-2.5 text-xs font-semibold text-primary transition hover:bg-primary/15"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Theme
                  </button>
                </div>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <div className="axis-label mb-2">Menu</div>
                <nav className="space-y-1">
                  {mobileNav.map((item) => (
                    <MobileMenuLink key={item.label} item={item} activePath={activePath} />
                  ))}
                </nav>

                <div className="mt-5 border-t border-border pt-4">
                  <div className="axis-label mb-2">Personal settings</div>
                  <nav className="space-y-1">
                    {profile?.role === 'admin' && (
                      <MobileMenuLink key="Admin Dashboard" item={{ label: 'Admin Dashboard', href: '/admin', icon: Settings2 }} activePath={activePath} />
                    )}
                    {mobileSettingsMenu.map((item) => (
                      <MobileMenuLink key={item.label} item={item} activePath={activePath} />
                    ))}
                  </nav>
                </div>
              </div>

              <div className="shrink-0 border-t border-border bg-card p-3">
                <Button
                  variant="destructive"
                  className="h-11 w-full justify-center"
                  onClick={handleSignOut}
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  Logout
                </Button>
              </div>
            </motion.aside>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
