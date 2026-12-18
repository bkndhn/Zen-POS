/**
 * Who may change whose password, and how.
 * - 'set'  : the caller types the new password (own account, or an owner for staff they created;
 *            staff sign-ins have no mailbox of their own, so the owner is their recovery channel).
 * - 'link' : the platform admin can only send a recovery link to the shop owner's own email,
 *            so the platform can never choose an owner's password and sign in as them.
 * - 'deny' : everything else.
 */
export interface ResetParty { id: string; user_id: string; role: string; admin_id?: string | null }
export type ResetAction = 'set' | 'link' | 'deny';

export function resetAction(caller: ResetParty, target: ResetParty): ResetAction {
  if (caller.user_id === target.user_id) return 'set';
  if (caller.role === 'super_admin') return target.role === 'admin' ? 'link' : 'deny';
  if (caller.role === 'admin' && target.role === 'user' && target.admin_id === caller.id) return 'set';
  return 'deny';
}
