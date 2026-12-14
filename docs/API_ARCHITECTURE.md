# Hostelzzz REST API Reference

Base Prefix: `/api/v1`  
Interactive Swagger UI: `/api/docs`

## Standardized Response Format
Success:
```json
{
  "success": true,
  "message": "Request completed successfully",
  "data": {},
  "meta": {}
}
```
Error:
```json
{
  "success": false,
  "message": "Validation failed",
  "code": "VALIDATION_ERROR",
  "errors": []
}
```

## API Route Groups
- `/api/v1/health` — Server & MongoDB health check
- `/api/v1/auth/*` — Register (customer/owner), Login (with Admin TOTP MFA), Refresh token rotation, Logout / Logout-All, OTP request/verify, Forgot/Reset Password, Capabilities
- `/api/v1/properties/*` — Marketplace Home, Search/Explore filters & geospatial query, Property Details & live bed map, Save/Unsave
- `/api/v1/bookings/*` — Atomic bed booking holds, Customer bookings list, Reschedule, Cancel
- `/api/v1/payments/*`, `/api/v1/rent/*`, `/api/v1/deposits/*`, `/api/v1/refunds/*` — Razorpay orders, signature verification, verified webhooks, offline collection recording, PDF receipts
- `/api/v1/stays/*`, `/api/v1/food/*`, `/api/v1/meal-rsvp`, `/api/v1/complaints/*`, `/api/v1/service-requests/*`, `/api/v1/messages/*` — Active-stay-gated Resident My Stay modules & real-time community chat
- `/api/v1/owner/*`, `/api/v1/organizations/*`, `/api/v1/brands/*`, `/api/v1/buildings/*`, `/api/v1/floors/*`, `/api/v1/rooms/*`, `/api/v1/beds/*`, `/api/v1/residents/*`, `/api/v1/staff/*`, `/api/v1/expenses/*`, `/api/v1/subscriptions/*`, `/api/v1/commissions/*`, `/api/v1/reports/*` — Tenant-isolated Owner SaaS operations & CSV/Excel exports
- `/api/v1/admin/*`, `/api/v1/settlements` — Super Admin platform governance, verification approval, commission invoicing, settlements, catalog CRUD, internal team, audit logs, platform settings
- `/api/v1/users/*`, `/api/v1/notifications/*`, `/api/v1/support/*`, `/api/v1/uploads/*`, `/api/v1/leads/partner` — Profile, addresses, notifications, support tickets, S3/local file uploads, partner leads
