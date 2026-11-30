'use client';

import { Bell, Menu, Moon, ShieldCheck, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getActiveBrand } from '@/lib/brand';

export function AdminTopbar({ title = 'Admin', onOpenMenu, theme = 'light', onToggleTheme, onOpenSupport }) {
  const brand = getActiveBrand();
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card/90 backdrop-blur-xl">
      <div className="flex items-center justify-between gap-3 px-4 py-3 md:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-2.5">
          <Button variant="secondary" size="icon" className="h-9 w-9 shrink-0 rounded-xl lg:hidden" onClick={onOpenMenu} aria-label="Open admin menu">
            <Menu className="h-4 w-4" />
          </Button>

          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-bold text-foreground">
              <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
              <span className="truncate">{title}</span>
            </div>
            <div className="hidden text-xs text-muted-foreground sm:block">{brand.name} internal operations</div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button variant="secondary" size="icon" className="h-9 w-9 rounded-xl" onClick={onOpenSupport} title="Support inbox" aria-label="Support inbox">
            <Bell className="h-4 w-4" />
          </Button>
          <Button
            variant="secondary"
            size="icon"
            className="h-9 w-9 rounded-xl"
            onClick={onToggleTheme}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-500" /> : <Moon className="h-4 w-4 text-primary" />}
          </Button>
        </div>
      </div>
    </header>
  );
}
