# Hostelzzz — Book • Stay • Manage

Full-stack MERN multi-tenant SaaS & Accommodation Marketplace platform for **Hostels, PGs, Co-Living, and Long Stays**.

## Ecosystem Portals

1. **Customer & Resident Portal** (`Client/`):
   - Branded Splash & 3-slide Onboarding (`/splash`, auto-shown on first visit)
   - Login, Registration, Owner Registration, Email/Mobile OTP, Forgot & Reset Password
   - Marketplace Home (`/`), Explore Stays with advanced API filters & Map/List toggle (`/explore`), Property Details (`/properties/:slug`)
   - Interactive Bus-Seat-Style Individual Bed Booking (`/booking/:propertyId/select-bed`) protected by MongoDB Replica Set ACID transactions & atomic `InventoryLock`
   - My Bookings (`/bookings`), My Stay Resident Dashboard (`/my-stay`), Rent Invoices & PDF Receipts (`/my-stay/payments`), Meal RSVP (`/my-stay/food-menu`), Complaints & Service Requests (`/my-stay/complaints`), Resident Community Chat (`/my-stay/community`), Stay Extensions & Checkout Notice (`/my-stay/checkout`)
   - Profile & Slide-Over Drawer Menu (`/profile`)

2. **Property Owner SaaS Portal** (`/owner/dashboard`):
   - Multi-organization, multi-brand, multi-property selector
   - Real-time DB KPIs, Vacancy Revenue Opportunity (explicitly marked as estimate), Recharts analytics
   - Rooms & Beds Visual Inventory Builder (Building -> Floor -> Room -> Bed)
   - Marketplace Booking Approvals, Check-In activation, Walk-In Residents, Bed Transfers, Checkout Settlements
   - Automated Rent Invoice Generation, Offline Collection Recording (Cash/UPI/Bank), Expenses Ledger
   - Food Menu Management & Meal RSVP Production Tracking (estimated vs measured savings)
   - Staff Management, Attendance & Salaries, Offers, Announcements, CSV/Excel Reports, Subscription Plans

3. **Hostelzzz Super Admin Portal** (`/admin/dashboard`):
   - Platform Executive Overview & Recharts Revenue Analytics
   - Owner Organizations, Brands, Properties, Property Verification Queue
   - Customers & Residents oversight, Marketplace Bookings, Refunds
   - Subscription Plans & Organizations, First-Month-Rent Marketplace Commissions & Settlements
   - Supported Locations, Categories, Amenities, Banners, Offers, Reviews Moderation
   - Support Tickets & Partner Leads, Internal Platform Team Management, Immutable Audit Logs, Configurable Platform Settings

---

## Quick Start (Development)

### 1. Environment Configuration
Copy the example environment files (secrets are intentionally omitted from `.env.example`):

```powershell
Copy-Item Client\.env.example Client\.env
Copy-Item Server\.env.example Server\.env
```

In `Server/.env`:
- Provide `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` (minimum 32 characters each).
- Either set `MONGO_URI=mongodb://127.0.0.1:27017/hostelzzz?replicaSet=rs0` (with `USE_IN_MEMORY_DB=false`) OR set `USE_IN_MEMORY_DB=true` in development to auto-start an embedded MongoDB Replica Set (`rs0`) for full transaction support without manual MongoDB installation.

### 2. Install & Run Backend
```powershell
cd Server
npm install
npm test        # Runs unit & MongoDB replica-set integration tests
npm run dev     # Starts API on http://localhost:5000 (Swagger at /api/docs)
```

### 3. Install & Run Frontend
```powershell
cd Client
npm install
npm run dev     # Starts Vite on http://localhost:5173
```

---

## Development Demo Accounts (Seeded in Dev Mode Only)

| Role | Email | Password | Portal |
| :--- | :--- | :--- | :--- |
| Customer | `customer@hostelzzz.in` | `Customer@2026` | `/` (`/explore`, `/bookings`) |
| Resident / Customer | `ravi.kumar@gmail.com` | `Resident@2026` | `/` (`/my-stay`, `/bookings`) |
| Property Owner | `owner@deccanstays.in` | `Owner@2026` | `/owner/dashboard` |
| Super Admin | `superadmin@hostelzzz.in` | `Hostelzzz@Admin2026` | `/admin/dashboard` |

> Note: Seeded demo properties (**Lakeview Hostel**, **StayBuddy PG**, **CoLive Heights**, **Urban Nest PG**) are marked `isDemoListing: true` and are strictly blocked from running in `NODE_ENV=production`.
