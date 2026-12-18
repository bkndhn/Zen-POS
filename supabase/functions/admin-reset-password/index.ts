import { isActiveProfile } from "../_shared/activeProfile.ts";
// Admin password reset edge function.
// Callable by super_admin (target: any) or admin (target: sub-user under them).
// Uses service role to update the target user's password.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { z } from "npm:zod@3";
import { resetAction } from "./policy.ts";

const APP_URL = (Deno.env.get("APP_URL") || "https://zen-pos1.lovable.app").replace(/\/$/, "");
const BodySchema = z.object({
  target_profile_id: z.string().uuid(),
  new_password: z.string().min(8).max(128).optional(),
  current_password: z.string().min(1).max(128),
});

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader) return json({ error: "Missing auth" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Verify caller
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) return json({ error: "Not authenticated" }, 401);

    const parsed = BodySchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) {
      const fields = parsed.error.flatten().fieldErrors;
      return json({ error: fields.current_password ? "Enter your own password to confirm this change" : "Choose a password of 8 to 128 characters", fields }, 400);
    }
    const targetProfileId = parsed.data.target_profile_id;
    const newPassword = parsed.data.new_password;
    const currentPassword = parsed.data.current_password;
    // The person asking must prove it is really them, not just an open screen left signed in
    if (!userData.user.email) {
      return json({ error: "Enter your own password to confirm this change" }, 400);
    }
    const verifier = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: proof, error: proofErr } = await verifier.auth.signInWithPassword({
      email: userData.user.email, password: currentPassword,
    });
    if (proofErr || proof?.user?.id !== userData.user.id) {
      return json({ error: "Your own password is not correct" }, 403);
    }
    await verifier.auth.signOut({ scope: "local" }).catch(() => {});

    const admin = createClient(supabaseUrl, serviceKey);

    // Load caller and target profiles
    const { data: caller } = await admin
      .from("profiles").select("id, role, user_id, admin_id, status")
      .eq("user_id", userData.user.id).maybeSingle();
    if (!caller) return json({ error: "Caller profile missing" }, 403);
    // Paused or removed accounts (or staff of a paused shop) cannot reset anyone's password
    if (!isActiveProfile(caller)) return json({ error: "Account is not active" }, 403);
    if (caller.admin_id) {
      const { data: owner } = await admin
        .from("profiles").select("status").eq("id", caller.admin_id).maybeSingle();
      if (!isActiveProfile(owner)) return json({ error: "Account is not active" }, 403);
    }

    const { data: target } = await admin
      .from("profiles").select("id, role, user_id, admin_id")
      .eq("id", targetProfileId).maybeSingle();
    if (!target) return json({ error: "Target not found" }, 404);

    // Authorization: who may do this, and whether they may choose the password at all
    const action = resetAction(caller, target);
    if (action === "deny") {
      return json({ error: caller.role === "super_admin"
        ? "Staff passwords are managed by the shop owner"
        : "Not authorized to reset this user's password" }, 403);
    }
    const isSelf = caller.user_id === target.user_id;

    if (action === "link") {
      // The platform never chooses a shop owner's password: the owner sets it from a link sent to their own email
      const { data: targetUser } = await admin.auth.admin.getUserById(target.user_id);
      const email = targetUser?.user?.email;
      if (!email) return json({ error: "This account has no email address to send a link to" }, 400);
      const mailer = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
      const { error: mailErr } = await mailer.auth.resetPasswordForEmail(email, { redirectTo: `${APP_URL}/reset-password` });
      if (mailErr) {
        console.error("admin-reset-password: recovery email failed", mailErr.message);
        return json({ error: "Could not send the reset link. Try again in a few minutes." }, 400);
      }
    } else {
      if (!newPassword) return json({ error: "Choose a password of 8 to 128 characters" }, 400);
      const { error: upErr } = await admin.auth.admin.updateUserById(target.user_id, { password: newPassword });
      if (upErr) return json({ error: upErr.message }, 400);
    }

    // Every reset is recorded so the owner can see who changed whose password
    const { error: auditErr } = await admin.from("security_audit_log").insert({
      event_type: "auth",
      action: action === "link" ? "password_recovery_link_sent" : "password_reset_by_admin",
      severity: "warning",
      actor_user_id: caller.user_id,
      actor_profile_id: caller.id,
      actor_role: caller.role,
      admin_id: target.role === "admin" ? target.id : target.admin_id,
      target_table: "profiles",
      target_record_id: target.id,
      details: { self: isSelf },
    });
    if (auditErr) console.error("admin-reset-password: audit log failed", auditErr.message);

    return json({ ok: true, link_sent: action === "link" });
  } catch (e) {
    return json({ error: (e as Error).message || "Unknown error" }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}
