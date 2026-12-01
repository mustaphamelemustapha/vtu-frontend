'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bell, Megaphone, RefreshCw } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

function asArray(value) {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.items)) return value.items;
  if (Array.isArray(value?.notifications)) return value.notifications;
  if (Array.isArray(value?.announcements)) return value.announcements;
  if (value && typeof value === 'object') return [value];
  return [];
}

function normalizeNotification(item, index) {
  return {
    id: item.id || item.reference || `notification-${index}`,
    title: item.title || item.subject || item.heading || 'Platform notification',
    message: item.message || item.body || item.text || item.description || 'No message body available.',
    created_at: item.created_at || item.createdAt || item.date || item.published_at || null,
    status: item.status || item.type || item.category || 'update',
  };
}

export default function NotificationsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [broadcastRes, summaryRes] = await Promise.allSettled([
        apiFetch('/notifications/broadcast'),
        apiFetch('/dashboard/summary'),
      ]);

      const broadcastItems = broadcastRes.status === 'fulfilled' ? asArray(broadcastRes.value) : [];
      const summaryItems = summaryRes.status === 'fulfilled' ? asArray(summaryRes.value?.announcements) : [];
      const merged = [...broadcastItems, ...summaryItems]
        .map(normalizeNotification)
        .filter((item, index, list) => list.findIndex((entry) => entry.id === item.id && entry.title === item.title) === index);

      setItems(merged);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const latest = useMemo(() => items.slice(0, 8), [items]);

  return (
    <div className="-mx-4 -my-5 min-h-[calc(100vh-40px)] bg-background px-4 py-5 text-foreground md:-mx-6 md:-my-5 md:px-6 lg:-mx-8 lg:px-8 xl:-mx-10 xl:px-10">
      <div className="space-y-5 pb-28 md:pb-8">
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-primary to-accent p-5 text-primary-foreground shadow-lg shadow-primary/20 sm:p-6">
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20">
                <Bell className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold tracking-tight sm:text-xl">Notifications</h1>
                <p className="text-xs text-primary-foreground/85">Platform updates, broadcasts &amp; service announcements</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="rounded-2xl bg-white/15 px-3 py-1.5 text-xs font-bold backdrop-blur-sm">
                {latest.length} Updates
              </div>
              <button
                type="button"
                onClick={() => load()}
                aria-label="Refresh notifications"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 transition hover:bg-white/25"
              >
                <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
              </button>
            </div>
          </div>
        </section>

        <section className="space-y-3 rounded-3xl border border-border bg-card p-5 shadow-sm">
          <div>
            <h2 className="text-base font-extrabold tracking-tight text-foreground">Latest Notifications</h2>
            <p className="text-xs text-muted-foreground">Broadcasts and announcements from the platform</p>
          </div>
          {loading ? <div className="text-sm text-muted-foreground">Loading notifications...</div> : null}
          {latest.length === 0 && !loading ? (
            <div className="rounded-2xl border border-dashed border-border bg-secondary/30 p-6 text-center text-sm text-muted-foreground">
              No notifications yet. New platform updates will appear here.
            </div>
          ) : null}
          <div className="space-y-3">
            {latest.map((item) => (
              <div key={item.id} className="rounded-2xl border border-border bg-background p-4 sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                      <Megaphone className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-foreground">{item.title}</div>
                      <div className="mt-1 text-sm leading-relaxed text-muted-foreground">{item.message}</div>
                      {item.created_at ? <div className="mt-2 text-xs text-muted-foreground">{formatDateTime(item.created_at)}</div> : null}
                    </div>
                  </div>
                  <Badge tone="neutral" className="w-fit shrink-0 capitalize">{String(item.status).replace(/_/g, ' ')}</Badge>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
