import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BedDouble, Plus, Wrench } from 'lucide-react';
import { toast } from 'sonner';
import { ownerService } from '../../services/owner.service';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatINR, getErrorMessage } from '../../utils/format';

export default function OwnerInventoryPage() {
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const propsQuery = useQuery({ queryKey: ['owner', 'properties'], queryFn: ownerService.listProperties });
  const properties = propsQuery.data?.properties || [];

  const [selectedPropertyId, setSelectedPropertyId] = useState(searchParams.get('propertyId') || '');
  const activePropId = selectedPropertyId || properties[0]?._id || '';

  const invQuery = useQuery({
    queryKey: ['owner', 'inventory', activePropId],
    queryFn: () => ownerService.getInventory(activePropId),
    enabled: Boolean(activePropId),
  });

  const [bldgForm, setBldgForm] = useState({ name: '', code: '' });
  const [floorForm, setFloorForm] = useState({ buildingId: '', floorNumber: 3, label: '3rd Floor' });
  const [roomForm, setRoomForm] = useState({
    floorId: '',
    roomNumber: '',
    sharingType: 'DOUBLE',
    capacity: 2,
    baseRentRupees: 8500,
  });

  const createBldgMut = useMutation({
    mutationFn: (payload) => ownerService.createBuilding(activePropId, payload),
    onSuccess: () => {
      toast.success('Building added');
      setBldgForm({ name: '', code: '' });
      queryClient.invalidateQueries({ queryKey: ['owner', 'inventory', activePropId] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const createFloorMut = useMutation({
    mutationFn: (payload) => ownerService.createFloor(activePropId, payload),
    onSuccess: () => {
      toast.success('Floor added');
      queryClient.invalidateQueries({ queryKey: ['owner', 'inventory', activePropId] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const createRoomMut = useMutation({
    mutationFn: (payload) => ownerService.createRoom(activePropId, payload),
    onSuccess: () => {
      toast.success('Room & individual beds created!');
      setRoomForm({ ...roomForm, roomNumber: '' });
      queryClient.invalidateQueries({ queryKey: ['owner', 'inventory', activePropId] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const updateRoomMut = useMutation({
    mutationFn: ({ roomId, payload }) => ownerService.updateRoom(roomId, payload),
    onSuccess: () => {
      toast.success('Room updated');
      queryClient.invalidateQueries({ queryKey: ['owner', 'inventory', activePropId] });
      queryClient.invalidateQueries({ queryKey: ['owner', 'properties'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const updateBedMut = useMutation({
    mutationFn: ({ bedId, payload }) => ownerService.updateBed(bedId, payload),
    onSuccess: () => {
      toast.success('Bed updated');
      queryClient.invalidateQueries({ queryKey: ['owner', 'inventory', activePropId] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const inv = invQuery.data || {};
  const buildings = inv.buildings || [];
  const floors = inv.floors || [];
  const rooms = inv.rooms || [];
  const beds = inv.beds || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#101820]">Rooms & Beds Inventory</h1>
          <p className="text-xs text-[#64748B]">Authoritative bed inventory shared across marketplace & walk-ins</p>
        </div>
        <select
          value={activePropId}
          onChange={(e) => setSelectedPropertyId(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-bold text-[#063B49]"
        >
          {properties.map((p) => (
            <option key={p._id} value={p._id}>{p.name} ({p.locality})</option>
          ))}
        </select>
      </div>

      {/* Quick Builders: Building / Floor / Room+Beds */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createBldgMut.mutate(bldgForm);
          }}
          className="hz-card p-4 space-y-2.5"
        >
          <h3 className="font-heading font-bold text-sm text-[#063B49]">1. Add Building</h3>
          <input required placeholder="Building Name (e.g. Block B)" value={bldgForm.name} onChange={(e) => setBldgForm({ ...bldgForm, name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          <input required placeholder="Code (e.g. BLK-B)" value={bldgForm.code} onChange={(e) => setBldgForm({ ...bldgForm, code: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          <button type="submit" className="w-full py-2 rounded-xl bg-[#063B49] text-white text-xs font-bold cursor-pointer">+ Add Building</button>
        </form>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            createFloorMut.mutate({
              buildingId: floorForm.buildingId || buildings[0]?._id,
              floorNumber: Number(floorForm.floorNumber),
              label: floorForm.label,
            });
          }}
          className="hz-card p-4 space-y-2.5"
        >
          <h3 className="font-heading font-bold text-sm text-[#063B49]">2. Add Floor</h3>
          <select value={floorForm.buildingId || buildings[0]?._id || ''} onChange={(e) => setFloorForm({ ...floorForm, buildingId: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs">
            {buildings.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input type="number" placeholder="Floor #" value={floorForm.floorNumber} onChange={(e) => setFloorForm({ ...floorForm, floorNumber: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input required placeholder="Label" value={floorForm.label} onChange={(e) => setFloorForm({ ...floorForm, label: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          </div>
          <button type="submit" className="w-full py-2 rounded-xl bg-[#063B49] text-white text-xs font-bold cursor-pointer">+ Add Floor</button>
        </form>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            createRoomMut.mutate({
              floorId: roomForm.floorId || floors[0]?._id,
              roomNumber: roomForm.roomNumber,
              sharingType: roomForm.sharingType,
              capacity: Number(roomForm.capacity),
              baseRentPaise: Number(roomForm.baseRentRupees) * 100,
            });
          }}
          className="hz-card p-4 space-y-2.5"
        >
          <h3 className="font-heading font-bold text-sm text-[#063B49]">3. Generate Room & Beds</h3>
          <select value={roomForm.floorId || floors[0]?._id || ''} onChange={(e) => setRoomForm({ ...roomForm, floorId: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs">
            {floors.map((f) => <option key={f._id} value={f._id}>{f.label}</option>)}
          </select>
          <div className="grid grid-cols-3 gap-2">
            <input required placeholder="Room #" value={roomForm.roomNumber} onChange={(e) => setRoomForm({ ...roomForm, roomNumber: e.target.value })} className="px-2.5 py-2 rounded-xl border border-slate-200 text-xs" />
            <select value={roomForm.sharingType} onChange={(e) => setRoomForm({ ...roomForm, sharingType: e.target.value })} className="px-2 py-2 rounded-xl border border-slate-200 text-xs">
              {['SINGLE', 'DOUBLE', 'TRIPLE', 'QUAD'].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <input type="number" min={1} max={10} value={roomForm.capacity} onChange={(e) => setRoomForm({ ...roomForm, capacity: e.target.value })} className="px-2.5 py-2 rounded-xl border border-slate-200 text-xs" />
          </div>
          <div className="flex gap-2">
            <input type="number" placeholder="Rent INR" value={roomForm.baseRentRupees} onChange={(e) => setRoomForm({ ...roomForm, baseRentRupees: e.target.value })} className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <button type="submit" className="px-4 py-2 rounded-xl hz-primary-gradient text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> Create
            </button>
          </div>
        </form>
      </div>

      {/* Live Visual Room & Bed Matrix */}
      {invQuery.isLoading ? (
        <PageSkeleton rows={3} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {rooms.map((room) => {
            const roomBeds = beds.filter((b) => b.room === room._id);
            return (
              <div key={room._id} className="hz-card p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-heading font-bold text-base text-[#101820]">Room {room.roomNumber}</h3>
                    <span className="text-xs text-[#64748B]">{room.sharingType} • {room.capacity} Beds</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#007F80]">Base: {formatINR(room.baseRentPaise)}</span>
                    <button
                      type="button"
                      onClick={() => updateRoomMut.mutate({ roomId: room._id, payload: { status: room.status === 'MAINTENANCE' ? 'ACTIVE' : 'MAINTENANCE' } })}
                      className="px-2 py-1 rounded-lg border border-slate-200 text-[10px] font-bold text-[#063B49] cursor-pointer"
                    >
                      {room.status === 'MAINTENANCE' ? 'Unblock Room' : 'Block Room'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {roomBeds.map((bed) => (
                    <div key={bed._id} className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold inline-flex items-center gap-1 text-[#101820]">
                          <BedDouble className="w-3.5 h-3.5 text-[#007F80]" /> {bed.bedNumber}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-white border text-[10px] font-bold">{bed.status}</span>
                      </div>
                      <div className="font-bold text-[#19B84B]">{formatINR(bed.monthlyRentPaise)}/mo</div>
                      {bed.currentResident && (
                        <div className="text-[11px] text-[#063B49] truncate">Resident: {bed.currentResident.fullName}</div>
                      )}
                      {['AVAILABLE', 'MAINTENANCE', 'BLOCKED'].includes(bed.status) && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              updateBedMut.mutate({
                                bedId: bed._id,
                                payload: { status: bed.status === 'AVAILABLE' ? 'MAINTENANCE' : 'AVAILABLE' },
                              })
                            }
                            className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Wrench className="w-3 h-3" />
                            {bed.status === 'AVAILABLE' ? 'Maintenance' : 'Make Available'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateBedMut.mutate({
                                bedId: bed._id,
                                payload: { status: bed.status === 'BLOCKED' ? 'AVAILABLE' : 'BLOCKED' },
                              })
                            }
                            className="px-2 py-1 rounded-lg bg-white border border-rose-200 text-rose-700 text-[10px] font-semibold cursor-pointer"
                          >
                            {bed.status === 'BLOCKED' ? 'Unblock' : 'Block'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const nextRupees = window.prompt(`Monthly rent (INR) for ${bed.bedNumber}:`, String(Math.round((bed.monthlyRentPaise || 0) / 100)));
                              if (nextRupees && !Number.isNaN(Number(nextRupees))) {
                                updateBedMut.mutate({
                                  bedId: bed._id,
                                  payload: { monthlyRentPaise: Math.round(Number(nextRupees) * 100) },
                                });
                              }
                            }}
                            className="px-2 py-1 rounded-lg bg-[#EAF9F6] text-[#063B49] text-[10px] font-semibold cursor-pointer"
                          >
                            Edit Rent
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
