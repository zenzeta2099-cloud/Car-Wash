import { MEMBERSHIP_PLANS, SERVICES, STUDIO_GARAGES } from './catalog';
import type {
  MembershipPlan,
  MembershipPlanRecord,
  PublicServiceRecord,
  ServiceDefinition,
  ServiceId,
  SiteContent,
  StudioGarage,
} from './types';

export type SiteContentInput = Omit<SiteContent, 'updatedAt'>;
export type PublicServiceInput = Omit<PublicServiceRecord, 'id' | 'updatedAt'> & { id?: string };
export type MembershipPlanInput = Omit<MembershipPlanRecord, 'id' | 'updatedAt'> & { id?: string };
export type StudioGarageInput = Omit<StudioGarage, 'id'> & { id?: string };

export const DEFAULT_SITE_CONTENT: SiteContentInput = {
  heroEyebrow: 'Doorstep foam care · Monsoon underbody bays · Studio ceramic',
  heroTitle: 'Showroom-grade car care at your society parking bay',
  heroSubtitle:
    'Book trained detailers for hatchbacks, sedans, SUVs, and EVs across six Indian metros. Upfront INR pricing with GST invoices and live wash updates.',
  heroPrimaryCta: 'Book a Doorstep Wash',
  heroSecondaryCta: 'View services & INR rates',
  aboutEyebrow: 'About Evolution Auto Care',
  aboutTitle: 'Modern car care built for Indian apartments, driveways, and monsoons',
  aboutBody:
    'Evolution was founded to replace harsh morning cloth-wiping and inconsistent roadside washes with safe, predictable, and water-conscious detailing. Whether your car is parked in a gated society basement or brought into one of our enclosed studio bays, we treat every surface with paint-safe chemistry and transparent pricing.',
  waterSavedStat: '<500 ml',
  waterSavedLabel: 'Water used per eco basement wash',
  footerTagline:
    'Doorstep foam wash, monsoon underbody rinsing, and studio detailing built for Indian apartments, driveways, and road conditions.',
  copyrightText: 'Evolution Auto Care India. All prices quoted in INR.',
};

const IMAGE_BY_SERVICE_ID: Partial<Record<string, { image: string; imageAlt: string; featured?: boolean }>> =
  SERVICES.reduce<Partial<Record<string, { image: string; imageAlt: string; featured?: boolean }>>>(
    (acc, svc) => {
      if (svc.image) {
        acc[svc.id] = {
          image: svc.image,
          imageAlt: svc.imageAlt || svc.name,
          featured: svc.featured,
        };
      }
      return acc;
    },
    {},
  );

export function recordToServiceDefinition(rec: PublicServiceRecord, index: number): ServiceDefinition {
  const media = IMAGE_BY_SERVICE_ID[rec.id];
  return {
    id: rec.id as ServiceId,
    number: String(index + 1).padStart(2, '0'),
    name: rec.name,
    tagline: rec.tagline,
    description: rec.description,
    durationMinutes: rec.durationMinutes,
    modes: rec.modes.length > 0 ? rec.modes : ['doorstep'],
    highlights: rec.highlights,
    image: media?.image,
    imageAlt: media?.imageAlt,
    featured: media?.featured,
    prices: {
      hatchback: rec.priceHatchback,
      sedan: rec.priceSedan,
      compact_suv: rec.priceCompactSuv,
      suv_mpv: rec.priceSuvMpv,
      luxury: rec.priceLuxury,
    },
  };
}

export function defaultServiceSeeds(): (Omit<PublicServiceRecord, 'updatedAt'>)[] {
  return SERVICES.map((s, idx) => ({
    id: s.id,
    name: s.name,
    tagline: s.tagline,
    description: s.description,
    durationMinutes: s.durationMinutes,
    modes: s.modes,
    highlights: s.highlights,
    priceHatchback: s.prices.hatchback,
    priceSedan: s.prices.sedan,
    priceCompactSuv: s.prices.compact_suv,
    priceSuvMpv: s.prices.suv_mpv,
    priceLuxury: s.prices.luxury,
    sortOrder: idx + 1,
  }));
}

export function recordToMembershipPlan(rec: MembershipPlanRecord): MembershipPlan {
  return {
    id: rec.id,
    name: rec.name,
    audience: rec.audience,
    description: rec.description,
    monthlyPrice: rec.monthlyPrice,
    validityPeriod: rec.validityPeriod,
    billingSuffix: rec.billingSuffix,
    washesPerMonth: rec.washesPerMonth,
    features: rec.features,
    recommended: rec.recommended,
    isActive: rec.isActive,
    sortOrder: rec.sortOrder,
  };
}

export function defaultPlanSeeds(): Omit<MembershipPlanRecord, 'updatedAt'>[] {
  return MEMBERSHIP_PLANS.map((p, idx) => ({
    id: p.id,
    name: p.name,
    audience: p.audience,
    description: p.description || '',
    monthlyPrice: p.monthlyPrice,
    validityPeriod: p.validityPeriod || 'Monthly (30 days)',
    billingSuffix: p.billingSuffix || '/ month',
    washesPerMonth: p.washesPerMonth,
    features: p.features,
    recommended: Boolean(p.recommended),
    isActive: p.isActive !== false,
    sortOrder: p.sortOrder ?? idx + 1,
  }));
}

export function defaultStudioGarageSeeds(): StudioGarage[] {
  return STUDIO_GARAGES;
}
