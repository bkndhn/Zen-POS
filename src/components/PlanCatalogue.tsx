import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { Check, Clock, Layers } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSubscriptionPlans } from '@/hooks/useSubscriptionPlans';
import { currentPlanId, pendingRequest, planBlockReason } from '@/utils/planCatalogue';

/** Plans a shop can see and ask for. Only the shop owner can choose; staff see it read-only. */
export const PlanCatalogue: React.FC<{ adminId: string | null | undefined; isOwner: boolean }> = ({ adminId, isOwner }) => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { plans, requests, loading, error, refresh } = useSubscriptionPlans(adminId || null, !!adminId);
  const [busyId, setBusyId] = useState<string | null>(null);

  const account = useQuery({
    queryKey: ['plan-account', adminId],
    enabled: !!adminId,
    queryFn: async () => {
      const [owner, branches, staff] = await Promise.all([
        supabase.from('profiles').select('subscription_plan, subscription_amount, max_branches, max_sub_users').eq('id', adminId!).maybeSingle(),
        supabase.from('branches').select('id', { count: 'exact', head: true }).eq('admin_id', adminId!).eq('is_active', true),
        supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('admin_id', adminId!).eq('role', 'user').neq('status', 'deleted'),
      ]);
      if (owner.error) throw owner.error;
      return {
        planName: owner.data?.subscription_plan || null,
        amount: owner.data?.subscription_amount ?? null,
        maxBranches: owner.data?.max_branches ?? 1,
        maxStaff: owner.data?.max_sub_users ?? 0,
        usage: { branches: branches.count || 0, staff: staff.count || 0 },
      };
    },
  });

  // The account changes the moment Super Admin approves; follow it live.
  useEffect(() => {
    if (!adminId) return;
    const channel = supabase
      .channel(`plan-account-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${adminId}` }, () => {
        qc.invalidateQueries({ queryKey: ['plan-account', adminId] });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [adminId, qc]);

  if (!adminId) return null;

  const visible = plans.filter((p) => p.is_active);
  const currentId = currentPlanId(visible, requests, account.data?.planName);
  const pending = pendingRequest(requests);
  const lastDecided = requests.find((r) => r.status === 'rejected' || r.status === 'approved');
  const usage = account.data?.usage || { branches: 0, staff: 0 };

  const choose = async (planId: string) => {
    if (!navigator.onLine) {
      toast({ title: 'You are offline', description: 'Connect to the internet to choose a plan.', variant: 'destructive' });
      return;
    }
    setBusyId(planId);
    const { error: e } = await supabase.rpc('request_subscription_plan', { p_plan_id: planId });
    setBusyId(null);
    if (e) {
      toast({ title: 'Could not send your choice', description: e.message, variant: 'destructive' });
      return;
    }
    refresh();
    toast({ title: 'Plan choice sent', description: 'It applies once Super Admin approves it.' });
  };

  const cancel = async () => {
    setBusyId('cancel');
    const { error: e } = await supabase.rpc('cancel_subscription_plan_request');
    setBusyId(null);
    if (e) {
      toast({ title: 'Could not cancel', description: e.message, variant: 'destructive' });
      return;
    }
    refresh();
  };

  return (
    <Card className="rounded-2xl shadow-lg">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Layers className="h-5 w-5 text-primary" />
          Plans &amp; pricing
        </CardTitle>
        <CardDescription>
          {account.data ? (
            <>
              You are on <span className="font-semibold text-foreground">{account.data.planName || 'no plan'}</span>
              {account.data.amount != null && <> at ₹{account.data.amount}/month</>} — using {usage.branches} of {account.data.maxBranches} branch
              {account.data.maxBranches === 1 ? '' : 'es'} and {usage.staff} of {account.data.maxStaff} staff logins.
            </>
          ) : (
            'See what each plan includes.'
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {pending && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm">
            <span className="flex items-center gap-2 font-medium text-foreground">
              <Clock className="h-4 w-4 text-warning" />
              {pending.plan_name} (₹{pending.price_per_month}/month) is waiting for Super Admin approval.
            </span>
            {isOwner && (
              <Button size="sm" variant="outline" onClick={cancel} disabled={busyId === 'cancel'}>
                Cancel request
              </Button>
            )}
          </div>
        )}
        {!pending && lastDecided?.status === 'rejected' && (
          <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-foreground">
            Your request for {lastDecided.plan_name} was declined{lastDecided.decision_note ? `: ${lastDecided.decision_note}` : '.'}
          </div>
        )}

        {error ? (
          <p className="text-sm text-destructive">Could not load plans. Check your connection and try again.</p>
        ) : loading ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <Skeleton className="h-48 rounded-xl" />
            <Skeleton className="h-48 rounded-xl" />
          </div>
        ) : visible.length === 0 ? (
          <p className="text-sm text-muted-foreground">No plans are published yet.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {visible.map((plan) => {
              const isCurrent = plan.id === currentId;
              const isPending = pending?.plan_id === plan.id;
              const blocked = planBlockReason(plan, usage);
              return (
                <div
                  key={plan.id}
                  data-testid={`plan-${plan.id}`}
                  className={cn(
                    'flex flex-col rounded-xl border p-4 transition-colors',
                    isCurrent ? 'border-primary bg-primary/5' : 'border-border bg-card',
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-bold text-foreground">{plan.name}</h3>
                    <div className="flex flex-wrap justify-end gap-1">
                      {isCurrent && <Badge>Current plan</Badge>}
                      {!isCurrent && plan.is_popular && <Badge variant="secondary">Most popular</Badge>}
                    </div>
                  </div>
                  {plan.description && <p className="mt-1 text-xs text-muted-foreground">{plan.description}</p>}
                  <p className="mt-3 text-2xl font-extrabold text-foreground">
                    ₹{plan.price_per_month}
                    <span className="text-sm font-medium text-muted-foreground"> /month</span>
                  </p>
                  <p className="mt-1 text-xs font-medium text-muted-foreground">
                    {plan.max_branches} branch{plan.max_branches === 1 ? '' : 'es'} · {plan.max_sub_users} staff logins
                  </p>
                  <ul className="mt-3 flex-1 space-y-1.5">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-sm text-foreground">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                        <span className="break-words">{f}</span>
                      </li>
                    ))}
                  </ul>
                  {isOwner && !isCurrent && (
                    <div className="mt-4 space-y-1">
                      <Button
                        className="w-full"
                        variant={isPending ? 'outline' : 'default'}
                        disabled={isPending || !!blocked || busyId === plan.id}
                        onClick={() => choose(plan.id)}
                      >
                        {isPending ? 'Waiting for approval' : busyId === plan.id ? 'Sending…' : 'Choose this plan'}
                      </Button>
                      {blocked && <p className="text-xs text-destructive">{blocked}</p>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {!isOwner && <p className="text-xs text-muted-foreground">Only the shop owner can change the plan.</p>}
      </CardContent>
    </Card>
  );
};
