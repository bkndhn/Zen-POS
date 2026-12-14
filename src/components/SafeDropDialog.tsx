import React, { useEffect, useState, useCallback } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  shiftId: string;
  shiftName?: string;
}

interface DropRow { id: string; amount: number; taken_by: string; note: string | null; created_at: string }

/** Records cash moved from the drawer to the safe while a shift is still open. */
export const SafeDropDialog: React.FC<Props> = ({ open, onOpenChange, shiftId, shiftName }) => {
  const [amount, setAmount] = useState('');
  const [takenBy, setTakenBy] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [drops, setDrops] = useState<DropRow[]>([]);

  const load = useCallback(async () => {
    const { data } = await (supabase as any)
      .from('shift_safe_drops')
      .select('id, amount, taken_by, note, created_at')
      .eq('shift_id', shiftId)
      .order('created_at', { ascending: false });
    setDrops((data || []) as DropRow[]);
  }, [shiftId]);

  useEffect(() => { if (open) load(); }, [open, load]);

  const value = Number(amount);
  const valid = value > 0 && takenBy.trim().length > 0;
  const total = drops.reduce((s, d) => s + (Number(d.amount) || 0), 0);

  const save = async () => {
    if (!valid || saving) return;
    if (!navigator.onLine) {
      toast({ title: 'No internet', description: 'A safe drop can only be recorded while online.', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      const { error } = await (supabase.rpc as any)('record_safe_drop', {
        p_shift_id: shiftId, p_amount: value, p_taken_by: takenBy.trim(), p_note: note.trim() || null,
      });
      if (error) throw error;
      toast({ title: 'Safe drop recorded', description: `₹${value.toLocaleString('en-IN')} taken by ${takenBy.trim()}.` });
      setAmount(''); setTakenBy(''); setNote('');
      await load();
    } catch (err: any) {
      toast({ title: 'Safe drop not saved', description: err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Safe drop{shiftName ? ` — ${shiftName}` : ''}</DialogTitle>
          <DialogDescription className="text-xs">
            Record cash taken out of the drawer during the shift. It is deducted from the cash expected at closing, so it never shows as a shortage.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="safe-drop-amount">Amount (₹)</Label>
          <Input id="safe-drop-amount" type="number" inputMode="decimal" min={0} value={amount} onChange={e => setAmount(e.target.value)} />
          <Label htmlFor="safe-drop-taken-by">Taken by</Label>
          <Input id="safe-drop-taken-by" maxLength={80} placeholder="Who took the cash" value={takenBy} onChange={e => setTakenBy(e.target.value)} />
          <Label htmlFor="safe-drop-note">Note (optional)</Label>
          <Input id="safe-drop-note" maxLength={200} placeholder="e.g. bank deposit" value={note} onChange={e => setNote(e.target.value)} />
          <Button className="w-full" disabled={!valid || saving} onClick={save}>{saving ? 'Saving…' : 'Record safe drop'}</Button>
        </div>
        {drops.length > 0 && (
          <div className="rounded-lg border border-border p-3 text-xs space-y-1">
            <p className="font-semibold">This shift: ₹{total.toLocaleString('en-IN')} in {drops.length} drop{drops.length > 1 ? 's' : ''}</p>
            {drops.map(d => (
              <div key={d.id} className="flex justify-between gap-2 text-muted-foreground">
                <span>{new Date(d.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} · {d.taken_by}{d.note ? ` · ${d.note}` : ''}</span>
                <span className="font-medium text-foreground">₹{Number(d.amount).toLocaleString('en-IN')}</span>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
