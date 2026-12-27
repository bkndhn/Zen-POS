# Roadmap
## Selected security request — December 8
- [x] Verified linked logins and account-status protection
- [x] Paused platform administrator shift/mandate access and fail-closed item copying
- [x] Authorized payment links and safe uploaded AI images; active-owner insights
- [x] Protect bill totals/lines and extra charges, preserving checkout and authorized edits
- [x] Recent sales visibility — order-only readers deployed, consumers rewired, sales RLS restricted; 23 rollback-only checks passed; selected finding marked fixed
- [x] Regression checks and selected finding status updates: 232 app tests passed, 15 database checks passed with all fixtures rolled back; 16 selected findings marked fixed
- [ ] Signed-in payment, bill-editing and shift UI verification (blocked: user-managed Supabase cannot supply a signed-in test session)
## Current waiter payment and activity request
- [ ] Seat-aware direct Send & Bill shortcuts and permission-aware billing actions
- [ ] Complete & Print from Table Billing, without another kitchen ticket
- [ ] Revalidate customer order updates after reconnect and missed notifications
- [ ] Real QR seat checkout, printed kitchen ticket and Reports/handover reconciliation (blocked: no signed-in shop session or physical printer access)
## Current kitchen workflow request
- [x] Add counter Send to kitchen using pending table orders, without creating a sale or deducting stock (focused tests passed; authenticated UI flow unverified)
- [x] Explain actual kitchen printer pairing and separate 58mm receipt calibration
- [ ] Real QR seat checkout, blind shift close and matching Reports/Analytics totals (blocked: authenticated session unavailable for user-managed Supabase)
- [ ] Physical kitchen/58mm print verification (blocked: actual printer inaccessible)

- [x] Repair portal theme selector imports, settings wiring and related preview compilation blockers
- [x] Finish public ordering animations, safe 60-second device caching, and mobile cart verification (isolated test data; real payments remain unverified)
- [ ] Actual CDN edge caching (blocked: needs a configured CDN endpoint; device caching is not edge caching)
- [x] Quick calculator checkout using the existing billing rules and local durable save
- [x] Automatic offline bill replay with original bill numbers and atomic bill/stock creation
- [x] Receipt width, margin, feed and cutter calibration with a test ticket
- [x] Verify counter and sync tests
- [x] Kitchen USB printer printing alongside the counter receipt
- [x] Physical numpad keys on the counter pad
- [x] Bills-waiting-to-upload panel in Settings
- [x] Billing: park up to 10 bills with a name, recall/swap/delete (F8)
- [ ] Network (LAN) kitchen printer (blocked: needs an Android app update built in Android Studio)
- [ ] Physical printer test and signed-in shop sale (blocked: needs your printer and a signed-in shop)
- [x] Verify live identity semantics and tax-rate data
- [x] Enforce tax-rate tenant foreign key
- [x] Standardize frontend tenant/auth identifiers and add tests
- [x] Make Capacitor SQLite the authoritative generic write queue
- [x] Add SQLite migration, connection recovery, durability, and migration verification
- [x] Harden the seven-day offline license anchor on native devices
- [x] Add safe guards for critical online-only actions
- [x] Add queue idempotency/locking protections and validate build/tests
- [x] Item expiry date + fridge expiry board in Kitchen Prep
- [x] Quick cash tender buttons + change due in payment dialog (additive only)
- [x] Billing cards: near-expiry badge, fast-mover badge (additive only)
- [x] Near-expiry clearance discount suggestion (optional, cashier-applied)
- [x] Expiry report: sell-first priority + suggested clearance discount
- [ ] Live Razorpay/PhonePe payment + own-server webhook endpoint (blocked: needs gateway keys and a server URL from user)
- [ ] Signed-in Kitchen Prep vs Reports check (blocked: preview sign-in unavailable for this backend)
- [ ] TallyPrime import walkthrough (blocked: needs user's TallyPrime install)
- [x] Remove stray 'n / ? marks on Items page
- [x] Map newer pages (Kitchen Prep, Tokens, AI pages, Stock Adjustment) into permissions
- [x] Free AI item photo + 360° GIF, gated by Super Admin "allow_ai_media"
- [x] Landing page prices/text/contacts from Super Admin settings everywhere
- [x] Super Admin-only client creation; self sign-ups start paused
- [ ] Owner self-signup (cancelled by user: Super Admin adds clients)
- [ ] Native Android/iOS install files (blocked: must be built on a computer with Android Studio / Xcode)
- [x] Customer screen (pole display) with running total, struck-through happy-hour prices and UPI pay QR, paired by private code
- [x] Happy-hour prices applied in Billing and accepted by the server for staff bills
- [x] Pre-rush printer warning with test print in Billing and Waiter Companion
- [x] Token TV: sound, recently-called list, live/offline status
- [x] Anonymous visitors cannot read any shop's private data (checked)
- [ ] Signed-in shop test: create a real happy-hour rule and ring a bill (blocked: preview cannot sign in to this backend)
- [x] Online menu payment choice per shop: both / UPI only / pay on delivery only, enforced by the server
- [x] Fix online-menu order numbers (every recent order was numbered "1")
- [x] Home page: how it works, FAQ, delivery & shift highlights
- [ ] Signed-in shift walkthrough (open → cash bill → close → Reports → Shifts) (blocked: preview cannot sign in to this backend; steps given to user)
- [x] Recheck Billing, Demo, Waiter, Dashboard and Kitchen pages after recent theme changes
- [x] Scale step 1: database lookup indexes for bills, orders, items, expenses
- [x] Scale step 2, stage 1: empty monthly bill/item storage, protected reads, server-only candidate preview; no live records moved and no schedule enabled
- [ ] Scale step 2 activation: durable references and complete historical readers/edits/replay, followed by authenticated validation and an agreed quiet window (blocked: external unmanaged sign-in; do not enable moves before these gates)
- [x] Build bounded transactional archive worker with fail-closed activation and exact-copy checks; anonymous denial and blocked gate verified, no moves or schedule enabled
- [ ] Full archive movement/rollback fixtures, unified history/edits/replay and automatic schedule (blocked: activation gates and signed-in validation remain unmet)
- [x] Fix selected purchase Reports PIN access issue and rescan all findings (12 focused tests passed; unselected findings left unchanged)
- [x] Scale step 3: bounded parallel notification delivery with recoverable queue claims
- [x] Scale step 3: owner-only counter connection monitor, independent of billing and stock writes
- [x] Verify scaling-step tests, access rules and deployment (162 tests passed; 13 skipped)
- [ ] Real signed-in counter status and phone push delivery (blocked: external unmanaged sign-in and physical phone unavailable)
- [x] Full app review (delivered in chat)
- [x] Bolder kitchen ticket: tall KOT number and table, bold uppercase cooking notes
- [x] Multi-round View order sheet on waiter page
- [x] Bold receipt bytes, staff-confirmed Table UPI QR, combined Reports history and Dashboard Analytics readers (physical print and archived-total checks remain unverified)
- [ ] Real thermal print and phone reset walk-through (blocked: needs your printer, phone and email)
- [x] Combined continuation: standalone Paper & alignment with shared device-local spacing controls (8 command tests; isolated desktop/mobile controls verified)
- [x] Combined continuation: protect archived records from live-only delete/restore actions; existing history reader retained
- [ ] Combined continuation: signed-in historical totals and one-bill archive move (blocked: external unmanaged sign-in; archive activation gates remain off)
- [ ] Combined continuation: item size/spice modifiers and seat-wise settlement
- [x] Combined continuation: expose saved safe drop, next-shift float and incoming cashier in reconciliation history; existing close flow retained
- [ ] Combined continuation: automatic Razorpay UPI confirmation (blocked: connection declined; no payment integration will be added without it)

## Current combined request
- [ ] Lightweight illustrated customer order stages; generated image reference and reduced-motion support
- [ ] Counter Half/Full variants with validated price and stock
- [ ] Seat-wise checkout entry on waiter and counter, independent receipts
- [ ] Blind thermal handover slip containing opening float and denomination counts, never expected cash
- [ ] Physical waiter receipt calibration (blocked: actual printer inaccessible)

## Approved safe sales-access fix
- [x] Add private checked operational readers and non-financial live update events
- [x] Rewire kitchen, service, waiter KOT, tokens, customer display, numbering, stock/prep and current-shift tally
- [x] Restrict shared sales to authorized Reports users; preserve cashier-own receipts
- [x] Run 23 rollback-only database checks and 236 app tests (13 skipped); security rescan completed and only the selected finding marked fixed
- [ ] Signed-in live screen and physical print checks (blocked: no mintable session for user-managed Supabase or printer access)

## Handover tracking and publish
- [x] Shifts report: per-cashier safe drop, float handed over, over/short and float carry-over check (4 rule tests)
- [ ] Publish and refresh counter/kitchen tablets (publish from this chat; each tablet must be closed and reopened by staff)
- [ ] Real two-seat QR order, kitchen ticket print and handover slip vs Reports (blocked: needs a signed-in shop session and the physical printer)


## Cash drawer control
- [x] Mid-shift safe drops with time, who took the cash and who recorded it; deducted from expected closing cash and listed in Reports → Shifts
- [x] Incoming cashier accepts the opening float under their own login when starting a shift; shown in Reports → Shifts
- [x] Owner phone alert when a shift closes short or over beyond the amount set in Settings → Security alerts
- [x] 14 rollback-only database checks (scripts/cash-drawer-regressions.sql) and 243 app tests passed
- [ ] Signed-in drawer walk-through on a counter device (blocked: no signed-in shop session available here)
- [ ] Automatic UPI confirmation through a payment provider (blocked: needs the owner's Razorpay/PhonePe merchant keys)

## Selected security fixes — December 15
- [x] Active caller/owner checks for password reset and both AI actions; deployed (inline safeguards deployed successfully; shared-helper redeployment blocked by maintenance)
- [x] Bounded menu/order paste parsing with regression tests
- [x] Branch copy, purchase return, shift and bill guards applied; complete rollback-only regression checks after Supabase scheduled maintenance ends
- [x] QR table menu pricing applied; verify both public order readers after maintenance
- [x] Owner Reports PIN requirement applied; finish cashier-own-receipt exception review before clearing finding
- [x] Recheck selected database findings and update only their statuses after maintenance

- [x] 253 app tests passed (13 skipped); build clean; six selected findings marked fixed
- [ ] Shared active-profile helper deployment (blocked: Supabase scheduled maintenance; previously deployed inline status guards remain active)
- [x] After maintenance: 23 rollback-only branch, pricing, purchase-return, report-PIN and paused-account checks passed (scripts/security-branch-pricing-regressions.sql)
- [ ] Leaked-password protection (blocked: must be switched on by the owner in the Supabase dashboard, Auth settings)

## Gateway on/off per channel — December 16
- [x] Owner choice in Settings → Payment Gateway: online orders only, walk-in only, both, or off (existing shops stay online-only)
- [x] Server refuses pay links for a channel the owner switched off; customer tracker hides Pay Online when off
- [x] Walk-in auto-confirm QR on the bill payment step (counter and table billing); waiter QR button opens the bill when walk-in is on
- [x] 7 rule tests; 260 app tests passed; signed-out call to the new link service refused
- [ ] Signed-in walk-in QR payment with real Razorpay test keys (blocked: no signed-in shop session here; needs the owner to try one test payment)

## Plans and pricing — December 17
- [x] Plan list managed by Super Admin (add, edit, delete) with live updates
- [x] Client plans page: current plan, what's included, choose a plan (waits for Super Admin approval)
- [x] Super Admin approves or declines plan requests
- [x] 18 rollback-only plan approval checks pass (scripts/subscription-plan-regressions.sql)


## Selected security fixes — December 18
- [x] Bound email and quick-counter input before parsing; tests added
- [x] Deny paused platform-admin reads and restrict branch-settings and archive-status readers
- [x] Disable obsolete caller-priced bill creation; current Billing/Table Billing/offline entry point retained
- [x] Remove recent-expense access for unrelated staff; drawer uses checked cash-paid-out total
- [x] Payment-link contact comes from stored order; automatic reminders disabled
- [x] 14 rollback-only database access checks passed; all test fixtures rolled back
- [x] Walk-in menu ceiling and password-reset reauthentication/auditing safeguards deployed
- [x] Walk-in pay amount: staff capped at stored menu value; discounts, owner amounts and owner-permitted typed counter entries stay by design
- [x] Platform admin can only email a shop owner a reset link and cannot reset staff; owners still set passwords for their own staff (staff sign-ins have no mailbox)
- [ ] Leaked-password protection: external Supabase setting must be enabled by owner


## Selected security fixes — December 22
- [x] Purchase permission and PIN checks on create, return and void; owner reads require shop-wide PIN when set
- [x] Staff bill creation requires Billing, Table Billing or Online Orders permission
- [x] Public customer registration requires a recent order; saved branch and name taken from that order
- [x] Full-number WhatsApp customer check; deployed
- [x] Bounded pasted order-number and cooking-note matching with regression tests
- [x] 12 rollback-only database checks passed; app regression suite passed
- [ ] Webhook public destinations: needs owner decision before restricting supported integrations
- [ ] Owner-entered walk-in payment amounts: needs owner decision before removing custom/calculator payments
- [ ] Leaked-password protection: external Supabase setting must be enabled by owner
- [ ] Signed-in live payment, purchase and waiter walkthrough: needs shop login and real devices
