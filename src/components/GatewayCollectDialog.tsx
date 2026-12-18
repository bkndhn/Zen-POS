import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  amount: number;
  label?: string;
  branchId?: string | null;
  /** The bill's lines and selected charges, so the server can check the amount against the menu. */
  lines?: { id: string | null; quantity: number; total: number }[];
  chargeIds?: string[];
  /** Called once, when the provider confirms the money arrived. */
  onPaid: (info: { amount: number; transactionId: string }) => void;
}

type Stage = 'creating' | 'waiting' | 'paid' | 'ended' | 'error';

/**
 * The last unpaid QR shown on this device. Reopening the same bill reuses it, so a
 * customer who is mid-payment is never handed a second QR for the same amount.
 */
let lastLink: { key: string; transactionId: string; shortUrl: string; testMode: boolean; createdAt: number } | null = null;
const REUSE_MS = 25 * 60 * 1000;

/** Shows a pay QR from the shop's own gateway and waits for the provider to confirm it. */
export function GatewayCollectDialog({ open, onOpenChange, amount, label, branchId, lines, chargeIds, onPaid }: Props) {
  const [stage, setStage] = useState<Stage>('creating');
  const [qr, setQr] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [testMode, setTestMode] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const onPaidRef = useRef(onPaid);
  onPaidRef.current = onPaid;
  const billRef = useRef({ lines, chargeIds });
  billRef.current = { lines, chargeIds };

  useEffect(() => {
    if (!open) return;
    let stopped = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    setStage('creating'); setQr(null); setMessage(''); setTestMode(false);

    const finish = (txnId: string, paidAmount: number) => {
      if (stopped) return;
      stopped = true;
      if (timer) clearInterval(timer);
      lastLink = null;
      setStage('paid');
      onPaidRef.current({ amount: paidAmount, transactionId: txnId });
    };

    (async () => {
      if (!navigator.onLine) { setStage('error'); setMessage('You are offline. Take this payment another way.'); return; }
      const key = `${Math.round(amount * 100)}|${branchId || ''}|${label || ''}`;
      let res: any;
      if (lastLink && lastLink.key === key && Date.now() - lastLink.createdAt < REUSE_MS) {
        res = { transaction_id: lastLink.transactionId, short_url: lastLink.shortUrl, test_mode: lastLink.testMode };
      } else {
        const { data, error } = await supabase.functions.invoke('payments-walkin-link', {
          body: { action: 'create', amount: Math.round(amount * 100) / 100, label, branch_id: branchId || null, lines: billRef.current.lines, charge_ids: billRef.current.chargeIds },
        });
        if (stopped) return;
        res = data as any;
        if (error || !res?.short_url) {
          setStage('error');
          setMessage(res?.error && typeof res.error === 'string' ? res.error : 'Could not create the payment QR. Take this payment another way.');
          return;
        }
        lastLink = { key, transactionId: res.transaction_id, shortUrl: res.short_url, testMode: res.test_mode === true, createdAt: Date.now() };
      }
      setTestMode(res.test_mode === true);
      setQr(await QRCode.toDataURL(res.short_url, { width: 320, margin: 1, errorCorrectionLevel: 'M' }).catch(() => null));
      if (stopped) return;
      setStage('waiting');

      let tick = 0;
      timer = setInterval(async () => {
        if (stopped) return;
        tick += 1;
        // Every fourth check asks the provider directly, in case its notification did not arrive.
        if (tick % 4 === 0) {
          const { data: s } = await supabase.functions.invoke('payments-walkin-link', {
            body: { action: 'status', transaction_id: res.transaction_id },
          });
          const st = (s as any)?.status;
          if (st === 'paid') finish(res.transaction_id, Number((s as any).amount));
          else if ((st === 'expired' || st === 'failed') && !stopped) { stopped = true; clearInterval(timer); lastLink = null; setStage('ended'); }
          return;
        }
        const { data: row } = await (supabase as any)
          .from('payment_transactions').select('status, amount').eq('id', res.transaction_id).maybeSingle();
        if (row?.status === 'paid') finish(res.transaction_id, Number(row.amount));
        else if ((row?.status === 'expired' || row?.status === 'failed') && !stopped) { stopped = true; clearInterval(timer); lastLink = null; setStage('ended'); }
      }, 3000);
    })();

    return () => { stopped = true; if (timer) clearInterval(timer); };
  }, [open, amount, label, branchId, attempt]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Scan to pay ₹{amount.toFixed(2)}</DialogTitle>
          <DialogDescription>{label || 'Bill payment'} · confirms by itself when the money arrives.</DialogDescription>
        </DialogHeader>
        {stage === 'error' ? (
          <div className="space-y-3 py-4 text-center">
            <p className="text-sm text-destructive">{message}</p>
            <Button variant="outline" className="w-full" onClick={() => onOpenChange(false)}>Close</Button>
          </div>
        ) : stage === 'paid' ? (
          <div className="space-y-3 py-4 text-center">
            <CheckCircle2 className="mx-auto h-16 w-16 text-success" />
            <p className="text-lg font-bold">₹{amount.toFixed(2)} received</p>
            <Button className="w-full" onClick={() => onOpenChange(false)}>Continue to complete the bill</Button>
          </div>
        ) : stage === 'ended' ? (
          <div className="space-y-3 py-4 text-center">
            <p className="text-sm text-muted-foreground">This QR expired without a payment.</p>
            <Button className="w-full" onClick={() => setAttempt((a) => a + 1)}>Show a new QR</Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="mx-auto w-fit rounded-xl bg-background p-2 ring-1 ring-border">
              {qr ? <img src={qr} alt={`Payment QR for ₹${amount.toFixed(2)}`} className="h-64 w-64" /> : <div className="flex h-64 w-64 items-center justify-center rounded bg-muted"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>}
            </div>
            {testMode && <p className="text-center text-xs font-semibold text-warning">Test mode — no real money moves.</p>}
            <div className="flex items-center justify-center gap-2 rounded-lg bg-warning/10 p-2 text-sm font-semibold text-warning">
              <span className="h-2 w-2 animate-pulse rounded-full bg-warning" /> {stage === 'creating' ? 'Preparing QR…' : 'Waiting for payment…'}
            </div>
            <p className="text-center text-xs text-muted-foreground">Keep this open until it turns green. If the customer has paid, do not show a second QR.</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
