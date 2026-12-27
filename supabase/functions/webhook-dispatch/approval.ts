/**
 * A shop's webhook address receives deliveries only while the platform admin has
 * approved that exact address. Editing the address leaves the old approval behind,
 * so the new one waits for approval again.
 */
export interface WebhookDestination { url?: string | null; approved_url?: string | null }

export function isApprovedDestination(ep: WebhookDestination): boolean {
  return typeof ep.url === 'string' && ep.url.length > 0 && ep.approved_url === ep.url;
}
