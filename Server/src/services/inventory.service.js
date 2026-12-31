import mongoose from 'mongoose';
import Building from '../models/Building.js';
import Floor from '../models/Floor.js';
import Room from '../models/Room.js';
import Bed from '../models/Bed.js';
import BedAllocation from '../models/BedAllocation.js';
import Property from '../models/Property.js';
import { syncPropertyBedCounts } from '../repositories/property.repository.js';
import { summarizeBedCounts } from '../utils/bedCounts.js';
import { BED_STATUS } from '../constants/index.js';
import { badRequest, conflict, notFound } from '../utils/ApiError.js';
import { emitToInventory } from '../config/socket.js';

export async function getPropertyInventoryTree(organizationId, propertyId) {
  const property = await Property.findOne({ _id: propertyId, organization: organizationId }).lean();
  if (!property) throw notFound('Property not found');

  const [buildings, floors, rooms, beds, allocations] = await Promise.all([
    Building.find({ organization: organizationId, property: propertyId }).sort({ name: 1 }).lean(),
    Floor.find({ organization: organizationId, property: propertyId }).sort({ floorNumber: 1 }).lean(),
    Room.find({ organization: organizationId, property: propertyId }).sort({ roomNumber: 1 }).lean(),
    Bed.find({ organization: organizationId, property: propertyId })
      .populate('currentResident', 'fullName phone residentCode status')
      .sort({ bedNumber: 1 })
      .lean(),
    BedAllocation.find({ organization: organizationId, property: propertyId, status: 'ACTIVE' })
      .populate('resident', 'fullName phone residentCode')
      .lean(),
  ]);

  const bedCounts = summarizeBedCounts(beds, property);
  return {
    property: {
      ...property,
      bedCounts,
      totalBedsCount: bedCounts.total,
      availableBedsCount: bedCounts.vacant,
    },
    bedCounts,
    buildings,
    floors,
    rooms,
    beds,
    allocations,
  };
}

export async function createBuilding(organizationId, propertyId, payload) {
  const property = await Property.findOne({ _id: propertyId, organization: organizationId });
  if (!property) throw notFound('Property not found');

  const building = await Building.create({
    organization: organizationId,
    property: propertyId,
    name: payload.name,
    code: payload.code.toUpperCase(),
    totalFloors: payload.totalFloors || 1,
  });
  return building;
}

export async function createFloor(organizationId, propertyId, payload) {
  const building = await Building.findOne({
    _id: payload.buildingId,
    organization: organizationId,
    property: propertyId,
  });
  if (!building) throw notFound('Building not found in property');

  return Floor.create({
    organization: organizationId,
    property: propertyId,
    building: building._id,
    floorNumber: payload.floorNumber,
    label: payload.label,
    genderRestricted: payload.genderRestricted || 'ALL',
  });
}

export async function createRoomWithBeds(organizationId, propertyId, payload) {
  const floor = await Floor.findOne({
    _id: payload.floorId,
    organization: organizationId,
    property: propertyId,
  });
  if (!floor) throw notFound('Floor not found in property');

  const session = await mongoose.startSession();
  let createdRoom;
  let createdBeds = [];

  try {
    await session.withTransaction(async () => {
    const [room] = await Room.create(
      [
        {
          organization: organizationId,
          property: propertyId,
          building: floor.building,
          floor: floor._id,
          roomNumber: payload.roomNumber,
          sharingType: payload.sharingType,
          capacity: payload.capacity,
          baseRentPaise: payload.baseRentPaise,
          depositPaise: payload.depositPaise ?? payload.baseRentPaise,
          isAc: payload.isAc ?? true,
          hasAttachedBath: payload.hasAttachedBath ?? true,
          hasBalcony: payload.hasBalcony ?? false,
          amenities: payload.amenities || [],
        },
      ],
      { session }
    );
    createdRoom = room;

    const bedDocs = [];
    for (let i = 1; i <= payload.capacity; i += 1) {
      const suffix = String.fromCharCode(64 + i);
      const bedNumber = `${payload.roomNumber}-${suffix}`;
      bedDocs.push({
        organization: organizationId,
        property: propertyId,
        building: floor.building,
        floor: floor._id,
        room: room._id,
        bedNumber,
        bedLabel: `Bed ${suffix}`,
        monthlyRentPaise: payload.baseRentPaise,
        depositPaise: payload.depositPaise ?? payload.baseRentPaise,
        status: BED_STATUS.AVAILABLE,
        position: {
          row: Math.floor((i - 1) / 2),
          col: (i - 1) % 2,
          isWindowSide: i % 2 === 1,
          bunkPosition: payload.sharingType === 'SINGLE' ? 'SINGLE' : i % 2 === 1 ? 'LOWER' : 'UPPER',
        },
      });
    }

    createdBeds = await Bed.insertMany(bedDocs, { session });

    // Ensure sharingTypes on Property includes this sharingType
    await Property.findByIdAndUpdate(
      propertyId,
      { $addToSet: { sharingTypes: payload.sharingType } },
      { session }
    );

    await syncPropertyBedCounts(propertyId, session);
    });
  } finally {
    await session.endSession();
  }

  emitToInventory(propertyId, 'inventory:updated', { propertyId });
  return { room: createdRoom, beds: createdBeds };
}

export async function bulkCreateRoomsWithBeds(organizationId, propertyId, payload) {
  const property = await Property.findOne({ _id: propertyId, organization: organizationId });
  if (!property) throw notFound('Property not found');

  const startNum = Number(payload.startNumber);
  const endNum = Number(payload.endNumber);
  if (!Number.isInteger(startNum) || !Number.isInteger(endNum) || endNum < startNum) {
    throw badRequest('End room number must be greater than or equal to start room number');
  }
  const roomCount = endNum - startNum + 1;
  if (roomCount > 100) {
    throw badRequest('Bulk room creation supports up to 100 rooms at a time');
  }

  const prefix = String(payload.roomPrefix || '').trim();
  const roomNumbers = [];
  for (let n = startNum; n <= endNum; n += 1) {
    roomNumbers.push(`${prefix}${n}`);
  }

  const existingRooms = await Room.find({
    property: propertyId,
    roomNumber: { $in: roomNumbers },
  })
    .select('roomNumber')
    .lean();
  if (existingRooms.length > 0) {
    throw conflict(
      `Rooms already exist: ${existingRooms.map((r) => r.roomNumber).join(', ')}`,
      'DUPLICATE_ROOMS'
    );
  }

  let floor = null;
  if (payload.floorId) {
    floor = await Floor.findOne({
      _id: payload.floorId,
      organization: organizationId,
      property: propertyId,
    });
    if (!floor) throw notFound('Floor not found in property');
  } else {
    let building = null;
    if (payload.buildingId) {
      building = await Building.findOne({
        _id: payload.buildingId,
        organization: organizationId,
        property: propertyId,
      });
    }
    if (!building) {
      const bName = String(payload.buildingName || 'Main Block').trim();
      const bCode = String(payload.buildingCode || 'MAIN').trim().toUpperCase();
      building =
        (await Building.findOne({ organization: organizationId, property: propertyId, code: bCode })) ||
        (await Building.create({
          organization: organizationId,
          property: propertyId,
          name: bName,
          code: bCode,
          totalFloors: Math.max(1, Number(payload.floorNumber || 1)),
        }));
    }
    const fNum = Number(payload.floorNumber ?? 1);
    const fLabel = String(payload.floorLabel || `Floor ${fNum}`).trim();
    floor =
      (await Floor.findOne({
        organization: organizationId,
        property: propertyId,
        building: building._id,
        floorNumber: fNum,
      })) ||
      (await Floor.create({
        organization: organizationId,
        property: propertyId,
        building: building._id,
        floorNumber: fNum,
        label: fLabel,
        genderRestricted: 'ALL',
      }));
  }

  const capacity = Number(payload.capacity);
  const baseRentPaise = Math.round(Number(payload.baseRentPaise));
  const depositPaise = Math.round(Number(payload.depositPaise ?? baseRentPaise));

  const session = await mongoose.startSession();
  let createdRooms = [];
  let createdBeds = [];

  try {
    await session.withTransaction(async () => {
      const roomDocs = roomNumbers.map((rn) => ({
        organization: organizationId,
        property: propertyId,
        building: floor.building,
        floor: floor._id,
        roomNumber: rn,
        sharingType: payload.sharingType,
        capacity,
        baseRentPaise,
        depositPaise,
        isAc: payload.isAc ?? true,
        hasAttachedBath: payload.hasAttachedBath ?? true,
        hasBalcony: payload.hasBalcony ?? false,
        amenities: payload.amenities || [],
      }));

      createdRooms = await Room.insertMany(roomDocs, { session });

      const bedDocs = [];
      for (const room of createdRooms) {
        for (let i = 1; i <= capacity; i += 1) {
          const suffix = i <= 26 ? String.fromCharCode(64 + i) : `${i}`;
          bedDocs.push({
            organization: organizationId,
            property: propertyId,
            building: floor.building,
            floor: floor._id,
            room: room._id,
            bedNumber: `${room.roomNumber}-${suffix}`,
            bedLabel: `Bed ${suffix}`,
            monthlyRentPaise: baseRentPaise,
            depositPaise,
            status: BED_STATUS.AVAILABLE,
            position: {
              row: Math.floor((i - 1) / 2),
              col: (i - 1) % 2,
              isWindowSide: i % 2 === 1,
              bunkPosition: payload.sharingType === 'SINGLE' ? 'SINGLE' : i % 2 === 1 ? 'LOWER' : 'UPPER',
            },
          });
        }
      }

      createdBeds = await Bed.insertMany(bedDocs, { session });

      await Property.findByIdAndUpdate(
        propertyId,
        { $addToSet: { sharingTypes: payload.sharingType } },
        { session }
      );

      await syncPropertyBedCounts(propertyId, session);
    });
  } finally {
    await session.endSession();
  }

  emitToInventory(propertyId, 'inventory:updated', { propertyId });
  return {
    createdRoomsCount: createdRooms.length,
    createdBedsCount: createdBeds.length,
    rooms: createdRooms,
    beds: createdBeds,
  };
}

export async function updateRoomDetails(organizationId, roomId, updates = {}) {
  const room = await Room.findOne({ _id: roomId, organization: organizationId });
  if (!room) throw notFound('Room not found');

  const allowedStatuses = ['ACTIVE', 'MAINTENANCE', 'INACTIVE'];
  if (updates.status && !allowedStatuses.includes(updates.status)) {
    throw badRequest(`Invalid room status: ${updates.status}`);
  }

  if (updates.status === 'MAINTENANCE' || updates.status === 'INACTIVE') {
    const occupiedCount = await Bed.countDocuments({
      room: room._id,
      organization: organizationId,
      status: { $in: [BED_STATUS.OCCUPIED, BED_STATUS.CONFIRMED, BED_STATUS.NOTICE_PERIOD] },
    });
    if (occupiedCount > 0) {
      throw conflict('Cannot block room with occupied or confirmed beds. Transfer or check out residents first.');
    }
    room.status = updates.status;
    if (updates.cascadeBeds !== false) {
      await Bed.updateMany(
        {
          room: room._id,
          organization: organizationId,
          status: { $in: [BED_STATUS.AVAILABLE, BED_STATUS.HELD] },
        },
        { $set: { status: updates.status === 'MAINTENANCE' ? BED_STATUS.MAINTENANCE : BED_STATUS.BLOCKED } }
      );
    }
  } else if (updates.status === 'ACTIVE') {
    room.status = 'ACTIVE';
    if (updates.cascadeBeds !== false) {
      await Bed.updateMany(
        {
          room: room._id,
          organization: organizationId,
          status: { $in: [BED_STATUS.MAINTENANCE, BED_STATUS.BLOCKED] },
        },
        { $set: { status: BED_STATUS.AVAILABLE } }
      );
    }
  }

  if (typeof updates.baseRentPaise === 'number' && updates.baseRentPaise >= 0) {
    room.baseRentPaise = Math.round(updates.baseRentPaise);
  }
  if (typeof updates.depositPaise === 'number' && updates.depositPaise >= 0) {
    room.depositPaise = Math.round(updates.depositPaise);
  }
  if (typeof updates.isAc === 'boolean') room.isAc = updates.isAc;
  if (typeof updates.hasAttachedBath === 'boolean') room.hasAttachedBath = updates.hasAttachedBath;
  if (typeof updates.hasBalcony === 'boolean') room.hasBalcony = updates.hasBalcony;
  if (Array.isArray(updates.amenities)) room.amenities = updates.amenities;

  await room.save();
  await syncPropertyBedCounts(room.property);
  emitToInventory(room.property.toString(), 'inventory:updated', {
    propertyId: room.property.toString(),
    roomId: room._id.toString(),
  });
  return { room };
}

export async function updateBedDetails(organizationId, bedId, updates) {
  const bed = await Bed.findOne({ _id: bedId, organization: organizationId });
  if (!bed) throw notFound('Bed not found');

  if (
    updates.status &&
    [BED_STATUS.AVAILABLE, BED_STATUS.MAINTENANCE, BED_STATUS.BLOCKED].includes(updates.status) &&
    [BED_STATUS.OCCUPIED, BED_STATUS.CONFIRMED].includes(bed.status)
  ) {
    throw conflict('Cannot change status of an occupied or confirmed bed directly. Release/checkout resident first.');
  }

  if (typeof updates.monthlyRentPaise === 'number') bed.monthlyRentPaise = updates.monthlyRentPaise;
  if (typeof updates.depositPaise === 'number') bed.depositPaise = updates.depositPaise;
  if (updates.status) bed.status = updates.status;
  if (typeof updates.maintenanceNote === 'string') bed.maintenanceNote = updates.maintenanceNote;
  if (updates.availableFrom) bed.availableFrom = new Date(updates.availableFrom);

  await bed.save();
  await syncPropertyBedCounts(bed.property);
  emitToInventory(bed.property.toString(), 'inventory:updated', { propertyId: bed.property.toString(), bedId });
  return bed;
}
