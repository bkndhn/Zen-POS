import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { admin } from '../_shared/pg.ts';
import { isKnownRecipient } from './recipient.ts';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

const digits = (s: string) => String(s || '').replace(/\D/g, '');

/**
 * Sends a WhatsApp message for an order / payment link.
 * mode = 'link'  -> returns a wa.me URL for the caller to open (no API cost)
 * mode = 'cloud' -> sends it through the client's own WhatsApp Cloud API credentials
 */
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) return json({ error: 'Unauthorized' }, 401);
    const anon = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: claims, error } = await anon.auth.getClaims(authHeader.replace('Bearer ', ''));
    if (error || !claims?.claims) return json({ error: 'Unauthorized' }, 401);
    const userId = claims.claims.sub as string;

    const body = await req.json().catch(() => ({}));
    const to = digits(body.to);
    const message = String(body.message || '').slice(0, 4000);
    if (to.length < 10) return json({ error: 'Valid phone number required' }, 400);
    if (!message) return json({ error: 'Message is required' }, 400);
    const target = to.length === 10 ? `91${to}` : to;

    const sb = admin();
    const { data: profile } = await sb
      .from('profiles')
      .select('id, user_id, role, admin_id')
      .eq('user_id', userId)
      .maybeSingle();
    if (!profile) return json({ error: 'Profile not found' }, 403);
    
    let adminId = profile.user_id;
    if (profile.admin_id) {
        const { data: parentProfile } = await sb.from('profiles').select('user_id').eq('id', profile.admin_id).maybeSingle();
        if (parentProfile?.user_id) adminId = parentProfile.user_id;
    }

    const requestedMode = body.mode === 'cloud' ? 'cloud' : body.mode === 'link' ? 'link' : null;

    const { data: settings } = await sb
      .from('shop_settings')
      .select('whatsapp_ordering_mode')
      .eq('user_id', adminId)
      .maybeSingle();

    const mode =
      requestedMode || (settings?.whatsapp_ordering_mode === 'cloud' ? 'cloud' : 'link');

    if (mode === 'link') {
      return json({
        success: true,
        mode: 'link',
        wa_url: `https://api.whatsapp.com/send?phone=${target}&text=${encodeURIComponent(message)}`,
      });
    }

    // Cloud sends use the owner's paid WhatsApp account, so only allow them to
    // people who are actually customers of this business (a stored customer or
    // someone who placed an order), and only from staff of that business.
    const tenantId = profile.admin_id || profile.id;
    const last10 = target.slice(-10);
    const [{ data: cust }, { data: ord }] = await Promise.all([
      sb.from('customers').select('phone').eq('admin_id', tenantId).like('phone', `%${last10}`).limit(25),
      sb.from('remote_orders').select('customer_phone').eq('admin_id', tenantId).like('customer_phone', `%${last10}`).limit(25),
    ]);
    // The whole number must be one this business holds, not just its last ten digits,
    // so a matching ending cannot be used to reach an unrelated number in another country.
    const stored = [
      ...(cust || []).map((c: { phone: string | null }) => c.phone),
      ...(ord || []).map((o: { customer_phone: string | null }) => o.customer_phone),
    ];
    if (!isKnownRecipient(target, stored)) {
      return json({ error: 'WhatsApp messages can only be sent to your own customers.' }, 403);
    }

    const { data: creds } = await sb
      .from('shop_whatsapp_credentials')
      .select('whatsapp_business_api_token, whatsapp_business_phone_id')
      .eq('user_id', adminId)
      .maybeSingle();

    if (!creds?.whatsapp_business_api_token || !creds?.whatsapp_business_phone_id) {
      return json(
        { error: 'WhatsApp Cloud API is not configured. Add your token and phone number ID in WhatsApp settings.' },
        400,
      );
    }

    const res = await fetch(
      `https://graph.facebook.com/v21.0/${creds.whatsapp_business_phone_id}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${creds.whatsapp_business_api_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: target,
          type: 'text',
          text: { preview_url: true, body: message },
        }),
      },
    );
    const text = await res.text();
    if (!res.ok) {
      console.error(`WhatsApp Cloud API failed [${res.status}]: ${text}`);
      return json({ error: 'WhatsApp send failed' }, 502);
    }

    return json({ success: true, mode: 'cloud' });
  } catch (e) {
    console.error('whatsapp-send error:', e);
    return json({ error: 'WhatsApp send failed' }, 400);
  }
});
