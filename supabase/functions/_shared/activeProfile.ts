/** Missing profiles fail closed; null status retains the existing legacy active default. */
export function isActiveProfile(profile: { status?: string | null } | null | undefined): boolean {
  return !!profile && (profile.status ?? 'active') === 'active';
}
