import { useState } from 'react';
import { ArrowRight, Droplets, Shield, Sparkles, Wind } from 'lucide-react';
import { ADD_ONS, SERVICES, VEHICLE_TIERS, formatINR } from '../lib/catalog';
import type { ServiceDefinition, ServiceId, VehicleType } from '../lib/types';

interface ServicesSectionProps {
  services?: ServiceDefinition[];
  gstRatePercent?: number;
  selectedVehicleType: VehicleType;
  onChangeVehicleType: (type: VehicleType) => void;
  onSelectServiceToBook: (serviceId: ServiceId) => void;
}

function ServiceCardImage({ service }: { service: ServiceDefinition }) {
  const [failed, setFailed] = useState(false);

  if (!service.image || failed) {
    const Icon =
      service.id === 'waterless_express'
        ? Droplets
        : service.id === 'hard_water_clarity'
          ? Sparkles
          : service.id === 'monsoon_underbody'
            ? Shield
            : Wind;
    return (
      <div className="w-full h-full min-h-[180px] bg-gradient-to-br from-zinc-100 to-zinc-200 flex flex-col justify-between p-6">
        <Icon className="w-8 h-8 text-[#DC0600]" />
        <p className="font-display text-sm font-semibold text-zinc-700">{service.tagline}</p>
      </div>
    );
  }

  return (
    <img
      src={service.image}
      alt={service.imageAlt || service.name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
    />
  );
}

export function ServicesSection({
  services = SERVICES,
  gstRatePercent = 18,
  selectedVehicleType,
  onChangeVehicleType,
  onSelectServiceToBook,
}: ServicesSectionProps) {
  const activeTier = VEHICLE_TIERS.find((t) => t.id === selectedVehicleType) ?? VEHICLE_TIERS[2];

  const list = services.length > 0 ? services : SERVICES;
  const photoServices = list.filter((s) => Boolean(s.image));
  const compactServices = list.filter((s) => !s.image);

  return (
    <section id="services-catalog" className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16">
      {/* Header + Interactive Vehicle Tier selector */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
        <div className="max-w-xl">
          <div className="flex items-center gap-2 mb-2">
            <span aria-hidden="true" className="h-[2px] w-6 bg-[#DC0600] shrink-0" />
            <p className="text-xs font-semibold text-[#C80600] uppercase tracking-wider">Service Menu</p>
          </div>
          <h2
            className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0A0A0C]"
            style={{ textWrap: 'balance' }}
          >
            Built for Indian roads, monsoons, and apartment bays
          </h2>
          <p className="text-sm text-zinc-600 mt-2.5 leading-relaxed">
            Pick your vehicle class to preview exact pre-GST rates. Every booking shows 18% GST upfront before you confirm.
          </p>
        </div>

        <div className="w-full lg:w-auto">
          <p className="text-xs text-zinc-500 mb-2">
            Showing rates for <span className="font-medium text-[#0A0A0C]">{activeTier.examples}</span>
          </p>
          <div
            className="flex flex-wrap sm:flex-nowrap items-center gap-1 p-1 bg-zinc-200/80 rounded-lg"
            role="tablist"
            aria-label="Vehicle body type pricing selector"
          >
            {VEHICLE_TIERS.map((tier) => {
              const active = tier.id === selectedVehicleType;
              return (
                <button
                  key={tier.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onChangeVehicleType(tier.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#0A0A0C] text-white shadow-sm'
                      : 'text-zinc-600 hover:text-[#0A0A0C]'
                  }`}
                >
                  {tier.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Asymmetric Bento grid for the 4 hero photo services */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 mb-6">
        {photoServices.map((service, idx) => {
          const isWide = idx === 0 || idx === 3;

          return (
            <article
              key={service.id}
              className={`group bg-white border border-zinc-200 rounded-xl overflow-hidden flex flex-col justify-between transition-colors hover:border-zinc-300 ${
                isWide ? 'md:col-span-7' : 'md:col-span-5'
              }`}
            >
              <div className={`relative overflow-hidden bg-zinc-100 ${isWide ? 'aspect-[16/9]' : 'aspect-[4/3]'}`}>
                <ServiceCardImage service={service} />
              </div>

              <div className="p-6 flex flex-col flex-1 justify-between gap-5">
                <div>
                  <h3 className="font-display text-xl font-semibold text-[#0A0A0C] tracking-tight mb-2">
                    {service.name}
                  </h3>
                  <p className="text-sm text-zinc-600 leading-relaxed mb-4">
                    {service.description}
                  </p>
                  <ul className="space-y-1.5 text-xs text-zinc-600">
                    {service.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span className="text-[#DC0600] font-bold leading-4" aria-hidden="true">
                          —
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-4 border-t border-zinc-100 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-display text-2xl font-bold text-[#0A0A0C] tabular-nums">
                      {formatINR(service.prices[selectedVehicleType])}
                    </p>
                    <p className="text-xs text-zinc-500">+ {gstRatePercent}% GST · {activeTier.label}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectServiceToBook(service.id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Book Service</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* 2-column typographic specialty services (beyond photo cap — zero placeholder boxes) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-14">
        {compactServices.map((service) => (
          <article
            key={service.id}
            className="bg-white border border-zinc-200 rounded-xl p-6 flex flex-col justify-between gap-5 hover:border-zinc-300 transition-colors"
          >
            <div>
              <h3 className="font-display text-xl font-semibold text-[#0A0A0C] tracking-tight mb-2">
                {service.name}
              </h3>
              <p className="text-sm text-zinc-600 leading-relaxed mb-4">
                {service.description}
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-600">
                {service.highlights.map((item) => (
                  <span key={item}>— {item}</span>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-zinc-100 flex items-center justify-between gap-4">
              <div>
                <p className="font-display text-2xl font-bold text-[#0A0A0C] tabular-nums">
                  {formatINR(service.prices[selectedVehicleType])}
                </p>
                <p className="text-xs text-zinc-500">+ {gstRatePercent}% GST · {activeTier.label}</p>
              </div>
              <button
                type="button"
                onClick={() => onSelectServiceToBook(service.id)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0A0A0C] hover:bg-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Book Service</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </article>
        ))}
      </div>

      {/* Add-ons ledger row — clean hairline grid, zero nested cards */}
      <div className="pt-10 border-t border-zinc-200">
        <div className="mb-6">
          <h3 className="font-display text-xl font-semibold text-[#0A0A0C]">
            Common Indian add-on treatments
          </h3>
          <p className="text-sm text-zinc-600 mt-1">
            Pair any wash with rodent protection, hard-water wheel care, or cabin sanitization.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-6">
          {ADD_ONS.map((addon) => (
            <div key={addon.id} className="pb-4 border-b border-zinc-200">
              <div className="flex items-baseline justify-between gap-3 mb-1">
                <h4 className="text-sm font-semibold text-[#0A0A0C]">{addon.name}</h4>
                <span className="font-mono text-sm font-semibold text-[#0A0A0C] tabular-nums shrink-0">
                  {formatINR(addon.price)}
                </span>
              </div>
              <p className="text-xs text-zinc-600 leading-relaxed">{addon.description}</p>
              <p className="text-xs text-zinc-400 mt-1.5 tabular-nums">+{addon.durationMinutes} min</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
