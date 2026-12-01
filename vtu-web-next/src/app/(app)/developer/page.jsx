'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Check, CheckCircle2, Copy, RefreshCw, Trash2, Code2, ExternalLink } from 'lucide-react';
import { getActiveBrand } from '@/lib/brand';

export default function DeveloperPage() {
  const brand = getActiveBrand();
  const [developerState, setDeveloperState] = useState({
    is_developer: false,
    developer_status: 'none',
    api_public_key: null,
    has_keys: false
  });
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [copiedField, setCopiedField] = useState('');
  const [webhookMessage, setWebhookMessage] = useState('');


  const load = useCallback(async () => {
    setLoading(true);
    try {
      const devRes = await apiFetch('/developer/status');
      setDeveloperState(devRes);
      
      // If approved, fetch webhook config too
      if (devRes.developer_status === 'approved') {
        const webhookRes = await apiFetch('/developer/webhook/config');
        setWebhookUrl(webhookRes.webhook_url || '');
        setWebhookSecret(webhookRes.webhook_secret || '');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const applyForDeveloper = async () => {
    setActionLoading(true);
    try {
      const data = await apiFetch('/developer/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ additional_info: '' })
      });
      setDeveloperState(data);
      if (data.developer_status === 'approved') {
        try {
          const webhookRes = await apiFetch('/developer/webhook/config');
          setWebhookUrl(webhookRes.webhook_url || '');
          setWebhookSecret(webhookRes.webhook_secret || '');
        } catch {}
      }
    } finally {
      setActionLoading(false);
    }
  };

  const generateKeys = async () => {
    setActionLoading(true);
    try {
      const data = await apiFetch('/developer/keys/generate', { method: 'POST' });
      setDeveloperState(prev => ({
        ...prev,
        api_public_key: data.api_public_key,
        api_secret_key: data.api_secret_key, // Capture the one-time secret key
        test_api_public_key: data.test_api_public_key,
        test_api_secret_key: data.test_api_secret_key,
        has_keys: true
      }));
    } finally {
      setActionLoading(false);
    }
  };

  const revokeKeys = async () => {
    if (!window.confirm("Are you sure you want to revoke your API keys? This will immediately break any active integrations!")) return;
    setActionLoading(true);
    try {
      const data = await apiFetch('/developer/keys/revoke', { method: 'POST' });
      setDeveloperState(data);
    } finally {
      setActionLoading(false);
    }
  };

  const saveWebhook = async () => {
    setActionLoading(true);
    setWebhookMessage('');
    try {
      const data = await apiFetch('/developer/webhook/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ webhook_url: webhookUrl })
      });
      setWebhookUrl(data.webhook_url || '');
      setWebhookSecret(data.webhook_secret || '');
      setWebhookMessage('Webhook URL saved successfully.');
    } catch (e) {
      setWebhookMessage(e?.message || 'Failed to save webhook configuration.');
    } finally {
      setActionLoading(false);
    }
  };

  const copyToClipboard = (text, field = '') => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    if (field) {
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(''), 1800);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-muted-foreground animate-pulse">Loading developer portal...</div>;
  }



  return (
    <div className="-mx-4 -my-5 min-h-[calc(100vh-40px)] bg-background px-4 py-5 text-foreground md:-mx-6 md:-my-5 md:px-6 lg:-mx-8 lg:px-8 xl:-mx-10 xl:px-10">
      <div className="space-y-5 pb-28 md:pb-8">
        {/* 1. Brand Header Banner */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-primary to-accent p-5 text-primary-foreground shadow-lg shadow-primary/20 sm:p-6">
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20">
                <Code2 className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold tracking-tight sm:text-xl">Developer API</h1>
                <p className="text-xs text-primary-foreground/85">Manage live &amp; sandbox API keys and webhooks</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/developer/docs"
                className="inline-flex items-center gap-1.5 rounded-2xl bg-white px-3.5 py-2 text-xs font-bold text-slate-950 shadow-sm transition hover:bg-white/90"
              >
                <ExternalLink className="h-3.5 w-3.5 text-primary" />
                API Docs
              </Link>
              <button
                type="button"
                onClick={() => load()}
                aria-label="Refresh developer status"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 transition hover:bg-white/25"
              >
                <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
              </button>
            </div>
          </div>

          <div className="relative z-10 mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-black/15 p-2 backdrop-blur-sm">
            {[
              { label: 'Access Status', value: String(developerState.developer_status || 'none').toUpperCase() },
              { label: 'API Keys', value: developerState.has_keys ? 'Generated' : 'Not Generated' },
              { label: 'Webhook', value: webhookUrl ? 'Configured' : 'Not Set' },
            ].map((item) => (
              <div key={item.label} className="rounded-xl bg-white/10 px-3 py-2 text-center">
                <div className="text-[10px] font-bold uppercase tracking-wider text-primary-foreground/75">{item.label}</div>
                <div className="mt-0.5 truncate text-sm font-extrabold sm:text-base">{item.value}</div>
              </div>
            ))}
          </div>
        </section>

      {developerState.developer_status === 'none' && (
        <Card className="border-dashed border-2 bg-muted/30">
          <CardContent className="flex flex-col items-center py-10 space-y-4">
            <Code2 className="w-12 h-12 text-muted-foreground/50" />
            <div className="text-center">
              <h3 className="text-lg font-medium mb-1">Build with {brand.name} API</h3>
              <p className="text-sm text-muted-foreground max-w-md mx-auto mb-4">
                Automate your data and airtime purchases by integrating directly with our powerful JSON API.
              </p>
              <Button onClick={applyForDeveloper} disabled={actionLoading} size="lg">
                {actionLoading ? 'Submitting Application...' : 'Apply for Developer Access'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {developerState.developer_status === 'applied' && (
        <div className="rounded-2xl bg-blue-500/10 border border-blue-500/20 p-5 text-sm text-blue-400 flex gap-3 items-start">
          <CheckCircle2 className="w-5 h-5 mt-0.5" />
          <div>
            <p className="font-medium text-blue-300">Application Received</p>
            <p className="mt-1 opacity-90">Your application is currently under review by our admin team. We will verify and update your status shortly.</p>
          </div>
        </div>
      )}

      {developerState.developer_status === 'approved' && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Live API Keys</CardTitle>
              <CardDescription>Use these keys to authenticate API requests for real transactions on your production environment.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {!developerState.has_keys ? (
                <div className="text-center py-6 border rounded-xl bg-secondary/50">
                  <p className="text-sm text-muted-foreground mb-4">
                    Your application has been approved! Generate your credentials to begin integrations.
                  </p>
                  <Button onClick={generateKeys} disabled={actionLoading}>
                    <RefreshCw className="w-4 h-4 mr-2" />
                    {actionLoading ? 'Generating...' : 'Generate API Keys'}
                  </Button>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium leading-none text-muted-foreground">LIVE API Public Key</label>
                      <div className="flex gap-2">
                        <Input readOnly value={developerState.api_public_key || ''} className="font-mono text-sm bg-secondary" />
                        <Button variant="secondary" size="icon" onClick={() => copyToClipboard(developerState.api_public_key, 'live_pub')}>
                          {copiedField === 'live_pub' ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                        </Button>
                      </div>
                    </div>

                    {developerState.api_secret_key ? (
                      <div className="space-y-2 p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-lg">
                        <label className="text-sm font-medium leading-none text-emerald-600 dark:text-emerald-400">LIVE API Secret Key (Copy this now!)</label>
                        <p className="text-xs text-emerald-600/80 dark:text-emerald-400/80 pb-1">
                          Use this key in your <code className="font-mono">Authorization: Token ...</code> header. For security, it is only shown once — save it in your server config now.
                        </p>
                        <div className="flex gap-2">
                          <Input readOnly value={developerState.api_secret_key} className="font-mono text-sm bg-background border-emerald-500/30 text-emerald-600 dark:text-emerald-400" />
                          <Button variant="outline" className="border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10" size="icon" onClick={() => copyToClipboard(developerState.api_secret_key, 'live_sec')}>
                            {copiedField === 'live_sec' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2 p-4 bg-amber-500/10 border border-amber-500/25 rounded-lg">
                        <label className="text-sm font-medium leading-none text-amber-600 dark:text-amber-400">LIVE API Secret Key</label>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <Input readOnly value="mele_live_************************" className="font-mono text-sm bg-background text-muted-foreground" />
                          <Button variant="default" onClick={generateKeys} disabled={actionLoading} className="shrink-0">
                            <RefreshCw className="w-4 h-4 mr-2" />
                            {actionLoading ? 'Generating...' : 'Generate New Live Key'}
                          </Button>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          For security, secret keys are hidden after initial setup. Haven&apos;t copied your <code className="font-mono">mele_live_...</code> secret key yet? Click <strong>Generate New Live Key</strong> to display a fresh one right here.
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-3 pt-2">
                    <Button variant="secondary" onClick={generateKeys} disabled={actionLoading}>
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Regenerate Keys
                    </Button>
                    <Button variant="destructive" onClick={revokeKeys} disabled={actionLoading}>
                      <Trash2 className="w-4 h-4 mr-2" />
                      Revoke Access
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {developerState.has_keys && (() => {
            const testPublicKey = developerState.test_api_public_key || (developerState.api_public_key ? developerState.api_public_key.replace(/^mele_pub_/, 'mele_test_pub_') : '');
            const newlyGeneratedTestSecret = developerState.test_api_secret_key || (developerState.api_secret_key ? developerState.api_secret_key.replace(/^mele_live_/, 'mele_test_') : null);

            return (
              <Card>
                <CardHeader>
                  <CardTitle>Test (Sandbox) Keys</CardTitle>
                  <CardDescription>Use these keys to simulate transactions without being charged. Perfect for testing your integration.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="space-y-2">
                    <label className="text-sm font-medium leading-none text-muted-foreground">Test Public Key</label>
                    <div className="flex gap-2">
                      <Input readOnly value={testPublicKey} className="font-mono text-sm bg-secondary" />
                      <Button variant="secondary" size="icon" onClick={() => copyToClipboard(testPublicKey)}>
                        <Copy className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  {newlyGeneratedTestSecret ? (
                    <div className="space-y-2 p-4 bg-sky-500/10 border border-sky-500/20 rounded-lg">
                      <label className="text-sm font-medium leading-none text-sky-600 dark:text-sky-400">TEST API Secret Key (Copy this now!)</label>
                      <p className="text-xs text-sky-600/80 dark:text-sky-400/80 pb-1">
                        Use this in sandbox mode to simulate requests without real wallet debits.
                      </p>
                      <div className="flex gap-2">
                        <Input readOnly value={newlyGeneratedTestSecret} className="font-mono text-sm bg-background border-sky-500/30 text-sky-600 dark:text-sky-400" />
                        <Button variant="outline" className="border-sky-500/30 text-sky-600 dark:text-sky-400 hover:bg-sky-500/10" size="icon" onClick={() => copyToClipboard(newlyGeneratedTestSecret)}>
                          <Copy className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <label className="text-sm font-medium leading-none text-muted-foreground">Test Secret Key</label>
                      <div className="flex gap-2">
                        <Input readOnly value="mele_test_************************" className="font-mono text-sm bg-secondary text-muted-foreground" />
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Secret keys are hidden for security. Click "Regenerate Keys" above if you need a fresh key pair.
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })()}
          <Card>
            <CardHeader>
              <CardTitle>Webhook Configuration</CardTitle>
              <CardDescription>We will send HTTP POST requests to this URL when transactions succeed or fail.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <label className="text-sm font-medium leading-none text-foreground">Webhook URL</label>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <Input 
                    value={webhookUrl} 
                    onChange={(e) => setWebhookUrl(e.target.value)} 
                    placeholder="https://your-domain.com/webhook/mele" 
                    className="h-11 rounded-2xl font-mono text-sm"
                  />
                  <Button onClick={saveWebhook} disabled={actionLoading} className="h-11 rounded-2xl px-5 sm:shrink-0">Save</Button>
                </div>
                {webhookMessage ? (
                  <p className="text-xs font-semibold text-primary">{webhookMessage}</p>
                ) : null}
              </div>

              {webhookSecret && (
                <div className="space-y-2 pt-2">
                  <label className="text-sm font-medium leading-none text-muted-foreground">Webhook Secret Hash</label>
                  <div className="flex gap-2">
                    <Input readOnly value={webhookSecret} className="font-mono text-sm bg-secondary text-muted-foreground" />
                    <Button variant="secondary" size="icon" onClick={() => copyToClipboard(webhookSecret)}>
                      <Copy className="w-4 h-4" />
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Use this secret to verify the `x-mele-signature` header in incoming webhooks.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
      </div>
    </div>
  );
}
