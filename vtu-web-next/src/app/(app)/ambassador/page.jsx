'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Users, Trophy } from 'lucide-react';
import { apiFetch, getProfile } from '@/lib/api';
import { formatDateTime, formatMoney } from '@/lib/format';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { redirect } from 'next/navigation';

export default function AmbassadorPage() {
  const profile = getProfile();
  
  if (profile?.role !== 'ambassador' && profile?.role !== 'admin') {
    redirect('/');
  }

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/agent/referrals');
      if (Array.isArray(res)) {
        setData(res);
      } else {
        setData([]);
      }
    } catch (e) {
      console.error(e);
      setData([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const rows = data || [];

  const stats = useMemo(() => {
    const totalReferrals = rows.length;
    const totalVolumeGB = rows.reduce((acc, ref) => acc + (ref.accumulated_gb || 0), 0);
    const milestoneCount = rows.filter((r) => r.is_50gb_milestone_reached).length;
    const milestonePaidCount = rows.filter((r) => r.is_milestone_bonus_paid).length;

    return [
      { label: 'Referred Vendors', value: String(totalReferrals) },
      { label: 'Data Volume', value: `${totalVolumeGB.toFixed(2)} GB` },
      { label: '50GB Milestones', value: String(milestoneCount) },
      { label: 'Pending Payouts', value: String(milestoneCount - milestonePaidCount) },
    ];
  }, [rows]);

  return (
    <div className="-mx-4 -my-5 min-h-[calc(100vh-40px)] bg-background px-4 py-5 text-foreground md:-mx-6 md:-my-5 md:px-6 lg:-mx-8 lg:px-8 xl:-mx-10 xl:px-10">
      <div className="space-y-5 pb-28 md:pb-8">
        {/* 1. Brand Header Banner */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-primary to-accent p-5 text-primary-foreground shadow-lg shadow-primary/20 sm:p-6">
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20">
                <Trophy className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold tracking-tight sm:text-xl">Ambassador Hub</h1>
                <p className="text-xs text-primary-foreground/85">Track referred vendors, 10% commissions &amp; 50GB milestones</p>
              </div>
            </div>
            <button
              type="button"
              onClick={load}
              aria-label="Refresh ambassador data"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 transition hover:bg-white/25"
            >
              <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
            </button>
          </div>

          <div className="relative z-10 mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-black/15 p-2 backdrop-blur-sm sm:grid-cols-4">
            {stats.map((item) => (
              <div key={item.label} className="rounded-xl bg-white/10 px-3 py-2 text-center">
                <div className="text-[10px] font-bold uppercase tracking-wider text-primary-foreground/75">{item.label}</div>
                <div className="mt-0.5 text-sm font-extrabold tabular-nums sm:text-base">{item.value}</div>
              </div>
            ))}
          </div>
        </section>

        {/* 2. Vendors List */}
        <section className="space-y-4 rounded-3xl border border-border bg-card p-5 shadow-sm">
          <div>
            <h2 className="text-base font-extrabold tracking-tight text-foreground">Your Vendors</h2>
            <p className="text-xs text-muted-foreground">Monitor vendor deposit status and 50GB milestone progress.</p>
          </div>

          {!loading && !rows.length ? (
            <div className="rounded-2xl border border-dashed border-border bg-secondary/30 px-4 py-10 text-center text-sm text-muted-foreground">
              <Users className="mx-auto mb-3 h-8 w-8 opacity-25" />
              No vendors referred yet.
            </div>
          ) : null}

          {loading ? (
            <div className="animate-pulse rounded-2xl border border-border bg-secondary/40 px-4 py-8 text-center text-sm text-muted-foreground">
              Loading vendors...
            </div>
          ) : (
            <div className="grid gap-3">
              {rows.map((item) => {
                const gb = item.accumulated_gb || 0;
                const progressPct = Math.min(100, (gb / 50) * 100);

                return (
                  <div key={item.id} className="rounded-2xl border border-border bg-background p-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-bold text-foreground">
                          {item.referred_user_name || 'Unknown User'}
                        </div>
                        <div className="text-xs text-muted-foreground">Joined: {formatDateTime(item.created_at)}</div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {item.is_ten_percent_paid ? (
                          <Badge tone="success">10% Paid</Badge>
                        ) : item.first_deposit_amount ? (
                          <Badge tone="warning">10% Pending</Badge>
                        ) : (
                          <Badge tone="neutral">No Deposit</Badge>
                        )}

                        {item.is_milestone_bonus_paid ? (
                          <Badge tone="success">Bonus Paid</Badge>
                        ) : item.is_50gb_milestone_reached ? (
                          <Badge tone="warning">Bonus Pending</Badge>
                        ) : null}
                      </div>
                    </div>

                    <div className="grid gap-4 rounded-xl border border-border bg-secondary/30 p-3 text-sm sm:grid-cols-3">
                      <div>
                        <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">First Deposit</div>
                        <div className="font-semibold tabular-nums text-foreground">
                          {item.first_deposit_amount ? `₦${formatMoney(item.first_deposit_amount)}` : 'Pending'}
                        </div>
                      </div>

                      <div className="sm:col-span-2">
                        <div className="mb-1 flex items-end justify-between">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">50GB Milestone</div>
                          <div className="font-mono text-xs font-bold">{gb.toFixed(2)} GB</div>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full border border-border bg-secondary">
                          <div
                            className={cn('h-full rounded-full transition-all duration-500', progressPct >= 100 ? 'bg-emerald-500' : 'bg-primary')}
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
