import Bed from '../models/Bed.js';
import Property from '../models/Property.js';
import { BED_STATUS } from '../constants/index.js';

export async function syncPropertyBedCounts(propertyId, session = null) {
  const queryOpts = session ? { session } : {};
  const [totalBedsCount, availableBedsCount] = await Promise.all([
    Bed.countDocuments({ property: propertyId }).session(session || null),
    Bed.countDocuments({
      property: propertyId,
      status: BED_STATUS.AVAILABLE,
    }).session(session || null),
  ]);

  const minRentBed = await Bed.findOne({ property: propertyId })
    .sort({ monthlyRentPaise: 1 })
    .select('monthlyRentPaise')
    .session(session || null)
    .lean();

  const update = {
    totalBedsCount,
    availableBedsCount,
  };
  if (minRentBed && minRentBed.monthlyRentPaise > 0) {
    update.startingRentPaise = minRentBed.monthlyRentPaise;
  }

  await Property.findByIdAndUpdate(propertyId, { $set: update }, queryOpts);
  return update;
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
