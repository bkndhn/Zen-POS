import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { PlanRequest, SubscriptionPlan } from '@/utils/planCatalogue';

const PLANS_KEY = ['subscription-plans'];
const requestsKey = (adminId: string | null) => ['subscription-plan-requests', adminId || 'all'];

/**
 * Plan list and plan requests, kept live for both Super Admin and shops.
 * adminId = a shop's owner profile id, or null for Super Admin (all shops; RLS decides).
 */
export function useSubscriptionPlans(adminId: string | null, enabled = true) {
  const qc = useQueryClient();

  const plans = useQuery({
    queryKey: PLANS_KEY,
    enabled,
    queryFn: async (): Promise<SubscriptionPlan[]> => {
      const { data, error } = await supabase
        .from('subscription_plans')
        .select('id, name, description, price_per_month, max_branches, max_sub_users, features, is_active, is_popular, sort_order')
        .order('sort_order', { ascending: true })
        .order('price_per_month', { ascending: true });
      if (error) throw error;
      return (data || []) as SubscriptionPlan[];
    },
  });

  const requests = useQuery({
    queryKey: requestsKey(adminId),
    enabled,
    queryFn: async (): Promise<PlanRequest[]> => {
      let q = supabase
        .from('subscription_plan_requests')
        .select('id, admin_id, plan_id, plan_name, price_per_month, status, decision_note, decided_at, created_at')
        .order('created_at', { ascending: false })
        .limit(adminId ? 20 : 100);
      if (adminId) q = q.eq('admin_id', adminId);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as PlanRequest[];
    },
  });

  useEffect(() => {
    if (!enabled) return;
    const refreshPlans = () => qc.invalidateQueries({ queryKey: PLANS_KEY });
    const refreshRequests = () => qc.invalidateQueries({ queryKey: requestsKey(adminId) });
    const filter = adminId ? { filter: `admin_id=eq.${adminId}` } : {};
    const channel = supabase
      .channel(`plans-${Math.random().toString(36).slice(2)}`)
      // The plan list holds no shop data, so add, edit and delete are all safe to follow.
      .on('postgres_changes', { event: '*', schema: 'public', table: 'subscription_plans' }, refreshPlans)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'subscription_plan_requests', ...filter }, refreshRequests)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'subscription_plan_requests', ...filter }, refreshRequests)
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [adminId, enabled, qc]);

  return {
    plans: plans.data || [],
    requests: requests.data || [],
    loading: plans.isLoading || requests.isLoading,
    error: (plans.error || requests.error) as Error | null,
    refresh: () => {
      qc.invalidateQueries({ queryKey: PLANS_KEY });
      qc.invalidateQueries({ queryKey: requestsKey(adminId) });
    },
  };
}
