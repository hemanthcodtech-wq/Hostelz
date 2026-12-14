# Architecture, Business Rules & Scaling Roadmap

## 1. Request Flow & Security Isolation
Every backend route adheres to:
`Route → Authentication (JWT) → Authorization (Roles + Permissions) → Tenant Isolation (DB OrganizationMembership + Property Scope) → Subscription Entitlement Check → Zod Validation → Controller → Service → Repository/Model → MongoDB Transaction → Standardized JSON Response`.

- **Monetary precision**: All rents, deposits, advances, commissions, expenses, and refunds are stored as **integer paise** (`750000` = ₹7,500).
- **Concurrency safety**: Booking holds claim the `Bed` conditionally and write an `InventoryLock` protected by a unique partial index (`{ bed: 1, active: 1 }`) inside a MongoDB Replica Set transaction (`session.withTransaction`). Duplicate payment callbacks and retry requests are guarded by `idempotencyKey` and unique gateway IDs.
- **Immutable ledgers**: `FinancialLedger` and `AuditLog` reject updates and deletions via Mongoose pre-hooks.

## 2. Configurable Commercial & Operational Settings
Rather than hardcoding commercial terms, Hostelzzz reads configurable values from `PlatformSetting` (editable in Super Admin `/admin/settings`):
- `commission_rate_percent` (default `15`): Commission % applied to first-month rent on marketplace-acquired check-ins.
- `commission_trigger` (default `RESIDENT_CHECKED_IN`): Can be switched to `BOOKING_CONFIRMED`.
- `commission_recurring_exempt` (default `true`): Exempts recurring monthly rent invoices from commission.
- `booking_hold_minutes` (default `15`): Temporary hold window before automatic cron release.
- `allow_owner_contact_before_booking` (default `false`): Masks owner phone numbers on public property pages until booking confirmation.

## 3. Integration Disabled States
External credentials are never fabricated:
- **Razorpay**: When `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` are unset, online order endpoints return `503 RAZORPAY_NOT_CONFIGURED` and the UI surfaces a clear notice while allowing offline Cash/UPI/Bank payment recording by owners.
- **Google OAuth**: `/auth/capabilities` reports `googleOAuth: false` when client credentials are unset, notifying the user cleanly on click.
- **AWS S3**: When `AWS_S3_BUCKET` is unset, uploads store safely in `Server/uploads` (`LOCAL_DEV` storage driver) with magic-byte content validation; configure `AWS_S3_BUCKET` and IAM role/keys for private S3 + presigned URLs.

## 4. Single-Server Limitations & Scaling Path
- **Current Single-EC2 Limitation**: In-process `node-cron` locks (`Set`), local Socket.IO memory adapter, and single-node MongoDB share CPU/RAM on one VM.
- **Horizontal Scaling Path**:
  1. Connect `REDIS_URL` with `@socket.io/redis-adapter` and Redis `SET NX EX` distributed job locks when scaling PM2 to multiple instances or multiple EC2 nodes behind an AWS ALB.
  2. Move MongoDB to a 3-node MongoDB Atlas or self-managed Replica Set.
  3. Serve S3 public images through CloudFront CDN and terminate SSL on ALB.
