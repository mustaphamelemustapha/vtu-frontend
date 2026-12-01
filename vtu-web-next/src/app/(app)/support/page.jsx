'use client';

import { Headphones, Mail, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getActiveBrand } from '@/lib/brand';

export default function SupportPage() {
  const brand = getActiveBrand();
  return (
    <div className="-mx-4 -my-5 min-h-[calc(100vh-40px)] bg-background px-4 py-5 text-foreground md:-mx-6 md:-my-5 md:px-6 lg:-mx-8 lg:px-8 xl:-mx-10 xl:px-10">
      <div className="space-y-5 pb-28 md:pb-8">
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-primary to-accent p-5 text-primary-foreground shadow-lg shadow-primary/20 sm:p-6">
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
          <div className="relative z-10 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20">
              <Headphones className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight sm:text-xl">Support Center</h1>
              <p className="text-xs text-primary-foreground/85">Reach {brand.name} support through email or WhatsApp</p>
            </div>
          </div>
        </section>

        <div className="grid gap-5 md:grid-cols-2">
          <section className="space-y-4 rounded-3xl border border-border bg-card p-5 shadow-sm">
            <div>
              <h2 className="text-base font-extrabold tracking-tight text-foreground">Email Support</h2>
              <p className="text-xs text-muted-foreground">Send account or transaction issues directly to support.</p>
            </div>
            <div className="break-all rounded-2xl border border-border bg-secondary/50 p-4 font-mono text-sm font-semibold text-foreground">
              {brand.supportEmail}
            </div>
            <Button asChild className="h-11 w-full rounded-2xl text-xs font-bold">
              <a href={`mailto:${brand.supportEmail}`}>
                <Mail className="mr-1.5 h-4 w-4" />
                Open Email
              </a>
            </Button>
          </section>

          <section className="space-y-4 rounded-3xl border border-border bg-card p-5 shadow-sm">
            <div>
              <h2 className="text-base font-extrabold tracking-tight text-foreground">WhatsApp Support</h2>
              <p className="text-xs text-muted-foreground">Chat directly with support for faster assistance.</p>
            </div>
            <div className="rounded-2xl border border-border bg-secondary/50 p-4 font-mono text-sm font-semibold text-foreground">
              {brand.supportPhone}
            </div>
            <Button asChild variant="secondary" className="h-11 w-full rounded-2xl border border-border bg-background text-xs font-bold hover:bg-secondary">
              <a href={brand.whatsappLink} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="mr-1.5 h-4 w-4 text-emerald-500" />
                Open WhatsApp
              </a>
            </Button>
          </section>
        </div>
      </div>
    </div>
  );
}
