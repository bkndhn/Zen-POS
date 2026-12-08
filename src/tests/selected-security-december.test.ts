import { describe, expect, it } from 'vitest';
import { validatedImages, validatedNamedImages } from '../../supabase/functions/_shared/validatedImages';
import { mayCreateOrderLink, mayCreateSubscriptionLink } from '../../supabase/functions/_shared/paymentAccess';

const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aV1sAAAAASUVORK5CYII=';

describe('selected AI image destination protections', () => {
  it('accepts existing uploaded PNG files', () => expect(validatedImages([png])).toEqual([png]));
  it.each(['http://127.0.0.1/private', 'http://169.254.169.254/', 'https://example.com/redirect',
    'file:///etc/passwd', 'data:image/svg+xml;base64,PHN2Zz4='])('rejects fetch destinations: %s', url => {
    expect(() => validatedImages([url])).toThrow();
    expect(() => validatedNamedImages([{ id: 'food-1', url }])).toThrow();
  });
  it('rejects non-image bytes disguised as a PNG', () => {
    expect(() => validatedImages(['data:image/png;base64,aGVsbG8='])).toThrow();
  });
  it('preserves food identifiers and uploaded bytes', () => {
    expect(validatedNamedImages([{ id: 'food-1', url: png }])).toEqual([{ id: 'food-1', url: png }]);
  });
  it('rejects malformed image arrays', () => {
    expect(() => validatedImages('https://example.com')).toThrow();
    expect(() => validatedNamedImages([null])).toThrow();
  });
});

describe('subscription payment collection authorization', () => {
  it('allows only active shop owners', () => {
    expect(mayCreateSubscriptionLink({ role: 'admin', status: 'active' })).toBe(true);
    expect(mayCreateSubscriptionLink({ role: 'user', status: 'active' })).toBe(false);
    expect(mayCreateSubscriptionLink({ role: 'super_admin', status: 'active' })).toBe(false);
    expect(mayCreateSubscriptionLink({ role: 'admin', status: 'paused' })).toBe(false);
  });
  it('keeps order-link creation available to active shop staff', () => {
    expect(mayCreateOrderLink({ role: 'user', status: 'active' })).toBe(true);
    expect(mayCreateOrderLink({ role: 'super_admin', status: 'active' })).toBe(false);
    expect(mayCreateOrderLink({ role: 'admin', status: 'deleted' })).toBe(false);
  });
});