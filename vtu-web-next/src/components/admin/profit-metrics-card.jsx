import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { formatMoney } from '@/lib/format';
import { motion } from 'framer-motion';

export function ProfitMetricsCard({ profitData }) {
  if (!profitData) return null;

  const periods = [
    { key: 'daily', label: 'Today', description: 'Since 12:00 AM', text: 'text-emerald-600 dark:text-emerald-400' },
    { key: 'weekly', label: 'This Week', description: 'Since Monday', text: 'text-blue-600 dark:text-blue-400' },
    { key: 'monthly', label: 'This Month', description: 'Since 1st', text: 'text-violet-600 dark:text-violet-400' },
    { key: 'all_time', label: 'All-Time', description: 'Lifetime Volume', text: 'text-primary' },
  ];

  return (
    <Card className="h-full border border-border bg-card shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg font-bold tracking-tight">Period Analytics</CardTitle>
        <CardDescription>Revenue &amp; profit margins by time frame</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {periods.map((period) => {
            const data = profitData[period.key] || { revenue: 0, profit_estimate: 0, tx_count: 0 };
            return (
              <div
                key={period.key}
                className="rounded-2xl border border-border bg-secondary/40 p-4 transition hover:border-primary/30"
              >
                <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{period.label}</div>

                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="text-[10px] font-semibold uppercase text-muted-foreground">Profit</span>
                  <span className={`text-xl font-extrabold tracking-tight tabular-nums ${period.text}`}>
                    ₦{formatMoney(data.profit_estimate)}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border/70 pt-3">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Revenue</div>
                    <div className="mt-0.5 text-xs font-semibold tabular-nums text-foreground">₦{formatMoney(data.revenue)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Tx Volume</div>
                    <div className="mt-0.5 text-xs font-semibold tabular-nums text-foreground">{data.tx_count.toLocaleString()}</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
