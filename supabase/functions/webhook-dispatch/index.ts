import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { isApprovedDestination } from './approval.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function sign(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return toHex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body)));
}

function isPrivateIp(ip: string): boolean {
  const v = ip.toLowerCase().replace(/^\[|\]$/g, '');
  if (v.includes(':')) {
    if (v === '::1' || v === '::' ) return true;
    if (v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80')) return true;
    const m = v.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    return m ? isPrivateIp(m[1]) : false;
  }
  const p = v.split('.').map(Number);
  if (p.length !== 4 || p.some((n) => isNaN(n))) return true;
  const [a, b] = p;
  return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
}

// Only allow public HTTPS destinations on the default port; block internal/metadata addresses.
async function isSafeDestination(raw: string): Promise<boolean> {
  let u: URL;
  try { u = new URL(raw); } catch { return false; }
  if (u.protocol !== 'https:' || u.username || u.password) return false;
  if (u.port && u.port !== '443') return false;
  const host = u.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.internal') || host.endsWith('.local')) return false;
  if (/^[\d.]+$/.test(host) || host.includes(':')) return !isPrivateIp(host);
  try {
    const ips = [
      ...(await Deno.resolveDns(host, 'A').catch(() => [] as string[])),
      ...(await Deno.resolveDns(host, 'AAAA').catch(() => [] as string[])),
    ];
    return ips.length > 0 && ips.every((ip) => !isPrivateIp(ip));
  } catch { return false; }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE);

  // Auth: internal secret (DB trigger) OR a signed-in user firing a test ping
  let adminId: string | null = null;
  let branchId: string | null = null;
  let event = '';
  let payload: Record<string, unknown> = {};
  let isTest = false;

  try {
    const body = await req.json();
    event = String(body.event || '');
    payload = body.payload || {};
    branchId = body.branch_id ?? null;
    adminId = body.admin_id ?? null;
    isTest = !!body.test;

    const provided = req.headers.get('x-internal-secret') || '';
    let authorized = false;
    if (provided) {
      const { data: expected } = await supabase.rpc('get_internal_secret', { p_name: 'push_queue_cron' });
      authorized = !!expected && provided === expected;
    }

    if (!authorized) {
      // user-initiated test ping
      const jwt = (req.headers.get('Authorization') || '').replace('Bearer ', '');
      if (!jwt) return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      const userClient = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_ANON_KEY')!, {
        global: { headers: { Authorization: `Bearer ${jwt}` } },
      });
      const { data: userRes } = await userClient.auth.getUser();
      if (!userRes?.user) return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      const { data: myAdmin } = await userClient.rpc('get_my_admin_id');
      if (!myAdmin) return new Response(JSON.stringify({ error: 'No tenant' }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      // Only the actual shop owner may fire test deliveries.
      const { data: myRole } = await userClient.rpc('get_my_role');
      const { data: myProfile } = await userClient.rpc('get_my_profile_id');
      if (myRole !== 'admin' || myProfile !== myAdmin) {
        return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
      adminId = myAdmin as string; // never trust client-supplied admin_id
      isTest = true;
      // Test deliveries use a fixed event and server-built payload; caller content is ignored.
      event = 'test.ping';
      payload = { test: true, message: 'ZenPOS test delivery' };
      branchId = null;
    }

    if (!adminId || !event) {
      return new Response(JSON.stringify({ error: 'Missing admin_id or event' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    let q = supabase.from('client_webhook_endpoints').select('*').eq('admin_id', adminId).eq('is_active', true);
    const { data: endpoints } = await q;
    // Nothing is sent to an address the platform has not approved, test deliveries included.
    const matching = (endpoints || []).filter((e: any) =>
      (isTest || (e.events || []).includes(event)) &&
      (!e.branch_id || !branchId || e.branch_id === branchId)
    );
    const targets = matching.filter((e: any) => isApprovedDestination(e));
    if (isTest && matching.length > 0 && targets.length === 0) {
      return new Response(JSON.stringify({ delivered: 0, results: [], pending_approval: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const results: unknown[] = [];
    for (const ep of targets) {
      const bodyStr = JSON.stringify({ event, sent_at: new Date().toISOString(), data: payload });
      const signature = await sign(ep.secret, bodyStr);
      const started = Date.now();
      let status = 0;
      let text = '';
      let ok = false;
      try {
        if (!(await isSafeDestination(ep.url))) throw new Error('Blocked destination: only public https URLs are allowed');
        const controller = new AbortController();
        const t = setTimeout(() => controller.abort(), 10000);
        const res = await fetch(ep.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-ZenPOS-Event': event,
            'X-ZenPOS-Signature': `sha256=${signature}`,
          },
          body: bodyStr,
          signal: controller.signal,
          redirect: 'manual',
        });
        clearTimeout(t);
        status = res.status;
        text = (await res.text()).slice(0, 500);
        ok = res.ok;
      } catch (err) {
        text = String(err).slice(0, 500);
      }
      const duration = Date.now() - started;
      await supabase.from('client_webhook_logs').insert({
        admin_id: adminId,
        endpoint_id: ep.id,
        event_type: event,
        payload,
        status_code: status || null,
        response_body: text,
        duration_ms: duration,
        success: ok,
      });
      results.push({ endpoint: ep.url, status, ok, duration });
    }

    return new Response(JSON.stringify({ delivered: results.length, results }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
