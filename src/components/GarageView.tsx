import { useState, type FormEvent } from 'react';
import { Building2, CarFront, Check, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  CITY_LIST,
  FUEL_TYPES,
  GARAGE_TYPES,
  INDIAN_CITIES,
  POPULAR_INDIAN_MAKES,
  VEHICLE_TIERS,
  WATER_ACCESS_OPTIONS,
} from '../lib/catalog';
import type {
  FuelType,
  Garage,
  GarageType,
  IndianCity,
  Vehicle,
  VehicleType,
  WaterAccess,
} from '../lib/types';
import {
  VALIDATION_LIMITS,
  clampText,
  isValidIndianPincode,
  isValidIndianPlate,
  normalizePlate,
} from '../lib/validation';

export interface GarageInput {
  name: string;
  garageType: GarageType;
  city: IndianCity;
  area: string;
  address: string;
  pincode: string;
  parkingBay: string;
  waterAccess: WaterAccess;
  isDefault: boolean;
}

export interface VehicleInput {
  garageId: string;
  plateNumber: string;
  make: string;
  model: string;
  vehicleType: VehicleType;
  fuelType: FuelType;
  color: string;
  nickname: string;
}

interface GarageViewProps {
  garages: Garage[];
  vehicles: Vehicle[];
  loading: boolean;
  isSignedIn: boolean;
  onSignIn: () => void;
  onAddGarage: (input: GarageInput) => Promise<Garage>;
  onUpdateGarage: (id: string, input: GarageInput) => Promise<void>;
  onSetDefaultGarage: (id: string) => Promise<void>;
  onDeleteGarage: (id: string) => Promise<void>;
  onAddVehicle: (input: VehicleInput) => Promise<void>;
  onUpdateVehicle: (id: string, input: VehicleInput) => Promise<void>;
  onDeleteVehicle: (id: string) => Promise<void>;
  onBookVehicle: (vehicleId: string, garageId: string) => void;
  allowGarageManagement?: boolean;
}

const EMPTY_GARAGE: GarageInput = {
  name: '',
  garageType: 'apartment',
  city: 'Bengaluru',
  area: INDIAN_CITIES.Bengaluru.areas[0],
  address: '',
  pincode: INDIAN_CITIES.Bengaluru.samplePincode,
  parkingBay: '',
  waterAccess: 'power_and_water',
  isDefault: false,
};

const EMPTY_VEHICLE: VehicleInput = {
  garageId: '',
  plateNumber: '',
  make: 'Hyundai',
  model: '',
  vehicleType: 'compact_suv',
  fuelType: 'petrol',
  color: '',
  nickname: '',
};

export function GarageView({
  garages,
  vehicles,
  loading,
  isSignedIn,
  onSignIn,
  onAddGarage,
  onUpdateGarage,
  onSetDefaultGarage,
  onDeleteGarage,
  onAddVehicle,
  onUpdateVehicle,
  onDeleteVehicle,
  onBookVehicle,
  allowGarageManagement = true,
}: GarageViewProps) {
  const [selectedGarageFilter, setSelectedGarageFilter] = useState<string>('all');

  // Garage form state
  const [garageFormOpen, setGarageFormOpen] = useState(false);
  const [editingGarageId, setEditingGarageId] = useState<string | null>(null);
  const [garageForm, setGarageForm] = useState<GarageInput>(EMPTY_GARAGE);
  const [garageError, setGarageError] = useState('');
  const [garageBusy, setGarageBusy] = useState(false);
  const [confirmDeleteGarageId, setConfirmDeleteGarageId] = useState<string | null>(null);

  // Vehicle form state
  const [vehicleFormOpen, setVehicleFormOpen] = useState(false);
  const [editingVehicleId, setEditingVehicleId] = useState<string | null>(null);
  const [vehicleForm, setVehicleForm] = useState<VehicleInput>(EMPTY_VEHICLE);
  const [vehicleError, setVehicleError] = useState('');
  const [vehicleBusy, setVehicleBusy] = useState(false);
  const [confirmDeleteVehicleId, setConfirmDeleteVehicleId] = useState<string | null>(null);

  if (!isSignedIn) {
    return (
      <section className="max-w-[1100px] mx-auto px-4 sm:px-6 py-10">
        <div className="bg-white border border-zinc-200 rounded-xl p-8 max-w-xl">
          <p className="text-xs font-semibold text-[#C80600] mb-2">Multi-Garage Setup</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A0A0C] tracking-tight mb-3">
            Manage multiple homes, offices & fleet bays
          </h2>
          <p className="text-sm text-zinc-600 leading-relaxed mb-6">
            Sign in with Google to save multiple parking garages with their own Indian PIN codes, water access rules, and linked vehicles.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg transition-colors cursor-pointer"
          >
            Sign In with Google
          </button>
        </div>
      </section>
    );
  }

  function openNewGarage() {
    setEditingGarageId(null);
    setGarageForm({ ...EMPTY_GARAGE, isDefault: garages.length === 0 });
    setGarageError('');
    setGarageFormOpen(true);
  }

  function openEditGarage(g: Garage) {
    setEditingGarageId(g.id);
    setGarageForm({
      name: g.name,
      garageType: g.garageType,
      city: g.city,
      area: g.area,
      address: g.address,
      pincode: g.pincode,
      parkingBay: g.parkingBay,
      waterAccess: g.waterAccess,
      isDefault: g.isDefault,
    });
    setGarageError('');
    setGarageFormOpen(true);
  }

  async function handleGarageSubmit(e: FormEvent) {
    e.preventDefault();
    const name = clampText(garageForm.name, VALIDATION_LIMITS.GARAGE_NAME_MAX);
    const area = clampText(garageForm.area, VALIDATION_LIMITS.AREA_MAX);
    const address = clampText(garageForm.address, VALIDATION_LIMITS.ADDRESS_MAX);
    const parkingBay = clampText(garageForm.parkingBay, VALIDATION_LIMITS.PARKING_BAY_MAX);
    const pincode = garageForm.pincode.trim();

    if (name.length < VALIDATION_LIMITS.GARAGE_NAME_MIN) {
      setGarageError('Enter a garage name (e.g., Home Basement, Office Campus).');
      return;
    }
    if (area.length < VALIDATION_LIMITS.AREA_MIN) {
      setGarageError('Enter the neighbourhood / locality.');
      return;
    }
    if (address.length < VALIDATION_LIMITS.ADDRESS_MIN) {
      setGarageError('Enter the full address for this garage.');
      return;
    }
    if (!isValidIndianPincode(pincode)) {
      setGarageError('Enter a valid 6-digit Indian PIN code.');
      return;
    }

    setGarageError('');
    setGarageBusy(true);
    try {
      const payload: GarageInput = {
        ...garageForm,
        name,
        area,
        address,
        parkingBay,
        pincode,
      };
      if (editingGarageId) {
        await onUpdateGarage(editingGarageId, payload);
      } else {
        await onAddGarage(payload);
      }
      setGarageFormOpen(false);
      setEditingGarageId(null);
      setGarageForm(EMPTY_GARAGE);
    } catch (err) {
      setGarageError(err instanceof Error ? err.message : 'Unable to save garage.');
    } finally {
      setGarageBusy(false);
    }
  }

  function openNewVehicle() {
    const defaultG =
      selectedGarageFilter !== 'all' && selectedGarageFilter !== 'unassigned'
        ? selectedGarageFilter
        : garages.find((g) => g.isDefault)?.id || garages[0]?.id || '';
    setEditingVehicleId(null);
    setVehicleForm({ ...EMPTY_VEHICLE, garageId: defaultG });
    setVehicleError('');
    setVehicleFormOpen(true);
  }

  function openEditVehicle(v: Vehicle) {
    setEditingVehicleId(v.id);
    setVehicleForm({
      garageId: v.garageId || '',
      plateNumber: v.plateNumber,
      make: v.make,
      model: v.model,
      vehicleType: v.vehicleType,
      fuelType: v.fuelType,
      color: v.color,
      nickname: v.nickname,
    });
    setVehicleError('');
    setVehicleFormOpen(true);
  }

  async function handleVehicleSubmit(e: FormEvent) {
    e.preventDefault();
    const plate = normalizePlate(vehicleForm.plateNumber);
    const make = clampText(vehicleForm.make, VALIDATION_LIMITS.MAKE_MAX);
    const model = clampText(vehicleForm.model, VALIDATION_LIMITS.MODEL_MAX);
    const color = clampText(vehicleForm.color, VALIDATION_LIMITS.COLOR_MAX);
    const nickname = clampText(vehicleForm.nickname, VALIDATION_LIMITS.NICKNAME_MAX);

    if (!isValidIndianPlate(plate)) {
      setVehicleError('Enter a valid Indian RTO plate (e.g., KA 03 MZ 9921 or MH 02 AB 1234).');
      return;
    }
    if (!make || !model || !color) {
      setVehicleError('Fill make, model, and exterior color.');
      return;
    }

    setVehicleError('');
    setVehicleBusy(true);
    try {
      const payload: VehicleInput = {
        garageId: vehicleForm.garageId,
        plateNumber: plate,
        make,
        model,
        vehicleType: vehicleForm.vehicleType,
        fuelType: vehicleForm.fuelType,
        color,
        nickname,
      };
      if (editingVehicleId) {
        await onUpdateVehicle(editingVehicleId, payload);
      } else {
        await onAddVehicle(payload);
      }
      setVehicleFormOpen(false);
      setEditingVehicleId(null);
      setVehicleForm(EMPTY_VEHICLE);
    } catch (err) {
      setVehicleError(err instanceof Error ? err.message : 'Unable to save vehicle.');
    } finally {
      setVehicleBusy(false);
    }
  }

  const filteredVehicles = vehicles.filter((v) => {
    if (selectedGarageFilter === 'all') return true;
    if (selectedGarageFilter === 'unassigned') return !v.garageId;
    return v.garageId === selectedGarageFilter;
  });

  const garageNameById = new Map(garages.map((g) => [g.id, g.name]));
  const vehicleCountByGarage = new Map<string, number>();
  for (const v of vehicles) {
    if (v.garageId) {
      vehicleCountByGarage.set(v.garageId, (vehicleCountByGarage.get(v.garageId) ?? 0) + 1);
    }
  }

  return (
    <section className="max-w-[1100px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-10">
      {/* Section 1: Multi-Garage Setup */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-semibold text-[#C80600] mb-1">
              {allowGarageManagement ? 'Multi-Garage Setup' : 'Your Garages & Vehicles'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A0A0C] tracking-tight">
              Your garages & parking locations
            </h2>
            <p className="text-sm text-zinc-600 mt-1">
              {allowGarageManagement
                ? 'Set up home basements, office campuses, villas, or fleet yards. Selecting a garage prefills bookings automatically.'
                : 'View parking locations linked to your account and manage your saved vehicles.'}
            </p>
          </div>
          {allowGarageManagement && (
            <button
              type="button"
              onClick={openNewGarage}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Garage</span>
            </button>
          )}
        </div>

        {allowGarageManagement && garageFormOpen && (
          <form
            onSubmit={handleGarageSubmit}
            className="bg-white border border-zinc-200 rounded-xl p-6 mb-6"
          >
            <div className="flex items-center justify-between gap-4 mb-4">
              <h3 className="font-display text-lg font-semibold text-[#0A0A0C]">
                {editingGarageId ? 'Edit garage location' : 'Create a new garage'}
              </h3>
              <button
                type="button"
                onClick={() => setGarageFormOpen(false)}
                className="text-xs font-medium text-zinc-500 hover:text-[#0A0A0C] cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label htmlFor="g-name" className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Garage Name
                </label>
                <input
                  id="g-name"
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.GARAGE_NAME_MAX}
                  placeholder="Home Basement · Whitefield Office"
                  value={garageForm.name}
                  onChange={(e) => setGarageForm({ ...garageForm, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                />
              </div>

              <div>
                <label htmlFor="g-type" className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Location Type
                </label>
                <select
                  id="g-type"
                  value={garageForm.garageType}
                  onChange={(e) =>
                    setGarageForm({ ...garageForm, garageType: e.target.value as GarageType })
                  }
                  className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                >
                  {GARAGE_TYPES.map((gt) => (
                    <option key={gt.id} value={gt.id}>
                      {gt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="g-water" className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Water & Power Access
                </label>
                <select
                  id="g-water"
                  value={garageForm.waterAccess}
                  onChange={(e) =>
                    setGarageForm({ ...garageForm, waterAccess: e.target.value as WaterAccess })
                  }
                  className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                >
                  {WATER_ACCESS_OPTIONS.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="g-city" className="block text-xs font-medium text-zinc-700 mb-1.5">
                  City
                </label>
                <select
                  id="g-city"
                  value={garageForm.city}
                  onChange={(e) => {
                    const nextCity = e.target.value as IndianCity;
                    setGarageForm({
                      ...garageForm,
                      city: nextCity,
                      area: INDIAN_CITIES[nextCity].areas[0],
                      pincode: INDIAN_CITIES[nextCity].samplePincode,
                    });
                  }}
                  className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                >
                  {CITY_LIST.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="g-area" className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Locality / Area
                </label>
                <input
                  id="g-area"
                  type="text"
                  required
                  list="garage-city-areas"
                  maxLength={VALIDATION_LIMITS.AREA_MAX}
                  value={garageForm.area}
                  onChange={(e) => setGarageForm({ ...garageForm, area: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                />
                <datalist id="garage-city-areas">
                  {INDIAN_CITIES[garageForm.city].areas.map((a) => (
                    <option key={a} value={a} />
                  ))}
                </datalist>
              </div>

              <div>
                <label htmlFor="g-pin" className="block text-xs font-medium text-zinc-700 mb-1.5">
                  PIN Code
                </label>
                <input
                  id="g-pin"
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={6}
                  value={garageForm.pincode}
                  onChange={(e) =>
                    setGarageForm({ ...garageForm, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="g-address" className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Society / Building / Street Address
                </label>
                <input
                  id="g-address"
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.ADDRESS_MAX}
                  placeholder="Prestige Shantiniketan, Tower 4, Whitefield"
                  value={garageForm.address}
                  onChange={(e) => setGarageForm({ ...garageForm, address: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                />
              </div>

              <div>
                <label htmlFor="g-bay" className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Parking Bay / Pillar (optional)
                </label>
                <input
                  id="g-bay"
                  type="text"
                  maxLength={VALIDATION_LIMITS.PARKING_BAY_MAX}
                  placeholder="B2 · Pillar 18"
                  value={garageForm.parkingBay}
                  onChange={(e) => setGarageForm({ ...garageForm, parkingBay: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                />
              </div>
            </div>

            <label className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-zinc-700 cursor-pointer">
              <input
                type="checkbox"
                checked={garageForm.isDefault}
                onChange={(e) => setGarageForm({ ...garageForm, isDefault: e.target.checked })}
                className="accent-[#DC0600]"
              />
              <span>Set as default garage for bookings</span>
            </label>

            {garageError && (
              <p className="mt-3 text-xs font-medium text-red-700" role="alert">
                {garageError}
              </p>
            )}

            <div className="mt-5 flex items-center gap-3">
              <button
                type="submit"
                disabled={garageBusy}
                className="px-5 py-2 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                {garageBusy ? 'Saving...' : editingGarageId ? 'Save Garage' : 'Create Garage'}
              </button>
              <button
                type="button"
                onClick={() => setGarageFormOpen(false)}
                className="px-3 py-2 text-xs font-medium text-zinc-600 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2].map((n) => (
              <div key={n} className="bg-white border border-zinc-200 rounded-xl h-36 animate-pulse" />
            ))}
          </div>
        ) : garages.length === 0 ? (
          <div className="bg-white border border-zinc-200 rounded-xl p-8 text-center">
            <Building2 className="w-8 h-8 text-zinc-400 mx-auto mb-3" />
            <h3 className="font-display text-base font-semibold text-[#0A0A0C] mb-1">
              {allowGarageManagement ? 'No garages created yet' : 'No garages assigned yet'}
            </h3>
            <p className="text-xs text-zinc-600 max-w-md mx-auto">
              {allowGarageManagement
                ? 'Add your first parking location (for example, Home Basement or Office Bay) so you can group cars and book faster.'
                : 'Your account does not have any saved garage locations assigned yet. Browse Evolution Auto Spa studio hubs below or enter your wash address when booking.'}
            </p>
            {allowGarageManagement && (
              <button
                type="button"
                onClick={openNewGarage}
                className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg cursor-pointer"
              >
                Add First Garage
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {garages.map((g) => {
              const typeLabel = GARAGE_TYPES.find((gt) => gt.id === g.garageType)?.label ?? g.garageType;
              const waterLabel = WATER_ACCESS_OPTIONS.find((w) => w.id === g.waterAccess)?.label ?? g.waterAccess;
              const carCount = vehicleCountByGarage.get(g.id) ?? 0;
              const isSelected = selectedGarageFilter === g.id;

              return (
                <article
                  key={g.id}
                  className={`bg-white rounded-xl p-5 border flex flex-col justify-between gap-4 transition-colors ${
                    isSelected ? 'border-[#DC0600]' : 'border-zinc-200 hover:border-zinc-300'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <button
                        type="button"
                        onClick={() => setSelectedGarageFilter(isSelected ? 'all' : g.id)}
                        className="text-left cursor-pointer"
                      >
                        <h3 className="font-display text-lg font-semibold text-[#0A0A0C]">
                          {g.name}
                        </h3>
                      </button>
                      {g.isDefault && (
                        <span className="text-[11px] font-semibold text-[#C80600] shrink-0">
                          Default
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-500">
                      {typeLabel} · {carCount} {carCount === 1 ? 'car' : 'cars'}
                    </p>
                    <p className="text-xs text-zinc-600 mt-2 leading-relaxed">
                      {g.address}, {g.area}, {g.city} — {g.pincode}
                    </p>
                    <p className="text-xs text-zinc-500 mt-1.5">
                      {waterLabel}
                      {g.parkingBay ? ` · ${g.parkingBay}` : ''}
                    </p>
                  </div>

                  {allowGarageManagement && confirmDeleteGarageId === g.id ? (
                    <div className="pt-3 border-t border-zinc-100 flex items-center justify-between gap-2">
                      <span className="text-xs text-red-700 font-medium">Delete garage?</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeleteGarage(g.id);
                            setConfirmDeleteGarageId(null);
                            if (selectedGarageFilter === g.id) setSelectedGarageFilter('all');
                          }}
                          className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 rounded-md cursor-pointer"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteGarageId(null)}
                          className="text-xs text-zinc-600 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="pt-3 border-t border-zinc-100 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setSelectedGarageFilter(isSelected ? 'all' : g.id)}
                          className="text-xs font-semibold text-[#C80600] hover:text-[#B80500] cursor-pointer"
                        >
                          {isSelected ? 'Show All Cars' : 'Filter Cars'}
                        </button>
                        {allowGarageManagement && !g.isDefault && (
                          <button
                            type="button"
                            onClick={() => void onSetDefaultGarage(g.id)}
                            className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-[#0A0A0C] cursor-pointer"
                          >
                            <Check className="w-3 h-3" />
                            <span>Set default</span>
                          </button>
                        )}
                      </div>

                      {allowGarageManagement && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditGarage(g)}
                            aria-label={`Edit ${g.name}`}
                            className="p-1.5 text-zinc-500 hover:text-[#0A0A0C] hover:bg-zinc-100 rounded-lg cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteGarageId(g.id)}
                            aria-label={`Delete ${g.name}`}
                            className="p-1.5 text-zinc-500 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Section 2: Vehicles Linked to Garages */}
      <div className="pt-8 border-t border-zinc-200">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
          <div>
            <h3 className="font-display text-2xl font-bold text-[#0A0A0C] tracking-tight">
              Vehicles
            </h3>
            <p className="text-sm text-zinc-600 mt-0.5">
              {selectedGarageFilter === 'all'
                ? 'Showing all vehicles across your garages.'
                : selectedGarageFilter === 'unassigned'
                  ? 'Showing vehicles not yet assigned to a garage.'
                  : `Showing vehicles parked at ${garageNameById.get(selectedGarageFilter) || 'selected garage'}.`}
            </p>
          </div>
          <button
            type="button"
            onClick={openNewVehicle}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-[#0A0A0C] bg-white border border-zinc-300 hover:border-zinc-400 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Vehicle</span>
          </button>
        </div>

        {garages.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 p-1 bg-zinc-200/75 rounded-lg mb-6 w-fit">
            <button
              type="button"
              onClick={() => setSelectedGarageFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                selectedGarageFilter === 'all'
                  ? 'bg-white text-[#0A0A0C] shadow-sm'
                  : 'text-zinc-600 hover:text-[#0A0A0C]'
              }`}
            >
              All ({vehicles.length})
            </button>
            {garages.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setSelectedGarageFilter(g.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  selectedGarageFilter === g.id
                    ? 'bg-white text-[#0A0A0C] shadow-sm'
                    : 'text-zinc-600 hover:text-[#0A0A0C]'
                }`}
              >
                {g.name} ({vehicleCountByGarage.get(g.id) ?? 0})
              </button>
            ))}
          </div>
        )}

        {vehicleFormOpen && (
          <form
            onSubmit={handleVehicleSubmit}
            className="bg-white border border-zinc-200 rounded-xl p-6 mb-6"
          >
            <div className="flex items-center justify-between gap-4 mb-4">
              <h4 className="font-display text-lg font-semibold text-[#0A0A0C]">
                {editingVehicleId ? 'Edit vehicle' : 'Add a vehicle'}
              </h4>
              <button
                type="button"
                onClick={() => setVehicleFormOpen(false)}
                className="text-xs font-medium text-zinc-500 cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label htmlFor="v-garage" className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Assigned Garage
                </label>
                <select
                  id="v-garage"
                  value={vehicleForm.garageId}
                  onChange={(e) => setVehicleForm({ ...vehicleForm, garageId: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                >
                  <option value="">No garage assigned</option>
                  {garages.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} ({g.city})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="v-plate" className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Registration Plate
                </label>
                <input
                  id="v-plate"
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.PLATE_MAX}
                  placeholder="KA 03 MZ 9921"
                  value={vehicleForm.plateNumber}
                  onChange={(e) =>
                    setVehicleForm({ ...vehicleForm, plateNumber: e.target.value.toUpperCase() })
                  }
                  className="w-full px-3 py-2 text-sm font-mono uppercase border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                />
              </div>

              <div>
                <label htmlFor="v-make" className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Brand / Make
                </label>
                <input
                  id="v-make"
                  type="text"
                  list="indian-car-makes"
                  required
                  maxLength={VALIDATION_LIMITS.MAKE_MAX}
                  value={vehicleForm.make}
                  onChange={(e) => setVehicleForm({ ...vehicleForm, make: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                />
                <datalist id="indian-car-makes">
                  {POPULAR_INDIAN_MAKES.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </div>

              <div>
                <label htmlFor="v-model" className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Model
                </label>
                <input
                  id="v-model"
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.MODEL_MAX}
                  placeholder="Creta SX(O)"
                  value={vehicleForm.model}
                  onChange={(e) => setVehicleForm({ ...vehicleForm, model: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                />
              </div>

              <div>
                <label htmlFor="v-tier" className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Body Tier
                </label>
                <select
                  id="v-tier"
                  value={vehicleForm.vehicleType}
                  onChange={(e) =>
                    setVehicleForm({ ...vehicleForm, vehicleType: e.target.value as VehicleType })
                  }
                  className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                >
                  {VEHICLE_TIERS.map((tier) => (
                    <option key={tier.id} value={tier.id}>
                      {tier.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="v-fuel" className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Fuel Type
                </label>
                <select
                  id="v-fuel"
                  value={vehicleForm.fuelType}
                  onChange={(e) =>
                    setVehicleForm({ ...vehicleForm, fuelType: e.target.value as FuelType })
                  }
                  className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                >
                  {FUEL_TYPES.map((ft) => (
                    <option key={ft.id} value={ft.id}>
                      {ft.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="v-color" className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Color
                </label>
                <input
                  id="v-color"
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.COLOR_MAX}
                  placeholder="Abyss Black"
                  value={vehicleForm.color}
                  onChange={(e) => setVehicleForm({ ...vehicleForm, color: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="v-nick" className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Parking Note / Nickname (optional)
                </label>
                <input
                  id="v-nick"
                  type="text"
                  maxLength={VALIDATION_LIMITS.NICKNAME_MAX}
                  placeholder="e.g., Daily office EV"
                  value={vehicleForm.nickname}
                  onChange={(e) => setVehicleForm({ ...vehicleForm, nickname: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                />
              </div>
            </div>

            {vehicleError && (
              <p className="mt-3 text-xs font-medium text-red-700" role="alert">
                {vehicleError}
              </p>
            )}

            <div className="mt-5 flex items-center gap-3">
              <button
                type="submit"
                disabled={vehicleBusy}
                className="px-5 py-2 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg cursor-pointer disabled:opacity-60"
              >
                {vehicleBusy ? 'Saving...' : editingVehicleId ? 'Save Changes' : 'Save Vehicle'}
              </button>
              <button
                type="button"
                onClick={() => setVehicleFormOpen(false)}
                className="px-3 py-2 text-xs font-medium text-zinc-600 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {filteredVehicles.length === 0 ? (
          <div className="bg-white border border-zinc-200 rounded-xl p-8 text-center">
            <CarFront className="w-8 h-8 text-zinc-400 mx-auto mb-3" />
            <p className="text-sm font-semibold text-[#0A0A0C] mb-1">
              {vehicles.length === 0 ? 'No vehicles saved yet' : 'No vehicles in this garage'}
            </p>
            <p className="text-xs text-zinc-600 mb-4">
              Add your car&apos;s RTO plate number and assign it to any garage location.
            </p>
            <button
              type="button"
              onClick={openNewVehicle}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg cursor-pointer"
            >
              Add Vehicle
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredVehicles.map((vehicle) => {
              const tierLabel =
                VEHICLE_TIERS.find((t) => t.id === vehicle.vehicleType)?.label ?? vehicle.vehicleType;
              const fuelLabel =
                FUEL_TYPES.find((f) => f.id === vehicle.fuelType)?.label ?? vehicle.fuelType;
              const assignedGarageName = vehicle.garageId
                ? garageNameById.get(vehicle.garageId) || 'Garage'
                : 'Unassigned';

              return (
                <article
                  key={vehicle.id}
                  className="bg-white border border-zinc-200 rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="inline-flex items-center border border-zinc-300 rounded px-2 py-0.5 bg-[#F8FAFC]">
                        <span className="text-[10px] font-semibold text-zinc-500 mr-1.5 font-mono">
                          IND
                        </span>
                        <span className="font-mono text-xs font-semibold text-[#0A0A0C] tracking-wider">
                          {vehicle.plateNumber}
                        </span>
                      </div>
                      <span className="text-[11px] text-zinc-500 truncate max-w-[120px]">
                        {assignedGarageName}
                      </span>
                    </div>

                    <h4 className="font-display text-lg font-semibold text-[#0A0A0C]">
                      {vehicle.make} {vehicle.model}
                    </h4>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {tierLabel} · {fuelLabel} · {vehicle.color}
                    </p>
                    {vehicle.nickname && (
                      <p className="text-xs text-zinc-600 mt-1.5">{vehicle.nickname}</p>
                    )}
                  </div>

                  {confirmDeleteVehicleId === vehicle.id ? (
                    <div className="pt-3 border-t border-zinc-100 flex items-center justify-between gap-2">
                      <span className="text-xs text-red-700 font-medium">Remove car?</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeleteVehicle(vehicle.id);
                            setConfirmDeleteVehicleId(null);
                          }}
                          className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 rounded-md cursor-pointer"
                        >
                          Remove
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteVehicleId(null)}
                          className="text-xs text-zinc-600 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="pt-3 border-t border-zinc-100 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onBookVehicle(vehicle.id, vehicle.garageId)}
                        className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Book Wash
                      </button>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditVehicle(vehicle)}
                          aria-label={`Edit ${vehicle.make} ${vehicle.model}`}
                          className="p-1.5 text-zinc-500 hover:text-[#0A0A0C] hover:bg-zinc-100 rounded-lg cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteVehicleId(vehicle.id)}
                          aria-label={`Remove ${vehicle.make} ${vehicle.model}`}
                          className="p-1.5 text-zinc-500 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
