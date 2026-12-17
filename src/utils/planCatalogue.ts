/** Plan list rules shared by the client plans section and the Super Admin plan manager. */

export interface SubscriptionPlan {
  id: string;
  name: string;
  description: string | null;
  price_per_month: number;
  max_branches: number;
  max_sub_users: number;
  features: string[];
  is_active: boolean;
  is_popular: boolean;
  sort_order: number;
}

export interface PlanRequest {
  id: string;
  admin_id: string;
  plan_id: string | null;
  plan_name: string;
  price_per_month: number;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  decision_note: string | null;
  decided_at: string | null;
  created_at: string;
}

export interface ShopUsage {
  branches: number;
  staff: number;
}

export const MAX_PLAN_FEATURES = 30;
export const MAX_FEATURE_LENGTH = 100;

/** One included item per line; blanks and repeats dropped, each line and the list capped. */
export function parseFeatureLines(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of String(text || '').split('\n')) {
    const line = raw.trim().slice(0, MAX_FEATURE_LENGTH);
    const key = line.toLowerCase();
    if (!line || seen.has(key)) continue;
    seen.add(key);
    out.push(line);
    if (out.length >= MAX_PLAN_FEATURES) break;
  }
  return out;
}

/** Why a shop cannot move to this plan, or null when it fits what the shop already uses. */
export function planBlockReason(plan: Pick<SubscriptionPlan, 'max_branches' | 'max_sub_users'>, usage: ShopUsage): string | null {
  if (usage.branches > plan.max_branches) {
    return `Allows ${plan.max_branches} branch${plan.max_branches === 1 ? '' : 'es'}; you have ${usage.branches} active.`;
  }
  if (usage.staff > plan.max_sub_users) {
    return `Allows ${plan.max_sub_users} staff login${plan.max_sub_users === 1 ? '' : 's'}; you have ${usage.staff}.`;
  }
  return null;
}

/** The plan a shop is on: its latest approved choice if that plan still exists, else a name match. */
export function currentPlanId(plans: SubscriptionPlan[], requests: PlanRequest[], profilePlanName?: string | null): string | null {
  const name = String(profilePlanName || '').trim().toLowerCase();
  const byName = name ? plans.find((p) => p.name.trim().toLowerCase() === name) : undefined;
  if (byName) return byName.id;
  const approved = [...requests]
    .filter((r) => r.status === 'approved' && r.plan_id)
    .sort((a, b) => (a.decided_at || a.created_at) < (b.decided_at || b.created_at) ? 1 : -1)[0];
  if (approved && name && approved.plan_name.trim().toLowerCase() === name && plans.some((p) => p.id === approved.plan_id)) {
    return approved.plan_id;
  }
  return null;
}

export function pendingRequest(requests: PlanRequest[]): PlanRequest | null {
  return requests.find((r) => r.status === 'pending') || null;
}
