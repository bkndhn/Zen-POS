export const SPICE_LEVELS = ['Mild', 'Medium', 'Spicy', 'Extra Spicy'] as const;
export type SpiceLevel = typeof SPICE_LEVELS[number];
const RE = /\s*\|?\s*SPICE:\s*(Mild|Medium|Spicy|Extra Spicy)\s*/i;
export function getSpiceLevel(note: string): SpiceLevel | null {
  const m = (note || '').match(RE);
  return m ? (SPICE_LEVELS.find(s => s.toLowerCase() === m[1].toLowerCase()) ?? null) : null;
}
/** Sets (or clears when same level tapped again) the spice tag while keeping the rest of the note. */
export function toggleSpiceLevel(note: string, level: SpiceLevel): string {
  const current = getSpiceLevel(note);
  const rest = (note || '').replace(RE, ' ').trim();
  if (current === level) return rest;
  return rest ? `${rest} | SPICE: ${level}` : `SPICE: ${level}`;
}
