import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, LogOut } from 'lucide-react';
import { CITY_LIST, CUSTOMER_TYPES, INDIAN_CITIES } from '../lib/catalog';
import type { CustomerType, IndianCity, UserProfile } from '../lib/types';
import {
  VALIDATION_LIMITS,
  clampText,
  isValidIndianPhone,
  isValidIndianPincode,
  isValidOptionalGstin,
  normalizeGstin,
  normalizePhone,
} from '../lib/validation';
import { PWAInstallButton } from './PWAInstallButton';

export interface RegistrationPayload {
  displayName: string;
  phone: string;
  altPhone: string;
  customerType: CustomerType;
  gstin: string;
  defaultCity: string;
  defaultArea: string;
  defaultAddress: string;
  defaultPincode: string;
}

interface AccountRegistrationViewProps {
  isSignedIn: boolean;
  userEmail: string;
  userProfile: UserProfile | null;
  garageCount: number;
  vehicleCount: number;
  bookingCount: number;
  onSignIn: () => void;
  onSignOut: () => void;
  onSaveRegistration: (payload: RegistrationPayload) => Promise<void>;
  onOpenGarages: () => void;
  onOpenNotifications: () => void;
}

export function AccountRegistrationView({
  isSignedIn,
  userEmail,
  userProfile,
  garageCount,
  vehicleCount,
  bookingCount,
  onSignIn,
  onSignOut,
  onSaveRegistration,
  onOpenGarages,
  onOpenNotifications,
}: AccountRegistrationViewProps) {
  const [displayName, setDisplayName] = useState(userProfile?.displayName || '');
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [altPhone, setAltPhone] = useState(userProfile?.altPhone || '');
  const [customerType, setCustomerType] = useState<CustomerType>(
    userProfile?.customerType || 'society',
  );
  const [gstin, setGstin] = useState(userProfile?.gstin || '');
  const [defaultCity, setDefaultCity] = useState<string>(
    userProfile?.defaultCity || 'Bengaluru',
  );
  const [defaultArea, setDefaultArea] = useState(
    userProfile?.defaultArea || INDIAN_CITIES.Bengaluru.areas[0],
  );
  const [defaultAddress, setDefaultAddress] = useState(userProfile?.defaultAddress || '');
  const [defaultPincode, setDefaultPincode] = useState(
    userProfile?.defaultPincode || INDIAN_CITIES.Bengaluru.samplePincode,
  );
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!userProfile) return;
    const cityKey = (userProfile.defaultCity in INDIAN_CITIES
      ? userProfile.defaultCity
      : 'Bengaluru') as IndianCity;
    setDisplayName(userProfile.displayName || '');
    setPhone(userProfile.phone || '');
    setAltPhone(userProfile.altPhone || '');
    setCustomerType(userProfile.customerType || 'society');
    setGstin(userProfile.gstin || '');
    setDefaultCity(userProfile.defaultCity || 'Bengaluru');
    setDefaultArea(userProfile.defaultArea || INDIAN_CITIES[cityKey].areas[0]);
    setDefaultAddress(userProfile.defaultAddress || '');
    setDefaultPincode(
      userProfile.defaultPincode || INDIAN_CITIES[cityKey].samplePincode,
    );
  }, [userProfile]);

  if (!isSignedIn) {
    return (
      <section className="max-w-[1100px] mx-auto px-4 sm:px-6 py-10">
        <div className="bg-white border border-zinc-200 rounded-xl p-8 max-w-xl">
          <p className="text-xs font-semibold text-[#C80600] mb-2">Customer Registration</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A0A0C] tracking-tight mb-3">
            Register your Evolution customer account
          </h2>
          <p className="text-sm text-zinc-600 leading-relaxed mb-6">
            Sign in with Google first, then add your Indian mobile number, society/business type, default address, and optional GSTIN for tax invoices.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg transition-colors cursor-pointer"
          >
            Continue with Google
          </button>
        </div>
      </section>
    );
  }

  function handleCityChange(city: string) {
    setDefaultCity(city);
    if (city in INDIAN_CITIES) {
      const cityKey = city as IndianCity;
      setDefaultArea(INDIAN_CITIES[cityKey].areas[0]);
      setDefaultPincode(INDIAN_CITIES[cityKey].samplePincode);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanName = clampText(displayName, VALIDATION_LIMITS.NAME_MAX);
    const cleanPhone = normalizePhone(phone);
    const cleanAlt = altPhone.trim() ? normalizePhone(altPhone) : '';
    const cleanGstin = normalizeGstin(gstin);
    const cleanArea = clampText(defaultArea, VALIDATION_LIMITS.AREA_MAX);
    const cleanAddress = clampText(defaultAddress, VALIDATION_LIMITS.ADDRESS_MAX);
    const cleanPin = defaultPincode.trim();

    if (!cleanName) {
      setError('Enter your full name.');
      return;
    }
    if (!isValidIndianPhone(cleanPhone)) {
      setError('Enter a valid 10-digit Indian mobile number (e.g., +91 9876543210).');
      return;
    }
    if (cleanAlt && !isValidIndianPhone(cleanAlt)) {
      setError('Alternate contact must be a valid 10-digit number or left blank.');
      return;
    }
    if (!isValidOptionalGstin(cleanGstin)) {
      setError('Enter a valid 15-character Indian GSTIN (e.g., 29ABCDE1234F1Z5) or leave blank.');
      return;
    }
    if (cleanArea.length < 2) {
      setError('Enter your locality / neighbourhood.');
      return;
    }
    if (cleanAddress.length < 5) {
      setError('Enter your full primary address.');
      return;
    }
    if (!isValidIndianPincode(cleanPin)) {
      setError('Enter a valid 6-digit Indian PIN code.');
      return;
    }

    setError('');
    setSaving(true);
    try {
      await onSaveRegistration({
        displayName: cleanName,
        phone: cleanPhone,
        altPhone: cleanAlt,
        customerType,
        gstin: cleanGstin,
        defaultCity,
        defaultArea: cleanArea,
        defaultAddress: cleanAddress,
        defaultPincode: cleanPin,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save registration.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="max-w-[1100px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#C80600] mb-1">Customer Registration</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A0A0C] tracking-tight">
            {userProfile?.isRegistered ? 'Registered customer profile' : 'Complete your registration'}
          </h2>
          <p className="text-sm text-zinc-600 mt-1">
            Signed in as <span className="font-medium text-[#0A0A0C]">{userEmail}</span>
            {userProfile?.isRegistered && (
              <span className="inline-flex items-center gap-1 ml-2 text-[#15803D] font-medium text-xs">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Verified
              </span>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-700 border border-zinc-300 hover:bg-zinc-100 rounded-lg transition-colors self-start sm:self-auto cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-8 bg-white border border-zinc-200 rounded-xl p-6 space-y-5"
        >
          <div>
            <p className="text-xs font-semibold text-zinc-700 mb-2.5">Account Type</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {CUSTOMER_TYPES.map((ct) => {
                const active = customerType === ct.id;
                return (
                  <button
                    key={ct.id}
                    type="button"
                    onClick={() => setCustomerType(ct.id)}
                    className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#DC0600] bg-[#DC0600]/[0.04]'
                        : 'border-zinc-200 hover:border-zinc-300'
                    }`}
                  >
                    <p className="text-sm font-semibold text-[#0A0A0C]">{ct.label}</p>
                    <p className="text-xs text-zinc-500 mt-0.5">{ct.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="reg-name" className="block text-xs font-medium text-zinc-700 mb-1.5">
                Full Name
              </label>
              <input
                id="reg-name"
                type="text"
                required
                maxLength={VALIDATION_LIMITS.NAME_MAX}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
              />
            </div>

            <div>
              <label htmlFor="reg-phone" className="block text-xs font-medium text-zinc-700 mb-1.5">
                Primary Indian Mobile
              </label>
              <input
                id="reg-phone"
                type="tel"
                required
                placeholder="+91 9876543210"
                maxLength={VALIDATION_LIMITS.PHONE_MAX}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
              />
            </div>

            <div>
              <label htmlFor="reg-alt" className="block text-xs font-medium text-zinc-700 mb-1.5">
                Alternate / Gate Intercom (optional)
              </label>
              <input
                id="reg-alt"
                type="tel"
                placeholder="+91 9845001122"
                maxLength={VALIDATION_LIMITS.PHONE_MAX}
                value={altPhone}
                onChange={(e) => setAltPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
              />
            </div>

            <div>
              <label htmlFor="reg-gstin" className="block text-xs font-medium text-zinc-700 mb-1.5">
                GSTIN for Tax Invoices (optional)
              </label>
              <input
                id="reg-gstin"
                type="text"
                placeholder="29ABCDE1234F1Z5"
                maxLength={15}
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 text-sm font-mono uppercase border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-zinc-100 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="reg-city" className="block text-xs font-medium text-zinc-700 mb-1.5">
                Primary City
              </label>
              <select
                id="reg-city"
                value={defaultCity}
                onChange={(e) => handleCityChange(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
              >
                {!CITY_LIST.includes(defaultCity as IndianCity) && (
                  <option value={defaultCity}>{defaultCity}</option>
                )}
                {CITY_LIST.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="reg-area" className="block text-xs font-medium text-zinc-700 mb-1.5">
                Locality / Area
              </label>
              <input
                id="reg-area"
                type="text"
                required
                list="reg-city-areas"
                maxLength={VALIDATION_LIMITS.AREA_MAX}
                value={defaultArea}
                onChange={(e) => setDefaultArea(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
              />
              <datalist id="reg-city-areas">
                {(INDIAN_CITIES[defaultCity as IndianCity]?.areas ?? []).map((a) => (
                  <option key={a} value={a} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="reg-pin" className="block text-xs font-medium text-zinc-700 mb-1.5">
                PIN Code
              </label>
              <input
                id="reg-pin"
                type="text"
                inputMode="numeric"
                required
                maxLength={6}
                value={defaultPincode}
                onChange={(e) => setDefaultPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="w-full px-3 py-2 text-sm font-mono border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
              />
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="reg-address" className="block text-xs font-medium text-zinc-700 mb-1.5">
                Primary Address (Flat / Society / Street)
              </label>
              <input
                id="reg-address"
                type="text"
                required
                maxLength={VALIDATION_LIMITS.ADDRESS_MAX}
                placeholder="B-402, Prestige Lakeside, 12th Main"
                value={defaultAddress}
                onChange={(e) => setDefaultAddress(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs font-medium text-red-700" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 text-sm font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            {saving
              ? 'Saving Registration...'
              : userProfile?.isRegistered
                ? 'Update Registration'
                : 'Complete Registration'}
          </button>
        </form>

        {/* Right: Account overview & App Install */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-zinc-200 rounded-xl p-5">
            <h3 className="font-display text-base font-semibold text-[#0A0A0C] mb-4">
              Account Summary
            </h3>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-2 pb-2.5 border-b border-zinc-100">
                <dt className="text-zinc-600">Saved garages</dt>
                <dd className="font-mono font-semibold tabular-nums text-[#0A0A0C]">{garageCount}</dd>
              </div>
              <div className="flex justify-between gap-2 pb-2.5 border-b border-zinc-100">
                <dt className="text-zinc-600">Vehicles linked</dt>
                <dd className="font-mono font-semibold tabular-nums text-[#0A0A0C]">{vehicleCount}</dd>
              </div>
              <div className="flex justify-between gap-2 pb-2.5 border-b border-zinc-100">
                <dt className="text-zinc-600">Total bookings</dt>
                <dd className="font-mono font-semibold tabular-nums text-[#0A0A0C]">{bookingCount}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-zinc-600">Active plan</dt>
                <dd className="capitalize font-semibold text-[#C80600]">
                  {userProfile?.membershipPlan || 'None'}
                </dd>
              </div>
            </dl>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={onOpenGarages}
                className="w-full py-2 px-3 text-xs font-semibold text-[#0A0A0C] bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors cursor-pointer"
              >
                Manage Multi-Garage Setup
              </button>
              <button
                type="button"
                onClick={onOpenNotifications}
                className="w-full py-2 px-3 text-xs font-semibold text-[#0A0A0C] border border-zinc-200 hover:border-zinc-300 rounded-lg transition-colors cursor-pointer"
              >
                Configure Alerts & Push
              </button>
            </div>
          </div>

          <div className="bg-white border border-zinc-200 rounded-xl p-5">
            <h3 className="font-display text-sm font-semibold text-[#0A0A0C] mb-1.5">
              Install as standalone app
            </h3>
            <p className="text-xs text-zinc-600 leading-relaxed mb-4">
              Add Evolution to your home screen or desktop dock for full-screen launch without browser tabs and offline shell caching.
            </p>
            <PWAInstallButton />
          </div>
        </aside>
      </div>
    </section>
  );
}
