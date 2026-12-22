import { useMemo, useState } from 'react';
import { ArrowRight, Clock, MapPin, Phone, Search, Wrench } from 'lucide-react';
import { CITY_LIST, INDIAN_CITIES, SERVICES, STUDIO_GARAGES } from '../lib/catalog';
import type { IndianCity, ServiceDefinition, StudioGarage } from '../lib/types';

interface StudioGaragesDirectoryProps {
  studioGarages?: StudioGarage[];
  services?: ServiceDefinition[];
  isSignedIn: boolean;
  onSignIn: () => void;
  onBookClick: () => void;
  compactHeader?: boolean;
}

export function StudioGaragesDirectory({
  studioGarages = STUDIO_GARAGES,
  services = SERVICES,
  isSignedIn,
  onSignIn,
  onBookClick,
  compactHeader = false,
}: StudioGaragesDirectoryProps) {
  const [selectedCity, setSelectedCity] = useState<IndianCity | 'All'>('All');
  const [selectedArea, setSelectedArea] = useState<string>('All');
  const [searchText, setSearchText] = useState('');

  const SERVICE_NAME_BY_ID = useMemo(
    () =>
      services.reduce<Record<string, string>>((acc, s) => {
        acc[s.id] = s.name;
        return acc;
      }, {}),
    [services],
  );

  const availableAreas = useMemo(() => {
    if (selectedCity === 'All') {
      return [];
    }
    return INDIAN_CITIES[selectedCity].areas;
  }, [selectedCity]);

  const filteredGarages = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return studioGarages.filter((g) => {
      if (selectedCity !== 'All' && g.city !== selectedCity) return false;
      if (selectedArea !== 'All' && g.area !== selectedArea) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        g.city.toLowerCase().includes(q) ||
        g.area.toLowerCase().includes(q) ||
        g.address.toLowerCase().includes(q) ||
        g.pincode.includes(q)
      );
    });
  }, [studioGarages, selectedCity, selectedArea, searchText]);

  return (
    <section className="max-w-[1180px] mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold text-[#C80600] mb-1.5">
            Evolution Studio &amp; Partner Garages
          </p>
          {compactHeader ? (
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0A0A0C]">
              Explore nearby Evolution hubs
            </h2>
          ) : (
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0A0A0C]">
              Find a garage near your city &amp; area
            </h1>
          )}
          <p className="text-sm text-zinc-600 mt-2 leading-relaxed">
            Browse our enclosed detailing studios and mobile dispatch hubs with full address, operating hours, and available wash services.
          </p>
        </div>

        {!isSignedIn && (
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-xl transition-colors cursor-pointer self-start lg:self-auto shrink-0"
          >
            <span>Sign In to Manage My Garages</span>
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
        <label className="lg:col-span-3 space-y-1">
          <span className="text-xs font-semibold text-zinc-700">City</span>
          <select
            value={selectedCity}
            onChange={(e) => {
              const nextCity = e.target.value as IndianCity | 'All';
              setSelectedCity(nextCity);
              setSelectedArea('All');
            }}
            className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
          >
            <option value="All">All Cities ({CITY_LIST.length})</option>
            {CITY_LIST.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>
        </label>

        <label className="lg:col-span-3 space-y-1">
          <span className="text-xs font-semibold text-zinc-700">Area</span>
          <select
            disabled={selectedCity === 'All'}
            value={selectedArea}
            onChange={(e) => setSelectedArea(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600] disabled:bg-zinc-100 disabled:text-zinc-500"
          >
            <option value="All">All Areas</option>
            {availableAreas.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </select>
        </label>

        <label className="lg:col-span-6 space-y-1">
          <span className="text-xs font-semibold text-zinc-700">Search address or pincode</span>
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              placeholder="Search studio name, locality, or pincode..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
            />
          </div>
        </label>
      </div>

      {/* Results */}
      {filteredGarages.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-2xl p-10 text-center space-y-2">
          <MapPin className="w-8 h-8 text-zinc-400 mx-auto" />
          <p className="text-sm font-semibold text-[#0A0A0C]">No garages match your filters</p>
          <p className="text-xs text-zinc-600">
            Try choosing &ldquo;All Cities&rdquo; or clearing your search keyword.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredGarages.map((garage) => (
            <article
              key={garage.id}
              className="bg-white border border-zinc-200 rounded-2xl p-6 flex flex-col justify-between gap-5 hover:border-zinc-300 transition-colors"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#C80600]">
                      {garage.city} · {garage.area}
                    </p>
                    <h3 className="font-display text-lg font-bold text-[#0A0A0C] mt-0.5">
                      {garage.name}
                    </h3>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs text-zinc-600">
                  <p className="flex items-start gap-2">
                    <MapPin className="w-3.5 h-3.5 text-zinc-400 mt-0.5 shrink-0" />
                    <span>
                      {garage.address}, {garage.city} –{' '}
                      <span className="font-mono tabular-nums">{garage.pincode}</span>
                    </span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <span>{garage.hours} IST (Daily)</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <span className="font-mono tabular-nums">{garage.phone}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Wrench className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <span>{garage.bayType}</span>
                  </p>
                </div>

                <div className="pt-2 border-t border-zinc-100">
                  <p className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wide mb-2">
                    Available Services
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {garage.serviceIds.map((id) => (
                      <span
                        key={id}
                        className="text-[11px] font-medium px-2.5 py-1 rounded-md bg-zinc-100 text-zinc-700"
                      >
                        {SERVICE_NAME_BY_ID[id] || id}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-100 flex items-center justify-end">
                <button
                  type="button"
                  onClick={onBookClick}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-4 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg transition-colors cursor-pointer"
                >
                  <span>Book Wash</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
