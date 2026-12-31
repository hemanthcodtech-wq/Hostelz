import Bed from '../models/Bed.js';
import Property from '../models/Property.js';
import { summarizeBedCounts } from '../utils/bedCounts.js';

export async function syncPropertyBedCounts(propertyId, session = null) {
  const queryOpts = session ? { session } : {};
  const beds = await Bed.find({ property: propertyId })
    .select('status monthlyRentPaise')
    .session(session || null)
    .lean();

  const existingProp = await Property.findById(propertyId)
    .select('totalBedsCount availableBedsCount')
    .session(session || null)
    .lean();

  const bc = summarizeBedCounts(beds, existingProp);
  const minRentBed = beds
    .filter((b) => Number(b.monthlyRentPaise || 0) > 0)
    .sort((a, b) => a.monthlyRentPaise - b.monthlyRentPaise)[0];

  const update = {
    bedCounts: {
      occupied: bc.occupied,
      booked: bc.booked,
      onHold: bc.onHold,
      vacant: bc.vacant,
      blocked: bc.blocked,
    },
  };
  if (beds.length > 0) {
    update.totalBedsCount = bc.total;
    update.availableBedsCount = bc.vacant;
  }
  if (minRentBed && minRentBed.monthlyRentPaise > 0) {
    update.startingRentPaise = minRentBed.monthlyRentPaise;
  }

  await Property.findByIdAndUpdate(propertyId, { $set: update }, queryOpts);
  return { ...update, bedCounts: bc };
}

export async function findPublicProperties({ filter, sortObj, skip, limit }) {
  const [items, total] = await Promise.all([
    Property.find(filter)
      .select('-contactPhonePrivate -wifiDetails')
      .populate('brand', 'name slug logoUrl')
      .populate('amenities', 'code name icon category')
      .sort(sortObj)
      .skip(skip)
      .limit(limit)
      .lean(),
    Property.countDocuments(filter),
  ]);
  return { items, total };
}
