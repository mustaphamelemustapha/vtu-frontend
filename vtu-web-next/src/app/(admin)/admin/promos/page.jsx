'use client';

import { useEffect, useState } from 'react';
import { adminCreatePromo, adminDeletePromo, adminListPromos, adminTogglePromo } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { Input } from '@/components/ui/input';
import { motion } from 'framer-motion';
import { Power, RefreshCw, Ticket, Trash2 } from 'lucide-react';

export default function AdminPromosPage() {
  const [promoForm, setPromoForm] = useState({
    code: '',
    description: '',
    discount_amount: '',
    is_percentage: false,
    max_uses_per_user: 1,
    max_total_uses: 100,
    is_active: true,
    applicable_network: 'ALL',
    applicable_plan_size: 'ALL',
    target_audience: 'ALL'
  });
  const [busy, setBusy] = useState(false);
  const [promos, setPromos] = useState([]);
  const [loadingPromos, setLoadingPromos] = useState(true);
  const [togglingId, setTogglingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const loadPromos = async () => {
    setLoadingPromos(true);
    try {
      const data = await adminListPromos();
      setPromos(Array.isArray(data) ? data : []);
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to load promos.' });
    } finally {
      setLoadingPromos(false);
    }
  };

  useEffect(() => {
    loadPromos();
  }, []);

  const handleTogglePromo = async (promo) => {
    setTogglingId(promo.id);
    setFeedback({ type: '', message: '' });
    try {
      const updated = await adminTogglePromo(promo.id, !promo.is_active);
      setPromos((prev) => prev.map((p) => (p.id === promo.id ? updated : p)));
      setFeedback({
        type: 'success',
        message: `Promo "${promo.code}" turned ${updated.is_active ? 'ON' : 'OFF'}.`,
      });
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to update promo status.' });
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeletePromo = async (promo) => {
    if (!window.confirm(`Delete promo "${promo.code}"? This cannot be undone.`)) return;
    setDeletingId(promo.id);
    setFeedback({ type: '', message: '' });
    try {
      await adminDeletePromo(promo.id);
      setPromos((prev) => prev.filter((p) => p.id !== promo.id));
      setFeedback({ type: 'success', message: `Promo "${promo.code}" deleted.` });
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to delete promo.' });
    } finally {
      setDeletingId(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', message: '' });
    if (!promoForm.code || !promoForm.discount_amount) {
      setFeedback({ type: 'error', message: 'Code and discount amount are required.' });
      return;
    }
    
    setBusy(true);
    try {
      await adminCreatePromo({
        code: promoForm.code,
        description: promoForm.description,
        discount_amount: parseFloat(promoForm.discount_amount),
        is_percentage: promoForm.is_percentage,
        max_uses_per_user: parseInt(promoForm.max_uses_per_user),
        max_total_uses: parseInt(promoForm.max_total_uses),
        is_active: promoForm.is_active,
        applicable_network: promoForm.applicable_network,
        applicable_plan_size: promoForm.applicable_plan_size,
        target_audience: promoForm.target_audience
      });
      setFeedback({ type: 'success', message: `Promo code "${promoForm.code.toUpperCase()}" created successfully!` });
      setPromoForm({
        code: '',
        description: '',
        discount_amount: '',
        is_percentage: false,
        max_uses_per_user: 1,
        max_total_uses: 100,
        is_active: true,
        applicable_network: 'ALL',
        applicable_plan_size: 'ALL',
        target_audience: 'ALL',
      });
      await loadPromos();
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to create promo code.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <AdminPageHeader
        eyebrow="Configuration"
        title="Promos"
        description="Create and manage promotional discount codes."
      />

      {feedback.message && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-semibold ${
            feedback.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
              : 'border-destructive/30 bg-destructive/10 text-destructive'
          }`}
        >
          {feedback.message}
        </div>
      )}

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="grid gap-6 lg:grid-cols-12 items-start"
      >
        <Card className="lg:col-span-5 border-border/50 bg-card/50 backdrop-blur-xl shadow-sm rounded-3xl overflow-hidden">
          <CardHeader className="border-b border-border/50 bg-secondary/20 pb-5 pt-6 px-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-primary/10 text-primary">
                <Ticket className="w-5 h-5" />
              </div>
              <div>
                <CardTitle className="text-xl">Create Promo Code</CardTitle>
                <CardDescription className="mt-1">Add a new discount code for your users.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <form onSubmit={handleSubmit}>
            <CardContent className="p-6 space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Code</label>
                  <Input
                    required
                    placeholder="e.g. LAUNCH20"
                    value={promoForm.code}
                    onChange={(e) => setPromoForm({ ...promoForm, code: e.target.value.toUpperCase() })}
                    className="h-11 rounded-xl bg-secondary/30"
                  />
                </div>
                <div className="space-y-2.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Description</label>
                  <Input
                    placeholder="Special discount..."
                    value={promoForm.description}
                    onChange={(e) => setPromoForm({ ...promoForm, description: e.target.value })}
                    className="h-11 rounded-xl bg-secondary/30"
                  />
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Discount Amount</label>
                  <Input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    value={promoForm.discount_amount}
                    onChange={(e) => setPromoForm({ ...promoForm, discount_amount: e.target.value })}
                    className="h-11 rounded-xl bg-secondary/30"
                  />
                </div>
                <div className="flex items-center pt-8 gap-3">
                  <input
                    type="checkbox"
                    id="is_pct"
                    checked={promoForm.is_percentage}
                    onChange={(e) => setPromoForm({ ...promoForm, is_percentage: e.target.checked })}
                    className="w-5 h-5 rounded border-border"
                  />
                  <label htmlFor="is_pct" className="text-sm font-medium">Percentage Discount?</label>
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Max Uses Per User</label>
                  <Input
                    type="number"
                    required
                    min="1"
                    value={promoForm.max_uses_per_user}
                    onChange={(e) => setPromoForm({ ...promoForm, max_uses_per_user: e.target.value })}
                    className="h-11 rounded-xl bg-secondary/30"
                  />
                </div>
                <div className="space-y-2.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Max Total Uses</label>
                  <Input
                    type="number"
                    required
                    min="1"
                    value={promoForm.max_total_uses}
                    onChange={(e) => setPromoForm({ ...promoForm, max_total_uses: e.target.value })}
                    className="h-11 rounded-xl bg-secondary/30"
                  />
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Applicable Network</label>
                  <select
                    value={promoForm.applicable_network}
                    onChange={(e) => setPromoForm({ ...promoForm, applicable_network: e.target.value })}
                    className="flex h-11 w-full rounded-xl border border-input bg-secondary/30 px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="ALL">All Networks</option>
                    <option value="MTN">MTN</option>
                    <option value="GLO">GLO</option>
                    <option value="AIRTEL">Airtel</option>
                    <option value="9MOBILE">9Mobile</option>
                  </select>
                </div>
                <div className="space-y-2.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Target Audience</label>
                  <select
                    value={promoForm.target_audience}
                    onChange={(e) => setPromoForm({ ...promoForm, target_audience: e.target.value })}
                    className="flex h-11 w-full rounded-xl border border-input bg-secondary/30 px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="ALL">All Users</option>
                    <option value="NEW_USERS">New Users Only</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Applicable Plan Size</label>
                <Input
                  placeholder="e.g. 1GB or ALL"
                  value={promoForm.applicable_plan_size}
                  onChange={(e) => setPromoForm({ ...promoForm, applicable_plan_size: e.target.value.toUpperCase() })}
                  className="h-11 rounded-xl bg-secondary/30"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <input
                  type="checkbox"
                  id="is_active"
                  checked={promoForm.is_active}
                  onChange={(e) => setPromoForm({ ...promoForm, is_active: e.target.checked })}
                  className="w-5 h-5 rounded border-border"
                />
                <label htmlFor="is_active" className="text-sm font-medium">Active (Live)</label>
              </div>

            </CardContent>
            <div className="p-6 pt-0">
              <Button type="submit" disabled={busy} className="w-full sm:w-auto h-11 px-8 rounded-xl">
                {busy ? 'Creating...' : 'Create Promo Code'}
              </Button>
            </div>
          </form>
        </Card>

        <Card className="lg:col-span-7 border-border/50 bg-card/50 backdrop-blur-xl shadow-sm rounded-3xl overflow-hidden">
          <CardHeader className="border-b border-border/50 bg-secondary/20 pb-5 pt-6 px-6 flex flex-row items-center justify-between gap-3">
            <div>
              <CardTitle className="text-xl">Launched Promos</CardTitle>
              <CardDescription className="mt-1">
                Turn promos ON or OFF anytime. Each user can use a promo once until a new one is launched.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={loadPromos}
              disabled={loadingPromos}
              className="rounded-xl shrink-0"
            >
              <RefreshCw className={`w-4 h-4 mr-1.5 ${loadingPromos ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </CardHeader>
          <CardContent className="p-6">
            {loadingPromos ? (
              <div className="py-10 text-center text-sm text-muted-foreground">Loading promos...</div>
            ) : promos.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground rounded-2xl border border-dashed border-border/60">
                No promos launched yet. Create one on the left.
              </div>
            ) : (
              <div className="space-y-3">
                {promos.map((promo) => (
                  <div
                    key={promo.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-border/60 bg-background/60 p-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold tracking-wider px-2.5 py-0.5 rounded-lg bg-primary/10 text-primary">
                          {promo.code}
                        </span>
                        <span
                          className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                            promo.is_active
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                              : 'bg-zinc-500/15 text-zinc-500 dark:text-zinc-400'
                          }`}
                        >
                          {promo.is_active ? 'Active (Live)' : 'Off'}
                        </span>
                        <span className="text-xs font-semibold text-foreground/80">
                          {promo.is_percentage
                            ? `${Number(promo.discount_amount)}% OFF`
                            : `₦${Number(promo.discount_amount).toLocaleString()} OFF`}
                        </span>
                      </div>
                      {promo.description ? (
                        <p className="text-sm text-muted-foreground truncate">{promo.description}</p>
                      ) : null}
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span>
                          Uses: <strong className="text-foreground">{promo.current_uses ?? 0}</strong>
                          {promo.max_total_uses ? ` / ${promo.max_total_uses}` : ' / ∞'}
                        </span>
                        <span>Network: {promo.applicable_network || 'ALL'}</span>
                        <span>Plan: {promo.applicable_plan_size || 'ALL'}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        variant={promo.is_active ? 'outline' : 'default'}
                        disabled={togglingId === promo.id}
                        onClick={() => handleTogglePromo(promo)}
                        className={`rounded-xl ${
                          promo.is_active
                            ? 'border-amber-500/40 text-amber-600 hover:bg-amber-500/10 dark:text-amber-400'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        }`}
                      >
                        <Power className="w-3.5 h-3.5 mr-1.5" />
                        {togglingId === promo.id
                          ? 'Saving...'
                          : promo.is_active
                          ? 'Turn Off'
                          : 'Turn On'}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={deletingId === promo.id}
                        onClick={() => handleDeletePromo(promo)}
                        className="rounded-xl text-destructive hover:bg-destructive/10 hover:text-destructive"
                        title="Delete promo"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
