export const SPICE_LEVELS = ['Mild', 'Medium', 'Spicy', 'Extra Spicy'] as const;
export type SpiceLevel = typeof SPICE_LEVELS[number];
/** Cooking notes are short; anything longer is cut before it is searched or stored. */
export const MAX_COOKING_NOTE = 250;
const clip = (note: string) => (note || '').slice(0, MAX_COOKING_NOTE);
// Bounded spacing keeps matching fast whatever is typed.
const FIND = /SPICE: {0,3}(Extra Spicy|Mild|Medium|Spicy)/i;
const TAG = /[ \t]{0,3}\|?[ \t]{0,3}SPICE: {0,3}(?:Extra Spicy|Mild|Medium|Spicy)[ \t]{0,3}/i;
export function getSpiceLevel(note: string): SpiceLevel | null {
  const m = clip(note).match(FIND);
  return m ? (SPICE_LEVELS.find(s => s.toLowerCase() === m[1].toLowerCase()) ?? null) : null;
}
/** Sets (or clears when same level tapped again) the spice tag while keeping the rest of the note. */
export function toggleSpiceLevel(note: string, level: SpiceLevel): string {
  const current = getSpiceLevel(note);
  const rest = clip(note).replace(TAG, ' ').trim();
  if (current === level) return rest;
  const tag = `SPICE: ${level}`;
  const shortRest = rest.slice(0, MAX_COOKING_NOTE - tag.length - 3).trim();
  return shortRest ? `${shortRest} | ${tag}` : tag;
}
