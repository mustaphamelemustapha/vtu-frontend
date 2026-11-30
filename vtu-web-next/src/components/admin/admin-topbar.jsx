'use client';

'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, Menu, Moon, Search, ShieldCheck, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getActiveBrand } from '@/lib/brand';

export function AdminTopbar({ title = 'Admin', onOpenMenu, theme = 'light', onToggleTheme, onOpenSupport }) {
  const brand = getActiveBrand();
  const router = useRouter();
  const [searchText, setSearchText] = useState('');
  const [searchTarget, setSearchTarget] = useState('auto');

  const handleSearch = (e) => {
    e.preventDefault();
    const q = searchText.trim();
    if (!q) return;
    const looksLikeRef = /^(TRF|DEV|DATA|AIRTIME|CABLE|ELEC|EXAM|REF|TX)[_-]/i.test(q) || (!q.includes('@') && !/^\d{10,14}$/.test(q) && /[_-]/.test(q));
    const target = searchTarget === 'auto' ? (looksLikeRef ? 'transactions' : 'users') : searchTarget;
    router.push(`/admin/${target}?search=${encodeURIComponent(q)}`);
  };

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

        <form onSubmit={handleSearch} className="hidden max-w-md flex-1 items-center gap-1.5 rounded-xl border border-border bg-background px-2.5 py-1 md:flex focus-within:border-primary">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Lookup phone, email, or TX ref..."
            className="h-7 min-w-0 flex-1 bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setSearchTarget((t) => (t === 'auto' ? 'users' : t === 'users' ? 'transactions' : 'auto'))}
            className="shrink-0 rounded-lg bg-secondary px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground"
            title="Switch search target (Auto / Users / Transactions)"
          >
            {searchTarget}
          </button>
        </form>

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
