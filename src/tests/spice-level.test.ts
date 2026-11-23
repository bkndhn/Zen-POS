import { describe, it, expect } from 'vitest';
import { toggleSpiceLevel, getSpiceLevel } from '@/utils/spiceLevel';
describe('spice level note tag', () => {
  it('adds level to empty note', () => expect(toggleSpiceLevel('', 'Mild')).toBe('SPICE: Mild'));
  it('keeps cooking note and replaces level', () => expect(toggleSpiceLevel('no onion | SPICE: Mild', 'Spicy')).toBe('no onion | SPICE: Spicy'));
  it('tapping same level clears it', () => expect(toggleSpiceLevel('no onion | SPICE: Spicy', 'Spicy')).toBe('no onion'));
  it('reads level', () => expect(getSpiceLevel('SPICE: Extra Spicy')).toBe('Extra Spicy'));
});
