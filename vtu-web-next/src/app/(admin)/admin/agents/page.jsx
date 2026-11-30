'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { ArrowDownCircle, Eye, RefreshCw, Trash2, Users, Wallet, X, ChevronLeft, ChevronRight, Database } from 'lucide-react';
import {
  adminGetAgents,
  adminActivateUser,
  adminDeleteUser,
  adminGetUserDetails,
  adminSuspendUser,
  adminUpdateUserRole
} from '@/lib/api';
import { formatDateTime, formatMoney } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { FilterBar } from '@/components/admin/filter-bar';
import { AdminTable } from '@/components/admin/admin-table';
import { StatusBadge } from '@/components/admin/status-badge';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';

function AdminAgentsPageContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // URL State
  const page = parseInt(searchParams.get('page') || '1', 10);
  const search = searchParams.get('search') || '';
    
  // Component State
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState(search);
  const [selectedUser, setSelectedUser] = useState(null);
  const [selectedDetails, setSelectedDetails] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [busy, setBusy] = useState(false);

  const activeRequestRef = useRef(0);

  // Sync debounced search to URL
  useEffect(() => {
    const timer = setTimeout(() => {
      if (query !== search) {
        updateURL({ search: query, page: 1 });
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query, search]); // eslint-disable-next-line react-hooks/exhaustive-deps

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

  const loadUsers = useCallback(async () => {
    const requestId = Date.now();
    activeRequestRef.current = requestId;
    setLoading(true);
    try {
      const response = await adminGetAgents({ 
        page, 
        page_size: 200 
      });
      if (activeRequestRef.current !== requestId) return;
      setUsers(Array.isArray(response?.items) ? response.items : []);
      setTotal(response?.total || 0);
    } finally {
      if (activeRequestRef.current === requestId) {
        setLoading(false);
      }
    }
  }, [page]);

  useEffect(() => {
    loadUsers().catch(() => setLoading(false));
  }, [loadUsers]);

  
  

  const openUser = useCallback(async (user) => {
    setSelectedUser(user);
    setSelectedDetails(null);
    try {
      const details = await adminGetUserDetails(user.id);
      setSelectedDetails(details);
    } catch {
      setSelectedDetails({ user, wallet: { balance: 0 }, recent_transactions: [] });
    }
  }, []);

  const runAction = useCallback(async () => {
    if (!confirmAction) return;
    setBusy(true);
    try {
      if (confirmAction.type === 'suspend') {
        await adminSuspendUser(confirmAction.user.id);
      } else if (confirmAction.type === 'delete') {
        await adminDeleteUser(confirmAction.user.id);
      } else if (['set_customer', 'set_agent', 'set_ambassador'].includes(confirmAction.type)) {
        const newRole = confirmAction.type.replace('set_', '');
        await adminUpdateUserRole({ 
          user_id: confirmAction.user.id, 
          role: newRole 
        });
      } else if (confirmAction.type === 'approve_developer') {
        const { adminApproveDeveloper } = await import('@/lib/api');
        await adminApproveDeveloper(confirmAction.user.id);
      } else if (confirmAction.type === 'suspend_developer') {
        const { adminSuspendDeveloper } = await import('@/lib/api');
        await adminSuspendDeveloper(confirmAction.user.id);
      } else {
        await adminActivateUser(confirmAction.user.id);
      }
      await loadUsers();
      if (selectedUser?.id === confirmAction.user.id) {
        const details = await adminGetUserDetails(confirmAction.user.id);
        setSelectedDetails(details);
      }
      setConfirmAction(null);
    } finally {
      setBusy(false);
    }
  }, [confirmAction, loadUsers, selectedUser?.id]);

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) => {
      const name = String(u.name || '').toLowerCase();
      const email = String(u.email || '').toLowerCase();
      const phone = String(u.phone || '').toLowerCase();
      return name.includes(q) || email.includes(q) || phone.includes(q);
    });
  }, [users, query]);

  const agentStats = useMemo(() => {
    let totalBalance = 0;
    let totalSalesGb = 0;
    for (const u of users) {
      totalBalance += Number(u.wallet_balance || 0);
      totalSalesGb += Number(u.cumulative_sales_gb || 0);
    }
    return { totalBalance, totalSalesGb };
  }, [users]);

  const columns = useMemo(() => [
    {
      key: 'name',
      label: 'Agent',
      render: (row) => (
        <div className="min-w-[180px]">
          <div className="font-bold text-foreground">{row.name || 'Unknown'}</div>
          <div className="truncate text-xs text-muted-foreground">{row.email || '—'}</div>
          <div className="font-mono text-[11px] text-muted-foreground">{row.phone || '—'}</div>
        </div>
      ),
    },
    {
      key: 'wallet_balance',
      label: 'Wallet Balance',
      render: (row) => (
        <span className="font-bold tabular-nums text-foreground whitespace-nowrap">
          ₦{formatMoney(row.wallet_balance || 0)}
        </span>
      ),
    },
    {
      key: 'cumulative_sales_gb',
      label: 'Sales Vol (GB)',
      render: (row) => (
        <span className="inline-flex items-center rounded-md bg-emerald-500/12 px-2 py-0.5 text-xs font-bold tabular-nums text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
          {Number(row.cumulative_sales_gb || 0).toFixed(2)} GB
        </span>
      ),
    },
    {
      key: 'upgraded_at',
      label: 'Upgraded On',
      render: (row) => <span className="text-xs text-muted-foreground whitespace-nowrap">{formatDateTime(row.upgraded_at)}</span>,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <Button variant="secondary" size="sm" className="h-8 rounded-lg px-2.5 text-xs font-semibold" onClick={() => openUser(row)}>
            <Eye className="mr-1 h-3.5 w-3.5" />
            View
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-8 rounded-lg border-border px-2.5 text-xs font-semibold"
            onClick={() => setConfirmAction({ type: 'set_customer', user: row })}
            title="Demote agent back to customer"
          >
            <ArrowDownCircle className="mr-1 h-3.5 w-3.5 text-amber-500" />
            Demote
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-lg text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={() => setConfirmAction({ type: 'delete', user: row })}
            title="Delete agent account"
            aria-label="Delete agent account"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ], [openUser]);

  const totalPages = Math.ceil(total / 200);

  return (
    <div className="space-y-5 pb-8">
      <AdminPageHeader
        eyebrow="Operations"
        title="Agents management"
        description="Monitor active VTU agents, inspect wallet liquidity & data sales volume, or adjust tier roles."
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
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Total Agents</div>
            <div className="mt-1 text-2xl font-extrabold tabular-nums text-foreground">{total}</div>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Users className="h-5 w-5" />
          </div>
        </div>
        <div className="flex items-center justify-between rounded-2xl border border-border bg-card p-4 shadow-sm">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Agent Wallet Total</div>
            <div className="mt-1 text-2xl font-extrabold tabular-nums text-foreground">₦{formatMoney(agentStats.totalBalance)}</div>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-500">
            <Wallet className="h-5 w-5" />
          </div>
        </div>
        <div className="flex items-center justify-between rounded-2xl border border-border bg-card p-4 shadow-sm">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Cumulative Data Sales</div>
            <div className="mt-1 text-2xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">{agentStats.totalSalesGb.toFixed(2)} GB</div>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-500">
            <Database className="h-5 w-5" />
          </div>
        </div>
      </div>

      <FilterBar
        searchValue={query}
        onSearchChange={setQuery}
        searchPlaceholder="Filter agents by name, email, or phone"
      />

      <AdminTable columns={columns} rows={filteredUsers} empty={loading ? 'Loading agents...' : 'No agents found.'} />

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-2">
          <p className="text-sm text-muted-foreground">
            Showing {Math.min((page - 1) * 50 + 1, total)} to {Math.min(page * 50, total)} of {total} users
          </p>
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => updateURL({ page: page - 1 })}
            >
              <ChevronLeft className="h-4 w-4 mr-1" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => updateURL({ page: page + 1 })}
            >
              Next
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </div>
      )}

      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-card border shadow-xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-card px-5 py-4">
              <div>
                <h2 className="text-lg font-semibold">Agent Details</h2>
                <p className="text-sm text-muted-foreground">Detailed view for {selectedDetails?.user?.full_name || selectedUser.name || selectedUser.email}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setSelectedUser(null)}>
                <X className="h-5 w-5" />
              </Button>
            </div>
            
            <div className="space-y-6 p-5">
              <div className="flex flex-col gap-3 rounded-xl border bg-secondary/50 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-base font-semibold text-foreground">{selectedDetails?.user?.full_name || selectedUser.name || 'Agent'}</h3>
                  <p className="text-sm text-muted-foreground">{selectedUser.email}</p>
                  <p className="text-sm text-muted-foreground">{selectedDetails?.user?.phone_number || selectedUser.phone || '—'}</p>
                </div>
                <div className="text-right space-y-2">
                  <div><StatusBadge status={(selectedDetails?.user?.is_active ?? true) ? 'active' : 'suspended'} /></div>
                  <div className="pt-2 flex flex-col gap-2 items-end">
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className={String(selectedDetails?.user?.role || selectedUser?.role).toLowerCase() === 'customer' ? 'bg-blue-50 text-blue-600 border-blue-200 dark:bg-blue-900/30' : ''}
                        onClick={() => setConfirmAction({ type: 'set_customer', user: selectedUser })}
                      >
                        Customer
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className={String(selectedDetails?.user?.role || selectedUser?.role).toLowerCase() === 'agent' ? 'bg-green-50 text-green-600 border-green-200 dark:bg-green-900/30' : ''}
                        onClick={() => setConfirmAction({ type: 'set_agent', user: selectedUser })}
                      >
                        Agent
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className={String(selectedDetails?.user?.role || selectedUser?.role).toLowerCase() === 'ambassador' ? 'bg-purple-50 text-purple-600 border-purple-200 dark:bg-purple-900/30' : ''}
                        onClick={() => setConfirmAction({ type: 'set_ambassador', user: selectedUser })}
                      >
                        Ambassador
                      </Button>
                    </div>

                    <div className="mt-2 pt-2 border-t border-border w-full flex items-center justify-end gap-2">
                      <div className="text-right">
                        <span className="text-[10px] text-muted-foreground block leading-none">Developer API</span>
                        <span className="font-bold text-foreground uppercase text-[9px] tracking-wider leading-none">
                          {selectedDetails?.user?.developer_status || selectedUser?.developer_status || 'none'}
                        </span>
                      </div>
                      {(selectedDetails?.user?.developer_status || selectedUser?.developer_status) === 'applied' && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-[10px] border-green-600/30 text-green-500 hover:bg-green-500/10 h-7 px-2"
                          onClick={() => setConfirmAction({ type: 'approve_developer', user: selectedUser })}
                        >
                          Approve API
                        </Button>
                      )}
                      {(selectedDetails?.user?.developer_status || selectedUser?.developer_status) === 'approved' && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-[10px] border-red-600/30 text-red-500 hover:bg-red-500/10 h-7 px-2"
                          onClick={() => setConfirmAction({ type: 'suspend_developer', user: selectedUser })}
                        >
                          Suspend API
                        </Button>
                      )}
                      {((selectedDetails?.user?.developer_status || selectedUser?.developer_status) === 'none' || (selectedDetails?.user?.developer_status || selectedUser?.developer_status) === 'suspended') && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-[10px] border-green-600/30 text-green-500 hover:bg-green-500/10 h-7 px-2"
                          onClick={() => setConfirmAction({ type: 'approve_developer', user: selectedUser })}
                        >
                          Enable API
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {!selectedDetails ? (
                <div className="flex justify-center p-8 text-sm text-muted-foreground">
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                  Loading user details...
                </div>
              ) : (
                <>
                  <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
                    <div className="rounded-xl border bg-card p-4 shadow-sm">
                      <div className="text-xs font-medium text-muted-foreground">Wallet Balance</div>
                      <div className="mt-1 text-2xl font-semibold text-foreground">₦{formatMoney(selectedDetails?.wallet?.balance || 0)}</div>
                    </div>
                    <div className="rounded-xl border bg-card p-4 shadow-sm">
                      <div className="text-xs font-medium text-muted-foreground">Referral Code</div>
                      <div className="mt-1 text-xl font-semibold text-foreground font-mono">{selectedDetails?.user?.referral_code || 'N/A'}</div>
                    </div>
                    <div className="rounded-xl border bg-card p-4 shadow-sm">
                      <div className="text-xs font-medium text-muted-foreground">Recent Transactions</div>
                      <div className="mt-1 text-2xl font-semibold text-foreground">{(selectedDetails?.recent_transactions || []).length}</div>
                    </div>
                    <div className="rounded-xl border bg-card p-4 shadow-sm">
                      <div className="text-xs font-medium text-muted-foreground">Total Referred</div>
                      <div className="mt-1 text-2xl font-semibold text-foreground">{(selectedDetails?.referred_users || []).length}</div>
                    </div>
                  </div>

                  {selectedDetails?.recent_transactions?.length > 0 && (
                    <div className="space-y-3">
                      <h4 className="font-semibold text-sm">Recent Transactions (Max 20)</h4>
                      <div className="space-y-2 rounded-xl border bg-secondary/20 p-3">
                        {selectedDetails.recent_transactions.map((tx) => (
                          <div key={`${tx.reference}-${tx.id}`} className="flex items-center justify-between gap-3 border-b border-border/70 pb-3 last:border-0 last:pb-0 pt-2 first:pt-0">
                            <div className="text-sm">
                              <div className="font-medium text-foreground">{tx.reference}</div>
                              <div className="text-xs text-muted-foreground capitalize">{tx.tx_type} • {tx.network || 'Wallet'}</div>
                              <div className="text-[10px] text-muted-foreground mt-0.5">{formatDateTime(tx.created_at)}</div>
                            </div>
                            <div className="text-right">
                              <div className="text-sm font-semibold text-foreground">₦{formatMoney(tx.amount || 0)}</div>
                              <div className="mt-1"><StatusBadge status={tx.status} /></div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedDetails?.referred_users?.length > 0 && (
                    <div className="space-y-3">
                      <h4 className="font-semibold text-sm">Referred Users ({(selectedDetails?.referred_users || []).length})</h4>
                      <div className="space-y-2 rounded-xl border bg-secondary/20 p-3">
                        {selectedDetails.referred_users.map((ref) => (
                          <div key={ref.id} className="flex items-center justify-between gap-3 border-b border-border/70 pb-3 last:border-0 last:pb-0 pt-2 first:pt-0">
                            <div className="text-sm">
                              <div className="font-medium text-foreground">{ref.referred_name || 'No Name'}</div>
                              <div className="text-xs text-muted-foreground">{ref.referred_email}</div>
                              {ref.referred_phone && <div className="text-xs text-muted-foreground">{ref.referred_phone}</div>}
                              <div className="text-[10px] text-muted-foreground mt-0.5">Joined {formatDateTime(ref.created_at)}</div>
                            </div>
                            <div className="text-right">
                              <div className="text-sm font-semibold text-foreground">₦{formatMoney(ref.reward_amount || 0)}</div>
                              <div className="mt-1">
                                <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize ${
                                  ref.status === 'rewarded' ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' :
                                  ref.status === 'qualified' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400' :
                                  'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
                                }`}>
                                  {ref.status}
                                </span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={`${
          confirmAction?.type === 'suspend' ? 'Suspend' : 
          confirmAction?.type === 'delete' ? 'Permanently Delete' : 
          confirmAction?.type === 'approve_developer' ? 'Approve Developer API' :
          confirmAction?.type === 'suspend_developer' ? 'Suspend Developer API' :
          confirmAction?.type?.startsWith('set_') ? 'Change User Role' :
          'Activate'
        } user account`}
        description={
          confirmAction?.type === 'delete'
            ? `Are you absolutely sure you want to delete ${confirmAction?.user?.email}? This will suffix their credentials and they will no longer be able to log in. This action is irreversible.`
            : confirmAction?.type === 'approve_developer'
            ? `You are about to approve developer API key access for ${confirmAction?.user?.email}. They will receive reseller privileges.`
            : confirmAction?.type === 'suspend_developer'
            ? `You are about to suspend developer API access for ${confirmAction?.user?.email}. This will immediately revoke their active integration keys.`
            : `You are about to ${confirmAction?.type || 'update'} ${confirmAction?.user?.email || 'this account'}. This action is logged for audit.`
        }
        confirmLabel={
          confirmAction?.type === 'suspend'
            ? 'Suspend user'
            : confirmAction?.type === 'delete'
            ? 'Yes, delete user'
            : confirmAction?.type === 'approve_developer'
            ? 'Approve API'
            : confirmAction?.type === 'suspend_developer'
            ? 'Suspend API'
            : confirmAction?.type?.startsWith('set_')
            ? 'Confirm Role Change'
            : 'Activate user'
        }
        variant={confirmAction?.type === 'delete' || confirmAction?.type === 'suspend_developer' ? 'destructive' : 'default'}
        busy={busy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={runAction}
      />
    </div>
  );
}

export default function AdminAgentsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-muted-foreground">Loading Agents...</div>}>
      <AdminAgentsPageContent />
    </Suspense>
  );
}
