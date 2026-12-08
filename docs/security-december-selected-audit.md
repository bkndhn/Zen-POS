# Selected security fixes — December 8

Scope: the 17 findings selected by the user. No other finding was fixed or ignored.
No existing sale, item, payment, account status or setting was permanently changed.

## Rules and checked paths

| Rule | Checked places | Outcome |
| --- | --- | --- |
| A login cannot claim somebody else's shop profile. | `link_auth_provider`, `auth_providers` policies, `handle_new_user`, `AuthContext` profile lookup and login status check | Provider ownership is checked against Supabase identities; direct mapping writes are unavailable; signup no longer reassigns a profile through a provider mapping. |
| An account cannot reactivate itself. | `profiles` update policies, `prevent_profile_privilege_escalation`, `Users` status actions, `is_user_allowed_to_login`, `AuthContext` | Self-status changes denied; owner-managed staff status actions remain allowed. |
| Paused platform accounts cannot read or change shifts and mandates. | `is_super_admin`, `get_my_admin_id`, all `shifts` policies, `payment_mandates` read policy; Billing shift open/read, Z Report read/close, Overnight Shift close, CashRegisterLive shift count, SubscriptionBilling mandate read; payments-create-mandate and payments-mandate-control | Status-aware database checks apply to table callers; privileged mandate endpoints now reject paused profiles before reads. |
| Subscription collection links require an active shop owner. | RenewSubscription, payments-create-link, `_shared/pricing`, `_shared/paymentAccess` | Role and status checked before pricing or provider calls. |
| A staff payment link may target only an order in an assigned branch. | payments-create-link order lookup, caller-authenticated branch-access check, gateway selection, transaction insert and remote-order link update | Actual source branch determines credentials and stored transaction; final update also scopes branch and unpaid state. |
| Caller-selected URLs cannot make AI fetch arbitrary destinations. | AiMenuBuilder menu/photo uploads, AiMenuImportDialog uploads, ai-menu-parse and ai-image-match inputs and gateway image construction | Both existing upload interfaces send data URLs; backend accepts only validated image bytes with bounded sizes, rejecting network URLs and SVG. Existing model calls are unchanged. |
| Paused owners cannot obtain AI business insights. | ai-insights authentication, owner lookup, bill/item aggregation and response | Active-owner check added before privileged sales reads and quota writes. |
| Extra charges cannot be negative or managed without Settings authority. | additional_charges policies and amount constraint; Settings, AddAdditionalChargeDialog, EditAdditionalChargeDialog; TableOrderBilling charge sum; secure_create_bill charge validation | Database enforces nonnegative amounts and Settings authority; existing nonnegative configured charges stay unchanged. |
| Staff cannot persist arbitrary bill totals or line prices directly. | bills/bill_items policies and triggers; Billing checkout and saved-bill edit; TableOrderBilling checkout; OnlineOrders checkout; pending bill replay and legacy generic bill queue; server secure_create_bill and secure_update_bill; legacy create_bill_transaction overloads | Direct staff financial writes blocked. Edits are atomic and server-calculated with approved prices and the existing 20% staff discount limit. Current and legacy queues use checked checkout and original printed numbers. Unused legacy creation overloads no longer accept browser calls. Kitchen/ServiceArea status-only updates and Reports/VoidBill deletion flags remain unaffected. |
| Staff without sales-report authority must not receive unrestricted shared sales rows. | bills_select, can_read_report_bills, ProtectedRoute/Reports, recent-bill readers in Billing, KitchenDisplay, KitchenPrep, WaiterCompanion, TokenDisplay, CustomerDisplay, ServiceArea, Dashboard, CRM, stock and cash-register readers | **Pending decision.** These operational readers currently depend on the same broad recent-bill access. Restricting raw rows to Reports requires narrower operational readers, not simply hiding the Reports page. Existing visibility remains unchanged rather than breaking those screens. |

## Background and historical behavior

- `_shared/settle` still processes already issued provider transactions with service credentials; existing paid transactions were not rewritten or cancelled.
- Stock deductions remain in `secure_create_bill`. Saved-bill editing does not introduce a second stock deduction.
- Archived readers and archive activation gates were not changed.
- Active Super Admin operational-data access is a separate known discrepancy with the user's privacy rule; it was not changed under this selected-only request.

## Verification

- 232 app tests passed; 13 signed-in smoke/authorization tests skipped because credentials/session are unavailable.
- 15 database regression checks passed using role-scoped requests in a rollback-only transaction. Temporary bills, items, audits, notifications and account changes were rolled back; follow-up reads confirmed no fixture items or bills remained and the platform account remained active.
- Checks covered unverified login linking, direct staff header/line edits, tampered totals/base values, approved prices, the 20% discount limit, retained kitchen status updates, profile-less copying, negative charges, self-reactivation, paused platform shift reads/inserts/updates and mandate reads.
- Edge deployment covers the two image handlers, insights, payment links and the two mandate handlers.
- No authenticated end-to-end UI, physical printer or real payment test was available. These tests are not an advanced penetration test.
- Sixteen selected findings were marked fixed. The shared-recent-sales finding remains active; unselected leaked-password protection remains untouched.