import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Camera,
  CheckCircle2,
  Link2,
  Loader2,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { CITY_LIST, INDIAN_CITIES } from '../lib/catalog';
import {
  getAreasForLocation,
  getCitiesForState,
  lookupIndianPincode,
  type PincodeLookupResult,
} from '../lib/pincode';
import type { CustomerType, IndianCity, UserProfile } from '../lib/types';
import {
  VALIDATION_LIMITS,
  clampText,
  isValidAvatarDataUrl,
  isValidIndianPhone,
  isValidIndianPincode,
  isValidOptionalGstin,
  isValidOptionalPhotoUrl,
  normalizeGstin,
  normalizePhone,
} from '../lib/validation';

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

const DEFAULT_STATE_FOR_CITY: Record<string, string> = {
  Bengaluru: 'Karnataka',
  Mumbai: 'Maharashtra',
  'Delhi NCR': 'Delhi',
  Pune: 'Maharashtra',
  Hyderabad: 'Telangana',
  Chennai: 'Tamil Nadu',
};

export interface CustomerProfileSavePayload {
  displayName: string;
  phone: string;
  altPhone: string;
  customerType: CustomerType;
  gstin: string;
  defaultState: string;
  defaultCity: string;
  defaultArea: string;
  defaultAddress: string;
  defaultPincode: string;
  photoUrl: string;
  avatarDataUrl?: string | null; // string to save, null to remove, undefined to leave unchanged
}

interface CustomerProfileViewProps {
  userEmail: string;
  googlePhotoUrl: string;
  userProfile: UserProfile | null;
  avatarDataUrl: string | null;
  vehicleCount: number;
  bookingCount: number;
  unreadAlertsCount: number;
  activePlanName: string;
  onSaveProfile: (payload: CustomerProfileSavePayload) => Promise<void>;
  onOpenBookings: () => void;
  onOpenAlerts: () => void;
  onOpenPlans: () => void;
}

/**
 * Compresses a user-selected image file into a compact 160×160 square thumbnail
 * strictly under VALIDATION_LIMITS.AVATAR_DATA_URL_MAX characters for Firestore storage.
 */
async function compressAvatarFile(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image file.'));
      el.src = objectUrl;
    });

    const size = 160;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Image processing is not supported in this browser.');
    }

    // Center-crop square
    const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
    const sx = Math.max(0, ((img.naturalWidth || img.width) - side) / 2);
    const sy = Math.max(0, ((img.naturalHeight || img.height) - side) / 2);
    ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);

    const qualities = [0.78, 0.65, 0.5, 0.38];
    for (const q of qualities) {
      const webp = canvas.toDataURL('image/webp', q);
      if (isValidAvatarDataUrl(webp)) return webp;
      const jpeg = canvas.toDataURL('image/jpeg', q);
      if (isValidAvatarDataUrl(jpeg)) return jpeg;
    }

    // Final smaller fallback (128x128 JPEG)
    canvas.width = 128;
    canvas.height = 128;
    ctx.drawImage(img, sx, sy, side, side, 0, 0, 128, 128);
    const compact = canvas.toDataURL('image/jpeg', 0.6);
    if (isValidAvatarDataUrl(compact)) return compact;

    throw new Error('Image is still too large after compression. Please pick a smaller photo.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function CustomerProfileView({
  userEmail,
  googlePhotoUrl,
  userProfile,
  avatarDataUrl,
  vehicleCount,
  bookingCount,
  unreadAlertsCount,
  activePlanName,
  onSaveProfile,
  onOpenBookings,
  onOpenAlerts,
  onOpenPlans,
}: CustomerProfileViewProps) {
  const initialCity = userProfile?.defaultCity || 'Bengaluru';
  const [displayName, setDisplayName] = useState(userProfile?.displayName || '');
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [defaultPincode, setDefaultPincode] = useState(
    userProfile?.defaultPincode || INDIAN_CITIES.Bengaluru.samplePincode,
  );
  const [defaultState, setDefaultState] = useState(
    userProfile?.defaultState || DEFAULT_STATE_FOR_CITY[initialCity] || '',
  );
  const [defaultCity, setDefaultCity] = useState(initialCity);
  const [defaultArea, setDefaultArea] = useState(
    userProfile?.defaultArea || INDIAN_CITIES.Bengaluru.areas[0],
  );
  const [defaultAddress, setDefaultAddress] = useState(userProfile?.defaultAddress || '');

  // Optional billing details preserved from existing UserProfile
  const [showOptionalBilling, setShowOptionalBilling] = useState(false);
  const [altPhone, setAltPhone] = useState(userProfile?.altPhone || '');
  const [customerType, setCustomerType] = useState<CustomerType>(
    userProfile?.customerType || 'residential',
  );
  const [gstin, setGstin] = useState(userProfile?.gstin || '');

  // Profile photo state
  const [photoUrl, setPhotoUrl] = useState(userProfile?.photoUrl || '');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [pendingAvatarDataUrl, setPendingAvatarDataUrl] = useState<string | null | undefined>(
    undefined,
  );
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [imgLoadFailed, setImgLoadFailed] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // PIN code lookup state
  const [pinLookup, setPinLookup] = useState<PincodeLookupResult | null>(null);
  const [pinLoading, setPinLoading] = useState(false);
  const [pinNotice, setPinNotice] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const lastLookedUpPinRef = useRef('');

  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  useEffect(() => {
    if (!userProfile) return;
    const cityVal = userProfile.defaultCity || 'Bengaluru';
    setDisplayName(userProfile.displayName || '');
    setPhone(userProfile.phone || '');
    setDefaultPincode(userProfile.defaultPincode || '');
    setDefaultState(userProfile.defaultState || DEFAULT_STATE_FOR_CITY[cityVal] || '');
    setDefaultCity(cityVal);
    setDefaultArea(userProfile.defaultArea || '');
    setDefaultAddress(userProfile.defaultAddress || '');
    setAltPhone(userProfile.altPhone || '');
    setCustomerType(userProfile.customerType || 'residential');
    setGstin(userProfile.gstin || '');
    setPhotoUrl(userProfile.photoUrl || '');
    setPendingAvatarDataUrl(undefined);
    setImgLoadFailed(false);
  }, [userProfile]);

  const effectiveAvatarSrc = useMemo(() => {
    if (pendingAvatarDataUrl === null) {
      return photoUrl.trim() || '';
    }
    if (typeof pendingAvatarDataUrl === 'string' && pendingAvatarDataUrl) {
      return pendingAvatarDataUrl;
    }
    if (avatarDataUrl) return avatarDataUrl;
    if (photoUrl.trim()) return photoUrl.trim();
    return googlePhotoUrl || '';
  }, [pendingAvatarDataUrl, avatarDataUrl, photoUrl, googlePhotoUrl]);

  useEffect(() => {
    setImgLoadFailed(false);
  }, [effectiveAvatarSrc]);

  const runPincodeLookup = useCallback(async (pin: string, applyDefaults: boolean) => {
    if (!isValidIndianPincode(pin)) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setPinLoading(true);
    setPinNotice('');
    try {
      const { result, error: lookupError } = await lookupIndianPincode(pin, controller.signal);
      if (controller.signal.aborted) return;
      if (result) {
        setPinLookup(result);
        lastLookedUpPinRef.current = pin;
        if (applyDefaults) {
          const nextState = result.states[0] || '';
          const cities = getCitiesForState(result, nextState);
          const nextCity = cities[0] || result.cities[0] || '';
          const areas = getAreasForLocation(result, nextState, nextCity);
          if (nextState) setDefaultState(nextState);
          if (nextCity) setDefaultCity(nextCity);
          if (areas[0]) setDefaultArea(areas[0]);
        }
      } else if (lookupError) {
        setPinLookup(null);
        setPinNotice(lookupError);
      }
    } finally {
      if (!controller.signal.aborted) setPinLoading(false);
    }
  }, []);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const handlePincodeChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 6);
    setDefaultPincode(digits);
    setPinNotice('');
    if (digits.length < 6) {
      setPinLookup(null);
      lastLookedUpPinRef.current = '';
      return;
    }
    if (digits !== lastLookedUpPinRef.current && isValidIndianPincode(digits)) {
      void runPincodeLookup(digits, true);
    }
  };

  const stateOptions = useMemo(() => {
    const list = pinLookup?.states?.length ? pinLookup.states : INDIAN_STATES;
    if (defaultState && !list.includes(defaultState)) {
      return [defaultState, ...list];
    }
    return list;
  }, [pinLookup, defaultState]);

  const cityOptions = useMemo(() => {
    const lookupCities = pinLookup ? getCitiesForState(pinLookup, defaultState) : [];
    const base = lookupCities.length > 0 ? lookupCities : CITY_LIST;
    if (defaultCity && !base.includes(defaultCity)) {
      return [defaultCity, ...base];
    }
    return base;
  }, [pinLookup, defaultState, defaultCity]);

  const areaSuggestions = useMemo(() => {
    if (pinLookup) {
      return getAreasForLocation(pinLookup, defaultState, defaultCity);
    }
    return INDIAN_CITIES[defaultCity as IndianCity]?.areas ?? [];
  }, [pinLookup, defaultState, defaultCity]);

  const handleFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError('Please choose a JPG, PNG, or WebP image file.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setPhotoError('Choose an image smaller than 8 MB.');
      return;
    }
    setPhotoError('');
    setPhotoBusy(true);
    try {
      const compressed = await compressAvatarFile(file);
      setPendingAvatarDataUrl(compressed);
      setPhotoUrl('');
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Unable to process this photo.');
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleRemovePhoto = () => {
    setPhotoError('');
    setPendingAvatarDataUrl(null);
    setPhotoUrl('');
    setShowUrlInput(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = clampText(displayName, VALIDATION_LIMITS.NAME_MAX);
    const cleanPhone = normalizePhone(phone);
    const cleanAlt = altPhone.trim() ? normalizePhone(altPhone) : '';
    const cleanGstin = normalizeGstin(gstin);
    const cleanPin = defaultPincode.trim();
    const cleanState = clampText(defaultState, VALIDATION_LIMITS.STATE_MAX);
    const cleanCity = clampText(defaultCity, VALIDATION_LIMITS.CITY_MAX);
    const cleanArea = clampText(defaultArea, VALIDATION_LIMITS.AREA_MAX);
    const cleanAddress = clampText(defaultAddress, VALIDATION_LIMITS.ADDRESS_MAX);
    const cleanPhotoUrl = photoUrl.trim();

    if (!cleanName) {
      setError('Enter your full name.');
      return;
    }
    if (!isValidIndianPhone(cleanPhone)) {
      setError('Enter a valid 10-digit Indian mobile number (e.g., +91 9876543210).');
      return;
    }
    if (cleanAlt && !isValidIndianPhone(cleanAlt)) {
      setError('Alternate contact must be a valid 10-digit mobile number or left blank.');
      return;
    }
    if (!isValidOptionalGstin(cleanGstin)) {
      setError('Enter a valid 15-character GSTIN (e.g., 29ABCDE1234F1Z5) or leave blank.');
      return;
    }
    if (!isValidIndianPincode(cleanPin)) {
      setError('Enter a valid 6-digit Indian PIN code.');
      return;
    }
    if (cleanState.length < VALIDATION_LIMITS.STATE_MIN) {
      setError('Select or enter your State.');
      return;
    }
    if (cleanCity.length < VALIDATION_LIMITS.CITY_MIN) {
      setError('Select or enter your City.');
      return;
    }
    if (cleanAddress.length < VALIDATION_LIMITS.ADDRESS_MIN) {
      setError('Enter your full street / apartment address.');
      return;
    }
    if (cleanPhotoUrl && !isValidOptionalPhotoUrl(cleanPhotoUrl)) {
      setError('Profile photo URL must start with https:// and be under 500 characters.');
      return;
    }

    setError('');
    setSaving(true);
    setSavedAt(null);
    try {
      await onSaveProfile({
        displayName: cleanName,
        phone: cleanPhone,
        altPhone: cleanAlt,
        customerType,
        gstin: cleanGstin,
        defaultState: cleanState,
        defaultCity: cleanCity,
        defaultArea: cleanArea,
        defaultAddress: cleanAddress,
        defaultPincode: cleanPin,
        photoUrl: pendingAvatarDataUrl ? '' : cleanPhotoUrl,
        avatarDataUrl: cleanPhotoUrl ? null : pendingAvatarDataUrl,
      });
      setPendingAvatarDataUrl(undefined);
      setSavedAt(Date.now());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save your profile right now.');
    } finally {
      setSaving(false);
    }
  };

  const initials = (displayName || userProfile?.displayName || userEmail || 'C')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <section className="max-w-[1100px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="mb-7">
        <p className="text-xs font-semibold text-[#C80600] mb-1">Customer Profile</p>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A0A0C] tracking-tight">
          Manage your personal details
        </h2>
        <p className="text-sm text-zinc-600 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>Your profile is private and linked securely to your Evolution Auto Spa account.</span>
          {userProfile?.isRegistered && (
            <span className="inline-flex items-center gap-1 text-[#15803D] font-medium text-xs">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Profile complete
            </span>
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-8 bg-white border border-zinc-200 rounded-xl p-6 space-y-6"
        >
          {/* Profile Photo (Optional) */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-zinc-100">
            <div className="relative w-20 h-20 rounded-full shrink-0 overflow-hidden bg-zinc-100 border-2 border-zinc-200 flex items-center justify-center">
              {effectiveAvatarSrc && !imgLoadFailed ? (
                <img
                  src={effectiveAvatarSrc}
                  alt={displayName || 'Customer profile photo'}
                  className="w-full h-full object-cover"
                  onError={() => setImgLoadFailed(true)}
                />
              ) : (
                <span className="font-display text-xl font-bold text-zinc-500">
                  {initials || <UserIcon className="w-7 h-7" />}
                </span>
              )}
              {photoBusy && (
                <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                  <Loader2 className="w-5 h-5 text-white animate-spin" />
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-[#0A0A0C]">
                Profile Photo <span className="text-xs font-normal text-zinc-500">(optional)</span>
              </p>
              <p className="text-xs text-zinc-500 mt-0.5 mb-3">
                Upload a JPG, PNG, or WebP photo or add a secure HTTPS image link.
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleFileSelected(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={photoBusy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0A0A0C] hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{effectiveAvatarSrc ? 'Change Photo' : 'Upload Photo'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowUrlInput((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Use Image URL</span>
                </button>

                {(effectiveAvatarSrc || pendingAvatarDataUrl) && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                )}
              </div>

              {showUrlInput && (
                <div className="mt-3">
                  <label htmlFor="prof-photo-url" className="sr-only">
                    Profile photo HTTPS URL
                  </label>
                  <input
                    id="prof-photo-url"
                    type="url"
                    maxLength={VALIDATION_LIMITS.PHOTO_URL_MAX}
                    placeholder="https://example.com/your-photo.jpg"
                    value={photoUrl}
                    onChange={(e) => {
                      setPhotoUrl(e.target.value);
                      setPendingAvatarDataUrl(null);
                      setPhotoError('');
                    }}
                    className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                  />
                </div>
              )}

              {photoError && (
                <p className="mt-2 text-xs font-medium text-red-700" role="alert">
                  {photoError}
                </p>
              )}
              {pendingAvatarDataUrl && !photoError && (
                <p className="mt-2 text-xs font-medium text-[#15803D]">
                  Photo ready — click Save Profile to apply changes.
                </p>
              )}
            </div>
          </div>

          {/* Core Personal Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-name" className="block text-xs font-medium text-zinc-700 mb-1.5">
                Customer Name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                maxLength={VALIDATION_LIMITS.NAME_MAX}
                placeholder="Your full name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
              />
            </div>

            <div>
              <label htmlFor="prof-phone" className="block text-xs font-medium text-zinc-700 mb-1.5">
                Mobile Number
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="prof-phone"
                  type="tel"
                  required
                  placeholder="+91 9876543210"
                  maxLength={VALIDATION_LIMITS.PHONE_MAX}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm font-mono border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="prof-email" className="block text-xs font-medium text-zinc-700 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="prof-email"
                  type="email"
                  readOnly
                  value={userEmail}
                  className="w-full pl-9 pr-3 py-2 text-sm bg-zinc-50 text-zinc-600 border border-zinc-200 rounded-lg cursor-not-allowed"
                />
              </div>
              <p className="text-[11px] text-zinc-500 mt-1">
                Linked to your verified sign-in account and used for booking confirmations and receipts.
              </p>
            </div>
          </div>

          {/* Address & PIN Code Location */}
          <div className="pt-5 border-t border-zinc-100 space-y-4">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#C80600]" />
              <h3 className="font-display text-base font-semibold text-[#0A0A0C]">
                Primary Address
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="prof-pin" className="block text-xs font-medium text-zinc-700 mb-1.5">
                  PIN Code
                </label>
                <div className="relative">
                  <input
                    id="prof-pin"
                    type="text"
                    inputMode="numeric"
                    required
                    maxLength={6}
                    placeholder="560038"
                    value={defaultPincode}
                    onChange={(e) => handlePincodeChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                  />
                  {pinLoading && (
                    <Loader2 className="w-4 h-4 text-[#C80600] animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
                  )}
                </div>
                {pinNotice && <p className="text-[11px] text-amber-700 mt-1">{pinNotice}</p>}
              </div>

              <div>
                <label htmlFor="prof-state" className="block text-xs font-medium text-zinc-700 mb-1.5">
                  State
                </label>
                <select
                  id="prof-state"
                  required
                  value={defaultState}
                  onChange={(e) => {
                    const nextState = e.target.value;
                    setDefaultState(nextState);
                    if (pinLookup) {
                      const nextCities = getCitiesForState(pinLookup, nextState);
                      if (nextCities[0]) {
                        setDefaultCity(nextCities[0]);
                        const nextAreas = getAreasForLocation(pinLookup, nextState, nextCities[0]);
                        if (nextAreas[0]) setDefaultArea(nextAreas[0]);
                      }
                    }
                  }}
                  className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                >
                  <option value="">Select state</option>
                  {stateOptions.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="prof-city" className="block text-xs font-medium text-zinc-700 mb-1.5">
                  City
                </label>
                <select
                  id="prof-city"
                  required
                  value={defaultCity}
                  onChange={(e) => {
                    const nextCity = e.target.value;
                    setDefaultCity(nextCity);
                    if (pinLookup) {
                      const nextAreas = getAreasForLocation(pinLookup, defaultState, nextCity);
                      if (nextAreas[0]) setDefaultArea(nextAreas[0]);
                    }
                  }}
                  className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                >
                  <option value="">Select city</option>
                  {cityOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="prof-address" className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Address
                </label>
                <input
                  id="prof-address"
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.ADDRESS_MAX}
                  placeholder="Flat / House No., Building, Street"
                  value={defaultAddress}
                  onChange={(e) => setDefaultAddress(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                />
              </div>

              <div>
                <label htmlFor="prof-area" className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Locality / Area <span className="text-zinc-400 font-normal">(optional)</span>
                </label>
                <input
                  id="prof-area"
                  type="text"
                  list="prof-area-list"
                  maxLength={VALIDATION_LIMITS.AREA_MAX}
                  placeholder="Indiranagar"
                  value={defaultArea}
                  onChange={(e) => setDefaultArea(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                />
                <datalist id="prof-area-list">
                  {areaSuggestions.map((a) => (
                    <option key={a} value={a} />
                  ))}
                </datalist>
              </div>
            </div>
          </div>

          {/* Optional Billing / GST Details */}
          <div className="pt-4 border-t border-zinc-100">
            <button
              type="button"
              onClick={() => setShowOptionalBilling((prev) => !prev)}
              className="text-xs font-semibold text-zinc-600 hover:text-[#0A0A0C] cursor-pointer"
            >
              {showOptionalBilling ? 'Hide optional billing details' : '+ Add alternate phone or GSTIN (optional)'}
            </button>

            {showOptionalBilling && (
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="prof-alt-phone" className="block text-xs font-medium text-zinc-700 mb-1.5">
                    Alternate / Intercom Number
                  </label>
                  <input
                    id="prof-alt-phone"
                    type="tel"
                    maxLength={VALIDATION_LIMITS.PHONE_MAX}
                    placeholder="+91 9845001122"
                    value={altPhone}
                    onChange={(e) => setAltPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                  />
                </div>
                <div>
                  <label htmlFor="prof-gstin" className="block text-xs font-medium text-zinc-700 mb-1.5">
                    GSTIN (for tax invoices)
                  </label>
                  <input
                    id="prof-gstin"
                    type="text"
                    maxLength={15}
                    placeholder="29ABCDE1234F1Z5"
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 text-sm font-mono uppercase border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                  />
                </div>
              </div>
            )}
          </div>

          {error && (
            <p className="text-xs font-medium text-red-700" role="alert">
              {error}
            </p>
          )}

          {savedAt && !error && (
            <p className="text-xs font-medium text-[#15803D] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              Profile updated successfully.
            </p>
          )}

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={saving || photoBusy}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg transition-colors cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving Profile...' : 'Save Profile'}
            </button>
          </div>
        </form>

        {/* Right: Customer Account Overview */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-zinc-200 rounded-xl p-5">
            <h3 className="font-display text-base font-semibold text-[#0A0A0C] mb-4">
              Your Account Summary
            </h3>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-2 pb-2.5 border-b border-zinc-100">
                <dt className="text-zinc-600">Saved vehicles</dt>
                <dd className="font-mono font-semibold tabular-nums text-[#0A0A0C]">
                  {vehicleCount}
                </dd>
              </div>
              <div className="flex justify-between gap-2 pb-2.5 border-b border-zinc-100">
                <dt className="text-zinc-600">Your bookings</dt>
                <dd className="font-mono font-semibold tabular-nums text-[#0A0A0C]">
                  {bookingCount}
                </dd>
              </div>
              <div className="flex justify-between gap-2 pb-2.5 border-b border-zinc-100">
                <dt className="text-zinc-600">Unread alerts</dt>
                <dd className="font-mono font-semibold tabular-nums text-[#C80600]">
                  {unreadAlertsCount}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-zinc-600">Active plan</dt>
                <dd className="font-semibold text-[#C80600] text-right truncate max-w-[150px]">
                  {activePlanName}
                </dd>
              </div>
            </dl>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={onOpenBookings}
                className="w-full py-2 px-3 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg transition-colors cursor-pointer"
              >
                Book Wash & History
              </button>
              <button
                type="button"
                onClick={onOpenPlans}
                className="w-full py-2 px-3 text-xs font-semibold text-[#0A0A0C] bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors cursor-pointer"
              >
                View Plans
              </button>
              <button
                type="button"
                onClick={onOpenAlerts}
                className="w-full py-2 px-3 text-xs font-semibold text-[#0A0A0C] border border-zinc-200 hover:border-zinc-300 rounded-lg transition-colors cursor-pointer"
              >
                Manage Alerts
              </button>
            </div>
          </div>

          <div className="bg-zinc-900 text-zinc-100 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-2">
              <ShieldCheck className="w-4 h-4 text-[#FF6B63]" />
              <h4 className="font-display text-sm font-semibold text-white">Private & Secure</h4>
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed">
              Only you can view or update your personal details, address, and profile photo. Other customers cannot access your information.
            </p>
          </div>
        </aside>
      </div>
    </section>
  );
}
