# ZenPOS architecture

- Quick counter checkout reuses Billing payment calculations and the pending-bill outbox rather than a separate billing route, so tax, permissions and receipt settings stay consistent.
- Replay pending bills through secure_create_bill with their original bill numbers; never separately insert bill lines or deduct stock, because partial uploads are unsafe.
- Receipt calibration is device-local and shared by receipt generation and the alignment ticket, so physical printer settings do not alter another device.
- Paper calibration is edited from Settings Hardware, not the pairing dialog, so there is one authoritative editor for width, spacing and feed.
- Reports may view and reprint archived bills but must block live-only delete/restore actions, so historical records cannot trigger incorrect stock changes.
- The kitchen USB printer is device-local, uses its own USB connection in parallel with the counter receipt, and the counter USB reconnect must skip it; station Bluetooth mappings stay for non-kitchen stations, so one cart never prints the same station twice.
- Online-menu payment choice (shop_settings.remote_payment_methods) is enforced by a BEFORE INSERT trigger on remote_orders, and the checkout UI only mirrors it via src/utils/remotePaymentMethods.ts, because customers can bypass the UI and insert directly.
- Read .agents/AGENTS.md for existing product naming conventions.
- Public menu device caching must revalidate through public-safe RPCs; session storage is not CDN edge caching and must never contain private operational data.
- Portal theme settings reuse useBranchSettings for owner identity, active-branch persistence and inheritance rather than issuing separate settings queries.
- Notification workers use bounded parallel leased claims with claim-specific acknowledgement; retry only zero-success transient failures to avoid duplicating partial deliveries.
- Counter connection heartbeats contain only device labels and timestamps, run independently of billing, and are owner-scoped by RLS; freshness is not proof of printer or payment health.
- Monthly bill archives remain preparation-only until historical readers, durable references, authorized edits and original-number replay are verified; never remove live bills or schedule moves before those gates pass.
- The archive worker is service-only, bounded to 100 bills, checks exact content before deletion, skips linked records, and fails closed behind private verification gates; never claim capacity from its existence.
- Purchase history uses restrictive server PIN policies and a private helper so existing permissive write policies cannot bypass protected reads.
- Webhook destinations and signing keys are managed only by the actual shop owner through RLS, and user-triggered deliveries require matching owner identity; staff cannot redirect business events.
- Purchase and return RPCs validate supplier/purchase tenant ownership before inserting, with tenant-reference triggers retained as defence in depth; stock transaction behaviour stays atomic.
- Report PIN changes revoke all tenant user unlocks and share a transaction lock with PIN verification, so old PINs cannot race revocation.- Password recovery links always target /reset-password on the public domain (never private previews) and a recovery session is held on that page until the new password is confirmed twice, so reset links cannot silently sign users into the POS.
- Kitchen screen auto-print is device-local, off by default, prints only new pending table/QR orders to the dedicated kitchen printer (never a browser dialog) and remembers printed ids, because counter bills already print their own kitchen tickets and reloads must not reprint.
- Counter Send to kitchen creates a pending table order and hands settlement to Table Billing; kitchen-screen auto-print handles its ticket, so sending never creates a sale or deducts stock twice.
- Waiter billing shortcuts target an explicit seat check and open payment directly; multi-check actions show a choice to prevent charging the wrong seat.
- Table settlement honors explicit print/no-print actions and prints only the customer receipt, because the order's kitchen ticket belongs to order submission.
- AI menu parsing and photo matching accept validated uploaded image bytes, never caller-selected fetch URLs, to prevent external destination abuse.
- Payment-link creation authorizes the stored caller role and the source order's branch before contacting a provider, so privileged writes cannot cross staff branch access.
- Saved-bill edits use secure_update_bill for atomic, server-priced line replacement; direct staff money/line writes are blocked while kitchen status updates remain available.

- Operational bill screens use order-only RPCs backed by private checked helpers and bill_order_events, never raw sales reads; this preserves kitchen/service updates without granting Reports access.
- Sales reads require tenant/branch ownership plus Reports permission and PIN unlock, except a permitted cashier’s own receipts; shift closing uses a checked current-shift aggregate rather than peer transaction rows.
