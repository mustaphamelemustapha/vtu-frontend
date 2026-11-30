'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { ArrowDownCircle, Award, CheckCircle2, Coins, Eye, RefreshCw, Users, X, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  adminApproveDeveloper,
  adminGetAmbassadors,
  adminGetUserDetails,
  adminPayAmbassadorCommission,
  adminSuspendDeveloper,
  adminUpdateReferralCode,
  adminUpdateUserRole,
} from '@/lib/api';
import { formatDateTime, formatMoney } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { FilterBar } from '@/components/admin/filter-bar';
import { AdminTable } from '@/components/admin/admin-table';
import { StatusBadge } from '@/components/admin/status-badge';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';

function countPendingPayouts(amb) {
  const vendors = Array.isArray(amb?.vendors) ? amb.vendors : [];
  let pending = 0;
  for (const v of vendors) {
    if (Number(v.initial_deposit_amount || 0) > 0 && !v.is_ten_percent_paid) pending += 1;
    if (v.is_50gb_milestone_reached && !v.is_milestone_bonus_paid) pending += 1;
  }
  return pending;
}

function AdminAmbassadorsPageContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const page = parseInt(searchParams.get('page') || '1', 10);
  const search = searchParams.get('search') || '';

  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState(search);
  const [selectedUser, setSelectedUser] = useState(null);
  const [selectedDetails, setSelectedDetails] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  const activeRequestRef = useRef(0);

  const updateURL = useCallback((updates) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (value === null || value === '' || value === 'all' || (key === 'page' && value === 1)) {
        params.delete(key);
      } else {
        params.set(key, String(value));
      }
    });
    const queryString = params.toString();
    router.push(queryString ? `${pathname}?${queryString}` : pathname);
  }, [searchParams, pathname, router]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (query !== search) {
        updateURL({ search: query, page: 1 });
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query, search, updateURL]);

  const loadUsers = useCallback(async () => {
    const requestId = Date.now();
    activeRequestRef.current = requestId;
    setLoading(true);
    try {
      const response = await adminGetAmbassadors({
        page,
        page_size: 200,
      });
      if (activeRequestRef.current !== requestId) return;
      const items = Array.isArray(response?.items) ? response.items : [];
      setUsers(items);
      setTotal(response?.total || items.length);
      if (selectedUser) {
        const refreshed = items.find((item) => item.id === selectedUser.id);
        if (refreshed) setSelectedUser(refreshed);
      }
    } finally {
      if (activeRequestRef.current === requestId) {
        setLoading(false);
      }
    }
  }, [page, selectedUser]);

  useEffect(() => {
    loadUsers().catch(() => setLoading(false));
  }, [page]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!selectedUser) {
      setSelectedDetails(null);
      return;
    }
    let mounted = true;
    adminGetUserDetails(selectedUser.id)
      .then((details) => {
        if (mounted) setSelectedDetails(details);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [selectedUser?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const runAction = useCallback(async () => {
    if (!confirmAction) return;
    setBusy(true);
    setActionError('');
    try {
      if (confirmAction.type === 'ten_percent' || confirmAction.type === 'milestone_50gb') {
        await adminPayAmbassadorCommission({
          ambassador_id: confirmAction.ambassadorId,
          vendor_id: confirmAction.vendor.vendor_id,
          commission_type: confirmAction.type,
        });
      } else if (['set_customer', 'set_agent', 'set_ambassador'].includes(confirmAction.type)) {
        const newRole = confirmAction.type.replace('set_', '');
        await adminUpdateUserRole({
          user_id: confirmAction.user.id,
          role: newRole,
        });
        if (newRole !== 'ambassador' && selectedUser?.id === confirmAction.user.id) {
          setSelectedUser(null);
        }
      } else if (confirmAction.type === 'approve_developer') {
        await adminApproveDeveloper(confirmAction.user.id);
      } else if (confirmAction.type === 'suspend_developer') {
        await adminSuspendDeveloper(confirmAction.user.id);
      }

      await loadUsers();
      if (selectedUser && confirmAction.type !== 'set_customer' && confirmAction.type !== 'set_agent') {
        const details = await adminGetUserDetails(selectedUser.id);
        setSelectedDetails(details);
      }
      setConfirmAction(null);
    } catch (err) {
      setActionError(err?.message || 'Action failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }, [confirmAction, loadUsers, selectedUser]);

  const handleChangeReferralCode = useCallback(async () => {
    if (!selectedUser) return;
    const currentCode = selectedDetails?.user?.referral_code || selectedUser?.referral_code || '';
    const newCode = window.prompt(`Enter new referral code for ${selectedUser.name} (3-16 characters):`, currentCode);
    if (!newCode || newCode.trim().toUpperCase() === currentCode.toUpperCase()) return;

    setBusy(true);
    setActionError('');
    try {
      const res = await adminUpdateReferralCode({ user_id: selectedUser.id, new_code: newCode.trim() });
      const updated = res?.referral_code || newCode.trim().toUpperCase();
      setSelectedUser((prev) => (prev ? { ...prev, referral_code: updated } : prev));
      setSelectedDetails((prev) => (prev ? { ...prev, user: { ...prev.user, referral_code: updated } } : prev));
      await loadUsers();
    } catch (err) {
      setActionError(err?.message || 'Failed to update referral code');
    } finally {
      setBusy(false);
    }
  }, [selectedUser, selectedDetails, loadUsers]);

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) => {
      const name = String(u.name || '').toLowerCase();
      const email = String(u.email || '').toLowerCase();
      const phone = String(u.phone || '').toLowerCase();
      const code = String(u.referral_code || '').toLowerCase();
      return name.includes(q) || email.includes(q) || phone.includes(q) || code.includes(q);
    });
  }, [users, query]);

  const ambassadorStats = useMemo(() => {
    let totalVendors = 0;
    let totalPending = 0;
    for (const u of users) {
      totalVendors += Number(u.total_vendors_onboarded || 0);
      totalPending += countPendingPayouts(u);
    }
    return { totalVendors, totalPending };
  }, [users]);

  const columns = useMemo(() => [
    {
      key: 'name',
      label: 'Ambassador',
      render: (row) => (
        <div className="min-w-[180px]">
          <div className="font-bold text-foreground">{row.name || 'Unknown'}</div>
          <div className="truncate text-xs text-muted-foreground">{row.email || '—'}</div>
          <div className="font-mono text-[11px] text-muted-foreground">{row.phone || '—'}</div>
        </div>
      ),
    },
    {
      key: 'referral_code',
      label: 'Referral Code',
      render: (row) => (
        <span className="rounded-md border border-border bg-secondary px-2 py-0.5 font-mono text-xs font-semibold text-foreground whitespace-nowrap">
          {row.referral_code || '—'}
        </span>
      ),
    },
    {
      key: 'total_vendors',
      label: 'Onboarded Vendors',
      render: (row) => (
        <span className="font-bold tabular-nums text-foreground whitespace-nowrap">
          {row.total_vendors_onboarded || 0} vendors
        </span>
      ),
    },
    {
      key: 'pending_payouts',
      label: 'Commission Queue',
      render: (row) => {
        const pending = countPendingPayouts(row);
        return pending > 0 ? (
          <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-xs font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap">
            <Coins className="h-3.5 w-3.5" />
            {pending} pending
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/12 px-2 py-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Up to date
          </span>
        );
      },
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <Button variant="secondary" size="sm" className="h-8 rounded-lg px-2.5 text-xs font-semibold" onClick={() => setSelectedUser(row)}>
            <Eye className="mr-1 h-3.5 w-3.5" />
            View &amp; Payouts
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-8 rounded-lg border-border px-2.5 text-xs font-semibold"
            onClick={() => setConfirmAction({ type: 'set_customer', user: row })}
            title="Demote ambassador back to customer"
          >
            <ArrowDownCircle className="mr-1 h-3.5 w-3.5 text-amber-500" />
            Demote
          </Button>
        </div>
      ),
    },
  ], []);

  const totalPages = Math.ceil(total / 200);

  return (
    <div className="space-y-5 pb-8">
      <AdminPageHeader
        eyebrow="Growth"
        title="Ambassadors management"
        description="Track campus/field ambassadors, onboarded vendors, 10% deposit commissions, and 50GB milestone bonuses."
        actions={(
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" className="rounded-xl border-border bg-card">
              <Link href="/admin/users">Promote User →</Link>
            </Button>
            <Button variant="secondary" onClick={loadUsers} disabled={loading}>
              <RefreshCw className={loading ? 'mr-1.5 h-4 w-4 animate-spin' : 'mr-1.5 h-4 w-4'} />
              Refresh
            </Button>
          </div>
        )}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex items-center justify-between rounded-2xl border border-border bg-card p-4 shadow-sm">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Total Ambassadors</div>
            <div className="mt-1 text-2xl font-extrabold tabular-nums text-foreground">{total}</div>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Award className="h-5 w-5" />
          </div>
        </div>
        <div className="flex items-center justify-between rounded-2xl border border-border bg-card p-4 shadow-sm">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Vendors Onboarded</div>
            <div className="mt-1 text-2xl font-extrabold tabular-nums text-foreground">{ambassadorStats.totalVendors}</div>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-500">
            <Users className="h-5 w-5" />
          </div>
        </div>
        <div className="flex items-center justify-between rounded-2xl border border-border bg-card p-4 shadow-sm">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Pending Commissions</div>
            <div className="mt-1 text-2xl font-extrabold tabular-nums text-amber-600 dark:text-amber-400">{ambassadorStats.totalPending}</div>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500">
            <Coins className="h-5 w-5" />
          </div>
        </div>
      </div>

      <FilterBar
        searchValue={query}
        onSearchChange={setQuery}
        searchPlaceholder="Filter ambassadors by name, email, phone, or referral code"
      />

      <AdminTable columns={columns} rows={filteredUsers} empty={loading ? 'Loading ambassadors...' : 'No ambassadors found.'} />

      {totalPages > 1 && (
        <div className="flex items-center justify-between px-2">
          <p className="text-sm text-muted-foreground">
            Showing {Math.min((page - 1) * 200 + 1, total)} to {Math.min(page * 200, total)} of {total} ambassadors
          </p>
          <div className="flex items-center space-x-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => updateURL({ page: page - 1 })}>
              <ChevronLeft className="mr-1 h-4 w-4" />
              Previous
            </Button>
            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => updateURL({ page: page + 1 })}>
              Next
              <ChevronRight className="ml-1 h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-border bg-card shadow-xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-card px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-foreground">Ambassador Details &amp; Payouts</h2>
                <p className="text-sm text-muted-foreground">{selectedDetails?.user?.full_name || selectedUser.name || selectedUser.email}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setSelectedUser(null)}>
                <X className="h-5 w-5" />
              </Button>
            </div>

            <div className="space-y-6 p-5">
              {actionError && (
                <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-xs font-semibold text-destructive">
                  {actionError}
                </div>
              )}

              <div className="flex flex-col gap-3 rounded-xl border border-border bg-secondary/40 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-base font-bold text-foreground">{selectedDetails?.user?.full_name || selectedUser.name}</h3>
                  <p className="text-sm text-muted-foreground">{selectedUser.email}</p>
                  <p className="font-mono text-xs text-muted-foreground">{selectedDetails?.user?.phone_number || selectedUser.phone || '—'}</p>
                </div>
                <div className="flex flex-col items-start gap-2 sm:items-end">
                  <StatusBadge status={(selectedDetails?.user?.is_active ?? true) ? 'active' : 'suspended'} />
                  <div className="flex flex-wrap gap-1.5">
                    {['customer', 'agent', 'ambassador'].map((r) => {
                      const currentRole = String(selectedDetails?.user?.role || 'ambassador').toLowerCase();
                      return (
                        <Button
                          key={r}
                          variant={currentRole === r ? 'default' : 'outline'}
                          size="sm"
                          className="h-7 rounded-lg px-2.5 text-xs capitalize"
                          onClick={() => setConfirmAction({ type: `set_${r}`, user: selectedUser })}
                        >
                          {r}
                        </Button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Onboarded Vendors & Commission Payouts */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-foreground">
                    Onboarded Vendors ({(selectedUser.vendors || []).length})
                  </h4>
                </div>
                {(selectedUser.vendors || []).length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border p-5 text-center text-xs text-muted-foreground">
                    This ambassador has not onboarded any vendors yet.
                  </div>
                ) : (
                  <div className="divide-y divide-border rounded-xl border border-border bg-secondary/20">
                    {selectedUser.vendors.map((vendor) => {
                      const hasDeposit = Number(vendor.initial_deposit_amount || 0) > 0;
                      const canPayTen = hasDeposit && !vendor.is_ten_percent_paid;
                      const canPayMilestone = vendor.is_50gb_milestone_reached && !vendor.is_milestone_bonus_paid;
                      return (
                        <div key={vendor.vendor_id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0">
                            <div className="font-semibold text-foreground">{vendor.vendor_name}</div>
                            <div className="truncate text-xs text-muted-foreground">{vendor.vendor_email}</div>
                            <div className="mt-1 flex flex-wrap gap-3 text-xs text-muted-foreground">
                              <span>First Deposit: <strong className="text-foreground">₦{formatMoney(vendor.initial_deposit_amount || 0)}</strong></span>
                              <span>Volume: <strong className="text-foreground">{Number(vendor.accumulated_gb || 0).toFixed(2)} GB</strong></span>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {vendor.is_ten_percent_paid ? (
                              <span className="rounded-lg bg-emerald-500/12 px-2.5 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                                10% Paid
                              </span>
                            ) : canPayTen ? (
                              <Button
                                size="sm"
                                className="h-8 rounded-lg text-xs font-semibold"
                                onClick={() => setConfirmAction({ type: 'ten_percent', ambassadorId: selectedUser.id, vendor })}
                              >
                                Pay 10% Bonus
                              </Button>
                            ) : (
                              <span className="rounded-lg bg-secondary px-2.5 py-1 text-xs text-muted-foreground">
                                No deposit yet
                              </span>
                            )}

                            {vendor.is_milestone_bonus_paid ? (
                              <span className="rounded-lg bg-emerald-500/12 px-2.5 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                                50GB Paid
                              </span>
                            ) : canPayMilestone ? (
                              <Button
                                size="sm"
                                variant="secondary"
                                className="h-8 rounded-lg bg-amber-500/15 text-amber-700 hover:bg-amber-500/25 dark:text-amber-300 text-xs font-semibold"
                                onClick={() => setConfirmAction({ type: 'milestone_50gb', ambassadorId: selectedUser.id, vendor })}
                              >
                                Pay 50GB Bonus
                              </Button>
                            ) : (
                              <span className="rounded-lg bg-secondary px-2.5 py-1 text-xs text-muted-foreground">
                                {Number(vendor.accumulated_gb || 0).toFixed(1)}/50 GB
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {!selectedDetails ? (
                <div className="flex justify-center p-6 text-sm text-muted-foreground">
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                  Loading wallet &amp; transaction history...
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
                  <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
                    <div className="text-xs font-medium text-muted-foreground">Wallet Balance</div>
                    <div className="mt-1 text-xl font-bold tabular-nums text-foreground">₦{formatMoney(selectedDetails?.wallet?.balance || 0)}</div>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
                    <div className="text-xs font-medium text-muted-foreground">Referral Code</div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="truncate font-mono text-base font-bold text-foreground">
                        {selectedDetails?.user?.referral_code || selectedUser?.referral_code || 'N/A'}
                      </span>
                      <Button variant="outline" size="sm" onClick={handleChangeReferralCode} disabled={busy} className="h-7 px-2 text-xs">
                        Edit
                      </Button>
                    </div>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
                    <div className="text-xs font-medium text-muted-foreground">Recent Txns</div>
                    <div className="mt-1 text-xl font-bold tabular-nums text-foreground">{(selectedDetails?.recent_transactions || []).length}</div>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
                    <div className="text-xs font-medium text-muted-foreground">Total Referred</div>
                    <div className="mt-1 text-xl font-bold tabular-nums text-foreground">{(selectedDetails?.referred_users || []).length}</div>
                  </div>
                </div>
              )}

              {selectedDetails?.recent_transactions?.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-sm font-bold text-foreground">Recent Transactions</h4>
                  <div className="divide-y divide-border rounded-xl border border-border bg-secondary/20 px-4">
                    {selectedDetails.recent_transactions.slice(0, 8).map((tx) => (
                      <div key={`${tx.reference}-${tx.id}`} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0 text-sm">
                          <div className="truncate font-medium text-foreground">{tx.reference}</div>
                          <div className="text-xs capitalize text-muted-foreground">{tx.tx_type} • {tx.network || 'Wallet'} • {formatDateTime(tx.created_at)}</div>
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="text-sm font-bold tabular-nums text-foreground">₦{formatMoney(tx.amount || 0)}</div>
                          <div className="mt-0.5"><StatusBadge status={tx.status} /></div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={
          confirmAction?.type === 'ten_percent'
            ? 'Pay 10% Onboarding Commission'
            : confirmAction?.type === 'milestone_50gb'
              ? 'Pay 50GB Milestone Bonus'
              : confirmAction?.type?.startsWith('set_')
                ? 'Change User Role'
                : 'Confirm Action'
        }
        description={
          confirmAction?.type === 'ten_percent'
            ? `Credit the 10% first-deposit commission to this ambassador for onboarding ${confirmAction?.vendor?.vendor_name || 'this vendor'}?`
            : confirmAction?.type === 'milestone_50gb'
              ? `Credit the 50GB milestone bonus to this ambassador for ${confirmAction?.vendor?.vendor_name || 'this vendor'}?`
              : `You are about to change ${confirmAction?.user?.email || 'this user'}'s role to ${confirmAction?.type?.replace('set_', '')}.`
        }
        confirmLabel={
          confirmAction?.type === 'ten_percent' || confirmAction?.type === 'milestone_50gb'
            ? 'Pay Commission'
            : 'Confirm Role Change'
        }
        variant="default"
        busy={busy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={runAction}
      />
    </div>
  );
}

export default function AdminAmbassadorsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-muted-foreground">Loading Ambassadors...</div>}>
      <AdminAmbassadorsPageContent />
    </Suspense>
  );
}
