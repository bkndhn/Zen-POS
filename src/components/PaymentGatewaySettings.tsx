import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useQueryClient } from '@tanstack/react-query';
import { COLLECT_CHANNEL_OPTIONS, normalizeCollectChannels, type CollectChannels } from '@/utils/gatewayChannels';
import { CreditCard, Save, Loader2, Copy } from 'lucide-react';

type Provider = 'razorpay' | 'phonepe';

interface Creds {
  id?: string;
  provider: Provider;
  mode: 'test' | 'live';
  key_id: string;
  key_secret: string;
  webhook_secret: string;
  merchant_id: string;
  salt_key: string;
  salt_index: string;
  is_active: boolean;
  collect_channels: CollectChannels;
}

const empty = (provider: Provider): Creds => ({
  provider,
  mode: 'test',
  key_id: '',
  key_secret: '',
  webhook_secret: '',
  merchant_id: '',
  salt_key: '',
  salt_index: '1',
  is_active: true,
  collect_channels: 'online',
});

export const PaymentGatewaySettings: React.FC = () => {
  const { profile, adminProfileId } = useAuth() as any;
  // Must be the shop's profile id — matches the tenant rule on saved credentials.
  const adminId: string | undefined =
    profile?.role === 'super_admin' ? undefined : (profile?.role === 'admin' ? profile?.id : adminProfileId) || undefined;

  const [provider, setProvider] = useState<Provider>('razorpay');
  const [form, setForm] = useState<Creds>(empty('razorpay'));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const queryClient = useQueryClient();

  const webhookUrl = `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/payments-webhook?provider=${provider}&admin_id=${adminId ?? ''}`;

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!adminId) return setLoading(false);
      setLoading(true);
      const { data: rows } = await (supabase as any)
        .from('payment_gateway_credentials')
        .select('*')
        .eq('admin_id', adminId)
        .eq('provider', provider)
        .is('branch_id', null)
        .order('updated_at', { ascending: false });
      if (cancelled) return;
      const data = (rows || [])[0];
      setForm(data ? {
        id: data.id,
        provider: data.provider || provider,
        mode: data.mode || 'test',
        key_id: data.key_id || '',
        key_secret: data.key_secret || '',
        webhook_secret: data.webhook_secret || '',
        merchant_id: data.merchant_id || '',
        salt_key: data.salt_key || '',
        salt_index: data.salt_index || '1',
        is_active: data.is_active ?? true,
        collect_channels: data.is_active === false ? 'off' : normalizeCollectChannels(data.collect_channels),
      } : empty(provider));
      setLoading(false);
    };
    load();
    return () => { cancelled = true; };
  }, [adminId, provider]);

  const set = (k: keyof Creds, v: any) => setForm((f) => ({ ...f, [k]: v }));

  // Keys must be plain text (copied, not the masked dots shown by the gateway)
  const badChars = (v?: string | null) => (v ? /[^\x21-\x7E]/.test(v.trim()) : false);

  const handleSave = async () => {
    if (!adminId) return;

    const keyId = (form.key_id || '').trim();
    const keySecret = (form.key_secret || '').trim();
    const merchantId = (form.merchant_id || '').trim();
    const saltKey = (form.salt_key || '').trim();
    const webhookSecret = (form.webhook_secret || '').trim();
    const saltIndex = (form.salt_index || '1').trim();

    if (provider === 'razorpay' && (!keyId || !keySecret)) {
      return toast({ title: 'Key ID and Key Secret are required', variant: 'destructive' });
    }
    if (provider === 'phonepe' && (!merchantId || !saltKey)) {
      return toast({ title: 'Merchant ID and Salt Key are required', variant: 'destructive' });
    }
    for (const [label, v] of [['Key ID', keyId], ['Key Secret', keySecret], ['Webhook Secret', webhookSecret], ['Salt Key', saltKey]] as const) {
      if (v && badChars(v)) {
        return toast({
          title: `${label} looks wrong`,
          description: 'It contains dots or spaces. Copy the real text from Razorpay (use Regenerate to see it), not the hidden ••• dots.',
          variant: 'destructive',
        });
      }
    }

    setSaving(true);

    try {
      const payload = {
        admin_id: adminId,
        branch_id: null,
        provider,
        mode: form.mode,
        key_id: keyId || null,
        key_secret: keySecret || null,
        webhook_secret: webhookSecret || null,
        merchant_id: merchantId || null,
        salt_key: saltKey || null,
        salt_index: saltIndex || '1',
        is_active: form.collect_channels !== 'off',
        collect_channels: form.collect_channels,
        is_default: true,
      };

      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Request timed out after 8 seconds. Please check your network connection.')), 8000)
      );

      const saveOperation = async (): Promise<string | undefined> => {
        // Check if an existing row exists for (admin_id, provider, branch_id is null)
        let existingId = form.id;
        if (!existingId) {
          const { data: existing, error: checkError } = await (supabase as any)
            .from('payment_gateway_credentials')
            .select('id')
            .eq('admin_id', adminId)
            .eq('provider', provider)
            .is('branch_id', null)
            .maybeSingle();

          if (checkError) throw checkError;
          if (existing?.id) {
            existingId = existing.id;
          }
        }

        let res;
        if (existingId) {
          res = await (supabase as any)
            .from('payment_gateway_credentials')
            .update(payload)
            .eq('id', existingId)
            .select('id')
            .maybeSingle();
        } else {
          res = await (supabase as any)
            .from('payment_gateway_credentials')
            .insert(payload)
            .select('id')
            .maybeSingle();
        }

        if (res.error) throw res.error;
        return res.data?.id || existingId;
      };

      const savedId = await Promise.race([saveOperation(), timeoutPromise]);
      if (savedId) {
        setForm((f) => ({ ...f, id: savedId, is_active: f.collect_channels !== 'off' }));
      }
      queryClient.invalidateQueries({ queryKey: ['gateway-channels'] });
      toast({ title: 'Payment gateway saved' });
    } catch (err: any) {
      console.error('[PaymentGatewaySettings] handleSave error:', err);
      toast({
        title: 'Save failed',
        description: err?.message || 'Failed to save payment gateway settings',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  if (!adminId) {
    return (
      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CreditCard className="h-5 w-5 text-primary" />
            Payment Gateway
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            You are signed in as a platform owner. Configure the platform gateway used to collect subscriptions from
            clients in <span className="font-medium text-foreground">Super Admin Portal → Payments</span>. This card is
            for a client's own gateway, used to collect money from their customers.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <CreditCard className="h-5 w-5 text-primary" />
          Payment Gateway (Auto-collect)
          {form.id && form.is_active && <Badge variant="secondary">Active</Badge>}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Provider</Label>
            <Select value={provider} onValueChange={(v) => setProvider(v as Provider)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="razorpay">Razorpay / UPI</SelectItem>
                <SelectItem value="phonepe">PhonePe</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Mode</Label>
            <Select value={form.mode} onValueChange={(v) => set('mode', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="test">Test</SelectItem>
                <SelectItem value="live">Live</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {loading ? (
          <div className="h-24 rounded-xl bg-muted animate-pulse" />
        ) : provider === 'razorpay' ? (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Key ID</Label>
              <Input value={form.key_id} onChange={(e) => set('key_id', e.target.value)} placeholder="rzp_live_xxxxxxxx" />
            </div>
            <div className="space-y-1.5">
              <Label>Key Secret</Label>
              <Input type="password" value={form.key_secret} onChange={(e) => set('key_secret', e.target.value)} placeholder="••••••••" />
              <p className="text-[10px] text-muted-foreground">This secret is stored securely and only accessible by admins.</p>
            </div>
            <div className="space-y-1.5">
              <Label>Webhook Secret</Label>
              <Input type="password" value={form.webhook_secret} onChange={(e) => set('webhook_secret', e.target.value)} placeholder="••••••••" />
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Merchant ID</Label>
              <Input value={form.merchant_id} onChange={(e) => set('merchant_id', e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Salt Key</Label>
              <Input type="password" value={form.salt_key} onChange={(e) => set('salt_key', e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Salt Index</Label>
              <Input value={form.salt_index} onChange={(e) => set('salt_index', e.target.value)} />
            </div>
          </div>
        )}

        <div className="space-y-1.5 rounded-xl border p-3">
          <Label>Use auto-collection for</Label>
          <Select value={form.collect_channels} onValueChange={(v) => set('collect_channels', v as CollectChannels)}>
            <SelectTrigger aria-label="Use auto-collection for"><SelectValue /></SelectTrigger>
            <SelectContent>
              {COLLECT_CHANNEL_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            {COLLECT_CHANNEL_OPTIONS.find((o) => o.value === form.collect_channels)?.hint}
          </p>
        </div>

        <div className="rounded-xl bg-muted/50 p-3 space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">Webhook URL (paste in provider dashboard)</p>
          <div className="flex items-center gap-2">
            <code className="text-[11px] break-all flex-1">{webhookUrl}</code>
            <Button
              variant="ghost"
              size="icon"
              className="shrink-0"
              onClick={() => { navigator.clipboard.writeText(webhookUrl); toast({ title: 'Webhook URL copied' }); }}
            >
              <Copy className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <Button onClick={handleSave} disabled={saving} className="w-full gap-2 h-11">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Gateway Settings
        </Button>
      </CardContent>
    </Card>
  );
};
