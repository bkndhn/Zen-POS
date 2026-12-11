# Safe sales-access fix

Only the selected recent-sales finding (`lov_finding_ac0a983cd31a4e1e`) is addressed.

## Access rules
- Owners retain their tenant/branch sales history.
- Shared bills and line prices require Reports permission and the existing report-PIN unlock.
- Billing-authorized staff retain their own receipts for checkout, editing and original-number offline replay. This is not access to other cashiers' sales.
- Kitchen, service, waiter KOT reprints, token displays, stock/prep and numbering use non-financial readers with tenant/branch checks.
- Current-shift tally returns aggregates only; a non-report cashier can tally only their own open shift.
- Sales dashboard and tenant-wide accountant exports require report access rather than silently displaying a partial cashier-only total.

## Validation
- `scripts/security-sales-access-regressions.sql`: 23 rollback-only checks, including peer-sale denial, own receipt reads, non-financial tickets, live events, Ready/Complete/undo read-back, unchanged money/stock, shift tally, Reports permission/PIN, owner and cross-tenant access.
- Test fixtures were removed by rollback; live bill count remained 294.
- A pre-existing Ready notification queried a nonexistent remote-order bill link and aborted updates. The invalid lookup was removed; linked table-order and staff notifications remain.
- Public readers use invoker entry points and checked private helpers; no newly exposed privileged public reader remains.
- Browser checks are signed-out only: user-managed Supabase cannot mint a shop session for this environment. Physical printing and signed-in app workflows are not verified.

## Rollout caution
Publish the changed frontend and refresh/reinstall older devices before using the updated workflows. Old clients that still read shared bills directly will no longer receive those rows. Database restrictions are already active; refreshing an old client alone is insufficient until its updated frontend is deployed. No deployment or physical-device test is claimed here.

Leaked-password protection and unrelated findings are unchanged.