import { ArrowRight, Building2, Droplets, ReceiptText, ShieldCheck } from 'lucide-react';
import { CITY_LIST, STUDIO_GARAGES } from '../lib/catalog';
import { DEFAULT_SITE_CONTENT, type SiteContentInput } from '../lib/siteContent';

interface AboutUsViewProps {
  siteContent?: SiteContentInput;
  studioCount?: number;
  gstRatePercent?: number;
  showGaragesButton?: boolean;
  onExploreServices: () => void;
  onBrowseGarages?: () => void;
  onBookClick: () => void;
  onContactClick: () => void;
}

const HIGHLIGHTS = [
  {
    icon: Droplets,
    title: 'RO Water & Zero-Runoff Care',
    description:
      'Waterless basement options use under 500 ml of purified water, while studio washes run soft RO water to prevent borewell scaling.',
  },
  {
    icon: ShieldCheck,
    title: 'Trained & Verified Detailers',
    description:
      'Every crew member follows dual-bucket microfiber routines and pH-neutral foam chemistry designed for Indian clear-coats.',
  },
  {
    icon: ReceiptText,
    title: 'Transparent INR & GST Billing',
    description:
      'Upfront pricing by vehicle class with clear GST tax invoices issued on every completed booking for families and fleets.',
  },
  {
    icon: Building2,
    title: 'Doorstep & Studio Flexibility',
    description:
      'Book an apartment-bay visit for routine upkeep or choose a climate-controlled studio hub for ceramic shields and underbody rinses.',
  },
];

const STEPS = [
  {
    number: '01',
    title: 'Choose your service & garage',
    description:
      'Pick a doorstep or studio service tailored to your vehicle type and select your nearest Evolution hub or saved home garage.',
  },
  {
    number: '02',
    title: 'Schedule your preferred slot',
    description:
      'Select any daily slot from morning to evening. Our detailers arrive equipped with pH-neutral foam, microfiber cloths, and water-safe kits.',
  },
  {
    number: '03',
    title: 'Track live & receive invoice',
    description:
      'Follow wash progress inside your portal, rate your service, and download your itemized GST receipt once completed.',
  },
];

export function AboutUsView({
  siteContent = DEFAULT_SITE_CONTENT,
  studioCount = STUDIO_GARAGES.length,
  gstRatePercent = 18,
  showGaragesButton = false,
  onExploreServices,
  onBrowseGarages,
  onBookClick,
  onContactClick,
}: AboutUsViewProps) {
  return (
    <div className="max-w-[1180px] mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-16">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        <div className="lg:col-span-7 space-y-5">
          <p className="text-xs font-semibold text-[#C80600]">{siteContent.aboutEyebrow}</p>
          <h1
            className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#0A0A0C] leading-[1.1]"
            style={{ textWrap: 'balance' }}
          >
            {siteContent.aboutTitle}
          </h1>
          <p className="text-sm sm:text-base text-zinc-600 leading-relaxed max-w-2xl">
            {siteContent.aboutBody}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={onExploreServices}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 text-sm font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-xl transition-colors cursor-pointer"
            >
              <span>Explore Services</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            {showGaragesButton && onBrowseGarages && (
              <button
                type="button"
                onClick={onBrowseGarages}
                className="inline-flex items-center gap-2 min-h-[44px] px-5 text-sm font-semibold text-[#0A0A0C] bg-white border border-zinc-300 hover:bg-zinc-50 rounded-xl transition-colors cursor-pointer"
              >
                <span>Browse Garages</span>
              </button>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 grid grid-cols-2 gap-4">
          <div className="bg-white border border-zinc-200 rounded-2xl p-5">
            <p className="font-display text-3xl font-bold text-[#0A0A0C] tabular-nums">
              {CITY_LIST.length}
            </p>
            <p className="text-xs text-zinc-600 mt-1">Active Indian cities served daily</p>
          </div>
          <div className="bg-white border border-zinc-200 rounded-2xl p-5">
            <p className="font-display text-3xl font-bold text-[#C80600] tabular-nums">
              {studioCount}
            </p>
            <p className="text-xs text-zinc-600 mt-1">Studio bays &amp; mobile dispatch hubs</p>
          </div>
          <div className="bg-white border border-zinc-200 rounded-2xl p-5">
            <p className="font-display text-3xl font-bold text-[#0A0A0C] tabular-nums">
              {siteContent.waterSavedStat}
            </p>
            <p className="text-xs text-zinc-600 mt-1">{siteContent.waterSavedLabel}</p>
          </div>
          <div className="bg-white border border-zinc-200 rounded-2xl p-5">
            <p className="font-display text-3xl font-bold text-[#15803D] tabular-nums">
              {gstRatePercent}%
            </p>
            <p className="text-xs text-zinc-600 mt-1">Transparent GST tax invoicing</p>
          </div>
        </div>
      </section>

      <section className="space-y-6">
        <div className="max-w-xl">
          <p className="text-xs font-semibold text-[#C80600] mb-1">Why Evolution</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0A0A0C]">
            Every wash engineered for local road conditions
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.title}
                className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-3"
              >
                <div className="w-10 h-10 rounded-xl bg-[#DC0600]/10 text-[#C80600] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-display text-base font-bold text-[#0A0A0C]">{item.title}</h3>
                <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
                  {item.description}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="bg-white border border-zinc-200 rounded-2xl p-6 sm:p-10 space-y-8">
        <div>
          <p className="text-xs font-semibold text-[#C80600] mb-1">How It Works</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0A0A0C]">
            From booking to spotless finish in three steps
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {STEPS.map((step) => (
            <div key={step.number} className="space-y-2.5">
              <span className="font-mono text-sm font-bold text-[#C80600] tabular-nums">
                {step.number}
              </span>
              <h3 className="font-display text-lg font-bold text-[#0A0A0C]">{step.title}</h3>
              <p className="text-sm text-zinc-600 leading-relaxed">{step.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-[#0F0F12] text-white rounded-2xl p-6 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <p className="text-xs font-semibold text-[#FF6B63]">Ready to get started?</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Serving {CITY_LIST.join(', ')}
          </h2>
          <p className="text-sm text-zinc-300 leading-relaxed">
            Book a one-time wash, subscribe to a monthly apartment care plan, or reach out to our team for corporate fleet packages.
          </p>
        </div>

        <div className="flex flex-wrap gap-3 shrink-0">
          <button
            type="button"
            onClick={onBookClick}
            className="min-h-[44px] px-5 text-sm font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-xl transition-colors cursor-pointer"
          >
            Book a Wash
          </button>
          <button
            type="button"
            onClick={onContactClick}
            className="min-h-[44px] px-5 text-sm font-semibold text-white bg-white/10 hover:bg-white/20 rounded-xl transition-colors cursor-pointer"
          >
            Contact Us
          </button>
        </div>
      </section>
    </div>
  );
}
