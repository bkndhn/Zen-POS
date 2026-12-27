import React, { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';

interface Row {
  endpoint_id: string;
  shop_name: string | null;
  url: string;
  approved: boolean;
  requested_at: string;
}

/**
 * Platform admin approves the address a shop wants its messages sent to.
 * Shows only the shop name and the address, never the shop's data or signing key.
 */
export const WebhookDestinationApprovals: React.FC = () => {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await (supabase as any).rpc('super_admin_list_webhook_destinations');
    if (error) toast({ title: 'Could not load addresses', description: error.message, variant: 'destructive' });
    setRows((data as Row[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const decide = async (row: Row, approve: boolean) => {
    setBusyId(row.endpoint_id);
    const { error } = await (supabase as any).rpc('super_admin_set_webhook_destination', {
      p_endpoint_id: row.endpoint_id,
      p_url: row.url,
      p_approve: approve,
    });
    setBusyId(null);
    if (error) toast({ title: 'Could not update', description: error.message, variant: 'destructive' });
    else toast({ title: approve ? 'Address approved' : 'Approval removed' });
    await load();
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Shop webhook addresses</CardTitle>
        <p className="text-xs text-muted-foreground">
          Nothing is sent to a shop's address until you approve it. A changed address needs approval again.
        </p>
      </CardHeader>
      <CardContent className="space-y-2">
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No shop has asked for a webhook address yet.</p>
        ) : (
          rows.map((row) => (
            <div key={row.endpoint_id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{row.shop_name || 'Shop'}</p>
                <p className="break-all text-xs text-muted-foreground">{row.url}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Badge variant={row.approved ? 'default' : 'secondary'} className="text-[10px]">
                  {row.approved ? 'Approved' : 'Waiting'}
                </Badge>
                <Button
                  size="sm"
                  variant={row.approved ? 'outline' : 'default'}
                  disabled={busyId === row.endpoint_id}
                  onClick={() => decide(row, !row.approved)}
                >
                  {row.approved ? 'Remove approval' : 'Approve'}
                </Button>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
};

export default WebhookDestinationApprovals;
