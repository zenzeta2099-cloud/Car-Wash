import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Check, Loader2, MapPin, Plus, RefreshCw } from 'lucide-react';
import {
  ADD_ONS,
  CITY_LIST,
  FUEL_TYPES,
  INDIAN_CAR_CATALOG,
  INDIAN_CITIES,
  POPULAR_INDIAN_MAKES,
  SERVICES,
  SLOT_TIMES,
  VEHICLE_TIERS,
  VEHICLE_YEARS,
  calculateBookingTotals,
  formatINR,
} from '../lib/catalog';
import {
  getAreasForLocation,
  getCitiesForState,
  lookupIndianPincode,
  type PincodeLookupResult,
} from '../lib/pincode';
import type {
  FuelType,
  Garage,
  PaymentMethod,
  ServiceDefinition,
  ServiceId,
  ServiceMode,
  SlotTime,
  UserProfile,
  Vehicle,
  VehicleType,
} from '../lib/types';
import {
  VALIDATION_LIMITS,
  clampText,
  getUpcomingDates,
  isValidIndianPhone,
  isValidIndianPincode,
  isValidIndianPlate,
  normalizePhone,
  normalizePlate,
} from '../lib/validation';
import type { VehicleInput } from './GarageView';

export interface CreateBookingPayload {
  customerName: string;
  customerPhone: string;
  customerGstin: string;
  garageId: string;
  garageName: string;
  vehicleId: string;
  vehicleLabel: string;
  plateNumber: string;
  vehicleType: VehicleType;
  serviceId: ServiceId;
  serviceName: string;
  mode: ServiceMode;
  addOns: string[];
  state: string;
  city: string;
  area: string;
  address: string;
  pincode: string;
  slotDate: string;
  slotTime: SlotTime;
  paymentMethod: PaymentMethod;
  basePrice: number;
  addOnTotal: number;
  gstAmount: number;
  totalAmount: number;
  notes: string;
}

interface BookingFlowProps {
  garages: Garage[];
  vehicles: Vehicle[];
  userProfile: UserProfile | null;
  userDisplayName: string;
  isSignedIn: boolean;
  initialServiceId: ServiceId;
  initialVehicleId: string | null;
  initialGarageId: string | null;
  initialVehicleType: VehicleType;
  onSignIn: () => void;
  onQuickAddVehicle: (input: VehicleInput) => Promise<Vehicle>;
  onCreateBooking: (payload: CreateBookingPayload) => Promise<void>;
  services?: ServiceDefinition[];
  gstRatePercent?: number;
  embedded?: boolean;
}

const UPCOMING_DATES = getUpcomingDates(7);

const DEFAULT_STATE_FOR_CITY: Record<string, string> = {
  Bengaluru: 'Karnataka',
  Mumbai: 'Maharashtra',
  'Delhi NCR': 'Delhi',
  Pune: 'Maharashtra',
  Hyderabad: 'Telangana',
  Chennai: 'Tamil Nadu',
};

export function BookingFlow({
  garages,
  vehicles,
  userProfile,
  userDisplayName,
  isSignedIn,
  initialServiceId,
  initialVehicleId,
  initialGarageId,
  initialVehicleType,
  onSignIn,
  onQuickAddVehicle,
  onCreateBooking,
  services = SERVICES,
  gstRatePercent = 18,
  embedded = false,
}: BookingFlowProps) {
  const servicesList = services.length > 0 ? services : SERVICES;
  const [selectedGarageId, setSelectedGarageId] = useState<string>(
    initialGarageId || garages.find((g) => g.isDefault)?.id || garages[0]?.id || '',
  );
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(initialVehicleId || '');
  const [previewTier, setPreviewTier] = useState<VehicleType>(initialVehicleType);
  const [serviceId, setServiceId] = useState<ServiceId>(
    () => (servicesList.some((s) => s.id === initialServiceId) ? initialServiceId : servicesList[0].id),
  );
  const [mode, setMode] = useState<ServiceMode>(() => {
    const svc = servicesList.find((s) => s.id === initialServiceId) ?? servicesList[0];
    return svc.modes.includes('doorstep') ? 'doorstep' : 'studio';
  });
  const [selectedAddOns, setSelectedAddOns] = useState<string[]>([]);

  const initialCity = userProfile?.defaultCity || 'Bengaluru';
  const [pincode, setPincode] = useState(
    userProfile?.defaultPincode || INDIAN_CITIES.Bengaluru.samplePincode,
  );
  const [locationState, setLocationState] = useState(
    userProfile?.defaultState || DEFAULT_STATE_FOR_CITY[initialCity] || '',
  );
  const [city, setCity] = useState<string>(initialCity);
  const [area, setArea] = useState(userProfile?.defaultArea || INDIAN_CITIES.Bengaluru.areas[0]);
  const [address, setAddress] = useState(userProfile?.defaultAddress || '');
  const [pinLookup, setPinLookup] = useState<PincodeLookupResult | null>(null);
  const [pinLoading, setPinLoading] = useState(false);
  const [pinError, setPinError] = useState('');
  const [manualLocationMode, setManualLocationMode] = useState(false);
  const lookupAbortRef = useRef<AbortController | null>(null);
  const lastLookedUpPinRef = useRef<string>('');
  const [customerName, setCustomerName] = useState(
    userProfile?.displayName || userDisplayName || '',
  );
  const [customerPhone, setCustomerPhone] = useState(userProfile?.phone || '');
  const [slotDate, setSlotDate] = useState(UPCOMING_DATES[1]?.iso || UPCOMING_DATES[0].iso);
  const [slotTime, setSlotTime] = useState<SlotTime>('09:00 AM');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [notes, setNotes] = useState('');

  // Quick inline vehicle & Year / Make / Model selector state
  const [showQuickVehicle, setShowQuickVehicle] = useState(false);
  const [qvPlate, setQvPlate] = useState('');
  const [qvYear, setQvYear] = useState<string>('2024');
  const [qvMake, setQvMake] = useState<string>('Hyundai');
  const [qvModel, setQvModel] = useState<string>('Creta');
  const [qvCustomModel, setQvCustomModel] = useState('');
  const [qvType, setQvType] = useState<VehicleType>(initialVehicleType);
  const [qvFuel, setQvFuel] = useState<FuelType>('petrol');
  const [qvColor, setQvColor] = useState('');
  const [qvBusy, setQvBusy] = useState(false);
  const [qvError, setQvError] = useState('');

  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Sync preselected service / vehicle props when user clicks from Services or Garage
  useEffect(() => {
    const matched = servicesList.find((s) => s.id === initialServiceId) ?? servicesList[0];
    setServiceId(matched.id);
    if (!matched.modes.includes(mode)) {
      setMode(matched.modes[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialServiceId]);

  useEffect(() => {
    if (!servicesList.some((s) => s.id === serviceId)) {
      const fallback = servicesList[0];
      setServiceId(fallback.id);
      if (!fallback.modes.includes(mode)) {
        setMode(fallback.modes[0]);
      }
    } else {
      const current = servicesList.find((s) => s.id === serviceId);
      if (current && !current.modes.includes(mode)) {
        setMode(current.modes[0]);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [servicesList]);

  useEffect(() => {
    if (initialGarageId && garages.some((g) => g.id === initialGarageId)) {
      setSelectedGarageId(initialGarageId);
    } else if (!selectedGarageId && garages.length > 0) {
      setSelectedGarageId(garages.find((g) => g.isDefault)?.id || garages[0].id);
    }
  }, [initialGarageId, garages, selectedGarageId]);

  useEffect(() => {
    const g = garages.find((item) => item.id === selectedGarageId);
    if (!g) return;
    setCity(g.city);
    setArea(g.area);
    setAddress(g.parkingBay ? `${g.address} (${g.parkingBay})` : g.address);
    setPincode(g.pincode);
    if (g.waterAccess === 'waterless_only' && activeService.id === 'snow_foam') {
      setNotes((prev) => prev || 'Society allows waterless wash only inside bay.');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedGarageId]);

  useEffect(() => {
    if (initialVehicleId && vehicles.some((v) => v.id === initialVehicleId)) {
      setSelectedVehicleId(initialVehicleId);
    } else if (!selectedVehicleId && vehicles.length > 0) {
      setSelectedVehicleId(vehicles[0].id);
    }
  }, [initialVehicleId, vehicles, selectedVehicleId]);

  useEffect(() => {
    if (userProfile) {
      if (!customerName) setCustomerName(userProfile.displayName);
      if (!customerPhone && userProfile.phone) setCustomerPhone(userProfile.phone);
      if (!selectedGarageId) {
        if (!address && userProfile.defaultAddress) setAddress(userProfile.defaultAddress);
        if (userProfile.defaultCity) setCity(userProfile.defaultCity);
        if (userProfile.defaultArea) setArea(userProfile.defaultArea);
        if (userProfile.defaultPincode) setPincode(userProfile.defaultPincode);
      }
    } else if (userDisplayName && !customerName) {
      setCustomerName(userDisplayName);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userProfile, userDisplayName]);

  const activeService = servicesList.find((s) => s.id === serviceId) ?? servicesList[0];
  const selectedVehicle = vehicles.find((v) => v.id === selectedVehicleId) ?? null;
  const effectiveTier: VehicleType = selectedVehicle?.vehicleType ?? previewTier;
  const totals = calculateBookingTotals(
    activeService.id,
    effectiveTier,
    mode,
    selectedAddOns,
    servicesList,
    gstRatePercent,
  );
  const addOnDuration = selectedAddOns.reduce((sum, id) => {
    const found = ADD_ONS.find((a) => a.id === id);
    return sum + (found ? found.durationMinutes : 0);
  }, 0);

  const runPincodeLookup = useCallback(async (rawPin: string, preserveArea = false) => {
    const cleanPin = rawPin.replace(/\D/g, '').slice(0, 6);
    if (!isValidIndianPincode(cleanPin)) {
      lookupAbortRef.current?.abort();
      setPinLookup(null);
      setPinError(cleanPin.length === 6 ? 'Enter a valid 6-digit Indian PIN code.' : '');
      setPinLoading(false);
      return;
    }

    lookupAbortRef.current?.abort();
    const controller = new AbortController();
    lookupAbortRef.current = controller;
    setPinLoading(true);
    setPinError('');

    const { result, error } = await lookupIndianPincode(cleanPin, controller.signal);
    if (controller.signal.aborted) return;

    setPinLoading(false);
    lastLookedUpPinRef.current = cleanPin;

    if (error || !result) {
      setPinLookup(null);
      setPinError(error || 'Unable to retrieve locations for this PIN code.');
      setManualLocationMode(true);
      return;
    }

    setManualLocationMode(false);
    setPinLookup(result);
    const nextState = result.states[0] || '';
    const stateCities = getCitiesForState(result, nextState);
    const nextCity = stateCities[0] || result.cities[0] || '';
    const areaOptions = getAreasForLocation(result, nextState, nextCity);

    setLocationState(nextState);
    setCity(nextCity);
    if (!preserveArea || !areaOptions.length) {
      setArea(areaOptions[0] || result.areas[0] || '');
    } else {
      setArea((prev) =>
        areaOptions.some((a) => a.toLowerCase() === prev.trim().toLowerCase())
          ? prev
          : areaOptions[0],
      );
    }
  }, []);

  useEffect(() => {
    const cleanPin = pincode.trim();
    if (cleanPin.length === 6 && isValidIndianPincode(cleanPin)) {
      if (lastLookedUpPinRef.current !== cleanPin) {
        void runPincodeLookup(cleanPin, Boolean(area));
      }
    } else if (cleanPin.length < 6) {
      lastLookedUpPinRef.current = '';
      setPinLookup(null);
      setPinError('');
    }
    return () => {
      lookupAbortRef.current?.abort();
    };
  }, [pincode, area, runPincodeLookup]);

  const stateOptions = useMemo(() => pinLookup?.states ?? [], [pinLookup]);
  const cityOptions = useMemo(
    () => (pinLookup ? getCitiesForState(pinLookup, locationState) : []),
    [pinLookup, locationState],
  );
  const areaOptions = useMemo(
    () => (pinLookup ? getAreasForLocation(pinLookup, locationState, city) : []),
    [pinLookup, locationState, city],
  );

  function handleStateChange(nextState: string) {
    setLocationState(nextState);
    if (pinLookup) {
      const nextCities = getCitiesForState(pinLookup, nextState);
      const pickedCity = nextCities[0] || '';
      setCity(pickedCity);
      const nextAreas = getAreasForLocation(pinLookup, nextState, pickedCity);
      if (nextAreas.length > 0) setArea(nextAreas[0]);
    }
  }

  function handleCitySelect(nextCity: string) {
    if (nextCity === '__manual__') {
      setManualLocationMode(true);
      return;
    }
    setCity(nextCity);
    if (pinLookup) {
      const nextAreas = getAreasForLocation(pinLookup, locationState, nextCity);
      if (nextAreas.length > 0) setArea(nextAreas[0]);
    }
  }

  function handleServiceChange(nextId: ServiceId) {
    setServiceId(nextId);
    const svc = servicesList.find((s) => s.id === nextId) ?? servicesList[0];
    if (!svc.modes.includes(mode)) {
      setMode(svc.modes[0]);
    }
  }

  function toggleAddOn(id: string) {
    setSelectedAddOns((prev) =>
      prev.includes(id)
        ? prev.filter((item) => item !== id)
        : prev.length < VALIDATION_LIMITS.MAX_ADDONS
          ? [...prev, id]
          : prev,
    );
  }

  const modelsForSelectedMake = INDIAN_CAR_CATALOG[qvMake] ?? [];
  const effectiveModelName =
    qvModel === '__other__' ? qvCustomModel.trim() : qvModel.trim();

  function handleQvMakeChange(nextMake: string) {
    setQvMake(nextMake);
    const list = INDIAN_CAR_CATALOG[nextMake] ?? [];
    if (list.length > 0) {
      setQvModel(list[0].name);
      setQvType(list[0].tier);
      setPreviewTier(list[0].tier);
      setQvCustomModel('');
    } else {
      setQvModel('__other__');
    }
  }

  function handleQvModelChange(nextModel: string) {
    setQvModel(nextModel);
    if (nextModel === '__other__') return;
    const match = (INDIAN_CAR_CATALOG[qvMake] ?? []).find((m) => m.name === nextModel);
    if (match) {
      setQvType(match.tier);
      setPreviewTier(match.tier);
    }
  }

  async function handleSaveQuickVehicle() {
    const plate = normalizePlate(qvPlate);
    const make = clampText(qvMake, VALIDATION_LIMITS.MAKE_MAX);
    const baseModel = effectiveModelName;
    const modelWithYear = baseModel
      ? clampText(`${qvYear} ${baseModel}`, VALIDATION_LIMITS.MODEL_MAX)
      : '';
    const color = clampText(qvColor, VALIDATION_LIMITS.COLOR_MAX);

    if (!isValidIndianPlate(plate)) {
      setQvError('Enter a valid RTO plate (e.g., MH 02 AB 1234).');
      return;
    }
    if (!make || !modelWithYear || !color) {
      setQvError('Select year, make, model, and enter exterior color.');
      return;
    }

    setQvError('');
    setQvBusy(true);
    try {
      const created = await onQuickAddVehicle({
        garageId: selectedGarageId,
        plateNumber: plate,
        make,
        model: modelWithYear,
        vehicleType: qvType,
        fuelType: qvFuel,
        color,
        nickname: '',
      });
      setSelectedVehicleId(created.id);
      setShowQuickVehicle(false);
      setQvPlate('');
      setQvCustomModel('');
      setQvColor('');
    } catch (err) {
      setQvError(err instanceof Error ? err.message : 'Could not save vehicle.');
    } finally {
      setQvBusy(false);
    }
  }

  async function handleSubmitBooking(e: FormEvent) {
    e.preventDefault();
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    if (!selectedVehicle) {
      setSubmitError('Select or add a vehicle from your garage first.');
      setShowQuickVehicle(true);
      return;
    }

    const cleanName = clampText(customerName, VALIDATION_LIMITS.NAME_MAX);
    const cleanPhone = normalizePhone(customerPhone);
    const cleanState = clampText(locationState, VALIDATION_LIMITS.STATE_MAX);
    const cleanCity = clampText(city, VALIDATION_LIMITS.CITY_MAX);
    const cleanArea = clampText(area, VALIDATION_LIMITS.AREA_MAX);
    const cleanAddress = clampText(address, VALIDATION_LIMITS.ADDRESS_MAX);
    const cleanPin = pincode.trim();
    const cleanNotes = clampText(notes, VALIDATION_LIMITS.NOTES_MAX);

    if (!cleanName) {
      setSubmitError('Enter your contact name.');
      return;
    }
    if (!isValidIndianPhone(cleanPhone)) {
      setSubmitError('Enter a valid 10-digit Indian mobile number (e.g., +91 9876543210).');
      return;
    }
    if (!isValidIndianPincode(cleanPin)) {
      setSubmitError('Enter a valid 6-digit Indian PIN code.');
      return;
    }
    if (cleanCity.length < VALIDATION_LIMITS.CITY_MIN) {
      setSubmitError('Select or enter your city.');
      return;
    }
    if (cleanArea.length < VALIDATION_LIMITS.AREA_MIN) {
      setSubmitError('Select or enter your neighbourhood/locality.');
      return;
    }
    if (cleanAddress.length < VALIDATION_LIMITS.ADDRESS_MIN) {
      setSubmitError('Enter your full flat/society/street address for the detailer.');
      return;
    }

    setSubmitError('');
    setSubmitting(true);
    try {
      const calc = calculateBookingTotals(
        activeService.id,
        selectedVehicle.vehicleType,
        mode,
        selectedAddOns,
      );
      const chosenGarage = garages.find((g) => g.id === selectedGarageId) ?? null;
      await onCreateBooking({
        customerName: cleanName,
        customerPhone: cleanPhone,
        customerGstin: userProfile?.gstin || '',
        garageId: chosenGarage?.id || '',
        garageName: chosenGarage?.name || '',
        vehicleId: selectedVehicle.id,
        vehicleLabel: clampText(`${selectedVehicle.make} ${selectedVehicle.model}`, 100),
        plateNumber: selectedVehicle.plateNumber,
        vehicleType: selectedVehicle.vehicleType,
        serviceId: activeService.id,
        serviceName: activeService.name,
        mode,
        addOns: selectedAddOns.slice(0, VALIDATION_LIMITS.MAX_ADDONS),
        state: cleanState,
        city: cleanCity,
        area: cleanArea,
        address: cleanAddress,
        pincode: cleanPin,
        slotDate,
        slotTime,
        paymentMethod,
        basePrice: calc.basePrice,
        addOnTotal: calc.addOnTotal,
        gstAmount: calc.gstAmount,
        totalAmount: calc.totalAmount,
        notes: cleanNotes,
      });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to confirm booking.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className={embedded ? '' : 'max-w-[1200px] mx-auto px-4 sm:px-6 py-12'}>
      {!embedded && (
        <div className="mb-8">
          <p className="text-xs font-semibold text-[#C80600] mb-1.5">Book a Wash</p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#0A0A0C] tracking-tight">
            Schedule your doorstep or studio slot
          </h2>
          <p className="text-sm text-zinc-600 mt-1.5">
            Instant INR pricing with 18% GST breakup. Pay online preference or cash/UPI after wash.
          </p>
        </div>
      )}

      <form onSubmit={handleSubmitBooking} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left column: Structured steps separated by hairlines */}
        <div className="lg:col-span-8 bg-white border border-zinc-200 rounded-xl divide-y divide-zinc-200">
          {/* Step 1: Vehicle */}
          <div className="p-6">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h3 className="font-display text-lg font-semibold text-[#0A0A0C]">
                1. Choose your vehicle
              </h3>
              {isSignedIn && (
                <button
                  type="button"
                  onClick={() => setShowQuickVehicle((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#C80600] hover:text-[#B80500] cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{showQuickVehicle ? 'Close form' : 'Add new car'}</span>
                </button>
              )}
            </div>

            {!isSignedIn ? (
              <div className="space-y-4">
                <p className="text-xs text-zinc-600">
                  Select your vehicle&apos;s year, make, and model to calculate exact INR pricing, then sign in with Google to confirm your slot.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="preview-year" className="block text-xs font-medium text-zinc-700 mb-1.5">
                      Year
                    </label>
                    <select
                      id="preview-year"
                      value={qvYear}
                      onChange={(e) => setQvYear(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-zinc-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                    >
                      {VEHICLE_YEARS.map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="preview-make" className="block text-xs font-medium text-zinc-700 mb-1.5">
                      Make
                    </label>
                    <select
                      id="preview-make"
                      value={qvMake}
                      onChange={(e) => handleQvMakeChange(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                    >
                      {POPULAR_INDIAN_MAKES.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="preview-model" className="block text-xs font-medium text-zinc-700 mb-1.5">
                      Model
                    </label>
                    <select
                      id="preview-model"
                      value={qvModel}
                      onChange={(e) => handleQvModelChange(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                    >
                      {modelsForSelectedMake.map((m) => (
                        <option key={m.name} value={m.name}>
                          {m.name}
                        </option>
                      ))}
                      <option value="__other__">Other model...</option>
                    </select>
                  </div>
                </div>

                {qvModel === '__other__' && (
                  <input
                    type="text"
                    placeholder="Enter model name"
                    maxLength={40}
                    value={qvCustomModel}
                    onChange={(e) => setQvCustomModel(e.target.value)}
                    className="w-full sm:w-72 px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                  />
                )}

                <div>
                  <p className="text-xs text-zinc-500 mb-2">
                    Detected body tier (adjust if needed):
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {VEHICLE_TIERS.map((tier) => (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => {
                          setPreviewTier(tier.id);
                          setQvType(tier.id);
                        }}
                        className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                          previewTier === tier.id
                            ? 'bg-[#DC0600] text-white border-[#DC0600]'
                            : 'bg-white text-zinc-700 border-zinc-300 hover:border-zinc-400'
                        }`}
                      >
                        {tier.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <>
                {garages.length > 0 && (
                  <div className="mb-4">
                    <p className="text-xs font-medium text-zinc-600 mb-2">
                      Select garage location (prefills address below)
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {garages.map((g) => {
                        const active = selectedGarageId === g.id;
                        return (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => setSelectedGarageId(g.id)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                              active
                                ? 'border-[#DC0600] bg-[#DC0600] text-white'
                                : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300'
                            }`}
                          >
                            {g.name} · {g.city}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {vehicles.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                    {vehicles.map((v) => {
                      const active = v.id === selectedVehicleId;
                      const tier = VEHICLE_TIERS.find((t) => t.id === v.vehicleType)?.label ?? v.vehicleType;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setSelectedVehicleId(v.id)}
                          className={`text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                            active
                              ? 'border-[#DC0600] bg-[#DC0600]/[0.04]'
                              : 'border-zinc-200 hover:border-zinc-300 bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="font-mono text-xs font-semibold text-[#0A0A0C] tracking-wide">
                              {v.plateNumber}
                            </span>
                            {active && <Check className="w-4 h-4 text-[#C80600] shrink-0" />}
                          </div>
                          <p className="text-sm font-semibold text-[#0A0A0C]">
                            {v.make} {v.model}
                          </p>
                          <p className="text-xs text-zinc-500 mt-0.5">
                            {tier} · {v.color}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}

                {(vehicles.length === 0 || showQuickVehicle) && (
                  <div className="pt-4 border-t border-zinc-100">
                    <p className="text-xs font-medium text-zinc-700 mb-3">
                      {vehicles.length === 0
                        ? 'Add your first vehicle to your garage to proceed:'
                        : 'Save another vehicle to your garage:'}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label htmlFor="qv-year" className="block text-xs font-medium text-zinc-700 mb-1">
                          Year
                        </label>
                        <select
                          id="qv-year"
                          value={qvYear}
                          onChange={(e) => setQvYear(e.target.value)}
                          className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-zinc-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                        >
                          {VEHICLE_YEARS.map((yr) => (
                            <option key={yr} value={yr}>
                              {yr}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="qv-make" className="block text-xs font-medium text-zinc-700 mb-1">
                          Make
                        </label>
                        <select
                          id="qv-make"
                          value={qvMake}
                          onChange={(e) => handleQvMakeChange(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                        >
                          {POPULAR_INDIAN_MAKES.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="qv-model" className="block text-xs font-medium text-zinc-700 mb-1">
                          Model
                        </label>
                        <select
                          id="qv-model"
                          value={qvModel}
                          onChange={(e) => handleQvModelChange(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                        >
                          {modelsForSelectedMake.map((m) => (
                            <option key={m.name} value={m.name}>
                              {m.name}
                            </option>
                          ))}
                          <option value="__other__">Other model...</option>
                        </select>
                      </div>

                      {qvModel === '__other__' && (
                        <div className="sm:col-span-3">
                          <label htmlFor="qv-custom-model" className="block text-xs font-medium text-zinc-700 mb-1">
                            Custom Model Name
                          </label>
                          <input
                            id="qv-custom-model"
                            type="text"
                            placeholder="Enter model name"
                            maxLength={40}
                            value={qvCustomModel}
                            onChange={(e) => setQvCustomModel(e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                          />
                        </div>
                      )}

                      <div>
                        <label htmlFor="qv-plate" className="block text-xs font-medium text-zinc-700 mb-1">
                          RTO Plate
                        </label>
                        <input
                          id="qv-plate"
                          type="text"
                          placeholder="MH 02 AB 1234"
                          maxLength={VALIDATION_LIMITS.PLATE_MAX}
                          value={qvPlate}
                          onChange={(e) => setQvPlate(e.target.value.toUpperCase())}
                          className="w-full px-3 py-2 text-sm font-mono uppercase border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                        />
                      </div>

                      <div>
                        <label htmlFor="qv-type" className="block text-xs font-medium text-zinc-700 mb-1">
                          Body Tier
                        </label>
                        <select
                          id="qv-type"
                          value={qvType}
                          onChange={(e) => setQvType(e.target.value as VehicleType)}
                          className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                        >
                          {VEHICLE_TIERS.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="qv-fuel" className="block text-xs font-medium text-zinc-700 mb-1">
                          Fuel Type
                        </label>
                        <select
                          id="qv-fuel"
                          value={qvFuel}
                          onChange={(e) => setQvFuel(e.target.value as FuelType)}
                          className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                        >
                          {FUEL_TYPES.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-3">
                        <label htmlFor="qv-color" className="block text-xs font-medium text-zinc-700 mb-1">
                          Exterior Color
                        </label>
                        <input
                          id="qv-color"
                          type="text"
                          placeholder="Pearl White / Abyss Black"
                          maxLength={VALIDATION_LIMITS.COLOR_MAX}
                          value={qvColor}
                          onChange={(e) => setQvColor(e.target.value)}
                          className="w-full sm:w-64 px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                        />
                      </div>
                    </div>
                    {qvError && <p className="text-xs text-red-700 mt-2">{qvError}</p>}
                    <button
                      type="button"
                      disabled={qvBusy}
                      onClick={handleSaveQuickVehicle}
                      className="mt-3 px-4 py-2 text-xs font-semibold text-white bg-[#0F0F12] hover:bg-zinc-800 rounded-lg cursor-pointer disabled:opacity-60"
                    >
                      {qvBusy ? 'Saving...' : 'Save & Select Vehicle'}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Step 2: Service & Mode */}
          <div className="p-6">
            <h3 className="font-display text-lg font-semibold text-[#0A0A0C] mb-4">
              2. Select service & wash mode
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
              {servicesList.map((svc) => {
                const active = svc.id === activeService.id;
                return (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={() => handleServiceChange(svc.id)}
                    className={`text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#DC0600] bg-[#DC0600]/[0.04]'
                        : 'border-zinc-200 hover:border-zinc-300 bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-[#0A0A0C] leading-snug">{svc.name}</p>
                      <span className="font-mono text-sm font-semibold text-[#0A0A0C] tabular-nums shrink-0">
                        {formatINR(svc.prices[effectiveTier])}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 mt-1 tabular-nums">
                      {svc.durationMinutes} min · {svc.modes.length === 2 ? 'Doorstep / Studio' : svc.modes[0] === 'doorstep' ? 'Doorstep' : 'Studio Bay'}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3 mb-5">
              <span className="text-xs font-medium text-zinc-600">Service Mode:</span>
              <div className="inline-flex p-1 bg-zinc-100 rounded-lg gap-1">
                {(['doorstep', 'studio'] as ServiceMode[]).map((m) => {
                  const allowed = activeService.modes.includes(m);
                  const active = mode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      disabled={!allowed}
                      onClick={() => setMode(m)}
                      className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        !allowed
                          ? 'text-zinc-400 cursor-not-allowed'
                          : active
                            ? 'bg-white text-[#0A0A0C] shadow-sm cursor-pointer'
                            : 'text-zinc-600 hover:text-[#0A0A0C] cursor-pointer'
                      }`}
                    >
                      {m === 'doorstep' ? 'Doorstep (Home / Society)' : 'Evolution Studio Bay'}
                    </button>
                  );
                })}
              </div>
              {activeService.modes.length === 1 && (
                <span className="text-xs text-zinc-500">
                  Only available at {activeService.modes[0] === 'studio' ? 'our studio bays' : 'doorstep'}.
                </span>
              )}
            </div>

            <div>
              <p className="text-xs font-medium text-zinc-600 mb-2.5">Optional add-ons</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {ADD_ONS.map((addon) => {
                  const checked = selectedAddOns.includes(addon.id);
                  return (
                    <button
                      key={addon.id}
                      type="button"
                      onClick={() => toggleAddOn(addon.id)}
                      className={`text-left px-3.5 py-2.5 rounded-lg border flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        checked
                          ? 'border-[#DC0600] bg-[#DC0600]/[0.04]'
                          : 'border-zinc-200 hover:border-zinc-300 bg-white'
                      }`}
                    >
                      <span className="text-xs font-medium text-[#0A0A0C]">{addon.name}</span>
                      <span className="font-mono text-xs font-semibold text-zinc-700 tabular-nums shrink-0">
                        +{formatINR(addon.price)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Step 3: Indian Location, Slot & Contact */}
          <div className="p-6">
            <h3 className="font-display text-lg font-semibold text-[#0A0A0C] mb-4">
              3. Location, date & slot
            </h3>

            <div className="space-y-4 mb-5">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
                <div className="sm:col-span-5">
                  <label htmlFor="book-pin" className="block text-xs font-medium text-zinc-700 mb-1.5">
                    PIN Code (auto-fills State &amp; City)
                  </label>
                  <div className="relative">
                    <input
                      id="book-pin"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      placeholder="Enter 6-digit PIN (e.g., 560038)"
                      value={pincode}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
                        setPincode(digits);
                        if (digits.length === 6) {
                          lastLookedUpPinRef.current = '';
                          void runPincodeLookup(digits, false);
                        }
                      }}
                      className="w-full pl-3 pr-10 py-2 text-sm font-mono tabular-nums bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                    />
                    {pinLoading && (
                      <Loader2 className="w-4 h-4 text-[#C80600] animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
                    )}
                  </div>
                </div>

                <div className="sm:col-span-7 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={pinLoading || !isValidIndianPincode(pincode)}
                    onClick={() => {
                      lastLookedUpPinRef.current = '';
                      void runPincodeLookup(pincode, false);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F0F12] hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${pinLoading ? 'animate-spin' : ''}`} />
                    <span>Find Location</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setManualLocationMode((m) => !m)}
                    className="px-3 py-2 text-xs font-medium text-zinc-600 hover:text-[#0A0A0C] border border-zinc-200 rounded-lg bg-white cursor-pointer whitespace-nowrap"
                  >
                    {manualLocationMode ? 'Use PIN Lists' : 'Type Manually'}
                  </button>
                </div>
              </div>

              {pinError && (
                <p role="alert" className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  {pinError}
                </p>
              )}

              {!pinError && pinLookup && !pinLoading && (
                <p className="text-xs font-medium text-[#15803D] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    PIN {pinLookup.pincode}: {pinLookup.states.length}{' '}
                    {pinLookup.states.length === 1 ? 'state' : 'states'}, {pinLookup.cities.length}{' '}
                    {pinLookup.cities.length === 1 ? 'city / district' : 'cities / districts'},{' '}
                    {pinLookup.areas.length}{' '}
                    {pinLookup.areas.length === 1 ? 'locality' : 'localities'} found
                    {pinLookup.source === 'studio_directory' ? ' (directory match)' : ''}.
                  </span>
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="book-state" className="block text-xs font-medium text-zinc-700 mb-1.5">
                    State
                  </label>
                  {!manualLocationMode && stateOptions.length > 0 ? (
                    <select
                      id="book-state"
                      required
                      value={locationState}
                      onChange={(e) => handleStateChange(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                    >
                      {stateOptions.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id="book-state"
                      type="text"
                      required
                      maxLength={VALIDATION_LIMITS.STATE_MAX}
                      placeholder="e.g., Karnataka"
                      value={locationState}
                      onChange={(e) => setLocationState(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                    />
                  )}
                </div>

                <div>
                  <label htmlFor="book-city" className="block text-xs font-medium text-zinc-700 mb-1.5">
                    City / District
                  </label>
                  {!manualLocationMode && cityOptions.length > 0 ? (
                    <select
                      id="book-city"
                      required
                      value={city}
                      onChange={(e) => handleCitySelect(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                    >
                      {cityOptions.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                      <option value="__manual__">Other city (type manually)</option>
                    </select>
                  ) : (
                    <>
                      <input
                        id="book-city"
                        type="text"
                        list="fallback-cities"
                        required
                        maxLength={VALIDATION_LIMITS.CITY_MAX}
                        placeholder="e.g., Bengaluru"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                      />
                      <datalist id="fallback-cities">
                        {CITY_LIST.map((c) => (
                          <option key={c} value={c} />
                        ))}
                      </datalist>
                    </>
                  )}
                </div>

                <div>
                  <label htmlFor="book-area" className="block text-xs font-medium text-zinc-700 mb-1.5">
                    Locality / Area
                  </label>
                  {!manualLocationMode && areaOptions.length > 0 ? (
                    <select
                      id="book-area"
                      required
                      value={areaOptions.includes(area) ? area : areaOptions[0]}
                      onChange={(e) => setArea(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                    >
                      {areaOptions.map((a) => (
                        <option key={a} value={a}>
                          {a}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id="book-area"
                      type="text"
                      required
                      maxLength={VALIDATION_LIMITS.AREA_MAX}
                      placeholder="e.g., Indiranagar"
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                    />
                  )}
                </div>
              </div>
            </div>

            <div className="mb-5">
              <label htmlFor="book-address" className="block text-xs font-medium text-zinc-700 mb-1.5">
                Flat / Villa, Society Name & Parking Slot
              </label>
              <input
                id="book-address"
                type="text"
                required
                maxLength={VALIDATION_LIMITS.ADDRESS_MAX}
                placeholder="e.g., B-402, Prestige Lakeside, 12th Main, Basement Pillar 18"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
              <div>
                <label htmlFor="book-name" className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Contact Name
                </label>
                <input
                  id="book-name"
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.NAME_MAX}
                  placeholder="Ananya Rao"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                />
              </div>
              <div>
                <label htmlFor="book-phone" className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Indian Mobile Number
                </label>
                <input
                  id="book-phone"
                  type="tel"
                  required
                  maxLength={VALIDATION_LIMITS.PHONE_MAX}
                  placeholder="+91 9876543210"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                />
              </div>
            </div>

            <div className="mb-5">
              <p className="text-xs font-medium text-zinc-700 mb-2">Pick Date</p>
              <div className="flex flex-wrap gap-2">
                {UPCOMING_DATES.map((d) => {
                  const active = slotDate === d.iso;
                  return (
                    <button
                      key={d.iso}
                      type="button"
                      onClick={() => setSlotDate(d.iso)}
                      className={`px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#DC0600] text-white border-[#DC0600]'
                          : 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300'
                      }`}
                    >
                      <span className="font-semibold">{d.day}</span>
                      <span className={`ml-1.5 tabular-nums ${active ? 'text-white/85' : 'text-zinc-500'}`}>
                        {d.dateLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mb-5">
              <p className="text-xs font-medium text-zinc-700 mb-2">Pick Arrival Slot (IST)</p>
              <div className="flex flex-wrap gap-2">
                {SLOT_TIMES.map((time) => {
                  const active = slotTime === time;
                  return (
                    <button
                      key={time}
                      type="button"
                      onClick={() => setSlotTime(time)}
                      className={`px-3.5 py-2 rounded-lg border text-xs font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#0F0F12] text-white border-[#0A0A0C]'
                          : 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300'
                      }`}
                    >
                      {time}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-medium text-zinc-700 mb-2">Payment Preference</p>
                <div className="flex flex-col gap-2">
                  {(
                    [
                      { id: 'upi', label: 'UPI (GPay, PhonePe, Paytm)' },
                      { id: 'pay_after_wash', label: 'Pay After Wash (Doorstep UPI / Cash)' },
                      { id: 'card', label: 'Credit / Debit Card at Service' },
                    ] as { id: PaymentMethod; label: string }[]
                  ).map((pm) => (
                    <label
                      key={pm.id}
                      className={`flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
                        paymentMethod === pm.id
                          ? 'border-[#DC0600] bg-[#DC0600]/[0.04] text-[#0A0A0C]'
                          : 'border-zinc-200 text-zinc-700 hover:border-zinc-300'
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={paymentMethod === pm.id}
                        onChange={() => setPaymentMethod(pm.id)}
                        className="accent-[#DC0600]"
                      />
                      <span>{pm.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="book-notes" className="block text-xs font-medium text-zinc-700 mb-2">
                  Society Gate / Water Tap Notes (optional)
                </label>
                <textarea
                  id="book-notes"
                  rows={4}
                  maxLength={VALIDATION_LIMITS.NOTES_MAX}
                  placeholder="e.g., MyGate approval enabled, covered basement parking, bring extension cable"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600] resize-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right column: Sticky Booking & GST Invoice Summary */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 bg-white border border-zinc-200 rounded-xl p-6">
          <h3 className="font-display text-lg font-semibold text-[#0A0A0C] pb-4 border-b border-zinc-100">
            Booking Summary
          </h3>

          <dl className="space-y-3 py-4 border-b border-zinc-100 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500">Vehicle</dt>
              <dd className="text-right font-medium text-[#0A0A0C]">
                {selectedVehicle
                  ? `${selectedVehicle.make} ${selectedVehicle.model}`
                  : effectiveModelName
                    ? `${qvYear} ${qvMake} ${effectiveModelName}`
                    : `${qvYear} ${qvMake}`}
              </dd>
            </div>
            {selectedVehicle && (
              <div className="flex justify-between gap-4">
                <dt className="text-zinc-500">RTO Plate</dt>
                <dd className="font-mono text-xs font-semibold text-[#0A0A0C]">
                  {selectedVehicle.plateNumber}
                </dd>
              </div>
            )}
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500">Service</dt>
              <dd className="text-right font-medium text-[#0A0A0C] max-w-[190px]">
                {activeService.name}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500">Mode</dt>
              <dd className="capitalize font-medium text-[#0A0A0C]">{mode}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500">Est. Time</dt>
              <dd className="font-mono text-xs text-[#0A0A0C] tabular-nums">
                {activeService.durationMinutes + addOnDuration} mins
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500">Location</dt>
              <dd className="text-right font-medium text-[#0A0A0C] max-w-[200px]">
                {[area, city, locationState].filter(Boolean).join(', ')}
                {pincode ? ` · ${pincode}` : ''}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500">Slot</dt>
              <dd className="font-mono text-xs text-[#0A0A0C] tabular-nums text-right">
                {slotDate} · {slotTime}
              </dd>
            </div>
          </dl>

          <dl className="space-y-2.5 py-4 border-b border-zinc-100 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-600">Service charge</dt>
              <dd className="font-mono tabular-nums text-[#0A0A0C]">{formatINR(totals.basePrice)}</dd>
            </div>
            {totals.addOnTotal > 0 && (
              <div className="flex justify-between gap-4">
                <dt className="text-zinc-600">Add-ons ({selectedAddOns.length})</dt>
                <dd className="font-mono tabular-nums text-[#0A0A0C]">{formatINR(totals.addOnTotal)}</dd>
              </div>
            )}
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-600">GST ({gstRatePercent}%)</dt>
              <dd className="font-mono tabular-nums text-[#0A0A0C]">{formatINR(totals.gstAmount)}</dd>
            </div>
          </dl>

          <div className="flex items-baseline justify-between gap-4 py-4">
            <span className="text-sm font-semibold text-[#0A0A0C]">Total Payable</span>
            <span className="font-display text-2xl font-bold text-[#0A0A0C] tabular-nums">
              {formatINR(totals.totalAmount)}
            </span>
          </div>

          {submitError && (
            <p className="mb-4 text-xs font-medium text-red-700" role="alert">
              {submitError}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            {submitting
              ? 'Confirming Booking...'
              : isSignedIn
                ? `Confirm Booking · ${formatINR(totals.totalAmount)}`
                : 'Sign In with Google to Book'}
          </button>

          <p className="text-xs text-zinc-500 mt-3 leading-relaxed">
            No online card charge is taken now. Your chosen payment method is recorded for the doorstep detailer or studio desk.
          </p>
        </aside>
      </form>
    </section>
  );
}
