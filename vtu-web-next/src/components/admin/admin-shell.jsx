'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Activity, LayoutDashboard, Menu, Users, Wallet } from 'lucide-react';
import { clearAuth, getProfile } from '@/lib/api';
import { AdminSidebar } from '@/components/admin/admin-sidebar';
import { AdminTopbar } from '@/components/admin/admin-topbar';
import { cn } from '@/lib/utils';

export function AdminShell({ children, profile }) {
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [theme, setTheme] = useState('light');
  const me = profile || getProfile();

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const current = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    setTheme(current);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileOpen]);

  const handleSignOut = useCallback(() => {
    clearAuth();
    router.replace('/');
  }, [router]);

  const toggleTheme = useCallback(() => {
    setTheme((current) => {
      const next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.classList.remove('light', 'dark');
      document.documentElement.classList.add(next);
      window.localStorage.setItem('axis-theme', next);
      return next;
    });
  }, []);

  return (
    <div className="min-h-screen bg-background relative overflow-x-hidden">
      <div className="hidden border-r border-border lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:block lg:w-[272px] lg:overflow-y-auto bg-card">
        <AdminSidebar profile={me} onSignOut={handleSignOut} />
      </div>

      <main className="relative z-10 min-w-0 lg:pl-[272px]">
        <AdminTopbar
          title="Admin workspace"
          onOpenMenu={() => setMobileOpen(true)}
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenSupport={() => router.push('/admin/support')}
        />
        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="px-4 py-5 pb-24 md:px-6 lg:px-8 lg:pb-8 xl:px-10 min-h-[calc(100vh-64px)]"
        >
          {children}
        </motion.div>
      </main>

      <nav
        aria-label="Admin mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 px-2 py-1.5 backdrop-blur-md lg:hidden pb-[max(0.375rem,env(safe-area-inset-bottom))]"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 items-center gap-1">
          {[
            { label: 'Overview', href: '/admin', icon: LayoutDashboard },
            { label: 'Users', href: '/admin/users', icon: Users },
            { label: 'Txns', href: '/admin/transactions', icon: Activity },
            { label: 'Wallets', href: '/admin/wallets', icon: Wallet },
          ].map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || (item.href !== '/admin' && pathname.startsWith(`${item.href}/`));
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
            onClick={() => setMobileOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 text-[11px] font-medium text-muted-foreground transition hover:text-foreground"
          >
            <Menu className="h-4 w-4" />
            <span>More</span>
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {mobileOpen ? (
          <motion.div
            className="fixed inset-0 z-50 lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <button
              type="button"
              className="absolute inset-0 bg-background/80 backdrop-blur-sm"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
            />
            <motion.div
              className="relative h-full w-[75vw] max-w-[320px] border-r border-border/50 bg-card/95 backdrop-blur-xl shadow-2xl"
              initial={{ x: '-110%' }}
              animate={{ x: 0 }}
              exit={{ x: '-110%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            >
              <AdminSidebar profile={me} onSignOut={handleSignOut} mobile onClose={() => setMobileOpen(false)} />
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
