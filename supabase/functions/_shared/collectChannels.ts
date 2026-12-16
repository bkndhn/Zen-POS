/** Where a shop has switched on automatic (gateway) collection. */
export type CollectChannels = 'online' | 'walkin' | 'both' | 'off';
/** A single place money is collected: online orders, or walk-in (counter and tables). */
export type CollectChannel = 'online' | 'walkin';

/** Unknown or missing values fall back to online-only, the behaviour before the choice existed. */
export function normalizeCollectChannels(value: unknown): CollectChannels {
  return value === 'walkin' || value === 'both' || value === 'off' ? value : 'online';
}

export function channelAllows(value: unknown, channel: CollectChannel): boolean {
  const c = normalizeCollectChannels(value);
  return c === 'both' || c === channel;
}

export const CHANNEL_OFF = 'CHANNEL_OFF';
