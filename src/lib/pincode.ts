import { INDIAN_CITIES, STUDIO_GARAGES } from './catalog';
import type { IndianCity } from './types';
import { isValidIndianPincode } from './validation';

export interface PincodePostOffice {
  name: string;
  city: string;
  district: string;
  state: string;
  block: string;
}

export interface PincodeLookupResult {
  pincode: string;
  states: string[];
  cities: string[];
  areas: string[];
  postOffices: PincodePostOffice[];
  source: 'india_post' | 'studio_directory';
}

interface IndiaPostOfficeRaw {
  Name?: string;
  District?: string;
  State?: string;
  Block?: string;
  Region?: string;
}

interface IndiaPostResponseItem {
  Status?: string;
  Message?: string;
  PostOffice?: IndiaPostOfficeRaw[] | null;
}

const CITY_STATE_MAP: Record<IndianCity, string> = {
  Bengaluru: 'Karnataka',
  Mumbai: 'Maharashtra',
  'Delhi NCR': 'Delhi',
  Pune: 'Maharashtra',
  Hyderabad: 'Telangana',
  Chennai: 'Tamil Nadu',
};

const lookupCache = new Map<string, PincodeLookupResult>();

function cleanLabel(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.toUpperCase() === 'NA' || trimmed.toUpperCase() === 'N/A') {
    return '';
  }
  return trimmed;
}

function uniqueSorted(values: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const val of values) {
    const clean = cleanLabel(val);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out.sort((a, b) => a.localeCompare(b));
}

function inferStudioFallback(pincode: string): PincodeLookupResult | null {
  const matchedStudios = STUDIO_GARAGES.filter((g) => g.pincode === pincode);
  if (matchedStudios.length > 0) {
    const postOffices: PincodePostOffice[] = matchedStudios.map((g) => {
      const state = CITY_STATE_MAP[g.city];
      return {
        name: g.area,
        city: g.city,
        district: g.city,
        state,
        block: g.area,
      };
    });
    const states = uniqueSorted(postOffices.map((p) => p.state));
    const cities = uniqueSorted(postOffices.map((p) => p.city));
    const areas = uniqueSorted(postOffices.map((p) => p.name));
    return {
      pincode,
      states,
      cities,
      areas,
      postOffices,
      source: 'studio_directory',
    };
  }

  for (const [cityName, info] of Object.entries(INDIAN_CITIES) as [
    IndianCity,
    { areas: string[]; samplePincode: string },
  ][]) {
    if (info.samplePincode === pincode) {
      const state = CITY_STATE_MAP[cityName];
      const postOffices: PincodePostOffice[] = info.areas.map((area) => ({
        name: area,
        city: cityName,
        district: cityName,
        state,
        block: cityName,
      }));
      return {
        pincode,
        states: [state],
        cities: [cityName],
        areas: info.areas.slice(),
        postOffices,
        source: 'studio_directory',
      };
    }
  }

  return null;
}

export function getCitiesForState(
  result: PincodeLookupResult | null,
  selectedState: string,
): string[] {
  if (!result) return [];
  const filtered = selectedState
    ? result.postOffices.filter(
        (po) => po.state.toLowerCase() === selectedState.trim().toLowerCase(),
      )
    : result.postOffices;
  const candidates: string[] = [];
  for (const po of filtered) {
    if (po.district) candidates.push(po.district);
    if (po.city) candidates.push(po.city);
    if (po.block) candidates.push(po.block);
  }
  return uniqueSorted(candidates);
}

export function getAreasForLocation(
  result: PincodeLookupResult | null,
  selectedState: string,
  selectedCity: string,
): string[] {
  if (!result) return [];
  let filtered = result.postOffices;
  if (selectedState) {
    const byState = filtered.filter(
      (po) => po.state.toLowerCase() === selectedState.trim().toLowerCase(),
    );
    if (byState.length > 0) filtered = byState;
  }
  if (selectedCity) {
    const c = selectedCity.trim().toLowerCase();
    const byCity = filtered.filter(
      (po) =>
        po.city.toLowerCase() === c ||
        po.district.toLowerCase() === c ||
        po.block.toLowerCase() === c,
    );
    if (byCity.length > 0) filtered = byCity;
  }
  return uniqueSorted(filtered.map((po) => po.name));
}

/**
 * Looks up State, City/District/Block, and Locality lists for a 6-digit Indian PIN code
 * using the official India Post API, with cached responses and studio-directory fallback
 * when the external network is temporarily unreachable.
 */
export async function lookupIndianPincode(
  rawPincode: string,
  signal?: AbortSignal,
): Promise<{ result: PincodeLookupResult | null; error: string }> {
  const cleanPin = rawPincode.trim();
  if (!isValidIndianPincode(cleanPin)) {
    return { result: null, error: 'Enter a valid 6-digit Indian PIN code.' };
  }

  const cached = lookupCache.get(cleanPin);
  if (cached) {
    return { result: cached, error: '' };
  }

  const timeoutController = new AbortController();
  const timeoutId = window.setTimeout(() => timeoutController.abort(), 6000);
  const combinedAbort = () => timeoutController.abort();
  signal?.addEventListener('abort', combinedAbort, { once: true });

  try {
    const res = await fetch(`https://api.postalpincode.in/pincode/${encodeURIComponent(cleanPin)}`, {
      method: 'GET',
      signal: timeoutController.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const payload = (await res.json()) as IndiaPostResponseItem[];
    const first = Array.isArray(payload) ? payload[0] : null;

    if (!first || first.Status !== 'Success' || !Array.isArray(first.PostOffice) || first.PostOffice.length === 0) {
      return {
        result: null,
        error: `No locations found for PIN code ${cleanPin}. Check the digits or enter State and City manually.`,
      };
    }

    const postOffices: PincodePostOffice[] = first.PostOffice.map((po) => {
      const district = cleanLabel(po.District);
      const block = cleanLabel(po.Block);
      const state = cleanLabel(po.State);
      const name = cleanLabel(po.Name);
      const city = district || block || cleanLabel(po.Region) || name;
      return { name, city, district, state, block };
    }).filter((po) => po.state.length > 0 && (po.city.length > 0 || po.name.length > 0));

    if (postOffices.length === 0) {
      return {
        result: null,
        error: `No locations found for PIN code ${cleanPin}. Enter State and City manually.`,
      };
    }

    const states = uniqueSorted(postOffices.map((p) => p.state));
    const cities = uniqueSorted(
      postOffices.flatMap((p) => [p.district, p.city, p.block]),
    );
    const areas = uniqueSorted(postOffices.map((p) => p.name));

    const result: PincodeLookupResult = {
      pincode: cleanPin,
      states,
      cities,
      areas,
      postOffices,
      source: 'india_post',
    };
    lookupCache.set(cleanPin, result);
    return { result, error: '' };
  } catch (err) {
    if (signal?.aborted) {
      return { result: null, error: '' };
    }
    const fallback = inferStudioFallback(cleanPin);
    if (fallback) {
      lookupCache.set(cleanPin, fallback);
      return { result: fallback, error: '' };
    }
    const isTimeout = err instanceof DOMException && err.name === 'AbortError';
    return {
      result: null,
      error: isTimeout
        ? 'PIN code lookup timed out. Please retry or enter State and City manually.'
        : 'Unable to reach PIN code directory right now. Please enter State and City manually.',
    };
  } finally {
    window.clearTimeout(timeoutId);
    signal?.removeEventListener('abort', combinedAbort);
  }
}
