import React, { useState, useCallback, useEffect } from 'react';
import { useBranch } from '@/contexts/BranchContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Lock, Fingerprint } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { isBiometricAvailable, authenticateWithBiometric } from '@/utils/biometricAuth';

const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 60_000; // 1 minute lockout after max attempts

export const PinLockGuard: React.FC<{ children: React.ReactNode; scope?: 'branch' | 'all' }> = ({ children, scope = 'branch' }) => {
  const { operatingBranchId: selectedBranchId } = useBranch();
  const { adminProfileId } = useAuth();
  const operatingBranchId = scope === 'all' ? null : selectedBranchId;
  const branchKey = (base: string) => operatingBranchId ? `${base}_${operatingBranchId}` : base;
  
  // Device keeps only a marker; the PIN hash lives on the server and is checked there.
  const savedPin = localStorage.getItem(branchKey('hotel_pos_reports_pin'));

  const [isLocked, setIsLocked] = useState(!!savedPin);
  const [checking, setChecking] = useState(false);

  // Ask the server whether a PIN is set (covers PINs set on another device,
  // and drops any legacy on-device PIN hash).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data, error } = await (supabase as any).rpc('has_report_pin', { p_branch_id: operatingBranchId || null });
        if (cancelled || error) return;
        if (data) {
          localStorage.setItem(branchKey('hotel_pos_reports_pin'), 'server');
          setIsLocked(true);
        } else {
          localStorage.removeItem(branchKey('hotel_pos_reports_pin'));
          setIsLocked(false);
          // No PIN for this view: record that on the server so sales rows can be read here
          // even when another branch of the shop has a PIN.
          (supabase as any).rpc('verify_report_pin', { p_branch_id: operatingBranchId || null, p_pin: '' }).then(() => {}, () => {});
        }
      } catch { /* offline: keep current state */ }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [operatingBranchId]);
  // Sales rows are released by the server only after the PIN was entered on this login,
  // so a fingerprint alone opens the screen only while that unlock is still valid.
  const serverUnlocked = async (): Promise<boolean> => {
    if (!adminProfileId) return false;
    try {
      const { data, error } = await (supabase as any).rpc('can_read_report_bills', { p_admin_id: adminProfileId, p_branch_id: operatingBranchId || null });
      return !error && data === true;
    } catch { return false; }
  };
  const [pinInput, setPinInput] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [lockedUntil, setLockedUntil] = useState(0);
  const [hasBiometric, setHasBiometric] = useState(false);

  // Check biometric availability and auto-prompt on mount
  useEffect(() => {
    if (!savedPin) return;
    let cancelled = false;
    isBiometricAvailable().then(available => {
      if (cancelled) return;
      setHasBiometric(available);
      if (available) {
        // Auto-prompt biometric on lock screen open
        authenticateWithBiometric().then(result => {
          if (!cancelled && result.authenticated) {
            serverUnlocked().then(ok => { if (!cancelled && ok) setIsLocked(false); });
          }
        });
      }
    });
    return () => { cancelled = true; };
  }, [savedPin]);

  const handleBiometricUnlock = async () => {
    const result = await authenticateWithBiometric();
    if (result.authenticated) {
      if (await serverUnlocked()) setIsLocked(false);
      else toast({ title: 'Enter the PIN', description: 'Fingerprint works for 12 hours after the PIN is entered on this login.' });
    } else {
      toast({ title: 'Biometric failed', description: result.error || 'Try again or use PIN', variant: 'destructive' });
    }
  };

  if (!isLocked) {
    return <>{children}</>;
  }

  const isLockedOut = Date.now() < lockedUntil;

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (isLockedOut) {
      const secondsLeft = Math.ceil((lockedUntil - Date.now()) / 1000);
      toast({ title: `Locked out`, description: `Try again in ${secondsLeft}s`, variant: "destructive" });
      return;
    }
    
    if (!navigator.onLine) {
      toast({ title: 'Internet needed', description: 'Connect to the internet to unlock with PIN, or use fingerprint.', variant: 'destructive' });
      return;
    }
    setChecking(true);
    let ok = false;
    try {
      const { data, error } = await (supabase as any).rpc('verify_report_pin', { p_branch_id: operatingBranchId || null, p_pin: pinInput });
      ok = !error && data === true;
    } catch { ok = false; }
    setChecking(false);
    if (ok) {
      setIsLocked(false);
      setAttempts(0);
    } else {
      const newAttempts = attempts + 1;
      setAttempts(newAttempts);
      setPinInput('');
      
      if (newAttempts >= MAX_ATTEMPTS) {
        setLockedUntil(Date.now() + LOCKOUT_MS);
        setAttempts(0);
        toast({ title: "Too many attempts", description: "Locked for 1 minute.", variant: "destructive" });
      } else {
        toast({ title: "Incorrect PIN", description: `${MAX_ATTEMPTS - newAttempts} attempts remaining`, variant: "destructive" });
      }
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] p-4 text-center">
      <div className="bg-white dark:bg-zinc-900 p-8 rounded-2xl shadow-xl max-w-sm w-full border border-zinc-200 dark:border-zinc-800">
        <div className="w-12 h-12 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-full flex items-center justify-center mx-auto mb-4">
          <Lock className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-bold mb-2">Restricted Access</h2>
        <p className="text-sm text-muted-foreground mb-6">Enter the 4-digit PIN to view this page.</p>
        
        <form onSubmit={handleUnlock} className="flex flex-col gap-4">
          <Input 
            type="password" 
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={4}
            autoFocus
            value={pinInput}
            onChange={e => {
              // Only allow digits
              const val = e.target.value.replace(/[^0-9]/g, '');
              setPinInput(val);
            }}
            className="text-center text-2xl tracking-[0.5em] font-mono h-14"
            placeholder="****"
            disabled={isLockedOut}
          />
          <Button type="submit" size="lg" className="w-full" disabled={isLockedOut || checking}>
            {isLockedOut ? 'Locked' : checking ? 'Checking…' : 'Unlock'}
          </Button>
        </form>

        {/* Biometric unlock button — shown only on native devices with fingerprint/face */}
        {hasBiometric && (
          <button
            onClick={handleBiometricUnlock}
            className="mt-4 flex items-center justify-center gap-2 text-sm text-primary hover:text-primary/80 transition-colors mx-auto"
          >
            <Fingerprint className="w-5 h-5" />
            <span>Unlock with Fingerprint</span>
          </button>
        )}
      </div>
    </div>
  );
};
