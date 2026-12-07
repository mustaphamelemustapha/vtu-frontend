'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { Eye, PauseCircle, PlayCircle, RefreshCw, Wallet, X, ChevronLeft, ChevronRight, Trash2, Edit3, Tag, Check } from 'lucide-react';
import {
  adminActivateUser,
  adminDeleteUser,
  adminGetUserDetails,
  adminGetUsers,
  adminSuspendUser,
  adminUpdateUserRole,
  adminUpdateReferralCode,
  adminResetUserPin,
  adminSetUserPin,
  adminResetUserPassword,
} from '@/lib/api';
import { formatDateTime, formatMoney } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { FilterBar } from '@/components/admin/filter-bar';
import { AdminTable } from '@/components/admin/admin-table';
import { StatusBadge } from '@/components/admin/status-badge';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';

function AdminUsersPageContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // URL State
  const page = parseInt(searchParams.get('page') || '1', 10);
  const search = searchParams.get('search') || '';
  const role = searchParams.get('role') || 'all';
  const status = searchParams.get('status') || 'all';

  // Component State
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState(search);
  const [selectedUser, setSelectedUser] = useState(null);
  const [selectedDetails, setSelectedDetails] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [busy, setBusy] = useState(false);
  const [dataPlans, setDataPlans] = useState([]);
  const [pricingOverrides, setPricingOverrides] = useState([]);
  const [overrideForm, setOverrideForm] = useState({ data_plan_id: '', custom_price: '' });
  const [overrideBusy, setOverrideBusy] = useState(false);

  // Referral Code Edit State
  const [editingReferralUser, setEditingReferralUser] = useState(null);
  const [referralCodeInput, setReferralCodeInput] = useState('');
  const [referralError, setReferralError] = useState('');
  const [savingReferral, setSavingReferral] = useState(false);
  const [referralSuccessMsg, setReferralSuccessMsg] = useState('');

  const activeRequestRef = useRef(0);

  // Sync debounced search to URL
  useEffect(() => {
    const timer = setTimeout(() => {
      if (query !== search) {
        updateURL({ search: query, page: 1 });
      }
    }, 300);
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
      const response = await adminGetUsers({ 
        q: search || undefined, 
        role: role !== 'all' ? role : undefined,
        status: status !== 'all' ? status : undefined,
        page, 
        page_size: 50 
      });
      if (activeRequestRef.current !== requestId) return;
      setUsers(Array.isArray(response?.items) ? response.items : []);
      setTotal(response?.total || 0);
    } finally {
      if (activeRequestRef.current === requestId) {
        setLoading(false);
      }
    }
  }, [search, role, status, page]);

  useEffect(() => {
    loadUsers().catch(() => setLoading(false));
  }, [loadUsers]);

  const openUser = useCallback(async (user) => {
    setSelectedUser(user);
    setSelectedDetails(null);
    setPricingOverrides([]);
    setOverrideForm({ data_plan_id: '', custom_price: '' });
    try {
      const { adminGetDataPlans, adminGetPricingOverrides } = await import('@/lib/api');
      const [details, plans, overrides] = await Promise.all([
        adminGetUserDetails(user.id),
        adminGetDataPlans().catch(() => []),
        adminGetPricingOverrides(user.id).catch(() => []),
      ]);
      setSelectedDetails(details);
      if (Array.isArray(plans)) setDataPlans(plans);
      if (Array.isArray(overrides)) setPricingOverrides(overrides);
    } catch {
      setSelectedDetails({ user, wallet: { balance: 0 }, recent_transactions: [] });
    }
  }, []);

  const handleSaveOverride = async (e) => {
    e.preventDefault();
    if (!overrideForm.data_plan_id || !overrideForm.custom_price || !selectedUser) return;
    
    setOverrideBusy(true);
    try {
      const { adminSetPricingOverride, adminGetPricingOverrides } = await import('@/lib/api');
      await adminSetPricingOverride(selectedUser.id, {
        data_plan_id: parseInt(overrideForm.data_plan_id, 10),
        custom_price: parseFloat(overrideForm.custom_price)
      });
      const overrides = await adminGetPricingOverrides(selectedUser.id);
      setPricingOverrides(overrides || []);
      setOverrideForm({ data_plan_id: '', custom_price: '' });
    } catch (err) {
      console.error("Failed to save pricing override", err);
      alert(err?.message || "Failed to save pricing override");
    } finally {
      setOverrideBusy(false);
    }
  };

  const handleDeleteOverride = async (overrideId) => {
    if (!selectedUser || !confirm("Delete this pricing override?")) return;
    try {
      const { adminDeletePricingOverride, adminGetPricingOverrides } = await import('@/lib/api');
      await adminDeletePricingOverride(selectedUser.id, overrideId);
      const overrides = await adminGetPricingOverrides(selectedUser.id);
      setPricingOverrides(overrides || []);
    } catch (err) {
      console.error("Failed to delete pricing override", err);
      alert(err?.message || "Failed to delete pricing override");
    }
  };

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
      } else if (confirmAction.type === 'upgrade_developer') {
        const { adminUpgradeDeveloper } = await import('@/lib/api');
        await adminUpgradeDeveloper(confirmAction.user.id);
        alert('Successfully upgraded user to Developer!');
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

  const handleOpenReferralModal = useCallback((user) => {
    if (!user) return;
    setEditingReferralUser(user);
    setReferralCodeInput(user.referral_code || selectedDetails?.user?.referral_code || '');
    setReferralError('');
    setReferralSuccessMsg('');
  }, [selectedDetails?.user?.referral_code]);

  const handleSaveReferralCode = async (e) => {
    if (e) e.preventDefault();
    if (!editingReferralUser) return;
    const cleanCode = (referralCodeInput || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!cleanCode || cleanCode.length < 3) {
      setReferralError('Referral code must be at least 3 characters.');
      return;
    }
    if (cleanCode.length > 16) {
      setReferralError('Referral code cannot exceed 16 characters.');
      return;
    }
    if (!/^[A-Za-z0-9]+$/.test(cleanCode)) {
      setReferralError('Referral code must contain letters and numbers only.');
      return;
    }

    setSavingReferral(true);
    setReferralError('');
    try {
      const res = await adminUpdateReferralCode({
        user_id: editingReferralUser.id,
        new_code: cleanCode,
      });

      const updatedCode = res?.referral_code || cleanCode;

      // Update in users table list
      setUsers((prev) =>
        prev.map((u) => (u.id === editingReferralUser.id ? { ...u, referral_code: updatedCode } : u))
      );

      // Update selectedUser & selectedDetails if open
      if (selectedUser?.id === editingReferralUser.id) {
        setSelectedUser((prev) => (prev ? { ...prev, referral_code: updatedCode } : null));
      }
      if (selectedDetails?.user?.id === editingReferralUser.id) {
        setSelectedDetails((prev) =>
          prev
            ? {
                ...prev,
                user: { ...prev.user, referral_code: updatedCode },
              }
            : null
        );
      }

      setReferralSuccessMsg(`Referral code updated to "${updatedCode}" successfully!`);
      setTimeout(() => {
        setEditingReferralUser(null);
        setReferralSuccessMsg('');
      }, 1200);
    } catch (err) {
      setReferralError(err?.message || 'Failed to update referral code');
    } finally {
      setSavingReferral(false);
    }
  };

  const columns = useMemo(() => [
    {
      key: 'full_name',
      label: 'User',
      render: (row) => (
        <div className="min-w-[180px]">
          <div className="font-bold text-foreground">{row.full_name || '—'}</div>
          <div className="truncate text-xs text-muted-foreground">{row.email || '—'}</div>
          <div className="font-mono text-[11px] text-muted-foreground">{row.phone_number || '—'}</div>
        </div>
      ),
    },
    {
      key: 'wallet_balance',
      label: 'Wallet & Spend',
      render: (row) => (
        <div className="whitespace-nowrap">
          <div className="font-bold tabular-nums text-foreground">
            ₦{formatMoney(row.wallet_balance !== undefined ? row.wallet_balance : (selectedDetails?.user?.id === row.id ? selectedDetails?.wallet?.balance || 0 : 0))}
          </div>
          <div className="text-[11px] font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
            Spent: ₦{formatMoney(row.total_spending || 0)}
          </div>
        </div>
      ),
    },
    {
      key: 'referral_code',
      label: 'Referral',
      render: (row) => (
        <div className="whitespace-nowrap">
          <div className="flex items-center gap-1">
            <span className="rounded-md border border-border bg-secondary px-2 py-0.5 font-mono text-xs font-semibold text-foreground">
              {row.referral_code || '—'}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleOpenReferralModal(row);
              }}
              className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-primary"
              title="Edit referral code"
              aria-label="Edit referral code"
            >
              <Edit3 className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">{row.referral_count || 0} referred</div>
        </div>
      ),
    },
    {
      key: 'is_active',
      label: 'Status',
      render: (row) => (
        <div className="whitespace-nowrap">
          <StatusBadge status={row.is_active ? 'active' : 'suspended'} />
          <div className="mt-1 text-[11px] text-muted-foreground">{formatDateTime(row.created_at)}</div>
        </div>
      ),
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
            onClick={() => setConfirmAction({ type: row.is_active ? 'suspend' : 'activate', user: row })}
            title={row.is_active ? 'Suspend user' : 'Activate user'}
          >
            {row.is_active ? <PauseCircle className="mr-1 h-3.5 w-3.5 text-amber-500" /> : <PlayCircle className="mr-1 h-3.5 w-3.5 text-emerald-500" />}
            {row.is_active ? 'Suspend' : 'Activate'}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-lg text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={() => setConfirmAction({ type: 'delete', user: row })}
            title="Delete user"
            aria-label="Delete user"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ], [openUser, selectedDetails?.user?.id, selectedDetails?.wallet?.balance, handleOpenReferralModal]);

  const totalPages = Math.ceil(total / 50);

  return (
    <div className="space-y-5 pb-8">
      <AdminPageHeader
        title="Users management"
        description="Review accounts, and suspend or re-enable users with confirmation."
        actions={(
          <Button variant="secondary" onClick={loadUsers} disabled={loading}>
            <RefreshCw className={loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
            Refresh users
          </Button>
        )}
      />

      <FilterBar
        searchValue={query}
        onSearchChange={setQuery}
        searchPlaceholder="Search by name, email, or phone"
      >
        <select
          value={role}
          onChange={(e) => updateURL({ role: e.target.value, page: 1 })}
          className="h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
        >
          <option value="all">All Tiers</option>
          <option value="customer">Customer</option>
          <option value="agent">Agent</option>
          <option value="ambassador">Ambassador</option>
          <option value="admin">Admin</option>
        </select>
        <select
          value={status}
          onChange={(e) => updateURL({ status: e.target.value, page: 1 })}
          className="h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
      </FilterBar>

      <AdminTable columns={columns} rows={users} empty={loading ? 'Loading users...' : 'No users found.'} />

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
                <h2 className="text-lg font-semibold">User Details</h2>
                <p className="text-sm text-muted-foreground">Detailed view for {selectedUser.full_name}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setSelectedUser(null)}>
                <X className="h-5 w-5" />
              </Button>
            </div>
            
            <div className="space-y-6 p-5">
              <div className="flex items-center justify-between gap-3 rounded-xl border bg-secondary/50 p-4">
                <div>
                  <h3 className="text-base font-semibold text-foreground">{selectedUser.full_name}</h3>
                  <p className="text-sm text-muted-foreground">{selectedUser.email}</p>
                  <p className="text-sm text-muted-foreground">{selectedUser.phone_number}</p>
                </div>
                <div className="text-right space-y-2">
                  <div><StatusBadge status={selectedUser.is_active ? 'active' : 'suspended'} /></div>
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
                        Upgrade to Agent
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

                    {!(selectedDetails?.user?.is_developer || selectedUser?.is_developer) && (
                      <Button
                        variant="default"
                        size="sm"
                        className="bg-blue-600 hover:bg-blue-700 text-white text-xs h-8"
                        onClick={() => setConfirmAction({ type: 'upgrade_developer', user: selectedUser })}
                      >
                        Upgrade to Developer
                      </Button>
                    )}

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
                    <div className="rounded-xl border bg-card p-4 shadow-sm relative group">
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-medium text-muted-foreground">Referral Code</div>
                        <button
                          type="button"
                          onClick={() => handleOpenReferralModal(selectedDetails?.user || selectedUser)}
                          className="text-xs flex items-center gap-1 text-primary hover:underline font-semibold"
                          title="Edit Referral Code"
                        >
                          <Edit3 className="h-3 w-3" />
                          Edit
                        </button>
                      </div>
                      <div className="mt-1 flex items-center justify-between">
                        <span className="text-xl font-bold text-foreground font-mono tracking-wider">
                          {selectedDetails?.user?.referral_code || selectedUser?.referral_code || 'N/A'}
                        </span>
                      </div>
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

                  <div className="space-y-3 mt-4">
                    <h4 className="font-semibold text-sm">Security &amp; Credentials</h4>
                    <div className="rounded-xl border bg-card p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs text-muted-foreground">
                        Reset locked or forgotten customer PINs and login passwords.
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={async () => {
                            if (!window.confirm(`Clear transaction PIN for ${selectedUser.email}?`)) return;
                            setBusy(true);
                            try {
                              const res = await adminResetUserPin(selectedUser.id);
                              alert(res?.message || 'Transaction PIN cleared.');
                            } catch (err) {
                              alert(err?.message || 'Failed to clear PIN.');
                            } finally {
                              setBusy(false);
                            }
                          }}
                        >
                          Clear PIN
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={async () => {
                            const raw = window.prompt(`Enter a new 4-digit PIN for ${selectedUser.email}:`);
                            if (raw === null) return;
                            const pin = raw.replace(/\D/g, '');
                            if (pin.length !== 4) {
                              alert('PIN must be exactly 4 digits.');
                              return;
                            }
                            setBusy(true);
                            try {
                              const res = await adminSetUserPin(selectedUser.id, pin);
                              alert(res?.message || 'Transaction PIN updated.');
                            } catch (err) {
                              alert(err?.message || 'Failed to set PIN.');
                            } finally {
                              setBusy(false);
                            }
                          }}
                        >
                          Set PIN
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          disabled={busy}
                          onClick={async () => {
                            const raw = window.prompt(
                              `Enter a temporary password for ${selectedUser.email} (min 6 chars), or leave blank to auto-generate one:`
                            );
                            if (raw === null) return;
                            const trimmed = raw.trim();
                            if (trimmed && trimmed.length < 6) {
                              alert('Password must be at least 6 characters.');
                              return;
                            }
                            if (!window.confirm(`Reset login password for ${selectedUser.email}?`)) return;
                            setBusy(true);
                            try {
                              const res = await adminResetUserPassword(
                                selectedUser.id,
                                trimmed ? { new_password: trimmed } : { generate: true }
                              );
                              if (res?.temporary_password) {
                                window.prompt(
                                  `Temporary password for ${selectedUser.email} (copy and share securely):`,
                                  res.temporary_password
                                );
                              } else {
                                alert(res?.message || 'Password updated.');
                              }
                            } catch (err) {
                              alert(err?.message || 'Failed to reset password.');
                            } finally {
                              setBusy(false);
                            }
                          }}
                        >
                          Reset Password
                        </Button>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 mt-4">
                    <h4 className="font-semibold text-sm">Custom Pricing Overrides</h4>
                    <div className="rounded-xl border bg-card p-4 shadow-sm">
                      <form onSubmit={handleSaveOverride} className="flex gap-2 items-end mb-4">
                        <div className="flex-1">
                          <label className="text-[10px] font-medium text-muted-foreground block mb-1">Data Plan</label>
                          <select 
                            className="w-full text-sm rounded-md border border-input bg-background px-3 h-8 text-foreground"
                            value={overrideForm.data_plan_id}
                            onChange={e => setOverrideForm(prev => ({...prev, data_plan_id: e.target.value}))}
                            required
                          >
                            <option value="">Select a plan</option>
                            {dataPlans.map(plan => (
                              <option key={plan.id} value={plan.id}>
                                {plan.network} - {plan.plan_name} ({plan.data_size})
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="w-32">
                          <label className="text-[10px] font-medium text-muted-foreground block mb-1">Custom Price (₦)</label>
                          <input 
                            type="number" 
                            step="0.01"
                            className="w-full text-sm rounded-md border border-input bg-background px-3 h-8 text-foreground"
                            value={overrideForm.custom_price}
                            onChange={e => setOverrideForm(prev => ({...prev, custom_price: e.target.value}))}
                            placeholder="e.g. 145"
                            required
                          />
                        </div>
                        <Button type="submit" size="sm" className="h-8" disabled={overrideBusy || !overrideForm.data_plan_id || !overrideForm.custom_price}>
                          {overrideBusy ? 'Saving...' : 'Save'}
                        </Button>
                      </form>

                      {pricingOverrides.length > 0 ? (
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm text-left border-collapse">
                            <thead>
                              <tr className="border-b">
                                <th className="py-2 px-2 font-medium text-muted-foreground">Plan ID</th>
                                <th className="py-2 px-2 font-medium text-muted-foreground">Plan</th>
                                <th className="py-2 px-2 font-medium text-muted-foreground">Custom Price</th>
                                <th className="py-2 px-2 font-medium text-muted-foreground text-right">Action</th>
                              </tr>
                            </thead>
                            <tbody>
                              {pricingOverrides.map(override => {
                                const p = dataPlans.find(d => d.id === override.data_plan_id);
                                return (
                                  <tr key={override.id} className="border-b last:border-0 hover:bg-muted/50 transition-colors">
                                    <td className="py-2 px-2 text-muted-foreground">#{override.data_plan_id}</td>
                                    <td className="py-2 px-2 font-medium">{p ? `${p.network} - ${p.plan_name}` : 'Unknown Plan'}</td>
                                    <td className="py-2 px-2 text-emerald-600 font-semibold">₦{formatMoney(override.custom_price)}</td>
                                    <td className="py-2 px-2 text-right">
                                      <button 
                                        type="button" 
                                        onClick={() => handleDeleteOverride(override.id)} 
                                        className="text-red-500 hover:text-red-700 p-1"
                                        title="Delete override"
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <div className="text-xs text-muted-foreground py-2">No custom pricing overrides set for this user.</div>
                      )}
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

      {/* Edit Referral Code Modal */}
      {editingReferralUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-2xl bg-card border border-border shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-border/60 bg-secondary/30 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20">
                  <Tag className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-foreground">Edit Referral Code</h3>
                  <p className="text-xs text-muted-foreground">{editingReferralUser.full_name || editingReferralUser.email}</p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-lg"
                onClick={() => {
                  setEditingReferralUser(null);
                  setReferralError('');
                  setReferralSuccessMsg('');
                }}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <form onSubmit={handleSaveReferralCode} className="p-5 space-y-4">
              <div className="space-y-1.5 rounded-xl border border-border/50 bg-secondary/20 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground font-medium">User Email</span>
                  <span className="font-semibold text-foreground truncate max-w-[200px]">{editingReferralUser.email}</span>
                </div>
                <div className="flex items-center justify-between text-xs pt-1 border-t border-border/40">
                  <span className="text-muted-foreground font-medium">Current Code</span>
                  <span className="font-mono font-bold text-muted-foreground bg-secondary/60 px-2 py-0.5 rounded">
                    {editingReferralUser.referral_code || selectedDetails?.user?.referral_code || 'None'}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-foreground block">
                  New Referral Code
                </label>
                <div className="relative">
                  <Input
                    type="text"
                    maxLength={16}
                    value={referralCodeInput}
                    onChange={(e) => {
                      setReferralCodeInput(e.target.value.toUpperCase().replace(/\s+/g, ''));
                      setReferralError('');
                    }}
                    placeholder="e.g. MELE01"
                    className="h-11 font-mono font-bold text-base uppercase rounded-xl tracking-wider pl-3 pr-16 bg-background border-border"
                    autoFocus
                    disabled={savingReferral}
                  />
                  <span className="absolute right-3 top-3 text-xs font-mono text-muted-foreground">
                    {referralCodeInput.length}/16
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Referral code must be 3–16 characters (letters and numbers only). It will automatically be formatted in uppercase.
                </p>
              </div>

              {referralError && (
                <div className="rounded-xl bg-destructive/10 border border-destructive/20 p-3 text-xs font-semibold text-destructive">
                  {referralError}
                </div>
              )}

              {referralSuccessMsg && (
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-3 text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
                  <Check className="h-4 w-4" />
                  {referralSuccessMsg}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setEditingReferralUser(null);
                    setReferralError('');
                    setReferralSuccessMsg('');
                  }}
                  disabled={savingReferral}
                  className="rounded-xl h-10 px-4 text-xs font-bold"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={savingReferral || !referralCodeInput.trim()}
                  className="rounded-xl h-10 px-5 text-xs font-bold shadow-sm"
                >
                  {savingReferral ? 'Updating...' : 'Save Referral Code'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={`${
          confirmAction?.type === 'suspend' ? 'Suspend' : 
          confirmAction?.type === 'delete' ? 'Permanently Delete' : 
          confirmAction?.type === 'upgrade_developer' ? 'Upgrade to Developer' :
          confirmAction?.type === 'approve_developer' ? 'Approve Developer API' :
          confirmAction?.type === 'suspend_developer' ? 'Suspend Developer API' :
          confirmAction?.type?.startsWith('set_') ? 'Change User Role' :
          'Activate'
        } user account`}
        description={
          confirmAction?.type === 'delete'
            ? `Are you absolutely sure you want to delete ${confirmAction?.user?.email}? This will suffix their credentials and they will no longer be able to log in. This action is irreversible.`
            : confirmAction?.type === 'upgrade_developer'
            ? `You are about to upgrade ${confirmAction?.user?.email} to a Developer account with API credentials generated.`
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
            : confirmAction?.type === 'upgrade_developer'
            ? 'Upgrade to Developer'
            : confirmAction?.type === 'approve_developer'
            ? 'Approve API'
            : confirmAction?.type === 'suspend_developer'
            ? 'Suspend API'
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

import { Suspense } from 'react';
export default function AdminUsersPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-muted-foreground">Loading Users...</div>}>
      <AdminUsersPageContent />
    </Suspense>
  );
}
