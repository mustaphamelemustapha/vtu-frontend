import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown } from 'lucide-react';

export function AdminMetricCard({ label, value, detail, icon: Icon, tone = 'brand', trend }) {
  const isSuccess = tone === 'success';
  const isWarning = tone === 'warning';
  const isDanger = tone === 'danger';

  const iconTone = isSuccess
    ? 'border-emerald-500/20 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
    : isWarning
      ? 'border-amber-500/20 bg-amber-500/12 text-amber-600 dark:text-amber-400'
      : isDanger
        ? 'border-rose-500/20 bg-rose-500/12 text-rose-600 dark:text-rose-400'
        : 'border-primary/20 bg-primary/12 text-primary';

  return (
    <Card className="h-full border border-border bg-card shadow-sm transition-all duration-200 hover:border-primary/35 hover:shadow-md">
      <CardContent className="flex h-full flex-col justify-between p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{label}</div>
            <div className="mt-2 truncate text-2xl font-extrabold tracking-tight tabular-nums text-foreground sm:text-3xl">{value}</div>
          </div>
          {Icon ? (
            <div className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border', iconTone)}>
              <Icon className="h-5 w-5" />
            </div>
          ) : null}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          {detail ? <div className="truncate text-xs font-medium text-muted-foreground sm:text-sm">{detail}</div> : <div />}
          {trend && (
            <div className={cn(
              'flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold',
              trend.positive
                ? 'border-emerald-500/20 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                : 'border-rose-500/20 bg-rose-500/12 text-rose-600 dark:text-rose-400'
            )}>
              {trend.positive ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
              {trend.value}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
