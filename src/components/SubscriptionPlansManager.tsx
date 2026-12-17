import React, { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { Layers, Pencil, Plus, Trash2 } from 'lucide-react';
import { useSubscriptionPlans } from '@/hooks/useSubscriptionPlans';
import { parseFeatureLines, type SubscriptionPlan } from '@/utils/planCatalogue';

interface AdminOption {
  profile_id: string;
  name?: string | null;
  hotel_name?: string | null;
}

type Draft = {
  id: string | null;
  name: string;
  description: string;
  price: string;
  branches: string;
  staff: string;
  features: string;
  active: boolean;
  popular: boolean;
  order: string;
};

const emptyDraft = (order: number): Draft => ({
  id: null, name: '', description: '', price: '', branches: '1', staff: '5', features: '', active: true, popular: false, order: String(order),
});

const wholeNumber = (v: string) => (/^\d{1,7}$/.test(v.trim()) ? Number(v.trim()) : NaN);

/** Super Admin: the plan list every shop sees, and shops' plan choices awaiting a decision. */
export const SubscriptionPlansManager: React.FC<{ admins: AdminOption[]; onAccountsChanged?: () => void }> = ({ admins, onAccountsChanged }) => {
  const { toast } = useToast();
  const { plans, requests, loading, error, refresh } = useSubscriptionPlans(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<SubscriptionPlan | null>(null);
  const [decidingId, setDecidingId] = useState<string | null>(null);

  const pending = requests.filter((r) => r.status === 'pending');
  const shopName = (adminId: string) => {
    const a = admins.find((x) => x.profile_id === adminId);
    return a?.hotel_name || a?.name || 'Unknown shop';
  };

  const edit = (p: SubscriptionPlan) =>
    setDraft({
      id: p.id, name: p.name, description: p.description || '', price: String(p.price_per_month),
      branches: String(p.max_branches), staff: String(p.max_sub_users), features: p.features.join('\n'),
      active: p.is_active, popular: p.is_popular, order: String(p.sort_order),
    });

  const save = async () => {
    if (!draft) return;
    const name = draft.name.trim();
    const price = wholeNumber(draft.price);
    const branches = wholeNumber(draft.branches);
    const staff = wholeNumber(draft.staff);
    const order = wholeNumber(draft.order || '0');
    const problem =
      name.length < 1 || name.length > 60 ? 'Give the plan a name of up to 60 characters.'
      : !(price >= 0 && price <= 1000000) ? 'Enter the monthly price in whole rupees.'
      : !(branches >= 1 && branches <= 1000) ? 'Branches allowed must be 1 or more.'
      : !(staff >= 0 && staff <= 10000) ? 'Enter how many staff logins are allowed.'
      : Number.isNaN(order) ? 'Display order must be a whole number.'
      : null;
    if (problem) {
      toast({ title: 'Check the plan details', description: problem, variant: 'destructive' });
      return;
    }
    const row = {
      name,
      description: draft.description.trim().slice(0, 300) || null,
      price_per_month: price,
      max_branches: branches,
      max_sub_users: staff,
      features: parseFeatureLines(draft.features),
      is_active: draft.active,
      is_popular: draft.popular,
      sort_order: order,
    };
    setSaving(true);
    const { error: e } = draft.id
      ? await supabase.from('subscription_plans').update(row).eq('id', draft.id)
      : await supabase.from('subscription_plans').insert(row);
    setSaving(false);
    if (e) {
      const dup = e.code === '23505';
      toast({ title: 'Could not save the plan', description: dup ? 'Another plan already has this name.' : e.message, variant: 'destructive' });
      return;
    }
    setDraft(null);
    refresh();
    toast({ title: 'Plan saved', description: 'Shops see the change straight away.' });
  };

  const remove = async () => {
    if (!toDelete) return;
    const { error: e } = await supabase.from('subscription_plans').delete().eq('id', toDelete.id);
    setToDelete(null);
    if (e) {
      toast({ title: 'Could not delete the plan', description: e.message, variant: 'destructive' });
      return;
    }
    refresh();
    toast({ title: 'Plan deleted' });
  };

  const decide = async (id: string, approve: boolean) => {
    setDecidingId(id);
    const { error: e } = await supabase.rpc('decide_subscription_plan_request', { p_request_id: id, p_approve: approve });
    setDecidingId(null);
    if (e) {
      toast({ title: 'Could not record the decision', description: e.message, variant: 'destructive' });
      return;
    }
    refresh();
    if (approve) onAccountsChanged?.();
    toast({ title: approve ? 'Plan approved' : 'Request declined', description: approve ? 'The shop now has the new price and limits.' : undefined });
  };

  return (
    <Card className="rounded-2xl border border-border shadow-sm">
      <CardHeader className="border-b border-border pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-sm font-bold sm:text-base">
              <Layers className="h-4 w-4 text-primary" />
              Plans &amp; pricing
            </CardTitle>
            <CardDescription>Every shop sees the active plans on its Subscription page. Changes show there instantly.</CardDescription>
          </div>
          <Button size="sm" onClick={() => setDraft(emptyDraft(plans.length + 1))}>
            <Plus className="mr-1 h-4 w-4" /> Add plan
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-5 pt-4">
        {pending.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-foreground">Waiting for your decision ({pending.length})</h3>
            {pending.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warning/40 bg-warning/10 p-3">
                <div className="text-sm text-foreground">
                  <span className="font-semibold">{shopName(r.admin_id)}</span> asked for{' '}
                  <span className="font-semibold">{r.plan_name}</span> (₹{r.price_per_month}/month)
                  <div className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString()}</div>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" disabled={decidingId === r.id} onClick={() => decide(r.id, false)}>Decline</Button>
                  <Button size="sm" disabled={decidingId === r.id} onClick={() => decide(r.id, true)}>Approve</Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {error ? (
          <p className="text-sm text-destructive">Could not load plans. Check your connection and try again.</p>
        ) : loading ? (
          <p className="text-sm text-muted-foreground">Loading plans…</p>
        ) : plans.length === 0 ? (
          <p className="text-sm text-muted-foreground">No plans yet. Add the first one.</p>
        ) : (
          <div className="space-y-2">
            {plans.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-foreground">{p.name}</span>
                    {!p.is_active && <Badge variant="outline">Hidden</Badge>}
                    {p.is_popular && <Badge variant="secondary">Most popular</Badge>}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    ₹{p.price_per_month}/month · {p.max_branches} branch{p.max_branches === 1 ? '' : 'es'} · {p.max_sub_users} staff logins · {p.features.length} included item{p.features.length === 1 ? '' : 's'}
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => edit(p)} aria-label={`Edit ${p.name}`}>
                    <Pencil className="mr-1 h-3.5 w-3.5" /> Edit
                  </Button>
                  <Button size="sm" variant="outline" className="text-destructive" onClick={() => setToDelete(p)} aria-label={`Delete ${p.name}`}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <Dialog open={!!draft} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{draft?.id ? 'Edit plan' : 'Add plan'}</DialogTitle>
            <DialogDescription>Editing a plan changes what shops see. Shops already on it keep their price until you approve a new choice.</DialogDescription>
          </DialogHeader>
          {draft && (
            <div className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="plan-name">Plan name</Label>
                <Input id="plan-name" maxLength={60} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="plan-desc">Short description</Label>
                <Input id="plan-desc" maxLength={300} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <Label htmlFor="plan-price">₹ per month</Label>
                  <Input id="plan-price" inputMode="numeric" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="plan-branches">Branches</Label>
                  <Input id="plan-branches" inputMode="numeric" value={draft.branches} onChange={(e) => setDraft({ ...draft, branches: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="plan-staff">Staff logins</Label>
                  <Input id="plan-staff" inputMode="numeric" value={draft.staff} onChange={(e) => setDraft({ ...draft, staff: e.target.value })} />
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="plan-features">What's included (one per line)</Label>
                <Textarea id="plan-features" rows={6} value={draft.features} onChange={(e) => setDraft({ ...draft, features: e.target.value })} />
              </div>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <div className="flex items-center gap-2">
                  <Switch id="plan-active" checked={draft.active} onCheckedChange={(v) => setDraft({ ...draft, active: v })} />
                  <Label htmlFor="plan-active">Visible to shops</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Switch id="plan-popular" checked={draft.popular} onCheckedChange={(v) => setDraft({ ...draft, popular: v })} />
                  <Label htmlFor="plan-popular">Mark most popular</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Label htmlFor="plan-order">Order</Label>
                  <Input id="plan-order" inputMode="numeric" className="w-16" value={draft.order} onChange={(e) => setDraft({ ...draft, order: e.target.value })} />
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDraft(null)}>Cancel</Button>
            <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save plan'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {toDelete?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Shops stop seeing this plan at once. Shops already on it keep their current price and limits.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep plan</AlertDialogCancel>
            <AlertDialogAction onClick={remove}>Delete plan</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
};
