import React, { useState } from 'react';
import { requireOnline } from '@/utils/onlineGuard';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/hooks/use-toast';
import { KeyRound, Eye, EyeOff, RefreshCw } from 'lucide-react';

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  targetProfileId: string;
  targetLabel: string;
  /** Send a reset link to the account's own email instead of choosing its password. */
  recoveryLink?: boolean;
}

const generatePwd = () => {
  const chars = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%';
  const arr = new Uint32Array(12);
  crypto.getRandomValues(arr);
  return Array.from(arr, (v) => chars[v % chars.length]).join('');
};

export const ResetPasswordDialog: React.FC<Props> = ({ open, onOpenChange, targetProfileId, targetLabel, recoveryLink = false }) => {
  const [pwd, setPwd] = useState('');
  const [ownPwd, setOwnPwd] = useState('');
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!recoveryLink && (!pwd || pwd.length < 8)) {
      toast({ title: 'Too short', description: 'Password must be at least 8 characters.', variant: 'destructive' });
      return;
    }
    if (!recoveryLink && (!/[A-Z]/.test(pwd) || !/[a-z]/.test(pwd) || !/[0-9]/.test(pwd))) {
      toast({ title: 'Weak password', description: 'Password must contain uppercase, lowercase, and a number.', variant: 'destructive' });
      return;
    }
    if (!ownPwd) {
      toast({ title: 'Confirm it is you', description: 'Enter your own password to change this one.', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      requireOnline('Resetting a password');
      const { data, error } = await supabase.functions.invoke('admin-reset-password', {
        body: recoveryLink
          ? { target_profile_id: targetProfileId, current_password: ownPwd }
          : { target_profile_id: targetProfileId, new_password: pwd, current_password: ownPwd },
      });
      if (error || (data as any)?.error) {
        let message = (data as any)?.error;
        try { message = message || (await (error as any)?.context?.json?.())?.error; } catch {}
        throw new Error(typeof message === 'string' ? message : 'Unable to reset password');
      }
      if (recoveryLink) {
        toast({ title: 'Reset link sent', description: `${targetLabel} will get an email with a link to choose a new password.` });
        setOwnPwd('');
        onOpenChange(false);
        return;
      }
      // Cleanly terminate active sessions for the targeted user
      try {
        const bc = new BroadcastChannel('zenpos-session-sync');
        bc.postMessage({
          type: 'FORCE_LOGOUT',
          targetProfileId,
          reason: 'Your password was reset by an administrator. Please sign in with your new password.'
        });
        bc.close();
      } catch {}

      try {
        const channel = supabase.channel(`force-logout-broadcast-${targetProfileId}`);
        channel.subscribe(async (status) => {
          if (status === 'SUBSCRIBED') {
            await channel.send({
              type: 'broadcast',
              event: 'force_logout',
              payload: { force: true, reason: 'Password has been reset. Please sign in again.' }
            });
            supabase.removeChannel(channel);
          }
        });
      } catch {}

      toast({
        title: 'Password updated',
        description: `New password set for ${targetLabel}. Share it securely.`,
      });
      setPwd('');
      setOwnPwd('');
      onOpenChange(false);
    } catch (e: any) {
      toast({ title: 'Reset failed', description: e?.message || 'Unable to reset password', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><KeyRound className="w-4 h-4" /> Reset Password</DialogTitle>
          <DialogDescription className="text-xs">
            {recoveryLink
              ? <>Send <strong>{targetLabel}</strong> an email with a link to choose their own new password. You never see or set it.</>
              : <>Set a new password for <strong>{targetLabel}</strong>. The user can sign in immediately with the new password.</>}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {!recoveryLink && (<>
          <Label className="text-xs">New password</Label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Input
                type={show ? 'text' : 'password'}
                value={pwd}
                onChange={(e) => setPwd(e.target.value)}
                placeholder="At least 8 characters"
                autoFocus
              />
              <button
                type="button"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground"
                onClick={() => setShow((s) => !s)}
              >
                {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <Button type="button" variant="outline" size="icon" title="Generate" onClick={() => { setPwd(generatePwd()); setShow(true); }}>
              <RefreshCw className="w-4 h-4" />
            </Button>
          </div>
          </>)}
          <Label htmlFor="reset-own-password" className="text-xs">Your own password</Label>
          <Input
            id="reset-own-password"
            type="password"
            autoComplete="current-password"
            value={ownPwd}
            onChange={(e) => setOwnPwd(e.target.value)}
            placeholder="Confirms it is really you"
          />
          {!recoveryLink && <p className="text-[11px] text-muted-foreground">Copy or share the password securely with the user. It won't be shown again.</p>}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button onClick={submit} disabled={saving || (!recoveryLink && !pwd) || !ownPwd}>
            {saving ? 'Saving…' : recoveryLink ? 'Send reset link' : 'Update Password'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ResetPasswordDialog;
