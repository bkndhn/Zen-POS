import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3';
import { admin, getCreds, rzpFetch, phonepePay } from '../_shared/pg.ts';
import { tenantIdOf, ownedBranchId, type TenantProfile } from '../_shared/pricing.ts';
import { mayCreateOrderLink } from '../_shared/paymentAccess.ts';
import { settle } from '../_shared/settle.ts';
import { walkinCeiling, withinCeiling } from '../_shared/walkinCeiling.ts';

const APP_URL = Deno.env.get('APP_URL') || 'https://zen-pos1.lovable.app';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

const CreateSchema = z.object({
  action: z.literal('create'),
  amount: z.number().finite().min(1).max(1_000_000),
  label: z.string().trim().max(60).optional(),
  branch_id: z.string().uuid().nullish(),
  lines: z.array(z.object({
    id: z.string().uuid().nullable(),
    quantity: z.number().finite().positive().max(1_000_000),
    total: z.number().finite().min(0).max(1_000_000),
  })).max(300).optional(),
  charge_ids: z.array(z.string().uuid()).max(30).optional(),
});
const StatusSchema = z.object({
  action: z.literal('status'),
  transaction_id: z.string().uuid(),
});
const BodySchema = z.discriminatedUnion('action', [CreateSchema, StatusSchema]);

/**
 * Walk-in (counter and table) collection through the shop's own gateway.
 * Signed-in shop staff create a pay link for the bill total and check whether it was paid.
 * The shop is always taken from the signed-in user; this never creates or settles a bill.
 */
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) return json({ error: 'Unauthorized' }, 401);
    const anon = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: claims, error: claimErr } = await anon.auth.getClaims(authHeader.replace('Bearer ', ''));
    if (claimErr || !claims?.claims) return json({ error: 'Unauthorized' }, 401);

    const parsed = BodySchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
    const body = parsed.data;

    const sb = admin();
    const { data: profile } = await sb
      .from('profiles')
      .select('id, user_id, role, admin_id, status')
      .eq('user_id', claims.claims.sub as string)
      .maybeSingle();
    if (!profile || !mayCreateOrderLink(profile)) return json({ error: 'You are not allowed to collect payments' }, 403);
    const adminId = tenantIdOf(profile as TenantProfile);

    if (body.action === 'status') {
      const { data: txn } = await sb
        .from('payment_transactions')
        .select('id, status, amount, utr, method, provider, provider_link_id, branch_id')
        .eq('id', body.transaction_id)
        .eq('admin_id', adminId)
        .eq('scope', 'tenant')
        .eq('reference_type', 'walkin')
        .maybeSingle();
      if (!txn) return json({ error: 'Payment not found' }, 404);

      let status: string = txn.status;
      // Ask the provider directly, so confirmation still works if the shop's webhook is not set up.
      if (status === 'pending' && txn.provider === 'razorpay' && txn.provider_link_id) {
        const creds = await getCreds(adminId, 'razorpay', txn.branch_id);
        const link = await rzpFetch(creds, `/payment_links/${txn.provider_link_id}`);
        if (link?.status === 'paid' && Math.round(Number(link.amount_paid)) === Math.round(Number(txn.amount) * 100)) {
          const payment = link?.payments?.find?.((p: { status?: string }) => p.status === 'captured') || null;
          await settle(txn.id, {
            status: 'paid',
            provider_payment_id: payment?.payment_id || null,
            method: payment?.method || null,
            paid_at: new Date().toISOString(),
            raw_payload: link,
          }, { scope: 'tenant', adminId });
          status = 'paid';
        } else if (link?.status === 'expired' || link?.status === 'cancelled') {
          await sb.from('payment_transactions')
            .update({ status: link.status === 'expired' ? 'expired' : 'failed', reconciled_at: new Date().toISOString() })
            .eq('id', txn.id).eq('admin_id', adminId).eq('status', 'pending');
          status = link.status === 'expired' ? 'expired' : 'failed';
        }
      }
      return json({ success: true, status, amount: Number(txn.amount) });
    }

    const branchId = await ownedBranchId(adminId, body.branch_id);
    if (body.branch_id && !branchId) return json({ error: 'Branch not found' }, 403);
    const { data: canWrite, error: accessError } = await anon.rpc('has_branch_write_access', {
      target_admin_id: adminId, target_branch_id: branchId,
    });
    if (accessError || canWrite !== true) return json({ error: 'You cannot collect payments for this branch' }, 403);

    const amount = Math.round(body.amount * 100) / 100;
    const label = body.label || 'Bill payment';

    // Nobody, the owner included, may ask for more than the bill is worth: menu lines are priced
    // from the stored menu, and only lines typed at the counter carry the amount the device sent.
    const isOwner = profile.role === 'admin';
    let allowFreeLines = isOwner;
    if (!isOwner) {
      const { data: perms } = await sb.from('user_permissions').select('page_name, has_access')
        .eq('user_id', profile.user_id).in('page_name', ['billing', 'tableBilling', 'calci_billing']);
      const allowed = new Set((perms || []).filter((p) => p.has_access).map((p) => p.page_name));
      if (!allowed.size) return json({ error: 'You are not allowed to collect payments' }, 403);
      allowFreeLines = allowed.has('calci_billing');
    }
    {
      const lines = body.lines || [];
      const ids = [...new Set(lines.map((l) => l.id).filter((id): id is string => !!id))];
      let itemQuery = sb.from('items')
        .select('id, price, price_zomato, price_swiggy, base_value, tax_rate_id, is_tax_inclusive')
        .eq('admin_id', adminId).in('id', ids.length ? ids : ['00000000-0000-0000-0000-000000000000']);
      if (branchId) itemQuery = itemQuery.eq('branch_id', branchId);
      const { data: itemRows } = await itemQuery;
      const taxIds = [...new Set((itemRows || []).map((i) => i.tax_rate_id).filter(Boolean))] as string[];
      const { data: taxRows } = taxIds.length
        ? await sb.from('tax_rates').select('id, rate, cess_rate').in('id', taxIds)
        : { data: [] as { id: string; rate: number; cess_rate: number }[] };
      const { data: owner } = await sb.from('profiles').select('user_id').eq('id', adminId).maybeSingle();
      const { data: gstRows } = owner?.user_id
        ? await sb.from('shop_settings').select('gst_enabled').eq('user_id', owner.user_id).eq('gst_enabled', true).limit(1)
        : { data: [] as { gst_enabled: boolean }[] };
      const chargeIds = body.charge_ids || [];
      const { data: chargeRows } = chargeIds.length
        ? await sb.from('additional_charges').select('id, amount, charge_type').eq('admin_id', adminId).eq('is_active', true).in('id', chargeIds)
        : { data: [] as { id: string; amount: number; charge_type: string }[] };

      const result = walkinCeiling({
        lines,
        items: Object.fromEntries((itemRows || []).map((i) => [i.id, i])),
        taxRates: Object.fromEntries((taxRows || []).map((t) => [t.id, t])),
        gstEnabled: !!gstRows?.length,
        charges: chargeRows || [],
        allowFreeLines,
      });
      if (!result.ok || !withinCeiling(amount, result.ceiling)) {
        console.warn('payments-walkin-link: amount refused', { reason: result.ok ? 'above_menu' : result.reason, user: profile.id });
        return json({ error: 'This amount is more than the menu prices for this bill. Take the payment another way, or update the menu price first.' }, 403);
      }
    }

    let creds;
    try {
      creds = await getCreds(adminId, undefined, branchId, 'walkin');
    } catch (e) {
      console.warn('payments-walkin-link: no usable gateway', (e as Error).message);
      return json({ error: 'Automatic collection is not switched on for walk-in bills. The owner can turn it on in Settings → Payment Gateway.', gateway_off: true });
    }

    const txnId = crypto.randomUUID();
    let shortUrl = '';
    let providerLinkId: string | null = null;
    let providerOrderId: string | null = null;
    let raw: unknown = null;

    if (creds.provider === 'razorpay') {
      const res = await rzpFetch(creds, '/payment_links', 'POST', {
        amount: Math.round(amount * 100),
        currency: 'INR',
        accept_partial: false,
        description: label,
        reference_id: txnId,
        expire_by: Math.floor(Date.now() / 1000) + 30 * 60,
        notify: { sms: false, email: false },
        reminder_enable: false,
        options: { checkout: { method: { upi: 1, card: 1, netbanking: 1, wallet: 1, emi: 0 } } },
        notes: { source: 'walkin', admin_id: adminId, branch_id: branchId || '' },
      });
      shortUrl = res.short_url;
      providerLinkId = res.id;
      raw = res;
    } else {
      const merchantTxnId = txnId.replace(/-/g, '').slice(0, 34);
      const res = await phonepePay(creds, {
        merchantId: creds.merchant_id,
        merchantTransactionId: merchantTxnId,
        merchantUserId: 'walkin',
        amount: Math.round(amount * 100),
        redirectUrl: APP_URL,
        redirectMode: 'REDIRECT',
        callbackUrl: `${Deno.env.get('SUPABASE_URL')}/functions/v1/payments-webhook?provider=phonepe&scope=tenant&admin_id=${adminId}`,
        paymentInstrument: { type: 'PAY_PAGE' },
      });
      shortUrl = res.redirectUrl;
      providerOrderId = merchantTxnId;
      raw = res.raw;
    }

    const { error: insErr } = await sb.from('payment_transactions').insert({
      id: txnId,
      admin_id: adminId,
      branch_id: branchId,
      provider: creds.provider,
      purpose: 'order',
      scope: 'tenant',
      environment: creds.mode,
      reference_type: 'walkin',
      reference_id: null,
      customer_name: label,
      amount,
      status: 'pending',
      provider_link_id: providerLinkId,
      provider_order_id: providerOrderId,
      short_url: shortUrl,
      raw_payload: raw as Record<string, unknown>,
    });
    if (insErr) throw new Error(insErr.message);

    return json({ success: true, transaction_id: txnId, short_url: shortUrl, amount, provider: creds.provider, test_mode: creds.mode !== 'live' });
  } catch (e) {
    console.error('payments-walkin-link error:', e);
    return json({ error: 'Could not reach the payment provider. Check the saved keys, or take the payment another way.' }, 400);
  }
});
