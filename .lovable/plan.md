# Protect sales access without breaking order handling

## Approval needed
Removing shared recent-sales access affects the kitchen, waiter, counter and stock screens. Approve replacing that access with purpose-specific order readers before changing the permissions.

## Selected sales-access fix
- Keep complete sales history, totals and financial details available only to the shop owner or staff with Reports permission and any required Reports PIN unlock.
- Remove the blanket two-day and own-created-bill exceptions from full sales-history access, covering live bills, archived bills and their lines.
- Preserve kitchen and service queues through limited order readers containing only the fields their workflows require.
- Preserve counter numbering, reconnect retries, authorized checkout receipts and stock calculations through narrowly authorized readers; do not grant bulk sales access to restore these features.
- Keep platform administrators out of these sales readers. The current shared branch helper permits platform administrators; do not widen or change unrelated table access as part of this request.
- Do not move bills, change existing sales, or fix or ignore other findings.

## Password protection
This project's externally managed Supabase setting cannot be enabled from Lovable. The owner must enable **Authentication → Settings → Password security → Leaked password protection** in Supabase; an eligible paid plan may be required. Keep this finding open until a scan confirms it is enabled. This blocks known compromised passwords when passwords are created or changed; it does not re-check existing passwords or replace sales-access protection.

## Technical approach and verification
- Inventory direct bill readers and sales-returning functions before changing access.
- Enforce Reports permission, tenant/branch access, active account status and PIN checks server-side; use fixed search paths and narrow execution grants for operational functions.
- Test denied shared-sales reads for staff without Reports access, permitted owner/authorized Reports reads, PIN-locked reads, archived reads and cross-tenant denial.
- Test numbering, replay identity, kitchen/service updates, stock readers and authorized receipt retrieval with isolated, rollback-only fixtures.
- Run affected application tests and re-check deployed policies before marking the sales finding fixed.
- Signed-in shop screens and physical printing remain unverified unless a shop session and printer become available.

## Current result
**Fixed:** 0 of these 2 selected issues in this request.
**Remaining:** 2 — sales-access approval and the manual Supabase password setting.
Re-scan after the fixes; automated checks do not replace advanced penetration testing.
