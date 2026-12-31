'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, X, Search, Plus } from 'lucide-react';
import { 
  adminGetBroadcasts, 
  adminGetReports, 
  adminUpdateReport, 
  adminCreateBroadcast, 
  adminUpdateBroadcast,
  adminSendPushOnly,
  adminGetPushHistory,
  adminDeletePushHistory,
  adminUploadBroadcastImage
} from '@/lib/api';
import { getActiveBrand } from '@/lib/brand';
import { formatDateTime } from '@/lib/format';
import { startCase } from '@/lib/admin-utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { PremiumDataTable } from '@/components/admin/premium-data-table';
import { StatusBadge } from '@/components/admin/status-badge';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { motion, AnimatePresence } from 'framer-motion';

const STATUS_OPTIONS = ['', 'open', 'resolved', 'rejected'];

export default function AdminSupportPage() {
  const [reports, setReports] = useState([]);
  const [totalReports, setTotalReports] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 50;

  const [broadcasts, setBroadcasts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [status, setStatus] = useState('');

  // Create Announcement Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [newLevel, setNewLevel] = useState('info');
  const [newIsActive, setNewIsActive] = useState(true);
  const [newStartsAt, setNewStartsAt] = useState('');
  const [newEndsAt, setNewEndsAt] = useState('');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [isUploadingBroadcastImage, setIsUploadingBroadcastImage] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Send Push Notification Modal State
  const [showPushModal, setShowPushModal] = useState(false);
  const [pushTitle, setPushTitle] = useState('');
  const [pushMessage, setPushMessage] = useState('');
  const [pushImageUrl, setPushImageUrl] = useState('');
  const [pushTargetBrand, setPushTargetBrand] = useState('');
  const [isSendingPush, setIsSendingPush] = useState(false);
  const [isUploadingPushImage, setIsUploadingPushImage] = useState(false);
  const [pushHistory, setPushHistory] = useState([]);
  const [loadingPushHistory, setLoadingPushHistory] = useState(false);
  const fileInputRef = useRef(null);

  const loadPushHistory = useCallback(async () => {
    setLoadingPushHistory(true);
    let localItems = [];
    try {
      const raw = typeof window !== 'undefined' ? window.localStorage.getItem('mele_push_history_v1') : null;
      if (raw) localItems = JSON.parse(raw) || [];
    } catch {
      localItems = [];
    }
    try {
      const remote = await adminGetPushHistory(20);
      if (Array.isArray(remote) && remote.length > 0) {
        setPushHistory(remote);
        try {
          window.localStorage.setItem('mele_push_history_v1', JSON.stringify(remote));
        } catch {}
      } else {
        setPushHistory(localItems);
      }
    } catch {
      setPushHistory(localItems);
    } finally {
      setLoadingPushHistory(false);
    }
  }, []);

  useEffect(() => {
    if (showPushModal) {
      loadPushHistory();
    }
  }, [showPushModal, loadPushHistory]);

  const activeRequestRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
      setPage(1);
    }, 500);
    return () => clearTimeout(timer);
  }, [query]);

  const load = useCallback(async () => {
    const requestId = Date.now();
    activeRequestRef.current = requestId;
    setLoading(true);
    try {
      const [reportsRes, broadcastsRes] = await Promise.allSettled([
        adminGetReports({ q: debouncedQuery || undefined, status: status || undefined, page, page_size: pageSize }),
        adminGetBroadcasts(),
      ]);

      if (activeRequestRef.current !== requestId) return;

      if (reportsRes.status === 'fulfilled') {
        const data = reportsRes.value;
        setReports(Array.isArray(data?.items) ? data.items : []);
        setTotalReports(Number(data?.total || 0));
      }
      if (broadcastsRes.status === 'fulfilled') {
        setBroadcasts(Array.isArray(broadcastsRes.value) ? broadcastsRes.value : []);
      }
    } finally {
      if (activeRequestRef.current === requestId) {
        setLoading(false);
      }
    }
  }, [debouncedQuery, status, page]);

  useEffect(() => {
    load().catch(() => setLoading(false));
  }, [load]);

  const markStatus = useCallback(async (report, nextStatus) => {
    setBusyId(report.id);
    try {
      await adminUpdateReport(report.id, { status: nextStatus });
      await load();
    } finally {
      setBusyId(null);
    }
  }, [load]);

  const handleCreateBroadcast = async (e) => {
    e.preventDefault();
    if (!newTitle.trim() || !newMessage.trim()) {
      alert('Title and Message are required.');
      return;
    }
    setIsSaving(true);
    try {
      const activeBrand = getActiveBrand();
      const payload = {
        title: newTitle.trim(),
        message: newMessage.trim(),
        level: newLevel,
        is_active: newIsActive,
        image_url: newImageUrl || null,
        brand: activeBrand?.key || 'all',
      };
      if (newStartsAt) {
        payload.starts_at = new Date(newStartsAt).toISOString();
      }
      if (newEndsAt) {
        payload.ends_at = new Date(newEndsAt).toISOString();
      }
      await adminCreateBroadcast(payload);
      
      // Reset form
      setNewTitle('');
      setNewMessage('');
      setNewLevel('info');
      setNewIsActive(true);
      setNewStartsAt('');
      setNewEndsAt('');
      setNewImageUrl('');
      setShowCreateModal(false);
      await load();
    } catch (e) {
      alert('Failed to save announcement.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleBroadcastImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingBroadcastImage(true);
    try {
      const res = await adminUploadBroadcastImage(file);
      if (res?.image_url) {
        setNewImageUrl(res.image_url);
      } else {
        alert('Upload failed: No image URL returned');
      }
    } catch (err) {
      alert(err.message || 'Image upload failed');
    } finally {
      setIsUploadingBroadcastImage(false);
      e.target.value = '';
    }
  };

  const handleSendPush = async () => {
    if (!pushTitle.trim() || !pushMessage.trim()) return;
    setIsSendingPush(true);
    try {
      const activeBrand = getActiveBrand();
      const resolvedBrand = pushTargetBrand || activeBrand?.key || 'meledata';
      const payload = {
        title: pushTitle,
        message: pushMessage,
        image_url: pushImageUrl || null,
        target_brand: resolvedBrand,
      };
      const res = await adminSendPushOnly(payload);
      try {
        const savedItem = {
          id: res?.history_id || `local_${Date.now()}`,
          title: payload.title.trim(),
          message: payload.message.trim(),
          image_url: payload.image_url,
          target_brand: resolvedBrand,
          created_at: new Date().toISOString(),
        };
        setPushHistory((prev) => {
          const next = [savedItem, ...(prev || []).filter((x) => !(x.title === savedItem.title && x.message === savedItem.message))].slice(0, 20);
          try {
            window.localStorage.setItem('mele_push_history_v1', JSON.stringify(next));
          } catch {}
          return next;
        });
      } catch {}
      setShowPushModal(false);
      setPushTitle('');
      setPushMessage('');
      setPushImageUrl('');
      alert(res?.message || 'Push notification sent successfully!');
    } catch (e) {
      alert(e?.message || 'Failed to send push notification.');
    } finally {
      setIsSendingPush(false);
    }
  };

  const handlePushImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setIsUploadingPushImage(true);
    try {
      const res = await adminUploadBroadcastImage(file);
      if (res?.image_url) {
        setPushImageUrl(res.image_url);
      } else {
        alert('Upload failed: No image URL returned');
      }
    } catch (err) {
      alert(err.message || 'Image upload failed');
    } finally {
      setIsUploadingPushImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleToggleBroadcastStatus = async (item) => {
    setBusyId(item.id);
    try {
      await adminUpdateBroadcast(item.id, { is_active: !item.is_active });
      await load();
    } catch (err) {
      alert(err.message || 'Failed to update broadcast status');
    } finally {
      setBusyId(null);
    }
  };

  const columns = useMemo(() => [
    { key: 'user_email', label: 'User', sortable: false, render: (row) => <span className="font-medium">{row.user_email}</span> },
    { key: 'transaction_reference', label: 'Subject', sortable: false, render: (row) => <span className="font-mono text-muted-foreground text-xs">{row.transaction_reference || `Issue #${row.id}`}</span> },
    { key: 'reason', label: 'Message', sortable: false, render: (row) => <span className="line-clamp-2 text-sm">{row.reason || 'No message'}</span> },
    { key: 'status', label: 'Status', sortable: false, render: (row) => <StatusBadge status={row.status} /> },
    { key: 'created_at', label: 'Created', sortable: false, render: (row) => <span className="text-muted-foreground">{formatDateTime(row.created_at)}</span> },
    {
      key: 'actions',
      label: 'Action',
      sortable: false,
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          <Button variant="secondary" size="sm" className="h-8 rounded-xl" disabled={busyId === row.id} onClick={() => markStatus(row, 'open')}>Open</Button>
          <Button variant="secondary" size="sm" className="h-8 rounded-xl bg-green-500/10 text-green-600 hover:bg-green-500/20" disabled={busyId === row.id} onClick={() => markStatus(row, 'resolved')}>Resolve</Button>
          <Button variant="ghost" size="sm" className="h-8 rounded-xl text-destructive hover:bg-destructive/10" disabled={busyId === row.id} onClick={() => markStatus(row, 'rejected')}>Reject</Button>
        </div>
      ),
    },
  ], [busyId, markStatus]);

  const FilterControls = (
    <div className="flex items-center gap-3">
      <div className="relative w-64">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground pointer-events-none" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search support issues..."
          className="h-10 w-full rounded-xl border border-border bg-background pl-10 pr-4 text-sm outline-none transition-all focus:border-primary focus:ring-1 focus:ring-primary/40"
        />
      </div>
      <select
        value={status}
        onChange={(event) => {
          setStatus(event.target.value);
          setPage(1);
        }}
        className="h-10 rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/40"
      >
        {STATUS_OPTIONS.map((value) => (
          <option key={value || 'all'} value={value}>{value ? startCase(value) : 'All Statuses'}</option>
        ))}
      </select>
    </div>
  );

  return (
    <div className="space-y-6 pb-8 relative">
      <AdminPageHeader
        eyebrow="Help Desk"
        title="Support Inbox & Broadcasts"
        description="Manage user issues and platform-wide broadcast announcements."
        actions={(
          <Button variant="outline" className="rounded-xl border-border bg-card/50 backdrop-blur-xl hover:bg-secondary" onClick={load} disabled={loading}>
            <RefreshCw className={loading ? 'mr-2 h-4 w-4 animate-spin' : 'mr-2 h-4 w-4'} />
            Refresh Data
          </Button>
        )}
      />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <PremiumDataTable 
          data={reports} 
          columns={columns} 
          emptyMessage={loading ? 'Loading support cases...' : 'No support issues found.'}
          headerActions={FilterControls}
          hideSearch={true}
          serverPagination={true}
          totalItems={totalReports}
          currentPage={page}
          itemsPerPage={pageSize}
          onPageChange={setPage}
          isLoading={loading}
        />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.2 }}
      >
        <Card className="border-border/50 bg-card/50 backdrop-blur-xl shadow-sm rounded-3xl overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between border-b border-border/50 bg-secondary/20 pb-5 pt-6 px-6">
            <div>
              <CardTitle className="text-xl">Broadcast Announcements</CardTitle>
              <CardDescription className="mt-1 text-sm text-muted-foreground">Messages sent to all users across the platform.</CardDescription>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="rounded-xl" onClick={() => setShowPushModal(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Send Push Only
              </Button>
              <Button className="rounded-xl" onClick={() => setShowCreateModal(true)}>
                <Plus className="mr-2 h-4 w-4" />
                New Announcement
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            {broadcasts.length === 0 && !loading ? (
              <div className="text-sm text-muted-foreground py-8 text-center rounded-2xl border border-dashed border-border">No broadcast messages created yet.</div>
            ) : broadcasts.map((item) => (
              <div key={item.id} className="rounded-2xl border border-border/50 bg-background/50 p-5 space-y-3 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="text-base font-semibold text-foreground tracking-tight">{item.title || 'Broadcast'}</div>
                    <Badge variant="outline" className={`
                      rounded-full px-2.5 py-0.5 text-xs font-semibold
                      ${item.level === 'critical' ? 'border-red-500/30 bg-red-500/10 text-red-600' : 
                        item.level === 'warning' ? 'border-amber-500/30 bg-amber-500/10 text-amber-600' : 
                        item.level === 'success' ? 'border-green-500/30 bg-green-500/10 text-green-600' : 
                        'border-blue-500/30 bg-blue-500/10 text-blue-600'}
                    `}>
                      {item.level?.toUpperCase() || 'INFO'}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={item.is_active ? 'active' : 'inactive'} />
                    <Button 
                      variant={item.is_active ? 'secondary' : 'default'}
                      size="sm" 
                      className="rounded-xl h-8"
                      disabled={busyId === item.id}
                      onClick={() => handleToggleBroadcastStatus(item)}
                    >
                      {item.is_active ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                </div>
                <div className="text-sm text-muted-foreground leading-relaxed p-3 bg-secondary/30 rounded-xl border border-border/50 whitespace-pre-wrap">
                  {item.message || ''}
                </div>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted-foreground font-medium pt-1">
                  <div className="flex items-center gap-1.5"><span className="opacity-70">Created:</span> {formatDateTime(item.created_at)}</div>
                  {item.created_by_email && <div className="flex items-center gap-1.5"><span className="opacity-70">By:</span> {item.created_by_email}</div>}
                  {item.starts_at && <div className="flex items-center gap-1.5 text-primary"><span className="opacity-70 text-muted-foreground">Starts:</span> {formatDateTime(item.starts_at)}</div>}
                  {item.ends_at && <div className="flex items-center gap-1.5 text-orange-500"><span className="opacity-70 text-muted-foreground">Ends:</span> {formatDateTime(item.ends_at)}</div>}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </motion.div>

      {/* Create Announcement Modal */}
      <AnimatePresence>
        {showCreateModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4 overflow-y-auto"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="w-full max-w-lg"
            >
              <Card className="shadow-2xl rounded-3xl border-border/50">
                <CardHeader className="flex flex-row items-center justify-between border-b border-border/50 pb-5 pt-6 px-6 bg-secondary/10 rounded-t-3xl">
                  <div>
                    <CardTitle className="text-xl">New Broadcast</CardTitle>
                    <CardDescription className="mt-1">Send platform-wide alerts to users.</CardDescription>
                  </div>
                  <Button variant="ghost" size="icon" className="h-10 w-10 rounded-full bg-secondary/50 hover:bg-secondary" onClick={() => setShowCreateModal(false)} disabled={isSaving}>
                    <X className="h-4 w-4" />
                  </Button>
                </CardHeader>
                <form onSubmit={handleCreateBroadcast}>
                  <CardContent className="p-6 space-y-5">
                    <div className="space-y-2.5">
                      <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Title</label>
                      <Input
                        required
                        minLength={2}
                        maxLength={120}
                        placeholder="E.g., System Maintenance"
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        disabled={isSaving}
                        className="h-11 rounded-xl bg-secondary/30"
                      />
                    </div>

                    <div className="space-y-2.5">
                      <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Message</label>
                      <textarea
                        required
                        minLength={6}
                        maxLength={2000}
                        placeholder="Enter the broadcast message detail..."
                        className="w-full min-h-[120px] rounded-xl border border-input bg-secondary/30 px-4 py-3 text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/40 resize-y"
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                        disabled={isSaving}
                      />
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2">
                      <div className="space-y-2.5">
                        <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Severity Level</label>
                        <select
                          value={newLevel}
                          onChange={(e) => setNewLevel(e.target.value)}
                          className="w-full h-11 rounded-xl border border-input bg-secondary/30 px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/40"
                          disabled={isSaving}
                        >
                          <option value="info">Info (Blue)</option>
                          <option value="success">Success (Green)</option>
                          <option value="warning">Warning (Amber)</option>
                          <option value="critical">Critical (Red)</option>
                        </select>
                      </div>

                      <div className="space-y-2.5">
                        <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Initial Status</label>
                        <select
                          value={newIsActive ? 'active' : 'inactive'}
                          onChange={(e) => setNewIsActive(e.target.value === 'active')}
                          className="w-full h-11 rounded-xl border border-input bg-secondary/30 px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/40"
                          disabled={isSaving}
                        >
                          <option value="active">Active (Live)</option>
                          <option value="inactive">Inactive (Draft)</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2">
                      <div className="space-y-2.5">
                        <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Starts At (Optional)</label>
                        <Input
                          type="datetime-local"
                          value={newStartsAt}
                          onChange={(e) => setNewStartsAt(e.target.value)}
                          disabled={isSaving}
                          className="h-11 rounded-xl bg-secondary/30"
                        />
                      </div>

                      <div className="space-y-2.5">
                        <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Ends At (Optional)</label>
                        <Input
                          type="datetime-local"
                          value={newEndsAt}
                          onChange={(e) => setNewEndsAt(e.target.value)}
                          disabled={isSaving}
                          className="h-11 rounded-xl bg-secondary/30"
                        />
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Notification Image (Optional)</label>
                      <div className="flex items-center gap-3">
                        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-input bg-secondary/30 px-4 py-2.5 text-xs font-semibold hover:bg-secondary/50">
                          {isUploadingBroadcastImage ? 'Uploading...' : 'Upload Image'}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            disabled={isUploadingBroadcastImage || isSaving}
                            onChange={handleBroadcastImageUpload}
                          />
                        </label>
                        {newImageUrl && (
                          <button
                            type="button"
                            onClick={() => setNewImageUrl('')}
                            className="text-xs font-semibold text-red-500 hover:underline"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      {newImageUrl && (
                        <img
                          src={newImageUrl}
                          alt="Broadcast preview"
                          className="mt-2 h-28 w-full rounded-xl border border-border/60 object-cover"
                        />
                      )}
                    </div>
                  </CardContent>
                  <div className="flex justify-end gap-3 p-6 border-t border-border/50 bg-secondary/10 rounded-b-3xl">
                    <Button type="button" variant="ghost" className="rounded-xl h-11 px-6" onClick={() => setShowCreateModal(false)} disabled={isSaving}>
                      Cancel
                    </Button>
                    <Button type="submit" className="rounded-xl h-11 px-6" disabled={isSaving}>
                      {isSaving ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : null}
                      {isSaving ? 'Creating...' : 'Create Announcement'}
                    </Button>
                  </div>
                </form>
              </Card>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Send Push Notification Modal */}
      {showPushModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={() => !isSendingPush && setShowPushModal(false)} />
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto bg-card border border-border shadow-2xl rounded-3xl p-6"
          >
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-xl font-bold">Send Push Notification</h3>
                <p className="text-sm text-muted-foreground mt-1">Send a notification to all devices (not saved in app header).</p>
              </div>
              <button 
                onClick={() => setShowPushModal(false)}
                className="p-2 hover:bg-secondary rounded-full transition-colors"
                disabled={isSendingPush}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Recent Sent Pushes */}
              {(loadingPushHistory || pushHistory.length > 0) && (
                <div className="rounded-2xl border border-border bg-secondary/25 p-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Recent Sent Pushes (Click to Edit &amp; Re-push)
                    </span>
                    {loadingPushHistory && <span className="text-[11px] text-muted-foreground">Loading...</span>}
                  </div>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                    {pushHistory.map((item) => (
                      <div
                        key={item.id}
                        className="group flex items-start justify-between gap-2 rounded-xl border border-border/70 bg-card/80 px-3 py-2 hover:border-primary/60 hover:bg-primary/5 transition-colors cursor-pointer"
                        onClick={() => {
                          setPushTitle(item.title || '');
                          setPushMessage(item.message || '');
                          setPushImageUrl(item.image_url || '');
                          setPushTargetBrand(item.target_brand || getActiveBrand()?.key || 'meledata');
                        }}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold truncate">{item.title}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-secondary text-muted-foreground uppercase shrink-0">
                              {item.target_brand === 'all' ? 'All' : item.target_brand || 'meledata'}
                            </span>
                            {item.image_url && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary shrink-0">
                                Image
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">{item.message}</p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="text-[11px] font-medium text-primary opacity-80 group-hover:opacity-100">
                            Use
                          </span>
                          <button
                            type="button"
                            title="Delete from recent"
                            onClick={async (e) => {
                              e.stopPropagation();
                              setPushHistory((prev) => {
                                const next = prev.filter((x) => x.id !== item.id);
                                try {
                                  window.localStorage.setItem('mele_push_history_v1', JSON.stringify(next));
                                } catch {}
                                return next;
                              });
                              if (typeof item.id === 'number') {
                                try {
                                  await adminDeletePushHistory(item.id);
                                } catch {}
                              }
                            }}
                            className="p-1 text-muted-foreground hover:text-destructive rounded-md"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="text-sm font-medium mb-1.5 block">Target Audience</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPushTargetBrand(getActiveBrand()?.key || 'meledata')}
                    className={`px-3 py-2.5 text-xs font-semibold rounded-xl border transition-all ${
                      (!pushTargetBrand || pushTargetBrand === getActiveBrand()?.key)
                        ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                        : 'bg-secondary/40 text-muted-foreground border-border hover:bg-secondary/70'
                    }`}
                  >
                    🎯 {getActiveBrand()?.name || 'Current Brand'} Only
                  </button>
                  <button
                    type="button"
                    onClick={() => setPushTargetBrand('all')}
                    className={`px-3 py-2.5 text-xs font-semibold rounded-xl border transition-all ${
                      pushTargetBrand === 'all'
                        ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                        : 'bg-secondary/40 text-muted-foreground border-border hover:bg-secondary/70'
                    }`}
                  >
                    🌐 All Platform Brands
                  </button>
                </div>
                <p className="text-[11px] text-muted-foreground mt-1">
                  {(!pushTargetBrand || pushTargetBrand === getActiveBrand()?.key)
                    ? `Strictly delivers to ${getActiveBrand()?.name || 'this brand'} devices.`
                    : 'Dispatches across all brand applications.'}
                </p>
              </div>

              <div>
                <label className="text-sm font-medium mb-1.5 block">Title</label>
                <Input
                  value={pushTitle}
                  onChange={(e) => setPushTitle(e.target.value)}
                  placeholder="e.g. GIVEAWAY!"
                  className="rounded-xl"
                  maxLength={120}
                />
              </div>

              <div>
                <label className="text-sm font-medium mb-1.5 block">Message</label>
                <textarea
                  value={pushMessage}
                  onChange={(e) => setPushMessage(e.target.value)}
                  placeholder="Notification body..."
                  className="w-full flex min-h-[100px] rounded-xl border border-input bg-transparent px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                  maxLength={2000}
                />
              </div>

              <div>
                <label className="text-sm font-medium mb-1.5 block">Image (Optional)</label>
                <div className="flex gap-2 items-center">
                  <Input
                    value={pushImageUrl}
                    onChange={(e) => setPushImageUrl(e.target.value)}
                    placeholder="https://..."
                    className="rounded-xl flex-1"
                    maxLength={500}
                    disabled={isUploadingPushImage}
                  />
                  <input 
                    type="file" 
                    accept="image/*" 
                    className="hidden" 
                    ref={fileInputRef}
                    onChange={handlePushImageUpload}
                  />
                  <Button 
                    type="button" 
                    variant="outline" 
                    className="rounded-xl whitespace-nowrap"
                    disabled={isUploadingPushImage}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {isUploadingPushImage ? 'Uploading...' : 'Upload'}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground mt-1">Upload an image or paste a link.</p>
              </div>
            </div>

            <div className="mt-8 flex justify-end gap-3">
              <Button 
                variant="outline" 
                onClick={() => setShowPushModal(false)}
                disabled={isSendingPush}
                className="rounded-xl"
              >
                Cancel
              </Button>
              <Button 
                onClick={handleSendPush}
                disabled={isSendingPush || !pushTitle.trim() || !pushMessage.trim()}
                className="rounded-xl px-8"
              >
                {isSendingPush ? 'Sending...' : 'Send Push'}
              </Button>
            </div>
          </motion.div>
        </div>
      )}

    </div>
  );
}
