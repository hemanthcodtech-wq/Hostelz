import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BedDouble,
  ChevronDown,
  MoreVertical,
  Plus,
  Wrench,
} from 'lucide-react';
import { toast } from 'sonner';
import { ownerService } from '../../services/owner.service';
import { useAuthStore } from '../../store/useAuthStore';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatINR, getErrorMessage } from '../../utils/format';
import {
  OwnerFilterTabs,
  OwnerSheet,
  OwnerStatusBadge,
} from '../../components/owner/OwnerStitchUI';

function mapBedCategory(status) {
  if (status === 'OCCUPIED' || status === 'NOTICE_PERIOD') return 'occupied';
  if (status === 'CONFIRMED') return 'booked';
  if (status === 'AVAILABLE') return 'vacant';
  if (status === 'HELD' || status === 'PENDING_APPROVAL') return 'hold';
  return 'blocked';
}

export default function OwnerInventoryPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { activeOrganizationId, activePropertyId } = useAuthStore();

  const propsQuery = useQuery({
    queryKey: ['owner', 'properties', activeOrganizationId],
    queryFn: ownerService.listProperties,
    enabled: Boolean(activeOrganizationId),
  });
  const properties = propsQuery.data?.properties || [];

  const paramPropId = searchParams.get('propertyId') || '';
  const [selectedPropertyId, setSelectedPropertyId] = useState(paramPropId);
  const [prevParamPropId, setPrevParamPropId] = useState(paramPropId);
  if (paramPropId !== prevParamPropId) {
    setPrevParamPropId(paramPropId);
    if (paramPropId) setSelectedPropertyId(paramPropId);
  }

  const activePropId = selectedPropertyId || activePropertyId || properties[0]?._id || '';

  const invQuery = useQuery({
    queryKey: ['owner', 'inventory', activePropId],
    queryFn: () => ownerService.getInventory(activePropId),
    enabled: Boolean(activePropId),
  });

  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedBuildingId, setSelectedBuildingId] = useState('ALL');
  const [selectedFloorId, setSelectedFloorId] = useState('ALL');

  const [bedSheetTarget, setBedSheetTarget] = useState(null);
  const [editRentRupees, setEditRentRupees] = useState('');
  const [roomSheetTarget, setRoomSheetTarget] = useState(null);
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [addMode, setAddMode] = useState('room');

  const [bldgForm, setBldgForm] = useState({ name: '', code: '' });
  const [floorForm, setFloorForm] = useState({ buildingId: '', floorNumber: 1, label: '1st Floor' });
  const [roomForm, setRoomForm] = useState({
    floorId: '',
    roomNumber: '',
    sharingType: 'DOUBLE',
    capacity: 2,
    baseRentRupees: 8500,
  });
  const [bulkForm, setBulkForm] = useState({
    floorId: '',
    buildingName: 'Main Block',
    buildingCode: 'MAIN',
    floorNumber: 1,
    floorLabel: '1st Floor',
    roomPrefix: '',
    startNumber: 101,
    endNumber: 110,
    sharingType: 'DOUBLE',
    capacity: 2,
    baseRentRupees: 7500,
    depositRupees: 7500,
  });

  const [prevActivePropId, setPrevActivePropId] = useState(activePropId);
  if (activePropId !== prevActivePropId) {
    setPrevActivePropId(activePropId);
    setSelectedBuildingId('ALL');
    setSelectedFloorId('ALL');
  }

  const invalidateInv = () => {
    queryClient.invalidateQueries({ queryKey: ['owner', 'inventory', activePropId] });
    queryClient.invalidateQueries({ queryKey: ['owner', 'properties'] });
    queryClient.invalidateQueries({ queryKey: ['owner', 'dashboard'] });
  };

  const createBldgMut = useMutation({
    mutationFn: (payload) => ownerService.createBuilding(activePropId, payload),
    onSuccess: () => {
      toast.success('Building added');
      setBldgForm({ name: '', code: '' });
      setAddSheetOpen(false);
      invalidateInv();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const createFloorMut = useMutation({
    mutationFn: (payload) => ownerService.createFloor(activePropId, payload),
    onSuccess: () => {
      toast.success('Floor added');
      setAddSheetOpen(false);
      invalidateInv();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const createRoomMut = useMutation({
    mutationFn: (payload) => ownerService.createRoom(activePropId, payload),
    onSuccess: () => {
      toast.success('Room & individual beds created!');
      setRoomForm((prev) => ({ ...prev, roomNumber: '' }));
      setAddSheetOpen(false);
      invalidateInv();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const bulkCreateMut = useMutation({
    mutationFn: (payload) => ownerService.bulkCreateRooms(activePropId, payload),
    onSuccess: (data) => {
      const roomsMade = data?.createdRoomsCount ?? data?.rooms?.length ?? 0;
      const bedsMade = data?.createdBedsCount ?? data?.beds?.length ?? 0;
      toast.success(`Created ${roomsMade} rooms & ${bedsMade} beds!`);
      setAddSheetOpen(false);
      invalidateInv();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const updateRoomMut = useMutation({
    mutationFn: ({ roomId, payload }) => ownerService.updateRoom(roomId, payload),
    onSuccess: () => {
      toast.success('Room updated');
      setRoomSheetTarget(null);
      invalidateInv();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const updateBedMut = useMutation({
    mutationFn: ({ bedId, payload }) => ownerService.updateBed(bedId, payload),
    onSuccess: () => {
      toast.success('Bed updated');
      setBedSheetTarget(null);
      invalidateInv();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const inv = invQuery.data || {};
  const buildings = inv.buildings || [];
  const floors = inv.floors || [];
  const rooms = inv.rooms || [];
  const beds = inv.beds || [];

  const visibleFloors =
    selectedBuildingId === 'ALL'
      ? floors
      : floors.filter((f) => String(f.building) === String(selectedBuildingId));

  const visibleRooms = rooms.filter((r) => {
    if (selectedBuildingId !== 'ALL' && String(r.building) !== String(selectedBuildingId)) {
      return false;
    }
    if (selectedFloorId !== 'ALL' && String(r.floor) !== String(selectedFloorId)) {
      return false;
    }
    return true;
  });

  const scopedRoomIds = new Set(visibleRooms.map((r) => String(r._id)));
  const scopedBeds = beds.filter((b) => scopedRoomIds.has(String(b.room)));

  const statusCounts = scopedBeds.reduce(
    (acc, b) => {
      const cat = mapBedCategory(b.status);
      acc[cat] += 1;
      return acc;
    },
    { occupied: 0, booked: 0, hold: 0, vacant: 0, blocked: 0 }
  );

  const filterItems = [
    { key: 'all', label: 'All', count: scopedBeds.length },
    { key: 'occupied', label: 'Occupied', count: statusCounts.occupied, dotClass: 'bg-[#008B80]' },
    { key: 'booked', label: 'Booked', count: statusCounts.booked, dotClass: 'bg-[#0F766E]' },
    { key: 'hold', label: 'On hold', count: statusCounts.hold, dotClass: 'bg-[#79510E]' },
    { key: 'vacant', label: 'Vacant', count: statusCounts.vacant, dotClass: 'bg-[#02D8B4]' },
    { key: 'blocked', label: 'Blocked', count: statusCounts.blocked, dotClass: 'bg-[#52655F]' },
  ];

  const openBedSheet = (bed, room) => {
    setBedSheetTarget({ bed, room });
    setEditRentRupees(String(Math.round((bed.monthlyRentPaise || 0) / 100)));
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="hidden md:block">
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Rooms &amp; beds</h1>
          <p className="text-xs text-[#52655F] mt-0.5">
            Tap any bed tile to assign a resident, block, or edit monthly rent
          </p>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <div className="relative flex-1 md:flex-none md:min-w-[230px]">
            <select
              aria-label="Select property"
              value={activePropId}
              onChange={(e) => setSelectedPropertyId(e.target.value)}
              className="w-full min-h-[44px] appearance-none pl-3.5 pr-9 rounded-xl border border-[#DEE5E1] bg-white text-sm font-medium text-[#06281F] focus:outline-none focus:border-[#006A62] cursor-pointer"
            >
              {properties.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} ({p.locality || p.city})
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-[#52655F] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
          </div>

          <button
            type="button"
            onClick={() => {
              setAddMode(buildings.length === 0 ? 'building' : floors.length === 0 ? 'floor' : 'room');
              setAddSheetOpen(true);
            }}
            className="hidden md:inline-flex min-h-[44px] px-4 rounded-xl bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add to inventory
          </button>
        </div>
      </div>

      {/* A) Status Summary Filter Chips */}
      <OwnerFilterTabs
        items={filterItems}
        activeKey={statusFilter}
        onChange={setStatusFilter}
        ariaLabel="Filter beds by status"
      />

      {/* B) Building & Floor Selector Row */}
      {(buildings.length > 0 || floors.length > 0) && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          <div className="relative shrink-0">
            <select
              aria-label="Select building"
              value={selectedBuildingId}
              onChange={(e) => {
                setSelectedBuildingId(e.target.value);
                setSelectedFloorId('ALL');
              }}
              className="min-h-[40px] appearance-none pl-3.5 pr-8 rounded-full bg-white border border-[#DEE5E1] text-xs font-medium text-[#06281F] focus:outline-none focus:border-[#006A62] cursor-pointer"
            >
              <option value="ALL">All blocks ({buildings.length})</option>
              {buildings.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#52655F] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
          </div>

          <div className="h-5 w-px bg-[#DEE5E1] shrink-0" aria-hidden="true" />

          <div role="tablist" aria-label="Select floor" className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              role="tab"
              aria-selected={selectedFloorId === 'ALL'}
              onClick={() => setSelectedFloorId('ALL')}
              className={`min-h-[40px] px-3.5 rounded-full text-xs font-medium shrink-0 transition-colors cursor-pointer ${
                selectedFloorId === 'ALL'
                  ? 'bg-[#E6F7F2] text-[#006A62] border border-[#D2E7DF]'
                  : 'text-[#52655F] hover:bg-white'
              }`}
            >
              All floors
            </button>
            {visibleFloors.map((f) => {
              const active = String(selectedFloorId) === String(f._id);
              return (
                <button
                  key={f._id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedFloorId(f._id)}
                  className={`min-h-[40px] px-3.5 rounded-full text-xs font-medium shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#E6F7F2] text-[#006A62] border border-[#D2E7DF]'
                      : 'text-[#52655F] hover:bg-white'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* C) Room Cards & 2-Column Bed Grid */}
      {invQuery.isLoading ? (
        <PageSkeleton rows={3} />
      ) : visibleRooms.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#DEE5E1] p-8 flex flex-col items-center text-center gap-3">
          <span className="w-12 h-12 rounded-xl bg-[#E6F7F2] text-[#008B80] inline-flex items-center justify-center">
            <BedDouble className="w-6 h-6" />
          </span>
          <div>
            <p className="font-heading text-base font-semibold text-[#06281F]">
              No rooms configured yet
            </p>
            <p className="text-xs text-[#52655F] mt-1 max-w-sm">
              Start by adding a building, floor, and room to generate bookable beds automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setAddMode(buildings.length === 0 ? 'building' : floors.length === 0 ? 'floor' : 'room');
              setAddSheetOpen(true);
            }}
            className="min-h-[44px] px-5 rounded-lg bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add to inventory
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleRooms
            .map((room) => {
              const roomBeds = beds.filter((b) => String(b.room) === String(room._id));
              const matchingBeds =
                statusFilter === 'all'
                  ? roomBeds
                  : roomBeds.filter((b) => mapBedCategory(b.status) === statusFilter);
              return { room, roomBeds, matchingBeds };
            })
            .filter(({ matchingBeds }) => matchingBeds.length > 0)
            .map(({ room, roomBeds, matchingBeds }) => {
              return (
              <article
                key={room._id}
                className="bg-white rounded-xl border border-[#DEE5E1] p-4 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-heading text-base font-semibold text-[#06281F] leading-snug">
                        Room {room.roomNumber}
                      </h2>
                      {room.status === 'MAINTENANCE' && (
                        <OwnerStatusBadge tone="neutral">Blocked</OwnerStatusBadge>
                      )}
                    </div>
                    <p className="text-xs text-[#52655F] tabular-nums">
                      {room.sharingType} sharing · {roomBeds.length} beds
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-xs font-medium text-[#006A62] tabular-nums">
                      {formatINR(room.baseRentPaise)} base
                    </span>
                    <button
                      type="button"
                      onClick={() => setRoomSheetTarget(room)}
                      aria-label={`More options for Room ${room.roomNumber}`}
                      className="w-10 h-10 -mr-2 rounded-full inline-flex items-center justify-center text-[#52655F] hover:bg-[#F8FAF9] cursor-pointer"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* 2-Column Bed Grid */}
                <div className="grid grid-cols-2 gap-3">
                  {matchingBeds.map((bed) => {
                    const cat = mapBedCategory(bed.status);
                    const isNotice = bed.status === 'NOTICE_PERIOD';

                    let tileClass =
                      'bg-white border border-[#DEE5E1] border-l-4 border-l-[#008B80] hover:bg-[#F8FAF9]';
                    let statusText = 'Occupied';
                    let statusTextClass = 'text-[#006A62]';

                    if (cat === 'booked') {
                      tileClass =
                        'bg-[#CCFBF1]/60 border border-[#0F766E]/40 border-l-4 border-l-[#0F766E] hover:bg-[#CCFBF1]';
                      statusText = 'Booked';
                      statusTextClass = 'text-[#0F766E]';
                    } else if (cat === 'vacant') {
                      tileClass =
                        'bg-[#E6F7F2] border border-dashed border-[#008B80] hover:bg-[#D2E7DF]';
                      statusText = 'Vacant';
                      statusTextClass = 'text-[#006A62]';
                    } else if (cat === 'hold') {
                      tileClass =
                        'bg-[#FFF4DB]/60 border border-[#79510E]/30 border-l-4 border-l-[#79510E] hover:bg-[#FFF4DB]';
                      statusText = 'On hold';
                      statusTextClass = 'text-[#79510E]';
                    } else if (cat === 'blocked') {
                      tileClass =
                        'bg-[#F8FAF9] border border-[#DEE5E1] border-l-4 border-l-[#52655F] hover:bg-[#DEE5E1]/40';
                      statusText = bed.status === 'MAINTENANCE' ? 'Maint.' : 'Blocked';
                      statusTextClass = 'text-[#52655F]';
                    }

                    return (
                      <button
                        key={bed._id}
                        type="button"
                        onClick={() => openBedSheet(bed, room)}
                        className={`min-h-[96px] rounded-xl p-3 flex flex-col justify-between gap-2 text-left transition-colors cursor-pointer ${tileClass}`}
                      >
                        <div className="flex items-center justify-between gap-1 w-full">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#06281F] tabular-nums">
                            <BedDouble className="w-4 h-4 text-[#006A62] shrink-0" />
                            <span className="truncate">{bed.bedNumber}</span>
                          </span>
                          <span className={`text-[11px] font-medium shrink-0 ${statusTextClass}`}>
                            {statusText}
                          </span>
                        </div>

                        <div className="flex flex-col gap-0.5 min-w-0 w-full">
                          {cat === 'occupied' && bed.currentResident && (
                            <span className="text-xs text-[#06281F] truncate">
                              {bed.currentResident.fullName}
                            </span>
                          )}
                          <span className="text-xs text-[#52655F] tabular-nums">
                            {formatINR(bed.monthlyRentPaise)}/mo
                          </span>
                          {cat === 'vacant' && (
                            <span className="text-[11px] font-medium text-[#006A62]">+ Assign</span>
                          )}
                          {isNotice && (
                            <span className="mt-0.5 inline-flex self-start bg-[#FFF4DB] text-[#79510E] text-[10px] font-medium px-2 py-0.5 rounded-full">
                              Notice period
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </article>
            );
          })}

          {visibleRooms.every((room) => {
            const roomBeds = beds.filter((b) => String(b.room) === String(room._id));
            const matchingBeds =
              statusFilter === 'all'
                ? roomBeds
                : roomBeds.filter((b) => mapBedCategory(b.status) === statusFilter);
            return matchingBeds.length === 0;
          }) && (
            <div className="md:col-span-2 bg-white rounded-xl border border-[#DEE5E1] p-6 text-center">
              <p className="font-heading text-base font-semibold text-[#06281F]">
                No beds match this filter
              </p>
              <p className="text-xs text-[#52655F] mt-1">
                Try switching back to &ldquo;All&rdquo; or another floor.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Mobile Floating Action Button */}
      <button
        type="button"
        onClick={() => {
          setAddMode(buildings.length === 0 ? 'building' : floors.length === 0 ? 'floor' : 'room');
          setAddSheetOpen(true);
        }}
        aria-label="Add building, floor, or rooms and beds"
        className="md:hidden fixed bottom-24 right-4 z-20 w-14 h-14 rounded-full bg-[#006A62] hover:bg-[#005142] text-white inline-flex items-center justify-center border border-[#005142] cursor-pointer"
        style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <Plus className="w-6 h-6" strokeWidth={2.25} />
      </button>

      {/* Bed Action Bottom Sheet */}
      <OwnerSheet
        open={Boolean(bedSheetTarget)}
        onClose={() => setBedSheetTarget(null)}
        title={
          bedSheetTarget
            ? `Bed ${bedSheetTarget.bed.bedNumber} · Room ${bedSheetTarget.room.roomNumber}`
            : 'Bed actions'
        }
        subtitle={
          bedSheetTarget
            ? `${bedSheetTarget.bed.status}${
                bedSheetTarget.bed.currentResident
                  ? ` · ${bedSheetTarget.bed.currentResident.fullName}`
                  : ''
              } · ${formatINR(bedSheetTarget.bed.monthlyRentPaise)}/mo`
            : ''
        }
        maxWidth="max-w-sm"
      >
        {bedSheetTarget && (() => {
          const { bed } = bedSheetTarget;
          const cat = mapBedCategory(bed.status);

          if (cat === 'occupied') {
            return (
              <div className="flex flex-col gap-2">
                <Link
                  to="/owner/residents"
                  onClick={() => setBedSheetTarget(null)}
                  className="min-h-[48px] px-4 rounded-lg bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium inline-flex items-center justify-center"
                >
                  View resident
                </Link>
                <Link
                  to="/owner/rent"
                  onClick={() => setBedSheetTarget(null)}
                  className="min-h-[48px] px-3 rounded-lg hover:bg-[#F8FAF9] text-sm text-[#06281F] inline-flex items-center"
                >
                  Record payment
                </Link>
                <Link
                  to="/owner/residents"
                  onClick={() => setBedSheetTarget(null)}
                  className="min-h-[48px] px-3 rounded-lg hover:bg-[#F8FAF9] text-sm text-[#06281F] inline-flex items-center"
                >
                  Transfer bed
                </Link>
                <Link
                  to="/owner/checkouts"
                  onClick={() => setBedSheetTarget(null)}
                  className="min-h-[48px] px-3 rounded-lg hover:bg-[#FCEDEA] text-sm font-medium text-[#B42318] inline-flex items-center"
                >
                  Start checkout
                </Link>
              </div>
            );
          }

          return (
            <div className="flex flex-col gap-2.5">
              {cat === 'vacant' && (
                <button
                  type="button"
                  onClick={() => {
                    setBedSheetTarget(null);
                    navigate(
                      `/owner/residents?action=walk-in&propertyId=${activePropId}&bedId=${bed._id}`
                    );
                  }}
                  className="min-h-[48px] px-4 rounded-lg bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium cursor-pointer"
                >
                  Assign resident
                </button>
              )}

              {cat === 'blocked' && (
                <button
                  type="button"
                  disabled={updateBedMut.isPending}
                  onClick={() =>
                    updateBedMut.mutate({ bedId: bed._id, payload: { status: 'AVAILABLE' } })
                  }
                  className="min-h-[48px] px-4 rounded-lg bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
                >
                  Make available
                </button>
              )}

              {cat === 'vacant' && (
                <>
                  <button
                    type="button"
                    disabled={updateBedMut.isPending}
                    onClick={() =>
                      updateBedMut.mutate({ bedId: bed._id, payload: { status: 'MAINTENANCE' } })
                    }
                    className="min-h-[44px] px-3 rounded-lg border border-[#DEE5E1] hover:bg-[#F8FAF9] text-sm text-[#06281F] inline-flex items-center gap-2 text-left cursor-pointer disabled:opacity-60"
                  >
                    <Wrench className="w-4 h-4 text-[#52655F]" />
                    Mark under maintenance
                  </button>
                  <button
                    type="button"
                    disabled={updateBedMut.isPending}
                    onClick={() =>
                      updateBedMut.mutate({ bedId: bed._id, payload: { status: 'BLOCKED' } })
                    }
                    className="min-h-[44px] px-3 rounded-lg border border-[#DEE5E1] hover:bg-[#FCEDEA] text-sm text-[#B42318] text-left cursor-pointer disabled:opacity-60"
                  >
                    Block bed (owner use)
                  </button>
                </>
              )}

              {/* Inline Edit Monthly Rent Form (replaces window.prompt) */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const val = Number(editRentRupees);
                  if (!Number.isFinite(val) || val < 0) {
                    toast.error('Enter a valid monthly rent');
                    return;
                  }
                  updateBedMut.mutate({
                    bedId: bed._id,
                    payload: { monthlyRentPaise: Math.round(val * 100) },
                  });
                }}
                className="pt-3 mt-1 border-t border-[#DEE5E1] flex flex-col gap-2"
              >
                <label htmlFor="edit-bed-rent" className="text-xs font-medium text-[#52655F]">
                  Edit monthly rent (₹)
                </label>
                <div className="flex gap-2">
                  <input
                    id="edit-bed-rent"
                    type="number"
                    min={0}
                    required
                    value={editRentRupees}
                    onChange={(e) => setEditRentRupees(e.target.value)}
                    className="flex-1 min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] tabular-nums focus:outline-none focus:border-[#006A62]"
                  />
                  <button
                    type="submit"
                    disabled={updateBedMut.isPending}
                    className="min-h-[42px] px-4 rounded-lg bg-[#06281F] text-white text-xs font-medium cursor-pointer disabled:opacity-60"
                  >
                    Save
                  </button>
                </div>
              </form>
            </div>
          );
        })()}
      </OwnerSheet>

      {/* Room Overflow Sheet */}
      <OwnerSheet
        open={Boolean(roomSheetTarget)}
        onClose={() => setRoomSheetTarget(null)}
        title={roomSheetTarget ? `Room ${roomSheetTarget.roomNumber}` : 'Room options'}
        subtitle={
          roomSheetTarget
            ? `${roomSheetTarget.sharingType} sharing · ${formatINR(roomSheetTarget.baseRentPaise)} base`
            : ''
        }
        maxWidth="max-w-sm"
      >
        {roomSheetTarget && (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={updateRoomMut.isPending}
              onClick={() =>
                updateRoomMut.mutate({
                  roomId: roomSheetTarget._id,
                  payload: {
                    status: roomSheetTarget.status === 'MAINTENANCE' ? 'ACTIVE' : 'MAINTENANCE',
                  },
                })
              }
              className="min-h-[48px] px-4 rounded-lg border border-[#DEE5E1] hover:bg-[#F8FAF9] text-sm font-medium text-[#06281F] text-left cursor-pointer disabled:opacity-60"
            >
              {roomSheetTarget.status === 'MAINTENANCE' ? 'Unblock entire room' : 'Block entire room'}
            </button>
            <button
              type="button"
              onClick={() => {
                setRoomSheetTarget(null);
                setAddMode('room');
                setAddSheetOpen(true);
              }}
              className="min-h-[48px] px-4 rounded-lg bg-[#E6F7F2] text-sm font-medium text-[#006A62] text-left cursor-pointer"
            >
              + Add another room &amp; beds
            </button>
          </div>
        )}
      </OwnerSheet>

      {/* Add Building / Floor / Room & Beds Sheet */}
      <OwnerSheet
        open={addSheetOpen}
        onClose={() => setAddSheetOpen(false)}
        title="Add to inventory"
        subtitle="Create buildings, floors, and rooms with individual bookable beds"
        maxWidth="max-w-md"
      >
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-4 gap-1 bg-[#F8FAF9] p-1 rounded-xl border border-[#DEE5E1]">
            {[
              { key: 'building', label: 'Building' },
              { key: 'floor', label: 'Floor' },
              { key: 'room', label: '1 room' },
              { key: 'bulk', label: 'Bulk add' },
            ].map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setAddMode(m.key)}
                className={`min-h-[38px] rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                  addMode === m.key
                    ? 'bg-[#006A62] text-white'
                    : 'text-[#52655F] hover:text-[#06281F]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {addMode === 'building' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createBldgMut.mutate(bldgForm);
              }}
              className="space-y-3 text-xs"
            >
              <label className="flex flex-col gap-1">
                <span className="text-[#52655F] font-medium">Building name</span>
                <input
                  required
                  placeholder="e.g. Main Block"
                  value={bldgForm.name}
                  onChange={(e) => setBldgForm({ ...bldgForm, name: e.target.value })}
                  className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] focus:outline-none focus:border-[#006A62]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[#52655F] font-medium">Short code</span>
                <input
                  required
                  placeholder="e.g. BLK-A"
                  value={bldgForm.code}
                  onChange={(e) => setBldgForm({ ...bldgForm, code: e.target.value })}
                  className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] focus:outline-none focus:border-[#006A62]"
                />
              </label>
              <button
                type="submit"
                disabled={createBldgMut.isPending}
                className="w-full min-h-[46px] rounded-lg bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
              >
                {createBldgMut.isPending ? 'Adding...' : 'Add building'}
              </button>
            </form>
          )}

          {addMode === 'floor' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const targetBuildingId = floorForm.buildingId || buildings[0]?._id;
                if (!targetBuildingId) {
                  toast.error('Please add a building first');
                  setAddMode('building');
                  return;
                }
                createFloorMut.mutate({
                  buildingId: targetBuildingId,
                  floorNumber: Number(floorForm.floorNumber),
                  label: floorForm.label,
                });
              }}
              className="space-y-3 text-xs"
            >
              <label className="flex flex-col gap-1">
                <span className="text-[#52655F] font-medium">Building</span>
                <select
                  value={floorForm.buildingId || buildings[0]?._id || ''}
                  onChange={(e) => setFloorForm({ ...floorForm, buildingId: e.target.value })}
                  className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] bg-white focus:outline-none focus:border-[#006A62]"
                >
                  {buildings.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="flex flex-col gap-1">
                  <span className="text-[#52655F] font-medium">Floor number</span>
                  <input
                    type="number"
                    required
                    value={floorForm.floorNumber}
                    onChange={(e) => setFloorForm({ ...floorForm, floorNumber: e.target.value })}
                    className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] tabular-nums focus:outline-none focus:border-[#006A62]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[#52655F] font-medium">Label</span>
                  <input
                    required
                    placeholder="e.g. 1st Floor"
                    value={floorForm.label}
                    onChange={(e) => setFloorForm({ ...floorForm, label: e.target.value })}
                    className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] focus:outline-none focus:border-[#006A62]"
                  />
                </label>
              </div>
              <button
                type="submit"
                disabled={createFloorMut.isPending}
                className="w-full min-h-[46px] rounded-lg bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
              >
                {createFloorMut.isPending ? 'Adding...' : 'Add floor'}
              </button>
            </form>
          )}

          {addMode === 'room' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const targetFloorId = roomForm.floorId || floors[0]?._id;
                if (!targetFloorId) {
                  toast.error('Please add a floor first');
                  setAddMode(buildings.length === 0 ? 'building' : 'floor');
                  return;
                }
                createRoomMut.mutate({
                  floorId: targetFloorId,
                  roomNumber: roomForm.roomNumber,
                  sharingType: roomForm.sharingType,
                  capacity: Number(roomForm.capacity),
                  baseRentPaise: Number(roomForm.baseRentRupees) * 100,
                });
              }}
              className="space-y-3 text-xs"
            >
              <label className="flex flex-col gap-1">
                <span className="text-[#52655F] font-medium">Floor</span>
                <select
                  value={roomForm.floorId || floors[0]?._id || ''}
                  onChange={(e) => setRoomForm({ ...roomForm, floorId: e.target.value })}
                  className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] bg-white focus:outline-none focus:border-[#006A62]"
                >
                  {floors.map((f) => (
                    <option key={f._id} value={f._id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-3 gap-2">
                <label className="flex flex-col gap-1">
                  <span className="text-[#52655F] font-medium">Room #</span>
                  <input
                    required
                    placeholder="101"
                    value={roomForm.roomNumber}
                    onChange={(e) => setRoomForm({ ...roomForm, roomNumber: e.target.value })}
                    className="min-h-[42px] px-2.5 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] focus:outline-none focus:border-[#006A62]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[#52655F] font-medium">Sharing</span>
                  <select
                    value={roomForm.sharingType}
                    onChange={(e) => setRoomForm({ ...roomForm, sharingType: e.target.value })}
                    className="min-h-[42px] px-2 rounded-lg border border-[#DEE5E1] text-xs text-[#06281F] bg-white focus:outline-none focus:border-[#006A62]"
                  >
                    {['SINGLE', 'DOUBLE', 'TRIPLE', 'QUAD', 'FIVE', 'SIX', 'EIGHT_PLUS'].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[#52655F] font-medium">Beds</span>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={roomForm.capacity}
                    onChange={(e) => setRoomForm({ ...roomForm, capacity: e.target.value })}
                    className="min-h-[42px] px-2.5 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] tabular-nums focus:outline-none focus:border-[#006A62]"
                  />
                </label>
              </div>
              <label className="flex flex-col gap-1">
                <span className="text-[#52655F] font-medium">Base rent per bed (₹/mo)</span>
                <input
                  type="number"
                  min={0}
                  required
                  value={roomForm.baseRentRupees}
                  onChange={(e) => setRoomForm({ ...roomForm, baseRentRupees: e.target.value })}
                  className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] tabular-nums focus:outline-none focus:border-[#006A62]"
                />
              </label>
              <button
                type="submit"
                disabled={createRoomMut.isPending}
                className="w-full min-h-[46px] rounded-lg bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
              >
                {createRoomMut.isPending ? 'Creating...' : 'Create room & beds'}
              </button>
            </form>
          )}

          {addMode === 'bulk' && (() => {
            const startN = Number(bulkForm.startNumber || 0);
            const endN = Number(bulkForm.endNumber || 0);
            const cap = Number(bulkForm.capacity || 0);
            const roomCount = Number.isInteger(startN) && Number.isInteger(endN) && endN >= startN
              ? endN - startN + 1
              : 0;
            const totalNewBeds = roomCount * Math.max(0, cap);
            const prefix = bulkForm.roomPrefix.trim();
            return (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const payload = {
                    roomPrefix: prefix,
                    startNumber: startN,
                    endNumber: endN,
                    sharingType: bulkForm.sharingType,
                    capacity: cap,
                    baseRentPaise: Math.round(Number(bulkForm.baseRentRupees || 0) * 100),
                    depositPaise: Math.round(Number(bulkForm.depositRupees || 0) * 100),
                  };
                  const chosenFloor = bulkForm.floorId || floors[0]?._id;
                  if (chosenFloor) {
                    payload.floorId = chosenFloor;
                  } else {
                    payload.buildingName = bulkForm.buildingName.trim() || 'Main Block';
                    payload.buildingCode = bulkForm.buildingCode.trim() || 'MAIN';
                    payload.floorNumber = Number(bulkForm.floorNumber || 1);
                    payload.floorLabel = bulkForm.floorLabel.trim() || `Floor ${bulkForm.floorNumber || 1}`;
                  }
                  bulkCreateMut.mutate(payload);
                }}
                className="space-y-3 text-xs"
              >
                {floors.length > 0 ? (
                  <label className="flex flex-col gap-1">
                    <span className="text-[#52655F] font-medium">Floor</span>
                    <select
                      value={bulkForm.floorId || floors[0]?._id || ''}
                      onChange={(e) => setBulkForm({ ...bulkForm, floorId: e.target.value })}
                      className="min-h-[42px] px-3 rounded-lg border border-[#DEE5E1] text-sm text-[#06281F] bg-white focus:outline-none focus:border-[#006A62]"
                    >
                      {floors.map((f) => (
                        <option key={f._id} value={f._id}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1">
                      <span className="text-[#52655F] font-medium">Block name (auto-created)</span>
                      <input
                        value={bulkForm.buildingName}
                        onChange={(e) => setBulkForm({ ...bulkForm, buildingName: e.target.value })}
                        className="min-h-[40px] px-2.5 rounded-lg border border-[#DEE5E1] text-xs"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[#52655F] font-medium">Floor label</span>
                      <input
                        value={bulkForm.floorLabel}
                        onChange={(e) => setBulkForm({ ...bulkForm, floorLabel: e.target.value })}
                        className="min-h-[40px] px-2.5 rounded-lg border border-[#DEE5E1] text-xs"
                      />
                    </label>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-[#52655F] font-medium">Prefix</span>
                    <input
                      placeholder="e.g. A-"
                      value={bulkForm.roomPrefix}
                      onChange={(e) => setBulkForm({ ...bulkForm, roomPrefix: e.target.value })}
                      className="min-h-[40px] px-2.5 rounded-lg border border-[#DEE5E1] text-xs"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[#52655F] font-medium">Start #</span>
                    <input
                      type="number"
                      min={1}
                      required
                      value={bulkForm.startNumber}
                      onChange={(e) => setBulkForm({ ...bulkForm, startNumber: e.target.value })}
                      className="min-h-[40px] px-2.5 rounded-lg border border-[#DEE5E1] text-xs tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[#52655F] font-medium">End #</span>
                    <input
                      type="number"
                      min={1}
                      required
                      value={bulkForm.endNumber}
                      onChange={(e) => setBulkForm({ ...bulkForm, endNumber: e.target.value })}
                      className="min-h-[40px] px-2.5 rounded-lg border border-[#DEE5E1] text-xs tabular-nums"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-[#52655F] font-medium">Sharing</span>
                    <select
                      value={bulkForm.sharingType}
                      onChange={(e) => setBulkForm({ ...bulkForm, sharingType: e.target.value })}
                      className="min-h-[40px] px-2.5 rounded-lg border border-[#DEE5E1] bg-white text-xs"
                    >
                      {['SINGLE', 'DOUBLE', 'TRIPLE', 'QUAD', 'FIVE', 'SIX', 'EIGHT_PLUS'].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[#52655F] font-medium">Beds per room</span>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      required
                      value={bulkForm.capacity}
                      onChange={(e) => setBulkForm({ ...bulkForm, capacity: e.target.value })}
                      className="min-h-[40px] px-2.5 rounded-lg border border-[#DEE5E1] text-xs tabular-nums"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-[#52655F] font-medium">Rent per bed (₹/mo)</span>
                    <input
                      type="number"
                      min={0}
                      required
                      value={bulkForm.baseRentRupees}
                      onChange={(e) => setBulkForm({ ...bulkForm, baseRentRupees: e.target.value })}
                      className="min-h-[40px] px-2.5 rounded-lg border border-[#DEE5E1] text-xs tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[#52655F] font-medium">Deposit per bed (₹)</span>
                    <input
                      type="number"
                      min={0}
                      value={bulkForm.depositRupees}
                      onChange={(e) => setBulkForm({ ...bulkForm, depositRupees: e.target.value })}
                      className="min-h-[40px] px-2.5 rounded-lg border border-[#DEE5E1] text-xs tabular-nums"
                    />
                  </label>
                </div>

                <div className="rounded-xl bg-[#E6F7F2] border border-[#D2E7DF] p-3 text-[11px] text-[#06281F]">
                  {roomCount > 0 && roomCount <= 100 ? (
                    <>
                      Preview: <strong>Rooms {prefix}{startN}–{prefix}{endN}</strong> →{' '}
                      <span className="tabular-nums font-semibold">{roomCount} rooms × {cap} beds = {totalNewBeds} beds</span>
                    </>
                  ) : (
                    <span className="text-[#79510E]">Enter a valid room range (1 to 100 rooms at a time).</span>
                  )}
                  <div className="text-[#52655F] mt-1">
                    Room &amp; bed management requires Plus plan or higher (Start plan uses total/vacant counts).
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={bulkCreateMut.isPending || roomCount < 1 || roomCount > 100}
                  className="w-full min-h-[46px] rounded-lg bg-[#006A62] hover:bg-[#005142] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
                >
                  {bulkCreateMut.isPending
                    ? 'Creating rooms...'
                    : `Create ${roomCount} rooms (${totalNewBeds} beds)`}
                </button>
              </form>
            );
          })()}
        </div>
      </OwnerSheet>
    </div>
  );
}
