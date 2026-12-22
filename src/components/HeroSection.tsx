import { useState } from 'react';
import { ArrowRight, Droplets } from 'lucide-react';
import { HERO_IMAGE } from '../lib/catalog';

interface HeroSectionProps {
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  primaryCta?: string;
  secondaryCta?: string;
  onBookClick: () => void;
  onExploreServices: () => void;
}

const SERVICE_FACTS = [
  {
    value: '45 min',
    label: 'Express doorstep wash',
    detail: 'Self-contained RO water rig',
  },
  {
    value: '6 cities',
    label: 'Metro coverage',
    detail: 'Bengaluru, Mumbai, Delhi NCR, Pune, Hyd, Chennai',
  },
  {
    value: '18% GST',
    label: 'Transparent billing',
    detail: 'Itemised INR invoice on every booking',
  },
  {
    value: 'pH 7.0',
    label: 'Zero-swirl foam care',
    detail: 'Fresh two-bucket microfiber cloths',
  },
];

export function HeroSection({
  eyebrow = 'Doorstep foam care · Monsoon underbody bays · Studio ceramic',
  title = 'Showroom-grade car care at your society parking bay',
  subtitle = 'Book trained detailers for hatchbacks, sedans, SUVs, and EVs across six Indian metros. Upfront INR pricing with GST invoices and live wash updates.',
  primaryCta = 'Book a Doorstep Wash',
  secondaryCta = 'View services & INR rates',
  onBookClick,
  onExploreServices,
}: HeroSectionProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <section className="bg-white border-b border-zinc-200">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-8 pb-10 sm:pt-12 sm:pb-12">
        <div className="relative rounded-2xl overflow-hidden bg-[#0A0A0C] aspect-[16/10] sm:aspect-[16/8.2] lg:aspect-[16/7.4]">
          {imgFailed ? (
            <div className="absolute inset-0 bg-gradient-to-br from-[#0A0A0C] via-[#1F1F24] to-[#520503] flex items-center justify-center">
              <Droplets className="w-16 h-16 text-white/25" />
            </div>
          ) : (
            <img
              src={HERO_IMAGE}
              alt="Deep blue SUV freshly washed inside a sunlit concrete detailing studio in India"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover object-center"
            />
          )}

          {/* Measured contrast scrim for WCAG AA legibility */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#0A0A0C]/92 via-[#0A0A0C]/50 to-[#0A0A0C]/15"
          />

          <div className="absolute inset-0 flex flex-col justify-end p-6 sm:p-10 lg:p-12">
            <div className="max-w-2xl">
              <div className="flex items-center gap-3 mb-3">
                <span aria-hidden="true" className="h-[2px] w-8 bg-[#DC0600] shrink-0" />
                <p className="text-xs sm:text-sm font-medium text-zinc-200 tracking-wide">
                  {eyebrow}
                </p>
              </div>
              <h1
                className="font-display font-bold text-white tracking-tight leading-[1.08] mb-4"
                style={{
                  fontSize: 'clamp(2rem, 4.2vw, 3.5rem)',
                  textWrap: 'balance',
                }}
              >
                {title}
              </h1>
              <p className="text-sm sm:text-base text-zinc-200 leading-relaxed max-w-xl mb-7">
                {subtitle}
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onBookClick}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0A0C]"
                >
                  <span>{primaryCta}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
                {secondaryCta && (
                  <button
                    type="button"
                    onClick={onExploreServices}
                    className="px-2 py-2 text-sm font-medium text-white hover:text-zinc-200 underline underline-offset-4 decoration-white/50 hover:decoration-[#DC0600] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {secondaryCta}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Full-width 4-column service facts row below hero */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-6 pt-8 mt-8 border-t border-zinc-200">
          {SERVICE_FACTS.map((fact) => (
            <div key={fact.label}>
              <p className="font-display text-2xl font-bold text-[#0A0A0C] tabular-nums tracking-tight">
                {fact.value}
              </p>
              <p className="text-sm font-medium text-[#0A0A0C] mt-0.5">{fact.label}</p>
              <p className="text-xs text-zinc-500 mt-0.5 leading-snug">{fact.detail}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
