import Booking from '../models/Booking.js';
import PlatformSetting from '../models/PlatformSetting.js';

export async function getPlatformConfigMap() {
  const docs = await PlatformSetting.find({}).lean();
  const map = {};
  for (const d of docs) {
    map[d.key] = d.value;
  }
  return {
    commissionRatePercent: Number(map.commission_rate_percent ?? 15),
    commissionTrigger: map.commission_trigger || 'RESIDENT_CHECKED_IN',
    commissionRecurringExempt: map.commission_recurring_exempt !== false,
    bookingHoldMinutes: Number(map.booking_hold_minutes ?? 180),
    planFreePeriodMonths: Number(map.plan_free_period_months ?? 3),
    holdReholdCooldownHours: Number(map.hold_rehold_cooldown_hours ?? 24),
    allowOwnerContactDisplayBeforeBooking: Boolean(map.allow_owner_contact_before_booking ?? false),
    defaultCurrency: map.default_currency || 'INR',
    newUserOfferAmountPaise: Number(map.new_user_offer_paise ?? 100000),
  };
}

export async function findBookingByIdOrNumber(identifier) {
  if (/^[a-f\d]{24}$/i.test(String(identifier))) {
    return Booking.findById(identifier);
  }
  return Booking.findOne({ bookingNumber: String(identifier).toUpperCase() });
}
