import { loadStandaloneDb, saveStandaloneDb } from './seedDatabase.js';

const SESSION_KEY = 'hz_demo_session_user_id';
const DEMO_TOKEN_PREFIX = 'demo-token-';

function uid(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function refCode(prefix) {
  return `${prefix}-2026-${Math.floor(1000 + Math.random() * 9000)}`;
}

function stripBase(url = '') {
  let clean = url;
  if (/^https?:\/\//i.test(clean)) {
    try {
      clean = new URL(clean).pathname;
    } catch {
      // ignore
    }
  }
  clean = clean.replace(/^\/api\/v1/i, '');
  if (!clean.startsWith('/')) clean = `/${clean}`;
  return clean.split('?')[0];
}

function parseBody(data) {
  if (!data) return {};
  if (typeof data === 'string') {
    try {
      return JSON.parse(data);
    } catch {
      return {};
    }
  }
  return data;
}

function sanitizeUser(u) {
  if (!u) return null;
  const safe = { ...u };
  delete safe.password;
  return safe;
}

function ok(config, data = {}, { message = 'Request completed successfully', status = 200, meta = {} } = {}) {
  return {
    status,
    statusText: 'OK',
    headers: { 'content-type': 'application/json' },
    config,
    data: { success: true, message, data, meta },
  };
}

function fail(config, status, message, code = 'REQUEST_ERROR') {
  const err = new Error(message);
  err.response = {
    status,
    statusText: message,
    config,
    data: { success: false, message, code, errors: [] },
  };
  return Promise.reject(err);
}

const PORTAL_DEFAULT_EMAILS = {
  CUSTOMER: 'customer@hostelzzz.in',
  OWNER: 'owner@deccanstays.in',
  ADMIN: 'superadmin@hostelzzz.in',
};

export function getStandaloneSessionForPortal(portal = 'CUSTOMER') {
  const db = loadStandaloneDb();
  const targetEmail = PORTAL_DEFAULT_EMAILS[portal] || PORTAL_DEFAULT_EMAILS.CUSTOMER;
  const found = db.users.find((u) => u.email.toLowerCase() === targetEmail) || db.users[0];
  if (!found) return null;
  localStorage.setItem(SESSION_KEY, found._id);
  localStorage.setItem('hz_has_session', '1');
  return {
    user: sanitizeUser(found),
    memberships: getUserMemberships(db, found._id),
    accessToken: `${DEMO_TOKEN_PREFIX}${found._id}`,
  };
}

export function getInitialStandaloneSession() {
  const db = loadStandaloneDb();
  const storedId = localStorage.getItem(SESSION_KEY);
  const existing = storedId ? db.users.find((u) => u._id === storedId) : null;
  if (existing) {
    localStorage.setItem('hz_has_session', '1');
    return {
      user: sanitizeUser(existing),
      memberships: getUserMemberships(db, existing._id),
      accessToken: `${DEMO_TOKEN_PREFIX}${existing._id}`,
    };
  }
  return getStandaloneSessionForPortal('CUSTOMER');
}

function resolveUser(db, config) {
  const auth = config.headers?.Authorization || config.headers?.authorization || '';
  if (typeof auth === 'string' && auth.startsWith(`Bearer ${DEMO_TOKEN_PREFIX}`)) {
    const id = auth.slice(`Bearer ${DEMO_TOKEN_PREFIX}`.length).trim();
    return db.users.find((u) => u._id === id) || null;
  }
  const storedId = localStorage.getItem(SESSION_KEY);
  if (storedId) {
    return db.users.find((u) => u._id === storedId) || null;
  }
  // In standalone UI demo mode, auto-fallback to the default demo customer so all screens load data seamlessly
  return db.users.find((u) => u.email === 'customer@hostelzzz.in') || db.users[0] || null;
}

function getUserMemberships(db, userId) {
  return db.memberships
    .filter((m) => m.user === userId && m.status === 'ACTIVE')
    .map((m) => ({
      ...m,
      organization: db.organizations.find((o) => o._id === m.organization) || m.organization,
    }));
}

function syncPropCounts(db, propertyId) {
  const prop = db.properties.find((p) => p._id === propertyId);
  if (!prop) return;
  const propBeds = db.beds.filter((b) => b.property === propertyId);
  prop.totalBeds = propBeds.length;
  prop.availableBeds = propBeds.filter((b) => b.status === 'AVAILABLE').length;
}

function hydrateBooking(db, b) {
  return {
    ...b,
    property: db.properties.find((p) => p._id === b.property) || null,
    room: db.rooms.find((r) => r._id === b.room) || null,
    bed: db.beds.find((bd) => bd._id === b.bed) || null,
  };
}

function hydrateStay(db, s) {
  const prop = db.properties.find((p) => p._id === s.property) || null;
  const floor = db.floors.find((f) => f._id === s.floor) || null;
  const room = db.rooms.find((r) => r._id === s.room) || null;
  const bed = db.beds.find((bd) => bd._id === s.bed) || null;
  const resident = db.residents.find((r) => r._id === s.resident) || null;
  const deposit = db.deposits.find((d) => d.stay === s._id) || null;
  const checkoutNotice = db.checkoutNotices.find((c) => c.stay === s._id) || null;
  const remainingDays = s.expectedCheckoutDate
    ? Math.max(0, Math.ceil((new Date(s.expectedCheckoutDate).getTime() - Date.now()) / 86400000))
    : 30;
  const announcements = db.announcements.filter((a) => !a.property || a.property === s.property);

  return {
    ...s,
    property: prop,
    floor,
    room,
    bed,
    resident,
    deposit,
    checkoutNotice,
    remainingDays,
    wifiCredentials: prop?.wifiDetails || null,
    announcements,
  };
}

function buildBookingCounts(all) {
  return {
    ALL: all.length,
    PENDING: all.filter((b) => ['HOLD', 'PENDING_APPROVAL'].includes(b.status)).length,
    UPCOMING: all.filter((b) => ['APPROVED', 'CONFIRMED'].includes(b.status)).length,
    ONGOING: all.filter((b) => b.status === 'CHECKED_IN').length,
    COMPLETED: all.filter((b) => b.status === 'COMPLETED').length,
    CANCELLED: all.filter((b) => ['CANCELLED', 'REJECTED', 'EXPIRED'].includes(b.status)).length,
  };
}

const BOOKING_ORDER = {
  CHECKED_IN: 1,
  CONFIRMED: 2,
  APPROVED: 3,
  PENDING_APPROVAL: 4,
  HOLD: 5,
  COMPLETED: 6,
  CANCELLED: 7,
  REJECTED: 8,
  EXPIRED: 9,
};

function sortBookings(list) {
  return [...list].sort(
    (a, b) =>
      (BOOKING_ORDER[a.status] || 99) - (BOOKING_ORDER[b.status] || 99) ||
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function buildStandaloneCsvUrl(scope, key) {
  const db = loadStandaloneDb();
  let rows;
  if (key === 'occupancy') {
    rows = [['Property', 'City', 'Locality', 'Total Beds', 'Available Beds', 'Starting Rent (INR)']];
    for (const p of db.properties) {
      rows.push([p.name, p.city, p.locality, p.totalBeds, p.availableBeds, (p.startingRentPaise || 0) / 100]);
    }
  } else if (key === 'bookings') {
    rows = [['Booking #', 'Property', 'Resident', 'Status', 'Monthly Rent (INR)', 'Move-in Date']];
    for (const b of db.bookings) {
      const prop = db.properties.find((p) => p._id === b.property);
      rows.push([b.bookingNumber, prop?.name || '', b.residentDetails?.fullName || '', b.status, (b.pricing?.monthlyRentPaise || 0) / 100, b.moveInDate?.slice(0, 10) || '']);
    }
  } else if (key === 'rent-collection' || key === 'outstanding-rent') {
    rows = [['Invoice #', 'Resident', 'Billing Month', 'Total (INR)', 'Balance (INR)', 'Status']];
    for (const inv of db.invoices) {
      const res = db.residents.find((r) => r._id === inv.resident);
      rows.push([inv.invoiceNumber, res?.fullName || '', inv.billingMonth, inv.totalAmountPaise / 100, inv.balanceAmountPaise / 100, inv.status]);
    }
  } else if (key === 'expenses') {
    rows = [['Category', 'Title', 'Amount (INR)', 'Method', 'Date']];
    for (const e of db.expenses) {
      rows.push([e.category, e.title, e.amountPaise / 100, e.paymentMethod, e.expenseDate?.slice(0, 10) || '']);
    }
  } else {
    rows = [['Module', 'Export Scope', 'Generated At', 'Records']];
    rows.push([key, scope, new Date().toISOString(), db[key]?.length || db.properties.length]);
  }
  const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  return `data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`;
}

export function buildStandaloneReceiptUrl(receiptId) {
  const db = loadStandaloneDb();
  const r = db.receipts.find((x) => x._id === receiptId) || db.receipts[0];
  const html = `<!doctype html><html><body style="font-family:sans-serif;padding:32px;max-width:560px;margin:auto">
    <h2 style="color:#063B49">Hostelzzz Payment Receipt</h2>
    <p><strong>Receipt #:</strong> ${r?.receiptNumber || 'RCPT-DEMO'}</p>
    <p><strong>Amount Paid:</strong> INR ${((r?.amountPaise || 0) / 100).toLocaleString('en-IN')}</p>
    <p><strong>Issued At:</strong> ${new Date(r?.issuedAt || Date.now()).toLocaleString()}</p>
    <hr/><p style="color:#64748B;font-size:12px">Generated by Hostelzzz Standalone UI</p>
  </body></html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}

export async function standaloneDemoAdapter(config) {
  const method = (config.method || 'get').toUpperCase();
  const path = stripBase(config.url || '');
  const params = config.params || {};
  const body = parseBody(config.data);
  const db = loadStandaloneDb();
  const user = resolveUser(db, config);

  // ---------------- AUTH & CAPABILITIES ----------------
  if (method === 'GET' && path === '/auth/capabilities') {
    return ok(config, {
      integrations: { googleOAuth: false, razorpay: true, razorpayWebhook: true, s3: false, smtp: true, otp: true, maps: false },
      defaultCity: 'Hyderabad',
      currency: 'INR',
      standaloneDemo: true,
    });
  }

  if (method === 'GET' && path === '/auth/session') {
    if (!user) {
      return ok(config, { authenticated: false, user: null, memberships: [], accessToken: null }, { message: 'No active session' });
    }
    return ok(config, {
      authenticated: true,
      user: sanitizeUser(user),
      memberships: getUserMemberships(db, user._id),
      accessToken: `${DEMO_TOKEN_PREFIX}${user._id}`,
    });
  }

  if (method === 'POST' && path === '/auth/refresh') {
    if (!user) return fail(config, 401, 'Session expired', 'UNAUTHORIZED');
    return ok(config, {
      user: sanitizeUser(user),
      memberships: getUserMemberships(db, user._id),
      accessToken: `${DEMO_TOKEN_PREFIX}${user._id}`,
    });
  }

  if (method === 'POST' && path === '/auth/login') {
    const id = (body.identifier || '').trim().toLowerCase();
    const found = db.users.find((u) => u.email.toLowerCase() === id || u.phone.replace(/\s+/g, '') === id.replace(/\s+/g, ''));
    if (!found || found.password !== body.password) {
      return fail(config, 401, 'Invalid email/mobile or password. Use a Demo Account button below.', 'INVALID_CREDENTIALS');
    }
    if (found.status === 'SUSPENDED') {
      return fail(config, 403, 'Account is suspended', 'ACCOUNT_SUSPENDED');
    }
    localStorage.setItem(SESSION_KEY, found._id);
    return ok(config, {
      user: sanitizeUser(found),
      memberships: getUserMemberships(db, found._id),
      accessToken: `${DEMO_TOKEN_PREFIX}${found._id}`,
    });
  }

  if (method === 'POST' && (path === '/auth/register' || path === '/auth/owner/register')) {
    const email = (body.email || '').trim().toLowerCase();
    if (!email || db.users.some((u) => u.email.toLowerCase() === email)) {
      return fail(config, 409, 'Account with this email already exists', 'DUPLICATE_EMAIL');
    }
    const isOwner = path === '/auth/owner/register';
    const newUser = {
      _id: uid('user'),
      fullName: body.fullName || 'New User',
      email,
      phone: body.phone || '+91 98000 00000',
      password: body.password || 'Password@123',
      roles: isOwner ? ['OWNER', 'CUSTOMER'] : ['CUSTOMER'],
      isEmailVerified: true,
      isPhoneVerified: true,
      preferredCity: body.city || 'Hyderabad',
      status: 'ACTIVE',
      savedAddresses: [],
      createdAt: new Date().toISOString(),
    };
    db.users.push(newUser);
    if (isOwner) {
      const orgId = uid('org');
      db.organizations.push({
        _id: orgId,
        name: body.organizationName || `${newUser.fullName} Properties`,
        verificationStatus: 'VERIFIED',
        status: 'ACTIVE',
        ownerUser: newUser._id,
        city: body.city || 'Hyderabad',
        createdAt: new Date().toISOString(),
      });
      db.memberships.push({ _id: uid('mem'), user: newUser._id, organization: orgId, role: 'OWNER', allProperties: true, properties: [], status: 'ACTIVE' });
      db.subscriptions.push({ _id: uid('sub'), organization: orgId, plan: 'plan-starter', billingCycle: 'MONTHLY', status: 'TRIAL', amountPaise: 149900, currentPeriodEnd: new Date(Date.now() + 14 * 86400000).toISOString(), createdAt: new Date().toISOString() });
    }
    saveStandaloneDb(db);
    localStorage.setItem(SESSION_KEY, newUser._id);
    return ok(config, {
      user: sanitizeUser(newUser),
      memberships: getUserMemberships(db, newUser._id),
      accessToken: `${DEMO_TOKEN_PREFIX}${newUser._id}`,
    }, { status: 201 });
  }

  if (method === 'POST' && (path === '/auth/logout' || path === '/auth/logout-all')) {
    localStorage.removeItem(SESSION_KEY);
    return ok(config, { loggedOut: true });
  }

  if (method === 'GET' && path === '/auth/me') {
    if (!user) return fail(config, 401, 'Authentication required', 'UNAUTHORIZED');
    return ok(config, { user: sanitizeUser(user), memberships: getUserMemberships(db, user._id) });
  }

  if (method === 'POST' && path === '/auth/otp/request') {
    return ok(config, { sent: true, otpPreview: '123456', expiresInSeconds: 300 });
  }

  if (method === 'POST' && path === '/auth/otp/verify') {
    if (body.otp !== '123456') return fail(config, 400, 'Use demo OTP 123456 to verify', 'INVALID_OTP');
    const found = db.users.find((u) => u.email.toLowerCase() === (body.identifier || '').toLowerCase()) || db.users[0];
    localStorage.setItem(SESSION_KEY, found._id);
    return ok(config, { verified: true, user: sanitizeUser(found), memberships: getUserMemberships(db, found._id), accessToken: `${DEMO_TOKEN_PREFIX}${found._id}` });
  }

  if (method === 'POST' && (path === '/auth/forgot-password' || path === '/auth/reset-password')) {
    return ok(config, { sent: true, reset: true });
  }

  // ---------------- PROFILE, NOTIFICATIONS, SUPPORT, LEADS ----------------
  if (method === 'PATCH' && path === '/users/profile') {
    if (!user) return fail(config, 401, 'Login required');
    Object.assign(user, body);
    saveStandaloneDb(db);
    return ok(config, { user: sanitizeUser(user) });
  }

  if (method === 'POST' && path === '/users/addresses') {
    if (!user) return fail(config, 401, 'Login required');
    user.savedAddresses = [...(user.savedAddresses || []), { _id: uid('addr'), ...body }];
    saveStandaloneDb(db);
    return ok(config, { addresses: user.savedAddresses });
  }

  if (method === 'DELETE' && path.startsWith('/users/addresses/')) {
    if (!user) return fail(config, 401, 'Login required');
    const addrId = path.split('/').pop();
    user.savedAddresses = (user.savedAddresses || []).filter((a) => a._id !== addrId);
    saveStandaloneDb(db);
    return ok(config, { addresses: user.savedAddresses });
  }

  if (method === 'GET' && path === '/notifications') {
    const list = db.notifications.filter((n) => !user || n.user === user._id || n.user === 'all');
    return ok(config, { notifications: list, unreadCount: list.filter((n) => !n.isRead).length });
  }

  if (method === 'PATCH' && /^\/notifications\/[^/]+\/read$/.test(path)) {
    const id = path.split('/')[2];
    for (const n of db.notifications) {
      if (id === 'all' || n._id === id) n.isRead = true;
    }
    saveStandaloneDb(db);
    return ok(config, { updated: true });
  }

  if (method === 'GET' && path === '/support/tickets') {
    const list = db.supportTickets.filter((t) => !user || user.roles.includes('SUPER_ADMIN') || t.user === user._id);
    return ok(config, { tickets: list });
  }

  if (method === 'POST' && path === '/support/tickets') {
    const ticket = { _id: uid('sup'), ticketNumber: refCode('SUP'), user: user?._id || 'anon', category: body.category || 'OTHER', subject: body.subject, description: body.description, status: 'OPEN', createdAt: new Date().toISOString() };
    db.supportTickets.unshift(ticket);
    saveStandaloneDb(db);
    return ok(config, { ticket }, { status: 201 });
  }

  if (method === 'POST' && path === '/leads/partner') {
    db.partnerLeads.unshift({ _id: uid('lead'), ...body, status: 'NEW', createdAt: new Date().toISOString() });
    saveStandaloneDb(db);
    return ok(config, { submitted: true }, { message: 'Partner demo request received! Our onboarding team will reach out.' });
  }

  // ---------------- PUBLIC MARKETPLACE & PROPERTIES ----------------
  if (method === 'GET' && path === '/properties/home') {
    const published = db.properties.filter((p) => p.isPublished);
    const city = params.city;
    const filtered = city ? published.filter((p) => p.city.toLowerCase() === city.toLowerCase()) : published;
    const list = filtered.length > 0 ? filtered : published;
    const savedPropertyIds = user ? db.savedByUser[user._id] || [] : [];
    return ok(config, {
      activeCity: city || 'Hyderabad',
      categories: db.categories,
      banners: db.banners,
      offers: db.offers,
      popularProperties: list.slice(0, 6),
      recommendedProperties: [...list].sort((a, b) => (b.ratingAvg || 0) - (a.ratingAvg || 0)),
      budgetProperties: [...list].sort((a, b) => a.startingRentPaise - b.startingRentPaise),
      featuredProperties: list.filter((p) => p.isFeatured),
      recentlyViewed: list.slice(0, 2),
      savedPropertyIds,
    });
  }

  if (method === 'GET' && path === '/properties/saved') {
    const savedIds = user ? db.savedByUser[user._id] || [] : [];
    const props = db.properties.filter((p) => savedIds.includes(p._id)).map((p) => ({ ...p, isSaved: true }));
    return ok(config, { properties: props });
  }

  if (method === 'GET' && path === '/properties') {
    let list = db.properties.filter((p) => p.isPublished);
    if (params.city) list = list.filter((p) => p.city.toLowerCase() === String(params.city).toLowerCase());
    if (params.q) {
      const q = String(params.q).toLowerCase();
      list = list.filter((p) => [p.name, p.locality, p.city, p.tagline, p.propertyType].some((v) => String(v || '').toLowerCase().includes(q)));
    }
    if (params.propertyType) list = list.filter((p) => p.propertyType === params.propertyType);
    if (params.genderEligibility) list = list.filter((p) => p.genderEligibility === params.genderEligibility);
    if (params.sharingType) list = list.filter((p) => (p.sharingTypes || []).includes(params.sharingType));
    if (params.hasFood === 'true') list = list.filter((p) => p.hasFood);
    if (params.hasWifi === 'true') list = list.filter((p) => p.hasWifi);
    if (params.hasAc === 'true') list = list.filter((p) => p.hasAc);
    if (params.hasLaundry === 'true') list = list.filter((p) => p.hasLaundry);
    if (params.hasCctv === 'true') list = list.filter((p) => p.hasCctv);
    if (params.hasParking === 'true') list = list.filter((p) => p.hasParking);
    if (params.hasAttachedBath === 'true') list = list.filter((p) => p.hasAttachedBath);
    if (params.verifiedOnly === 'true') list = list.filter((p) => p.isVerified);
    if (params.availableOnly === 'true') list = list.filter((p) => (p.availableBeds || 0) > 0);
    if (params.minRent) list = list.filter((p) => p.startingRentPaise >= Number(params.minRent) * 100);
    if (params.maxRent) list = list.filter((p) => p.startingRentPaise <= Number(params.maxRent) * 100);
    if (params.sort === 'rent_asc') list = [...list].sort((a, b) => a.startingRentPaise - b.startingRentPaise);
    else if (params.sort === 'rent_desc') list = [...list].sort((a, b) => b.startingRentPaise - a.startingRentPaise);
    else if (params.sort === 'rating') list = [...list].sort((a, b) => (b.ratingAvg || 0) - (a.ratingAvg || 0));

    const savedIds = user ? db.savedByUser[user._id] || [] : [];
    list = list.map((p) => ({ ...p, isSaved: savedIds.includes(p._id) }));
    const page = Number(params.page || 1);
    const limit = 12;
    return ok(config, { properties: list.slice((page - 1) * limit, page * limit), savedPropertyIds: savedIds }, { meta: { total: list.length, page, limit, totalPages: Math.max(1, Math.ceil(list.length / limit)) } });
  }

  if (method === 'POST' && /^\/properties\/[^/]+\/save$/.test(path)) {
    if (!user) return fail(config, 401, 'Please login to save stays');
    const propId = path.split('/')[2];
    const current = db.savedByUser[user._id] || [];
    const exists = current.includes(propId);
    db.savedByUser[user._id] = exists ? current.filter((x) => x !== propId) : [...current, propId];
    saveStandaloneDb(db);
    return ok(config, { saved: !exists });
  }

  if (method === 'GET' && /^\/properties\/[^/]+$/.test(path)) {
    const slugOrId = path.split('/')[2];
    const prop = db.properties.find((p) => p.slug === slugOrId || p._id === slugOrId);
    if (!prop) return fail(config, 404, 'Property not found');
    const savedIds = user ? db.savedByUser[user._id] || [] : [];
    const propReviews = db.reviews.filter((r) => r.property === prop._id && r.moderationStatus === 'APPROVED').map((r) => ({ ...r, user: sanitizeUser(db.users.find((u) => u._id === r.user)) }));
    return ok(config, {
      property: { ...prop, isSaved: savedIds.includes(prop._id) },
      policy: db.defaultPolicy,
      inventory: {
        buildings: db.buildings.filter((b) => b.property === prop._id),
        floors: db.floors.filter((f) => f.property === prop._id),
        rooms: db.rooms.filter((r) => r.property === prop._id),
        beds: db.beds.filter((bd) => bd.property === prop._id),
      },
      reviews: propReviews,
      offers: db.offers,
    });
  }

  if (method === 'GET' && path === '/offers') return ok(config, { offers: db.offers, coupons: db.coupons });
  if (method === 'GET' && path === '/plans') return ok(config, { plans: db.plans });

  if (method === 'POST' && path === '/reviews') {
    const rev = { _id: uid('rev'), property: body.propertyId, user: user?._id || 'user-customer', rating: Number(body.rating || 5), comment: body.comment || '', moderationStatus: 'APPROVED', createdAt: new Date().toISOString() };
    db.reviews.unshift(rev);
    saveStandaloneDb(db);
    return ok(config, { review: rev }, { status: 201 });
  }

  // ---------------- CUSTOMER BOOKINGS ----------------
  if (method === 'GET' && path === '/bookings') {
    if (!user) return fail(config, 401, 'Login required');
    const mine = db.bookings.filter((b) => b.customer === user._id);
    const counts = buildBookingCounts(mine);
    let filtered = mine;
    const tab = String(params.tab || 'ALL').toUpperCase();
    const tabMap = {
      PENDING: ['HOLD', 'PENDING_APPROVAL'],
      UPCOMING: ['APPROVED', 'CONFIRMED'],
      ONGOING: ['CHECKED_IN'],
      COMPLETED: ['COMPLETED'],
      CANCELLED: ['CANCELLED', 'REJECTED', 'EXPIRED'],
    };
    if (tabMap[tab]) filtered = mine.filter((b) => tabMap[tab].includes(b.status));
    return ok(config, { bookings: sortBookings(filtered).map((b) => hydrateBooking(db, b)), counts });
  }

  if (method === 'POST' && path === '/bookings') {
    if (!user) return fail(config, 401, 'Login required to book');
    const bed = db.beds.find((b) => b._id === body.bedId && b.property === body.propertyId);
    const prop = db.properties.find((p) => p._id === body.propertyId);
    if (!bed || !prop) return fail(config, 404, 'Property or bed not found');
    if (bed.status !== 'AVAILABLE') return fail(config, 409, 'Bed is no longer available', 'BED_UNAVAILABLE');

    const coupon = body.couponCode ? db.coupons.find((c) => c.code.toUpperCase() === body.couponCode.toUpperCase() && c.isActive) : null;
    const discountPaise = coupon ? coupon.discountValue : 0;
    const advancePaise = prop.bookingAdvancePaise || 250000;
    const payableNowPaise = Math.max(0, advancePaise - discountPaise);

    const bkg = {
      _id: uid('bkg'),
      bookingNumber: refCode('BKG'),
      organization: prop.organization,
      property: prop._id,
      building: bed.building,
      floor: bed.floor,
      room: bed.room,
      bed: bed._id,
      customer: user._id,
      source: 'MARKETPLACE',
      moveInDate: body.moveInDate,
      intendedStayMonths: Number(body.intendedStayMonths || 3),
      residentDetails: body.residentDetails || { fullName: user.fullName, email: user.email, phone: user.phone },
      pricing: {
        monthlyRentPaise: bed.monthlyRentPaise,
        securityDepositPaise: bed.depositPaise || prop.securityDepositPaise,
        bookingAdvancePaise: advancePaise,
        discountPaise,
        payableNowPaise,
        paidPaise: 0,
      },
      status: 'PENDING_APPROVAL',
      paymentStatus: 'UNPAID',
      createdAt: new Date().toISOString(),
    };
    bed.status = 'PENDING_APPROVAL';
    bed.currentBooking = bkg._id;
    db.bookings.unshift(bkg);
    syncPropCounts(db, prop._id);
    saveStandaloneDb(db);
    return ok(config, { booking: hydrateBooking(db, bkg) }, { status: 201 });
  }

  if (method === 'GET' && /^\/bookings\/[^/]+$/.test(path)) {
    const id = path.split('/')[2];
    const bkg = db.bookings.find((b) => b._id === id);
    if (!bkg) return fail(config, 404, 'Booking not found');
    const bkgPayments = db.payments.filter((p) => p.booking === bkg._id);
    return ok(config, { booking: hydrateBooking(db, bkg), payments: bkgPayments });
  }

  if (method === 'PATCH' && /^\/bookings\/[^/]+\/reschedule$/.test(path)) {
    const id = path.split('/')[2];
    const bkg = db.bookings.find((b) => b._id === id);
    if (!bkg) return fail(config, 404, 'Booking not found');
    bkg.moveInDate = body.moveInDate;
    saveStandaloneDb(db);
    return ok(config, { booking: hydrateBooking(db, bkg) });
  }

  if (method === 'POST' && /^\/bookings\/[^/]+\/cancel$/.test(path)) {
    const id = path.split('/')[2];
    const bkg = db.bookings.find((b) => b._id === id);
    if (!bkg) return fail(config, 404, 'Booking not found');
    bkg.status = 'CANCELLED';
    bkg.cancellationReason = body.reason || 'Cancelled';
    const bed = db.beds.find((bd) => bd._id === bkg.bed);
    if (bed) {
      bed.status = 'AVAILABLE';
      bed.currentBooking = null;
    }
    syncPropCounts(db, bkg.property);
    saveStandaloneDb(db);
    return ok(config, { booking: hydrateBooking(db, bkg) });
  }

  // ---------------- RESIDENT MY STAY, FOOD, COMPLAINTS, SERVICES, COMMUNITY ----------------
  if (method === 'GET' && path === '/stays/my-stay') {
    if (!user) return fail(config, 401, 'Login required');
    const userStays = db.stays.filter((s) => s.user === user._id);
    const activeRaw = userStays.find((s) => ['ACTIVE', 'NOTICE_PERIOD'].includes(s.status)) || null;
    const pastRaw = userStays.filter((s) => s.status === 'COMPLETED');
    const upcomingRaw = db.bookings.filter((b) => b.customer === user._id && ['APPROVED', 'CONFIRMED'].includes(b.status));
    return ok(config, {
      currentStays: activeRaw ? [hydrateStay(db, activeRaw)] : [],
      activeStayDetails: activeRaw ? hydrateStay(db, activeRaw) : null,
      upcomingBookings: upcomingRaw.map((b) => hydrateBooking(db, b)),
      pastStays: pastRaw.map((s) => hydrateStay(db, s)),
      counts: { current: activeRaw ? 1 : 0, upcoming: upcomingRaw.length, past: pastRaw.length },
    });
  }

  if (method === 'PATCH' && path === '/stays/community-opt-in') {
    const active = db.stays.find((s) => s.user === user?._id && ['ACTIVE', 'NOTICE_PERIOD'].includes(s.status));
    if (active) active.communityOptIn = Boolean(body.communityOptIn);
    saveStandaloneDb(db);
    return ok(config, { optedIn: active?.communityOptIn ?? true });
  }

  if (method === 'POST' && path === '/stays/extend') {
    const stay = db.stays.find((s) => s._id === body.stayId);
    if (stay && body.requestedCheckoutDate) stay.expectedCheckoutDate = new Date(body.requestedCheckoutDate).toISOString();
    const ext = { _id: uid('ext'), stay: body.stayId, requestedCheckoutDate: body.requestedCheckoutDate, additionalMonths: body.additionalMonths, reason: body.reason, status: 'PENDING', createdAt: new Date().toISOString() };
    db.stayExtensions.unshift(ext);
    saveStandaloneDb(db);
    return ok(config, { extension: ext }, { status: 201 });
  }

  if (method === 'POST' && path === '/stays/checkout-notice') {
    const notice = {
      _id: uid('chk'),
      stay: body.stayId,
      resident: db.residents.find((r) => r.user === user?._id)?._id,
      requestedCheckoutDate: body.requestedCheckoutDate,
      reason: body.reason,
      meetsNoticePeriodPolicy: true,
      noticePeriodDaysRequired: 30,
      status: 'SUBMITTED',
      settlement: { depositHeldPaise: 750000, pendingRentPaise: 0, netRefundablePaise: 750000 },
      createdAt: new Date().toISOString(),
    };
    const stay = db.stays.find((s) => s._id === body.stayId);
    if (stay) stay.status = 'NOTICE_PERIOD';
    db.checkoutNotices.unshift(notice);
    saveStandaloneDb(db);
    return ok(config, { checkoutNotice: notice }, { status: 201 });
  }

  if (method === 'GET' && path === '/food/menu') {
    const menus = db.foodMenus.map((m) => {
      const rsvp = db.mealRsvps.find((r) => r.foodMenu === m._id && r.user === user?._id);
      return { ...m, myRsvp: rsvp?.response || null, isCutoffPassed: new Date(m.rsvpCutoffAt).getTime() < Date.now() };
    });
    return ok(config, { menus });
  }

  if (method === 'POST' && path === '/meal-rsvp') {
    let rsvp = db.mealRsvps.find((r) => r.foodMenu === body.foodMenuId && r.user === user?._id);
    if (rsvp) rsvp.response = body.response;
    else {
      rsvp = { _id: uid('rsvp'), foodMenu: body.foodMenuId, user: user?._id || 'user-customer', response: body.response };
      db.mealRsvps.push(rsvp);
    }
    saveStandaloneDb(db);
    return ok(config, { rsvp });
  }

  if (method === 'GET' && path === '/complaints') {
    const list = db.complaints.filter((c) => !user || c.user === user._id || user.roles.includes('OWNER'));
    return ok(config, { complaints: list });
  }

  if (method === 'POST' && path === '/complaints') {
    const c = { _id: uid('cmp'), ticketNumber: refCode('TKT'), organization: 'org-deccan', property: 'prop-lakeview', resident: db.residents.find((r) => r.user === user?._id)?._id, user: user?._id, category: body.category, priority: body.priority, title: body.title, description: body.description, status: 'OPEN', resolutionNotes: '', createdAt: new Date().toISOString() };
    db.complaints.unshift(c);
    saveStandaloneDb(db);
    return ok(config, { complaint: c }, { status: 201 });
  }

  if (method === 'GET' && path === '/service-requests') {
    const list = db.serviceRequests.filter((r) => !user || r.user === user._id || user.roles.includes('OWNER'));
    return ok(config, { serviceRequests: list });
  }

  if (method === 'POST' && path === '/service-requests') {
    const sr = { _id: uid('srv'), requestNumber: refCode('SRV'), organization: 'org-deccan', property: 'prop-lakeview', resident: db.residents.find((r) => r.user === user?._id)?._id, user: user?._id, ...body, status: 'OPEN', createdAt: new Date().toISOString() };
    db.serviceRequests.unshift(sr);
    saveStandaloneDb(db);
    return ok(config, { serviceRequest: sr }, { status: 201 });
  }

  if (method === 'GET' && path === '/messages/community') {
    const activeStay = db.stays.find((s) => s.user === user?._id && ['ACTIVE', 'NOTICE_PERIOD'].includes(s.status));
    const peers = db.residents.filter((r) => r.user !== user?._id).map((r) => sanitizeUser(db.users.find((u) => u._id === r.user))).filter(Boolean);
    return ok(config, {
      optedIn: activeStay ? activeStay.communityOptIn !== false : true,
      conversations: db.conversations.map((c) => ({ ...c, participants: c.participants.map((id) => sanitizeUser(db.users.find((u) => u._id === id))).filter(Boolean) })),
      peers,
    });
  }

  if (method === 'POST' && path === '/messages/direct') {
    const peer = db.users.find((u) => u._id === body.peerUserId);
    let conv = db.conversations.find((c) => c.type === 'DIRECT' && c.participants.includes(user?._id) && c.participants.includes(body.peerUserId));
    if (!conv) {
      conv = { _id: uid('conv'), type: 'DIRECT', title: peer?.fullName || 'Direct Chat', participants: [user?._id, body.peerUserId], lastMessagePreview: '', updatedAt: new Date().toISOString() };
      db.conversations.unshift(conv);
      saveStandaloneDb(db);
    }
    return ok(config, { conversation: conv });
  }

  if (method === 'GET' && /^\/messages\/[^/]+$/.test(path)) {
    const convId = path.split('/')[2];
    const msgs = db.messages.filter((m) => m.conversation === convId).map((m) => ({ ...m, sender: sanitizeUser(db.users.find((u) => u._id === m.sender)) || { fullName: 'Resident' } }));
    return ok(config, { messages: msgs });
  }

  if (method === 'POST' && /^\/messages\/[^/]+$/.test(path)) {
    const convId = path.split('/')[2];
    const msg = { _id: uid('msg'), conversation: convId, sender: user?._id, body: body.body, createdAt: new Date().toISOString() };
    db.messages.push(msg);
    const conv = db.conversations.find((c) => c._id === convId);
    if (conv) conv.lastMessagePreview = body.body;
    saveStandaloneDb(db);
    return ok(config, { message: { ...msg, sender: sanitizeUser(user) } }, { status: 201 });
  }

  // ---------------- RENT & PAYMENTS ----------------
  if (method === 'GET' && path === '/rent/my-account') {
    const invs = db.invoices.filter((i) => !user || i.user === user._id).map((i) => ({ ...i, property: db.properties.find((p) => p._id === i.property) }));
    const pays = db.payments.filter((p) => !user || p.user === user._id).map((p) => ({ ...p, property: db.properties.find((pr) => pr._id === p.property) }));
    const rcpts = db.receipts.filter((r) => !user || r.user === user._id);
    const deps = db.deposits.filter((d) => !user || d.user === user._id).map((d) => ({ ...d, property: db.properties.find((p) => p._id === d.property) }));
    return ok(config, { invoices: invs, payments: pays, receipts: rcpts, deposits: deps });
  }

  if (method === 'POST' && path === '/payments/orders') {
    const orderId = `order_demo_${Date.now()}`;
    const targetInv = body.purpose === 'RENT_INVOICE' ? db.invoices.find((i) => i._id === body.targetId) : null;
    const targetBkg = body.purpose === 'BOOKING_ADVANCE' ? db.bookings.find((b) => b._id === body.targetId) : null;
    const amountPaise = targetInv?.balanceAmountPaise || targetBkg?.pricing?.payableNowPaise || 750000;
    const pay = {
      _id: uid('pay'),
      paymentReference: refCode('PAY'),
      organization: 'org-deccan',
      property: targetInv?.property || targetBkg?.property || 'prop-lakeview',
      user: user?._id || 'user-customer',
      resident: targetInv?.resident,
      booking: targetBkg?._id,
      invoice: targetInv?._id,
      purpose: body.purpose,
      channel: 'ONLINE',
      method: 'RAZORPAY_DEMO',
      amountPaise,
      status: 'PENDING',
      razorpayOrderId: orderId,
      createdAt: new Date().toISOString(),
    };
    db.payments.unshift(pay);
    saveStandaloneDb(db);
    return ok(config, { orderId, amountPaise, currency: 'INR', keyId: 'rzp_demo', demoCompleted: true });
  }

  if (method === 'POST' && path === '/payments/verify') {
    const pay = db.payments.find((p) => p.razorpayOrderId === body.orderId);
    if (pay && pay.status !== 'PAID') {
      pay.status = 'PAID';
      pay.paidAt = new Date().toISOString();
      if (pay.invoice) {
        const inv = db.invoices.find((i) => i._id === pay.invoice);
        if (inv) {
          inv.paidAmountPaise = inv.totalAmountPaise;
          inv.balanceAmountPaise = 0;
          inv.status = 'PAID';
          const stay = db.stays.find((s) => s._id === inv.stay);
          if (stay) stay.outstandingDuesPaise = 0;
        }
      }
      if (pay.booking) {
        const bkg = db.bookings.find((b) => b._id === pay.booking);
        if (bkg) {
          bkg.paymentStatus = 'PAID';
          bkg.pricing.paidPaise = pay.amountPaise;
          if (['HOLD', 'APPROVED', 'PENDING_APPROVAL'].includes(bkg.status)) bkg.status = 'CONFIRMED';
          const bed = db.beds.find((bd) => bd._id === bkg.bed);
          if (bed && bed.status !== 'OCCUPIED') bed.status = 'CONFIRMED';
        }
      }
      db.receipts.unshift({ _id: uid('rcpt'), receiptNumber: refCode('RCPT'), organization: pay.organization, property: pay.property, payment: pay._id, user: pay.user, amountPaise: pay.amountPaise, issuedAt: pay.paidAt });
      saveStandaloneDb(db);
    }
    return ok(config, { payment: pay });
  }

  if (method === 'POST' && path === '/payments/offline') {
    const inv = db.invoices.find((i) => i._id === body.invoiceId);
    const amountPaise = Number(body.amountPaise || inv?.balanceAmountPaise || 0);
    if (inv) {
      inv.paidAmountPaise += amountPaise;
      inv.balanceAmountPaise = Math.max(0, inv.totalAmountPaise - inv.paidAmountPaise);
      inv.status = inv.balanceAmountPaise === 0 ? 'PAID' : 'PARTIAL';
      const stay = db.stays.find((s) => s._id === inv.stay);
      if (stay) stay.outstandingDuesPaise = inv.balanceAmountPaise;
    }
    const pay = { _id: uid('pay'), paymentReference: refCode('PAY'), organization: 'org-deccan', property: inv?.property || 'prop-lakeview', user: inv?.user, resident: inv?.resident, invoice: inv?._id, purpose: 'RENT_INVOICE', channel: 'OFFLINE', method: body.method || 'UPI', amountPaise, status: 'PAID', offlineReference: body.offlineReference, paidAt: new Date().toISOString(), createdAt: new Date().toISOString() };
    db.payments.unshift(pay);
    db.receipts.unshift({ _id: uid('rcpt'), receiptNumber: refCode('RCPT'), organization: 'org-deccan', property: pay.property, payment: pay._id, user: pay.user, amountPaise, issuedAt: pay.paidAt });
    saveStandaloneDb(db);
    return ok(config, { payment: pay }, { status: 201 });
  }

  // ---------------- OWNER SAAS PORTAL ----------------
  if (method === 'GET' && path === '/owner/dashboard') {
    const totalBeds = db.beds.length;
    const occupiedBeds = db.beds.filter((b) => b.status === 'OCCUPIED').length;
    const availableBeds = db.beds.filter((b) => b.status === 'AVAILABLE').length;
    const blockedBeds = db.beds.filter((b) => ['MAINTENANCE', 'BLOCKED'].includes(b.status)).length;
    const rentCollectedPaise = db.payments.filter((p) => p.status === 'PAID').reduce((sum, p) => sum + p.amountPaise, 0);
    const monthlyRentBilledPaise = db.invoices.reduce((sum, i) => sum + i.totalAmountPaise, 0);
    const outstandingRentPaise = db.invoices.reduce((sum, i) => sum + i.balanceAmountPaise, 0);
    const monthlyExpensesPaise = db.expenses.reduce((sum, e) => sum + e.amountPaise, 0);
    const vacancyRevenuePaise = db.beds.filter((b) => b.status === 'AVAILABLE').reduce((sum, b) => sum + b.monthlyRentPaise, 0);

    return ok(config, {
      summary: {
        totalProperties: db.properties.length,
        totalRooms: db.rooms.length,
        totalBeds,
        occupiedBeds,
        availableBeds,
        blockedBeds,
        occupancyPercent: totalBeds ? Math.round((occupiedBeds / totalBeds) * 100) : 0,
        activeResidents: db.stays.filter((s) => s.status === 'ACTIVE').length,
        pendingBookings: db.bookings.filter((b) => ['PENDING_APPROVAL', 'HOLD'].includes(b.status)).length,
        upcomingCheckIns: db.bookings.filter((b) => ['CONFIRMED', 'APPROVED'].includes(b.status)).length,
        upcomingCheckouts: db.checkoutNotices.filter((c) => c.status !== 'COMPLETED').length,
        rentCollectedPaise,
        monthlyRentBilledPaise,
        outstandingRentPaise,
        openComplaints: db.complaints.filter((c) => !['RESOLVED', 'CLOSED'].includes(c.status)).length,
        monthlyExpensesPaise,
        netOperatingSurplusPaise: rentCollectedPaise - monthlyExpensesPaise,
        vacancyRevenueOpportunity: {
          amountPaise: vacancyRevenuePaise,
          label: `${availableBeds} rentable vacant beds @ configured rent`,
        },
      },
      charts: {
        monthlySeries: [
          { month: 'Sep', incomeRupees: 142000, expenseRupees: 46000 },
          { month: 'Oct', incomeRupees: 165000, expenseRupees: 52000 },
          { month: 'Nov', incomeRupees: 178000, expenseRupees: 49500 },
          { month: 'Dec', incomeRupees: Math.round(rentCollectedPaise / 100), expenseRupees: Math.round(monthlyExpensesPaise / 100) },
        ],
        propertyPerformance: db.properties.filter((p) => p.isPublished).map((p) => {
          const pBeds = db.beds.filter((b) => b.property === p._id);
          const occ = pBeds.filter((b) => b.status === 'OCCUPIED').length;
          return { name: p.name.split(' ')[0], occupancyPercent: pBeds.length ? Math.round((occ / pBeds.length) * 100) : 0 };
        }),
      },
    });
  }

  if (method === 'GET' && path === '/brands') return ok(config, { brands: db.brands });
  if (method === 'POST' && path === '/brands') {
    const brand = { _id: uid('brand'), organization: 'org-deccan', ...body, createdAt: new Date().toISOString() };
    db.brands.unshift(brand);
    saveStandaloneDb(db);
    return ok(config, { brand }, { status: 201 });
  }

  if (method === 'GET' && path === '/owner/properties') return ok(config, { properties: db.properties });
  if (method === 'POST' && path === '/owner/properties') {
    const rentPaise = Number(body.startingRentRupees || 8500) * 100;
    const prop = {
      _id: uid('prop'),
      organization: 'org-deccan',
      brand: db.brands[0]?._id,
      name: body.name,
      slug: `${String(body.name || 'property').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`,
      propertyType: body.propertyType || 'PG',
      genderEligibility: body.genderEligibility || 'UNISEX',
      sharingTypes: ['DOUBLE'],
      tagline: `Newly listed in ${body.locality || body.city || 'Hyderabad'}`,
      description: `${body.name} managed property on Hostelzzz.`,
      city: body.city || 'Hyderabad',
      locality: body.locality || 'Kondapur',
      addressLine: body.addressLine || `${body.locality || 'Kondapur'}, ${body.city || 'Hyderabad'}`,
      images: [{ url: '/images/room-lakeview.jpg', caption: body.name, isPrimary: true }],
      hasFood: body.hasFood ?? true,
      hasWifi: body.hasWifi ?? true,
      hasAc: body.hasAc ?? true,
      hasLaundry: true,
      hasCctv: true,
      hasAttachedBath: true,
      startingRentPaise: rentPaise,
      securityDepositPaise: rentPaise,
      bookingAdvancePaise: 250000,
      isVerified: false,
      verificationStatus: 'DRAFT',
      isPublished: false,
      totalBeds: 0,
      availableBeds: 0,
      createdAt: new Date().toISOString(),
      ...db.defaultPolicy,
    };
    db.properties.unshift(prop);
    saveStandaloneDb(db);
    return ok(config, { property: prop }, { status: 201 });
  }

  if (method === 'PATCH' && /^\/owner\/properties\/[^/]+$/.test(path)) {
    const id = path.split('/')[3];
    const prop = db.properties.find((p) => p._id === id);
    if (prop) Object.assign(prop, body);
    saveStandaloneDb(db);
    return ok(config, { property: prop });
  }

  if (method === 'POST' && /^\/owner\/properties\/[^/]+\/verify$/.test(path)) {
    const id = path.split('/')[3];
    const prop = db.properties.find((p) => p._id === id);
    if (prop) prop.verificationStatus = 'PENDING';
    const ver = { _id: uid('ver'), organization: 'org-deccan', property: id, submittedBy: user?._id || 'user-owner', notes: body.notes, status: 'PENDING', createdAt: new Date().toISOString() };
    db.verifications.unshift(ver);
    saveStandaloneDb(db);
    return ok(config, { verification: ver }, { status: 201 });
  }

  if (method === 'GET' && /^\/owner\/properties\/[^/]+\/inventory$/.test(path)) {
    const propId = path.split('/')[3];
    return ok(config, {
      buildings: db.buildings.filter((b) => b.property === propId),
      floors: db.floors.filter((f) => f.property === propId),
      rooms: db.rooms.filter((r) => r.property === propId),
      beds: db.beds.filter((bd) => bd.property === propId),
    });
  }

  if (method === 'POST' && /^\/buildings\/[^/]+$/.test(path)) {
    const propId = path.split('/')[2];
    const b = { _id: uid('bldg'), organization: 'org-deccan', property: propId, ...body };
    db.buildings.push(b);
    saveStandaloneDb(db);
    return ok(config, { building: b }, { status: 201 });
  }

  if (method === 'POST' && /^\/floors\/[^/]+$/.test(path)) {
    const propId = path.split('/')[2];
    const f = { _id: uid('fl'), organization: 'org-deccan', property: propId, ...body };
    db.floors.push(f);
    saveStandaloneDb(db);
    return ok(config, { floor: f }, { status: 201 });
  }

  if (method === 'POST' && /^\/rooms\/[^/]+$/.test(path)) {
    const propId = path.split('/')[2];
    const floor = db.floors.find((f) => f._id === body.floorId) || db.floors.find((f) => f.property === propId);
    const rentPaise = Number(body.baseRentRupees || 8500) * 100;
    const room = { _id: uid('rm'), organization: 'org-deccan', property: propId, building: floor?.building, floor: floor?._id, roomNumber: body.roomNumber, sharingType: body.sharingType || 'DOUBLE', capacity: Number(body.capacity || 2), baseRentPaise: rentPaise, isAc: true, hasAttachedBath: true };
    db.rooms.push(room);
    for (let i = 1; i <= room.capacity; i += 1) {
      db.beds.push({ _id: uid('bed'), organization: 'org-deccan', property: propId, building: room.building, floor: room.floor, room: room._id, bedNumber: `${room.roomNumber}-B${i}`, bedLabel: `Bed ${i}`, monthlyRentPaise: rentPaise, depositPaise: rentPaise, status: 'AVAILABLE' });
    }
    syncPropCounts(db, propId);
    saveStandaloneDb(db);
    return ok(config, { room }, { status: 201 });
  }

  if (method === 'PATCH' && /^\/beds\/[^/]+$/.test(path)) {
    const bedId = path.split('/')[2];
    const bed = db.beds.find((b) => b._id === bedId);
    if (bed) {
      Object.assign(bed, body);
      syncPropCounts(db, bed.property);
      saveStandaloneDb(db);
    }
    return ok(config, { bed });
  }

  if (method === 'GET' && path === '/owner/bookings') {
    return ok(config, { bookings: sortBookings(db.bookings).map((b) => hydrateBooking(db, b)) });
  }

  if (method === 'POST' && /^\/owner\/bookings\/[^/]+\/decide$/.test(path)) {
    const id = path.split('/')[3];
    const bkg = db.bookings.find((b) => b._id === id);
    if (bkg) {
      bkg.status = body.decision === 'ACCEPT' ? 'APPROVED' : 'REJECTED';
      const bed = db.beds.find((bd) => bd._id === bkg.bed);
      if (bed && body.decision === 'REJECT') {
        bed.status = 'AVAILABLE';
        bed.currentBooking = null;
      }
      syncPropCounts(db, bkg.property);
      saveStandaloneDb(db);
    }
    return ok(config, { booking: hydrateBooking(db, bkg) });
  }

  if (method === 'POST' && /^\/owner\/bookings\/[^/]+\/check-in$/.test(path)) {
    const id = path.split('/')[3];
    const bkg = db.bookings.find((b) => b._id === id);
    if (bkg) {
      bkg.status = 'CHECKED_IN';
      bkg.checkedInAt = new Date().toISOString();
      const bed = db.beds.find((bd) => bd._id === bkg.bed);
      const res = { _id: uid('res'), organization: bkg.organization, property: bkg.property, user: bkg.customer, residentCode: refCode('RES'), fullName: bkg.residentDetails?.fullName, email: bkg.residentDetails?.email, phone: bkg.residentDetails?.phone, status: 'ACTIVE' };
      db.residents.unshift(res);
      const stay = { _id: uid('stay'), stayNumber: refCode('STY'), organization: bkg.organization, property: bkg.property, building: bkg.building, floor: bkg.floor, room: bkg.room, bed: bkg.bed, resident: res._id, user: bkg.customer, booking: bkg._id, checkInDate: bkg.checkedInAt, expectedCheckoutDate: new Date(Date.now() + 30 * 86400000).toISOString(), monthlyRentPaise: bkg.pricing?.monthlyRentPaise, securityDepositPaise: bkg.pricing?.securityDepositPaise, outstandingDuesPaise: 0, status: 'ACTIVE', communityOptIn: true };
      db.stays.unshift(stay);
      if (bed) {
        bed.status = 'OCCUPIED';
        bed.currentResident = res._id;
      }
      db.commissions.unshift({ _id: uid('com'), commissionNumber: refCode('COM'), organization: bkg.organization, property: bkg.property, booking: bkg._id, baseAmountPaise: bkg.pricing?.monthlyRentPaise || 0, commissionRatePercent: 15, netCommissionPaise: Math.round((bkg.pricing?.monthlyRentPaise || 0) * 0.15), status: 'ACCRUED', createdAt: new Date().toISOString() });
      syncPropCounts(db, bkg.property);
      saveStandaloneDb(db);
    }
    return ok(config, { booking: hydrateBooking(db, bkg) });
  }

  if (method === 'GET' && path === '/residents') {
    return ok(config, {
      stays: db.stays.map((s) => hydrateStay(db, s)),
      pendingExtensions: db.stayExtensions.filter((e) => e.status === 'PENDING').map((e) => ({ ...e, stay: db.stays.find((s) => s._id === e.stay) })),
      checkoutNotices: db.checkoutNotices.map((c) => ({ ...c, resident: db.residents.find((r) => r._id === c.resident), stay: db.stays.find((s) => s._id === c.stay) })),
    });
  }

  if (method === 'POST' && path === '/residents/walk-in') {
    const bed = db.beds.find((b) => b._id === body.bedId);
    if (!bed || bed.status !== 'AVAILABLE') return fail(config, 409, 'Selected bed is unavailable');
    const res = { _id: uid('res'), organization: 'org-deccan', property: body.propertyId, residentCode: refCode('RES'), fullName: body.fullName, phone: body.phone, email: body.email, status: 'ACTIVE', createdAt: new Date().toISOString() };
    db.residents.unshift(res);
    const stay = { _id: uid('stay'), stayNumber: refCode('STY'), organization: 'org-deccan', property: body.propertyId, building: bed.building, floor: bed.floor, room: bed.room, bed: bed._id, resident: res._id, checkInDate: new Date().toISOString(), expectedCheckoutDate: new Date(Date.now() + 30 * 86400000).toISOString(), monthlyRentPaise: bed.monthlyRentPaise, securityDepositPaise: bed.depositPaise, outstandingDuesPaise: bed.monthlyRentPaise, status: 'ACTIVE', communityOptIn: true };
    db.stays.unshift(stay);
    bed.status = 'OCCUPIED';
    bed.currentResident = res._id;
    syncPropCounts(db, body.propertyId);
    saveStandaloneDb(db);
    return ok(config, { stay: hydrateStay(db, stay) }, { status: 201 });
  }

  if (method === 'POST' && /^\/residents\/extensions\/[^/]+\/decide$/.test(path)) {
    const id = path.split('/')[3];
    const ext = db.stayExtensions.find((e) => e._id === id);
    if (ext) ext.status = body.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    saveStandaloneDb(db);
    return ok(config, { extension: ext });
  }

  if (method === 'POST' && /^\/residents\/checkouts\/[^/]+\/complete$/.test(path)) {
    const id = path.split('/')[3];
    const notice = db.checkoutNotices.find((n) => n._id === id);
    if (notice) {
      notice.status = 'COMPLETED';
      const stay = db.stays.find((s) => s._id === notice.stay);
      if (stay) {
        stay.status = 'COMPLETED';
        stay.actualCheckoutDate = new Date().toISOString();
        const bed = db.beds.find((bd) => bd._id === stay.bed);
        if (bed) {
          bed.status = 'AVAILABLE';
          bed.currentResident = null;
        }
        syncPropCounts(db, stay.property);
      }
      saveStandaloneDb(db);
    }
    return ok(config, { notice });
  }

  if (method === 'GET' && path === '/owner/rent') {
    return ok(config, {
      invoices: db.invoices.map((i) => ({ ...i, resident: db.residents.find((r) => r._id === i.resident), property: db.properties.find((p) => p._id === i.property) })),
      payments: db.payments.map((p) => ({ ...p, resident: db.residents.find((r) => r._id === p.resident), property: db.properties.find((pr) => pr._id === p.property) })),
    });
  }

  if (method === 'POST' && path === '/owner/rent/generate') {
    let createdCount = 0;
    const month = body.billingMonth || new Date().toISOString().slice(0, 7);
    for (const s of db.stays.filter((st) => st.status === 'ACTIVE')) {
      if (!db.invoices.some((i) => i.stay === s._id && i.billingMonth === month)) {
        db.invoices.unshift({ _id: uid('inv'), invoiceNumber: refCode('INV'), organization: s.organization, property: s.property, stay: s._id, resident: s.resident, user: s.user, billingMonth: month, dueDate: new Date().toISOString(), totalAmountPaise: s.monthlyRentPaise, paidAmountPaise: 0, balanceAmountPaise: s.monthlyRentPaise, status: 'ISSUED', createdAt: new Date().toISOString() });
        createdCount += 1;
      }
    }
    saveStandaloneDb(db);
    return ok(config, { createdCount, billingMonth: month });
  }

  if (method === 'GET' && path === '/owner/food') {
    return ok(config, {
      menus: db.foodMenus.map((m) => ({ ...m, property: db.properties.find((p) => p._id === m.property) })),
      productions: db.mealProductions,
    });
  }

  if (method === 'POST' && path === '/owner/food/menu') {
    const menu = { _id: uid('menu'), organization: 'org-deccan', property: body.propertyId || db.properties[0]?._id, ...body };
    db.foodMenus.unshift(menu);
    db.mealProductions.push({ _id: uid('prod'), foodMenu: menu._id, yesCount: 18, maybeCount: 2, noCount: 4, plannedServings: 24, preparedPortions: 0, servedPortions: 0, wastedPortions: 0, estimatedSavingsPaise: 24000, measuredSavingsPaise: null });
    saveStandaloneDb(db);
    return ok(config, { menu }, { status: 201 });
  }

  if (method === 'POST' && /^\/owner\/food\/production\/[^/]+$/.test(path)) {
    const menuId = path.split('/')[4];
    let prod = db.mealProductions.find((p) => p.foodMenu === menuId);
    if (!prod) {
      prod = { _id: uid('prod'), foodMenu: menuId, yesCount: 20, maybeCount: 2, noCount: 5, plannedServings: 25 };
      db.mealProductions.push(prod);
    }
    Object.assign(prod, body, { measuredSavingsPaise: 32000 });
    saveStandaloneDb(db);
    return ok(config, { production: prod });
  }

  if (method === 'GET' && path === '/owner/complaints') {
    return ok(config, {
      complaints: db.complaints.map((c) => ({ ...c, property: db.properties.find((p) => p._id === c.property), resident: db.residents.find((r) => r._id === c.resident) })),
      serviceRequests: db.serviceRequests.map((r) => ({ ...r, property: db.properties.find((p) => p._id === r.property), resident: db.residents.find((res) => res._id === r.resident) })),
    });
  }

  if (method === 'PATCH' && /^\/owner\/complaints\/[^/]+$/.test(path)) {
    const id = path.split('/')[3];
    const c = db.complaints.find((x) => x._id === id);
    if (c) Object.assign(c, body);
    saveStandaloneDb(db);
    return ok(config, { complaint: c });
  }

  if (method === 'GET' && path === '/staff') {
    return ok(config, {
      staff: db.staff.map((s) => ({ ...s, user: typeof s.user === 'string' ? sanitizeUser(db.users.find((u) => u._id === s.user)) : s.user })),
    });
  }

  if (method === 'POST' && path === '/staff') {
    const st = { _id: uid('stf'), organization: 'org-deccan', employeeCode: refCode('EMP'), user: { _id: uid('u'), fullName: body.fullName, phone: body.phone }, role: body.role, shiftTiming: '09:00 AM - 06:00 PM', monthlySalaryPaise: body.monthlySalaryPaise || 2000000, status: 'ACTIVE' };
    db.staff.unshift(st);
    saveStandaloneDb(db);
    return ok(config, { staff: st }, { status: 201 });
  }

  if (method === 'GET' && path === '/expenses') {
    return ok(config, { expenses: db.expenses.map((e) => ({ ...e, property: db.properties.find((p) => p._id === e.property) })) });
  }

  if (method === 'POST' && path === '/expenses') {
    const exp = { _id: uid('exp'), organization: 'org-deccan', ...body, expenseDate: new Date().toISOString(), createdAt: new Date().toISOString() };
    db.expenses.unshift(exp);
    saveStandaloneDb(db);
    return ok(config, { expense: exp }, { status: 201 });
  }

  if (method === 'GET' && path === '/owner/offers') return ok(config, { offers: db.offers, coupons: db.coupons });
  if (method === 'POST' && path === '/owner/offers') {
    const o = { _id: uid('off'), ...body, isActive: true, createdAt: new Date().toISOString() };
    db.offers.unshift(o);
    saveStandaloneDb(db);
    return ok(config, { offer: o }, { status: 201 });
  }

  if (method === 'GET' && path === '/owner/announcements') return ok(config, { announcements: db.announcements });
  if (method === 'POST' && path === '/owner/announcements') {
    const ann = { _id: uid('ann'), organization: 'org-deccan', property: db.properties[0]?._id, ...body, createdAt: new Date().toISOString() };
    db.announcements.unshift(ann);
    saveStandaloneDb(db);
    return ok(config, { announcement: ann }, { status: 201 });
  }

  if (method === 'GET' && path === '/subscriptions') {
    const sub = db.subscriptions[0];
    return ok(config, {
      currentSubscription: sub ? { ...sub, plan: db.plans.find((p) => p._id === sub.plan) } : null,
      plans: db.plans,
      commissions: db.commissions.map((c) => ({ ...c, property: db.properties.find((p) => p._id === c.property), booking: db.bookings.find((b) => b._id === c.booking) })),
    });
  }

  if (method === 'POST' && path === '/subscriptions/change') {
    const plan = db.plans.find((p) => p._id === body.planId);
    if (db.subscriptions[0] && plan) {
      db.subscriptions[0].plan = plan._id;
      db.subscriptions[0].billingCycle = body.billingCycle || 'MONTHLY';
      db.subscriptions[0].status = 'ACTIVE';
      saveStandaloneDb(db);
    }
    return ok(config, { subscription: db.subscriptions[0] });
  }

  // ---------------- SUPER ADMIN PORTAL ----------------
  if (method === 'GET' && path === '/admin/overview') {
    const totalBeds = db.beds.length;
    const occupied = db.beds.filter((b) => b.status === 'OCCUPIED').length;
    const subRev = db.subscriptions.reduce((s, x) => s + (x.amountPaise || 349900), 0);
    const comRev = db.commissions.reduce((s, c) => s + c.netCommissionPaise, 0);
    return ok(config, {
      metrics: {
        totalUsers: db.users.length,
        activeCustomers: db.users.filter((u) => u.roles.includes('CUSTOMER')).length,
        activeResidents: db.stays.filter((s) => s.status === 'ACTIVE').length,
        totalOwners: db.organizations.length,
        activeSubscriptions: db.subscriptions.filter((s) => s.status === 'ACTIVE').length,
        verifiedProperties: db.properties.filter((p) => p.isVerified).length,
        pendingVerifications: db.verifications.filter((v) => v.status === 'PENDING').length,
        totalMarketplaceBookings: db.bookings.length,
        bookingConversionRate: 78,
        platformOccupancyPercent: totalBeds ? Math.round((occupied / totalBeds) * 100) : 0,
        subscriptionRevenuePaise: subRev,
        commissionRevenuePaise: comRev,
        monthlyPlatformRevenuePaise: subRev + comRev,
        outstandingCommissionsPaise: db.commissions.filter((c) => c.status !== 'SETTLED').reduce((s, c) => s + c.netCommissionPaise, 0),
        refundsTotalPaise: db.refunds.reduce((s, r) => s + r.amountPaise, 0),
      },
      charts: {
        revenueSeries: [
          { month: 'Sep', subscriptionRupees: 14000, commissionRupees: 9500 },
          { month: 'Oct', subscriptionRupees: 17500, commissionRupees: 12000 },
          { month: 'Nov', subscriptionRupees: 21000, commissionRupees: 15400 },
          { month: 'Dec', subscriptionRupees: Math.round(subRev / 100), commissionRupees: Math.round(comRev / 100) },
        ],
      },
    });
  }

  if (method === 'GET' && /^\/admin\/resources\/[^/]+$/.test(path)) {
    const resource = path.split('/')[3];
    const resourceMap = {
      owners: db.organizations,
      brands: db.brands.map((b) => ({ ...b, organization: db.organizations.find((o) => o._id === b.organization) })),
      properties: db.properties.map((p) => ({ ...p, organization: db.organizations.find((o) => o._id === p.organization) })),
      verifications: db.verifications.map((v) => ({ ...v, organization: db.organizations.find((o) => o._id === v.organization), property: db.properties.find((p) => p._id === v.property) })),
      customers: db.users.filter((u) => u.roles.includes('CUSTOMER')).map(sanitizeUser),
      residents: db.residents.map((r) => ({ ...r, property: db.properties.find((p) => p._id === r.property) })),
      bookings: db.bookings.map((b) => hydrateBooking(db, b)),
      plans: db.plans,
      subscriptions: db.subscriptions.map((s) => ({ ...s, organization: db.organizations.find((o) => o._id === s.organization), plan: db.plans.find((p) => p._id === s.plan) })),
      commissions: db.commissions.map((c) => ({ ...c, organization: db.organizations.find((o) => o._id === c.organization), property: db.properties.find((p) => p._id === c.property) })),
      settlements: db.settlements.map((s) => ({ ...s, organization: db.organizations.find((o) => o._id === s.organization) })),
      transactions: db.payments.map((p) => ({ ...p, property: db.properties.find((pr) => pr._id === p.property) })),
      refunds: db.refunds.map((r) => ({ ...r, property: db.properties.find((p) => p._id === r.property) })),
      locations: db.locations,
      categories: db.categories,
      amenities: db.amenities,
      banners: db.banners,
      offers: { offers: db.offers },
      reviews: db.reviews.map((r) => ({ ...r, property: db.properties.find((p) => p._id === r.property) })),
      support: db.supportTickets,
      'audit-logs': db.auditLogs,
      settings: db.platformSettings,
    };
    return ok(config, { items: resourceMap[resource] || [] });
  }

  if (method === 'POST' && /^\/admin\/verifications\/[^/]+\/decide$/.test(path)) {
    const id = path.split('/')[3];
    const v = db.verifications.find((x) => x._id === id);
    if (v) {
      v.status = body.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
      const prop = db.properties.find((p) => p._id === v.property);
      if (prop) {
        prop.verificationStatus = v.status;
        prop.isVerified = body.decision === 'APPROVE';
        prop.isPublished = body.decision === 'APPROVE';
      }
      saveStandaloneDb(db);
    }
    return ok(config, { verification: v });
  }

  if (method === 'PATCH' && /^\/admin\/properties\/[^/]+$/.test(path)) {
    const id = path.split('/')[3];
    const prop = db.properties.find((p) => p._id === id);
    if (prop) Object.assign(prop, body);
    saveStandaloneDb(db);
    return ok(config, { property: prop });
  }

  if (method === 'PATCH' && /^\/admin\/users\/[^/]+\/status$/.test(path)) {
    const id = path.split('/')[3];
    const target = db.users.find((u) => u._id === id);
    if (target) target.status = body.status;
    saveStandaloneDb(db);
    return ok(config, { user: sanitizeUser(target) });
  }

  if (method === 'POST' && /^\/refunds\/[^/]+\/decide$/.test(path)) {
    const id = path.split('/')[2];
    const ref = db.refunds.find((r) => r._id === id);
    if (ref) ref.status = body.decision === 'APPROVE' ? 'PROCESSED' : 'REJECTED';
    saveStandaloneDb(db);
    return ok(config, { refund: ref });
  }

  if (method === 'GET' && path === '/admin/team') {
    const team = db.users.filter((u) => u.roles.some((r) => r === 'SUPER_ADMIN' || r.startsWith('PLATFORM_'))).map(sanitizeUser);
    return ok(config, { team });
  }

  if (method === 'POST' && path === '/admin/team') {
    const member = { _id: uid('adm'), fullName: body.fullName, email: body.email, phone: body.phone || '+91 90000 00009', password: body.password || 'Admin@2026', roles: [body.role || 'PLATFORM_OPERATIONS'], status: 'ACTIVE', createdAt: new Date().toISOString() };
    db.users.push(member);
    saveStandaloneDb(db);
    return ok(config, { member: sanitizeUser(member) }, { status: 201 });
  }

  if (method === 'POST' && path === '/admin/settings') {
    let s = db.platformSettings.find((x) => x.key === body.key);
    if (s) s.value = body.value;
    else {
      s = { _id: uid('set'), key: body.key, value: body.value, category: body.category || 'GENERAL' };
      db.platformSettings.push(s);
    }
    saveStandaloneDb(db);
    return ok(config, { setting: s });
  }

  return ok(config, {});
}
