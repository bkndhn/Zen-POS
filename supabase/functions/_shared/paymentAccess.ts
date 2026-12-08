export interface PaymentCaller { role: string; status: string | null }

export function mayCreateSubscriptionLink(profile: PaymentCaller): boolean {
  return profile.role === 'admin' && profile.status === 'active';
}

export function mayCreateOrderLink(profile: PaymentCaller): boolean {
  return (profile.role === 'admin' || profile.role === 'user') && profile.status === 'active';
}