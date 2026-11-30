import { cn } from '@/lib/utils';

export function PageHeader({ eyebrow, title, description, actions, className }) {
  return (
    <div className={cn('relative flex flex-col gap-4 md:flex-row md:items-end md:justify-between pb-4 border-b border-border/80', className)}>
      <div className="space-y-1.5">
        {eyebrow ? <div className="text-[11px] uppercase tracking-[0.2em] font-bold text-primary">{eyebrow}</div> : null}
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">{title}</h1>
        {description ? <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2.5">{actions}</div> : null}
    </div>
  );
}
