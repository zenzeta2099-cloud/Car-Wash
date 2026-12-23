// Validation constants synchronized verbatim with firebase-blueprint.json & firestore.rules

export const VALIDATION_LIMITS = {
  ID_MAX: 128,
  NAME_MAX: 80,
  EMAIL_MAX: 120,
  PHONE_MIN: 10,
  PHONE_MAX: 15,
  STATE_MIN: 2,
  STATE_MAX: 60,
  CITY_MIN: 2,
  CITY_MAX: 60,
  AREA_MIN: 2,
  AREA_MAX: 80,
  ADDRESS_MIN: 5,
  ADDRESS_MAX: 240,
  PINCODE_LENGTH: 6,
  PLATE_MIN: 6,
  PLATE_MAX: 16,
  MAKE_MAX: 40,
  MODEL_MAX: 50,
  COLOR_MAX: 30,
  NICKNAME_MAX: 40,
  NOTES_MAX: 300,
  REVIEW_MAX: 300,
  WASHER_MAX: 80,
  GARAGE_NAME_MIN: 2,
  GARAGE_NAME_MAX: 60,
  PARKING_BAY_MAX: 60,
  GSTIN_LENGTH: 15,
  BOOKING_NUMBER_MAX: 24,
  NOTIF_TITLE_MAX: 80,
  NOTIF_BODY_MAX: 400,
  MAX_ADDONS: 6,
  ROLE_NAME_MAX: 50,
  ROLE_DESC_MAX: 180,
  MAX_PERMISSIONS: 4,
  BUSINESS_NAME_MAX: 60,
  TIME_MAX: 16,
  MESSAGE_MAX: 240,
  PHOTO_URL_MAX: 500,
  AVATAR_DATA_URL_MAX: 40000,
} as const;

export const VALIDATION_PATTERNS = {
  ID: /^[a-zA-Z0-9_-]+$/,
  PLATE: /^[A-Z]{2}[ -]?[0-9]{1,2}[ -]?[A-Z]{0,3}[ -]?[0-9]{4}$/,
  PINCODE: /^[1-9][0-9]{5}$/,
  PHONE: /^[+]?[0-9 ]{10,15}$/,
  DATE: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  GSTIN: /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/,
  BOOKING_NUMBER: /^EVO-[0-9]{8}-[A-Z0-9]{6}$/,
  HTTPS_URL: /^https:\/\/[^\s]+$/i,
  AVATAR_DATA_URL: /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/,
} as const;

export function normalizeGstin(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, VALIDATION_LIMITS.GSTIN_LENGTH);
}

export function isValidOptionalGstin(raw: string): boolean {
  const clean = normalizeGstin(raw);
  return clean.length === 0 || (clean.length === 15 && VALIDATION_PATTERNS.GSTIN.test(clean));
}

export function isValidOptionalPhotoUrl(raw: string): boolean {
  const clean = raw.trim();
  return (
    clean.length === 0 ||
    (clean.length <= VALIDATION_LIMITS.PHOTO_URL_MAX &&
      VALIDATION_PATTERNS.HTTPS_URL.test(clean))
  );
}

export function isValidAvatarDataUrl(raw: string): boolean {
  return (
    raw.length > 0 &&
    raw.length <= VALIDATION_LIMITS.AVATAR_DATA_URL_MAX &&
    VALIDATION_PATTERNS.AVATAR_DATA_URL.test(raw)
  );
}

export function normalizePlate(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .slice(0, VALIDATION_LIMITS.PLATE_MAX);
}

export function normalizePhone(raw: string): string {
  return raw
    .trim()
    .replace(/[^\d+ ]/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, VALIDATION_LIMITS.PHONE_MAX);
}

export function clampText(raw: string, max: number): string {
  return raw.trim().slice(0, max);
}

export function isValidIndianPlate(plate: string): boolean {
  const normalized = normalizePlate(plate);
  return (
    normalized.length >= VALIDATION_LIMITS.PLATE_MIN &&
    normalized.length <= VALIDATION_LIMITS.PLATE_MAX &&
    VALIDATION_PATTERNS.PLATE.test(normalized)
  );
}

export function isValidIndianPincode(pin: string): boolean {
  const clean = pin.trim();
  return clean.length === 6 && VALIDATION_PATTERNS.PINCODE.test(clean);
}

export function isValidIndianPhone(phone: string): boolean {
  const clean = normalizePhone(phone);
  return (
    clean.length >= VALIDATION_LIMITS.PHONE_MIN &&
    clean.length <= VALIDATION_LIMITS.PHONE_MAX &&
    VALIDATION_PATTERNS.PHONE.test(clean)
  );
}

export function isValidSlotDate(date: string): boolean {
  return VALIDATION_PATTERNS.DATE.test(date.trim());
}

const BOOKING_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

/**
 * Generates a unique human-readable Evolution Auto Spa Booking ID in the format:
 * EVO-YYYYMMDD-XXXXXX (e.g., EVO-20261222-7K4M9P)
 */
export function generateBookingNumber(slotDate?: string): string {
  const cleanDate = (slotDate && isValidSlotDate(slotDate) ? slotDate : getTodayIsoLocal()).replace(/-/g, '');
  let suffix = '';
  const bytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
    for (let i = 0; i < 6; i++) {
      suffix += BOOKING_CODE_ALPHABET[bytes[i] % BOOKING_CODE_ALPHABET.length];
    }
  } else {
    for (let i = 0; i < 6; i++) {
      suffix += BOOKING_CODE_ALPHABET[Math.floor(Math.random() * BOOKING_CODE_ALPHABET.length)];
    }
  }
  return `EVO-${cleanDate}-${suffix}`;
}

export function isValidBookingNumber(raw: string): boolean {
  return VALIDATION_PATTERNS.BOOKING_NUMBER.test(raw.trim().toUpperCase());
}

/**
 * Returns the persisted Booking ID, with a deterministic fallback for legacy bookings
 * created before automatic Booking IDs were introduced.
 */
export function getBookingDisplayId(booking: {
  id: string;
  slotDate: string;
  bookingNumber?: string;
}): string {
  if (booking.bookingNumber && booking.bookingNumber.trim().length > 0) {
    return booking.bookingNumber.trim().toUpperCase();
  }
  const datePart = (booking.slotDate || getTodayIsoLocal()).replace(/[^0-9]/g, '').slice(0, 8);
  const idPart = booking.id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase().padEnd(6, 'X');
  return `EVO-${datePart}-${idPart}`;
}

export function getTodayIsoLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getUpcomingDates(count = 7): { iso: string; day: string; dateLabel: string }[] {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const result: { iso: string; day: string; dateLabel: string }[] = [];
  const base = new Date();
  for (let i = 0; i < count; i++) {
    const dt = new Date(base);
    dt.setDate(base.getDate() + i);
    const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    const day = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : days[dt.getDay()];
    const dateLabel = `${dt.getDate()} ${months[dt.getMonth()]}`;
    result.push({ iso, day, dateLabel });
  }
  return result;
}
