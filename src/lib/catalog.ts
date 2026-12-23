import type {
  AddOnDefinition,
  BookingStatus,
  CustomerType,
  FuelType,
  GarageType,
  IndianCity,
  MembershipPlan,
  ServiceDefinition,
  SlotTime,
  StudioGarage,
  VehicleType,
  WaterAccess,
} from './types';

export const GARAGE_TYPES: { id: GarageType; label: string; hint: string }[] = [
  { id: 'apartment', label: 'Apartment Society', hint: 'Basement or stilt parking' },
  { id: 'home', label: 'Independent Home', hint: 'Covered driveway or porch' },
  { id: 'office', label: 'Office Campus', hint: 'Corporate bay or tech park' },
  { id: 'villa', label: 'Gated Villa', hint: 'Private garage / courtyard' },
  { id: 'fleet', label: 'Fleet Yard', hint: 'Multiple commercial vehicles' },
];

export const WATER_ACCESS_OPTIONS: { id: WaterAccess; label: string }[] = [
  { id: 'power_and_water', label: 'Power + Water Tap' },
  { id: 'tap_available', label: 'Water Tap Only' },
  { id: 'waterless_only', label: 'Waterless Only (Zero Runoff)' },
];

export const CUSTOMER_TYPES: { id: CustomerType; label: string; description: string }[] = [
  { id: 'residential', label: 'Individual / Family', description: 'Home cars & personal bikes' },
  { id: 'society', label: 'Apartment Resident', description: 'Gated community with gate app' },
  { id: 'commercial', label: 'Business / Fleet', description: 'GSTIN tax invoices enabled' },
];

export const HERO_IMAGE = '/src/assets/images/hero_indian_car_wash_1797917323205.jpg';

export const INDIAN_CITIES: Record<IndianCity, { areas: string[]; samplePincode: string }> = {
  Bengaluru: {
    areas: ['Indiranagar', 'Koramangala', 'HSR Layout', 'Whitefield', 'Jayanagar', 'Hebbal'],
    samplePincode: '560038',
  },
  Mumbai: {
    areas: ['Bandra West', 'Andheri West', 'Powai', 'Lower Parel', 'Juhu', 'Thane West'],
    samplePincode: '400050',
  },
  'Delhi NCR': {
    areas: ['Gurugram DLF Phase 4', 'South Extension', 'Vasant Vihar', 'Noida Sector 62', 'Indirapuram', 'Saket'],
    samplePincode: '122009',
  },
  Pune: {
    areas: ['Baner', 'Koregaon Park', 'Kothrud', 'Hinjewadi', 'Viman Nagar', 'Aundh'],
    samplePincode: '411045',
  },
  Hyderabad: {
    areas: ['Jubilee Hills', 'Banjara Hills', 'Gachibowli', 'Kondapur', 'Madhapur', 'Manikonda'],
    samplePincode: '500033',
  },
  Chennai: {
    areas: ['Adyar', 'Anna Nagar', 'Velachery', 'OMR Sholinganallur', 'Nungambakkam', 'T. Nagar'],
    samplePincode: '600020',
  },
};

export const CITY_LIST = Object.keys(INDIAN_CITIES) as IndianCity[];

export const VEHICLE_TIERS: {
  id: VehicleType;
  label: string;
  examples: string;
}[] = [
  { id: 'hatchback', label: 'Hatchback', examples: 'Swift, i20, Altroz, Baleno' },
  { id: 'sedan', label: 'Sedan', examples: 'City, Verna, Slavia, Virtus' },
  { id: 'compact_suv', label: 'Compact SUV', examples: 'Nexon, Creta, Seltos, Brezza' },
  { id: 'suv_mpv', label: 'SUV / MPV', examples: 'Innova Hycross, XUV700, Fortuner' },
  { id: 'luxury', label: 'Luxury', examples: 'BMW 3 Series, Mercedes GLC, Audi Q5' },
];

export const FUEL_TYPES: { id: FuelType; label: string }[] = [
  { id: 'petrol', label: 'Petrol' },
  { id: 'diesel', label: 'Diesel' },
  { id: 'cng', label: 'CNG' },
  { id: 'ev', label: 'EV' },
  { id: 'hybrid', label: 'Hybrid' },
];

export const SLOT_TIMES: SlotTime[] = [
  '07:00 AM',
  '09:00 AM',
  '11:30 AM',
  '02:00 PM',
  '04:30 PM',
  '06:30 PM',
];

export const SERVICES: ServiceDefinition[] = [
  {
    id: 'snow_foam',
    number: '01',
    name: 'High-Pressure Snow Foam Wash',
    tagline: 'Most booked across apartments & villas',
    description:
      'Thick pH-neutral snow foam lifts fine Indian city dust safely before a dual-bucket microfiber rinse, alloy brush detailing, tyre dressing, and crisp glass finish.',
    durationMinutes: 45,
    modes: ['doorstep', 'studio'],
    highlights: [
      'pH-neutral brass lance snow foam',
      'Two-bucket grit-guard wash method',
      'Interior dry vacuum & dashboard wipe',
    ],
    image: '/src/assets/images/service_snow_foam_1797917324472.jpg',
    imageAlt: 'Pearl-white hatchback covered in thick snow foam during a residential bay wash',
    prices: {
      hatchback: 449,
      sedan: 549,
      compact_suv: 649,
      suv_mpv: 799,
      luxury: 999,
    },
    featured: true,
  },
  {
    id: 'interior_steam',
    number: '02',
    name: 'Interior Deep Vacuum & Dry Steam',
    tagline: 'Removes dust, monsoon dampness & spills',
    description:
      'Full cabin refresh tailored for Indian commutes: AC vent steam sanitization, seat upholstery shampooing, roof liner spot care, and leather conditioning.',
    durationMinutes: 75,
    modes: ['doorstep', 'studio'],
    highlights: [
      '140°C low-moisture dry steam vents',
      'Fabric extraction or leather balm',
      'Floor mat wash & boot vacuum',
    ],
    image: '/src/assets/images/service_interior_steam_1797917323641.jpg',
    imageAlt: 'Detailing technician gently steam cleaning a tan sedan dashboard and steering wheel',
    prices: {
      hatchback: 899,
      sedan: 1099,
      compact_suv: 1299,
      suv_mpv: 1499,
      luxury: 1899,
    },
  },
  {
    id: 'monsoon_underbody',
    number: '03',
    name: 'Monsoon Underbody & Anti-Rust Rinse',
    tagline: 'Built for waterlogged streets & coastal air',
    description:
      'High-pressure chassis and wheel-arch flush clearing red mud, tar, and stagnant rainwater residue, paired with a protective underbody coat check.',
    durationMinutes: 60,
    modes: ['studio'],
    highlights: [
      'Wheel-arch & brake-caliper mud flush',
      'Silencer & lower-arm anti-salt rinse',
      'Hydrophobic glass rain-repellent coat',
    ],
    image: '/src/assets/images/service_monsoon_underbody_1797917325302.jpg',
    imageAlt: 'Compact SUV alloy wheel arch receiving a high-pressure clean water rinse in a tiled bay',
    prices: {
      hatchback: 699,
      sedan: 799,
      compact_suv: 899,
      suv_mpv: 1099,
      luxury: 1399,
    },
  },
  {
    id: 'ceramic_shield',
    number: '04',
    name: 'Ceramic Gloss & 9H Paint Shield',
    tagline: 'Single-stage polish with hydrophobic coat',
    description:
      'Removes light swirl marks from daily apartment dusting and seals paint under a UV-resistant SiO₂ ceramic layer rated for intense Indian summers.',
    durationMinutes: 180,
    modes: ['studio'],
    highlights: [
      'Clay-bar decontamination & iron remover',
      'Machine gloss enhancement polish',
      'SiO₂ water-beading protection coat',
    ],
    image: '/src/assets/images/service_ceramic_gloss_1797917324660.jpg',
    imageAlt: 'Dark metallic SUV bonnet glistening with tight round water beads after ceramic coating',
    prices: {
      hatchback: 4999,
      sedan: 5999,
      compact_suv: 6999,
      suv_mpv: 8499,
      luxury: 11999,
    },
    featured: true,
  },
  {
    id: 'waterless_express',
    number: '05',
    name: 'Express Waterless Eco Shine',
    tagline: 'Zero runoff · Basement-parking approved',
    description:
      'Polymer-encapsulated eco mist requiring under 500 ml of water. Ideal for gated-society rules where wet washing is restricted inside covered bays.',
    durationMinutes: 30,
    modes: ['doorstep'],
    highlights: [
      'Uses under 500 ml RO water total',
      'Zero floor pooling in society basements',
      'Streak-free windshield & ORVM wipe',
    ],
    prices: {
      hatchback: 299,
      sedan: 349,
      compact_suv: 399,
      suv_mpv: 499,
      luxury: 649,
    },
  },
  {
    id: 'hard_water_clarity',
    number: '06',
    name: 'Hard-Water Scale & Glass Clarity',
    tagline: 'Clears borewell stains & highway wiper haze',
    description:
      'Mineral-dissolving treatment specifically formulated for hard borewell water spots across glass, chrome trims, and dark clear-coat panels.',
    durationMinutes: 50,
    modes: ['doorstep', 'studio'],
    highlights: [
      'Borewell calcium scale neutralization',
      'Windshield wiper-track polish',
      'Emblem & chrome trim brightening',
    ],
    prices: {
      hatchback: 599,
      sedan: 699,
      compact_suv: 799,
      suv_mpv: 949,
      luxury: 1199,
    },
  },
];

export const ADD_ONS: AddOnDefinition[] = [
  {
    id: 'rat_repellent',
    name: 'Rat-Repellent Underbody Spray',
    description: 'Non-toxic peppermint & bitter-agent shield for engine wiring harnesses.',
    price: 299,
    durationMinutes: 10,
  },
  {
    id: 'engine_bay',
    name: 'Engine Bay Safe Dressing',
    description: 'Waterless degreaser and matte polymer dressing for plastics & hoses.',
    price: 249,
    durationMinutes: 15,
  },
  {
    id: 'tyre_alloy',
    name: 'Tyre & Alloy Iron Decontamination',
    description: 'Dissolves baked brake dust and restores rich satin rubber finish.',
    price: 199,
    durationMinutes: 10,
  },
  {
    id: 'ozone_sanitize',
    name: 'Ozone Cabin & AC Odour Flush',
    description: 'Removes stale cigarette, pet, or monsoon damp smells inside the cabin.',
    price: 349,
    durationMinutes: 20,
  },
];

export const MEMBERSHIP_PLANS: MembershipPlan[] = [
  {
    id: 'spark',
    name: 'Spark Monthly',
    audience: 'For daily office commuters in apartments',
    description:
      'Consistent doorstep exterior care designed for gated societies with water-saving eco washes.',
    monthlyPrice: 1299,
    validityPeriod: 'Monthly (30 days)',
    billingSuffix: '/ month',
    washesPerMonth: '4 exterior washes / month',
    features: [
      '3 Express Waterless Eco Shines + 1 Snow Foam Wash',
      'Interior dry vacuum on every alternate visit',
      'Priority morning slot booking (7:00 AM & 9:00 AM)',
      'Zero surge charges during festival weekends',
    ],
    isActive: true,
    sortOrder: 1,
  },
  {
    id: 'monsoon',
    name: 'Monsoon Guard',
    audience: 'For SUVs, highway drivers & coastal cities',
    description:
      'Our most popular all-weather package pairing high-pressure foam washes with underbody protection.',
    monthlyPrice: 2199,
    validityPeriod: 'Monthly (30 days)',
    billingSuffix: '/ month',
    washesPerMonth: '4 washes + underbody rinse',
    features: [
      '3 High-Pressure Snow Foam Washes at doorstep',
      '1 Studio Monsoon Underbody & Anti-Rust Rinse',
      'Complimentary windshield rain-repellent coating',
      'Flat 15% off interior steam & add-ons',
    ],
    recommended: true,
    isActive: true,
    sortOrder: 2,
  },
  {
    id: 'studio',
    name: 'Studio Collector',
    audience: 'For luxury sedans, EVs & weekend cars',
    description:
      'Concierge-level RO water washes, cabin sanitization, and studio bay attention for enthusiast vehicles.',
    monthlyPrice: 3899,
    validityPeriod: 'Monthly (30 days)',
    billingSuffix: '/ month',
    washesPerMonth: '4 full care sessions / month',
    features: [
      '4 Snow Foam Washes with deionized RO water',
      'Bi-monthly interior leather & cabin sanitization',
      'Quarterly hard-water scale removal included',
      'Dedicated master detailer & free studio bay pickup',
    ],
    isActive: true,
    sortOrder: 3,
  },
];

export const GST_RATE = 0.18;

export function calculateBookingTotals(
  serviceId: ServiceDefinition['id'],
  vehicleType: VehicleType,
  mode: 'doorstep' | 'studio',
  addOnIds: string[],
  servicesList: ServiceDefinition[] = SERVICES,
  gstRatePercent?: number,
): {
  basePrice: number;
  addOnTotal: number;
  gstAmount: number;
  totalAmount: number;
} {
  const catalog = servicesList.length > 0 ? servicesList : SERVICES;
  const service = catalog.find((s) => s.id === serviceId) ?? catalog[0];
  const base = service.prices[vehicleType];
  // Studio mode includes a small bay prep fee discount of ₹0; doorstep stays transparent
  const modeAdjustment = mode === 'doorstep' ? 0 : 0;
  const basePrice = base + modeAdjustment;
  const addOnTotal = addOnIds.reduce((sum, id) => {
    const found = ADD_ONS.find((a) => a.id === id);
    return sum + (found ? found.price : 0);
  }, 0);
  const taxable = basePrice + addOnTotal;
  const effectiveRate =
    typeof gstRatePercent === 'number' && Number.isFinite(gstRatePercent)
      ? Math.max(0, Math.min(28, gstRatePercent)) / 100
      : GST_RATE;
  const gstAmount = Math.round(taxable * effectiveRate);
  const totalAmount = taxable + gstAmount;
  return { basePrice, addOnTotal, gstAmount, totalAmount };
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export const STATUS_LABELS: Record<BookingStatus, string> = {
  scheduled: 'Confirmed',
  washer_assigned: 'Detailer Assigned',
  in_progress: 'In Progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const STATUS_TONES: Record<BookingStatus, string> = {
  scheduled: 'text-[#3F3F46]',
  washer_assigned: 'text-[#1D4ED8]',
  in_progress: 'text-[#B45309]',
  completed: 'text-[#15803D]',
  cancelled: 'text-[#B91C1C]',
};

export const VEHICLE_YEARS: string[] = Array.from({ length: 27 }, (_, i) =>
  String(2026 - i),
);

export const INDIAN_CAR_CATALOG: Record<string, { name: string; tier: VehicleType }[]> = {
  'Maruti Suzuki': [
    { name: 'Alto K10', tier: 'hatchback' },
    { name: 'WagonR', tier: 'hatchback' },
    { name: 'Swift', tier: 'hatchback' },
    { name: 'Baleno', tier: 'hatchback' },
    { name: 'Ignis', tier: 'hatchback' },
    { name: 'Dzire', tier: 'sedan' },
    { name: 'Ciaz', tier: 'sedan' },
    { name: 'Fronx', tier: 'compact_suv' },
    { name: 'Brezza', tier: 'compact_suv' },
    { name: 'Grand Vitara', tier: 'compact_suv' },
    { name: 'Jimny', tier: 'compact_suv' },
    { name: 'Ertiga', tier: 'suv_mpv' },
    { name: 'XL6', tier: 'suv_mpv' },
    { name: 'Invicto', tier: 'suv_mpv' },
  ],
  Hyundai: [
    { name: 'Grand i10 Nios', tier: 'hatchback' },
    { name: 'i20', tier: 'hatchback' },
    { name: 'Aura', tier: 'sedan' },
    { name: 'Verna', tier: 'sedan' },
    { name: 'Exter', tier: 'compact_suv' },
    { name: 'Venue', tier: 'compact_suv' },
    { name: 'Creta', tier: 'compact_suv' },
    { name: 'Alcazar', tier: 'suv_mpv' },
    { name: 'Tucson', tier: 'suv_mpv' },
    { name: 'Ioniq 5', tier: 'luxury' },
  ],
  Tata: [
    { name: 'Tiago', tier: 'hatchback' },
    { name: 'Altroz', tier: 'hatchback' },
    { name: 'Tigor', tier: 'sedan' },
    { name: 'Punch', tier: 'compact_suv' },
    { name: 'Nexon', tier: 'compact_suv' },
    { name: 'Nexon EV', tier: 'compact_suv' },
    { name: 'Curvv', tier: 'compact_suv' },
    { name: 'Harrier', tier: 'suv_mpv' },
    { name: 'Safari', tier: 'suv_mpv' },
  ],
  Mahindra: [
    { name: 'XUV 3XO', tier: 'compact_suv' },
    { name: 'XUV400 EV', tier: 'compact_suv' },
    { name: 'Thar', tier: 'compact_suv' },
    { name: 'Thar Roxx', tier: 'suv_mpv' },
    { name: 'Bolero Neo', tier: 'suv_mpv' },
    { name: 'Scorpio Classic', tier: 'suv_mpv' },
    { name: 'Scorpio-N', tier: 'suv_mpv' },
    { name: 'XUV700', tier: 'suv_mpv' },
    { name: 'BE 6', tier: 'compact_suv' },
    { name: 'XEV 9e', tier: 'suv_mpv' },
  ],
  Honda: [
    { name: 'Amaze', tier: 'sedan' },
    { name: 'City', tier: 'sedan' },
    { name: 'City e:HEV', tier: 'sedan' },
    { name: 'Elevate', tier: 'compact_suv' },
  ],
  Toyota: [
    { name: 'Glanza', tier: 'hatchback' },
    { name: 'Taisor', tier: 'compact_suv' },
    { name: 'Hyryder', tier: 'compact_suv' },
    { name: 'Rumion', tier: 'suv_mpv' },
    { name: 'Innova Crysta', tier: 'suv_mpv' },
    { name: 'Innova Hycross', tier: 'suv_mpv' },
    { name: 'Fortuner', tier: 'suv_mpv' },
    { name: 'Camry', tier: 'luxury' },
  ],
  Kia: [
    { name: 'Sonet', tier: 'compact_suv' },
    { name: 'Seltos', tier: 'compact_suv' },
    { name: 'Syros', tier: 'compact_suv' },
    { name: 'Carens', tier: 'suv_mpv' },
    { name: 'Carnival', tier: 'luxury' },
    { name: 'EV6', tier: 'luxury' },
  ],
  Volkswagen: [
    { name: 'Polo', tier: 'hatchback' },
    { name: 'Virtus', tier: 'sedan' },
    { name: 'Taigun', tier: 'compact_suv' },
    { name: 'Tiguan', tier: 'suv_mpv' },
  ],
  Skoda: [
    { name: 'Slavia', tier: 'sedan' },
    { name: 'Kushaq', tier: 'compact_suv' },
    { name: 'Kylaq', tier: 'compact_suv' },
    { name: 'Kodiaq', tier: 'luxury' },
  ],
  MG: [
    { name: 'Comet EV', tier: 'hatchback' },
    { name: 'Astor', tier: 'compact_suv' },
    { name: 'Windsor EV', tier: 'compact_suv' },
    { name: 'ZS EV', tier: 'compact_suv' },
    { name: 'Hector', tier: 'suv_mpv' },
    { name: 'Gloster', tier: 'suv_mpv' },
  ],
  Renault: [
    { name: 'Kwid', tier: 'hatchback' },
    { name: 'Triber', tier: 'suv_mpv' },
    { name: 'Kiger', tier: 'compact_suv' },
  ],
  Nissan: [
    { name: 'Magnite', tier: 'compact_suv' },
    { name: 'X-Trail', tier: 'suv_mpv' },
  ],
  Jeep: [
    { name: 'Compass', tier: 'compact_suv' },
    { name: 'Meridian', tier: 'suv_mpv' },
  ],
  BMW: [
    { name: '2 Series Gran Coupe', tier: 'luxury' },
    { name: '3 Series', tier: 'luxury' },
    { name: '5 Series', tier: 'luxury' },
    { name: 'X1', tier: 'luxury' },
    { name: 'X3', tier: 'luxury' },
    { name: 'X5', tier: 'luxury' },
    { name: 'iX1', tier: 'luxury' },
  ],
  'Mercedes-Benz': [
    { name: 'A-Class Limousine', tier: 'luxury' },
    { name: 'C-Class', tier: 'luxury' },
    { name: 'E-Class', tier: 'luxury' },
    { name: 'GLA', tier: 'luxury' },
    { name: 'GLC', tier: 'luxury' },
    { name: 'GLE', tier: 'luxury' },
  ],
  Audi: [
    { name: 'A4', tier: 'luxury' },
    { name: 'A6', tier: 'luxury' },
    { name: 'Q3', tier: 'luxury' },
    { name: 'Q5', tier: 'luxury' },
    { name: 'Q7', tier: 'luxury' },
  ],
};

export const POPULAR_INDIAN_MAKES = Object.keys(INDIAN_CAR_CATALOG);

export const ADMIN_WASHER_NAMES = [
  'Rajesh Kumar',
  'Vikram Sharma',
  'Arjun Menon',
  'Santosh Patil',
  'Imran Sheikh',
  'Karthik Nair',
];

export const STUDIO_GARAGES: StudioGarage[] = [
  {
    id: 'blr-indiranagar',
    name: 'Evolution Studio · Indiranagar',
    city: 'Bengaluru',
    area: 'Indiranagar',
    address: '100 Feet Road, Near CMH Metro Station, Defence Colony',
    pincode: '560038',
    phone: '+91 8041239001',
    hours: '6:30 AM – 8:30 PM',
    bayType: '3 Enclosed Studio Bays + Doorstep Hub',
    serviceIds: ['snow_foam', 'interior_steam', 'monsoon_underbody', 'ceramic_shield', 'waterless_express', 'hard_water_clarity'],
  },
  {
    id: 'blr-hsr',
    name: 'Evolution Hub · HSR Layout',
    city: 'Bengaluru',
    area: 'HSR Layout',
    address: '27th Main Road, Sector 1, Opposite Agara Lake',
    pincode: '560102',
    phone: '+91 8041239002',
    hours: '6:30 AM – 8:30 PM',
    bayType: '2 Hydraulic Lift Bays + Eco Mobile Vans',
    serviceIds: ['snow_foam', 'interior_steam', 'monsoon_underbody', 'waterless_express', 'hard_water_clarity'],
  },
  {
    id: 'mum-bandra',
    name: 'Evolution Studio · Bandra West',
    city: 'Mumbai',
    area: 'Bandra West',
    address: 'Linking Road, Lane 14, Near National College',
    pincode: '400050',
    phone: '+91 2241239011',
    hours: '7:00 AM – 8:30 PM',
    bayType: '2 Climate-Controlled Ceramic Bays',
    serviceIds: ['snow_foam', 'interior_steam', 'monsoon_underbody', 'ceramic_shield', 'hard_water_clarity'],
  },
  {
    id: 'mum-powai',
    name: 'Evolution Hub · Powai',
    city: 'Mumbai',
    area: 'Powai',
    address: 'Central Avenue, Hiranandani Gardens, Near Galleria',
    pincode: '400076',
    phone: '+91 2241239012',
    hours: '6:30 AM – 8:30 PM',
    bayType: 'Apartment Waterless Dispatch + Express Bay',
    serviceIds: ['snow_foam', 'interior_steam', 'waterless_express', 'hard_water_clarity'],
  },
  {
    id: 'del-gurugram',
    name: 'Evolution Studio · Gurugram DLF Phase 4',
    city: 'Delhi NCR',
    area: 'Gurugram DLF Phase 4',
    address: 'Hamilton Court Road, Near Supermart 1',
    pincode: '122009',
    phone: '+91 1244129021',
    hours: '6:30 AM – 8:30 PM',
    bayType: '3 Detailing Bays + Underbody Ramp',
    serviceIds: ['snow_foam', 'interior_steam', 'monsoon_underbody', 'ceramic_shield', 'waterless_express', 'hard_water_clarity'],
  },
  {
    id: 'del-noida',
    name: 'Evolution Hub · Noida Sector 62',
    city: 'Delhi NCR',
    area: 'Noida Sector 62',
    address: 'B-Block Market Road, Near Electronic City Metro',
    pincode: '201309',
    phone: '+91 1204129022',
    hours: '7:00 AM – 8:00 PM',
    bayType: 'Society Fleet Hub + 2 Wet Wash Bays',
    serviceIds: ['snow_foam', 'interior_steam', 'waterless_express', 'hard_water_clarity'],
  },
  {
    id: 'pun-baner',
    name: 'Evolution Studio · Baner',
    city: 'Pune',
    area: 'Baner',
    address: 'High Street Annexe, Balewadi Phata Link Road',
    pincode: '411045',
    phone: '+91 2041239031',
    hours: '6:30 AM – 8:30 PM',
    bayType: '2 Foam & Ceramic Bays + Mobile Crew',
    serviceIds: ['snow_foam', 'interior_steam', 'monsoon_underbody', 'ceramic_shield', 'waterless_express'],
  },
  {
    id: 'pun-kp',
    name: 'Evolution Hub · Koregaon Park',
    city: 'Pune',
    area: 'Koregaon Park',
    address: 'North Main Road, Lane 6',
    pincode: '411001',
    phone: '+91 2041239032',
    hours: '7:00 AM – 8:00 PM',
    bayType: 'Express Care Bay + Doorstep Dispatch',
    serviceIds: ['snow_foam', 'interior_steam', 'waterless_express', 'hard_water_clarity'],
  },
  {
    id: 'hyd-jubilee',
    name: 'Evolution Studio · Jubilee Hills',
    city: 'Hyderabad',
    area: 'Jubilee Hills',
    address: 'Road No. 36, Opposite Peddamma Temple Metro',
    pincode: '500033',
    phone: '+91 4041239041',
    hours: '6:30 AM – 8:30 PM',
    bayType: '3 Luxury Detailing Bays + Steam Room',
    serviceIds: ['snow_foam', 'interior_steam', 'monsoon_underbody', 'ceramic_shield', 'hard_water_clarity'],
  },
  {
    id: 'hyd-gachibowli',
    name: 'Evolution Hub · Gachibowli',
    city: 'Hyderabad',
    area: 'Gachibowli',
    address: 'Financial District Approach Road, Nanakramguda',
    pincode: '500032',
    phone: '+91 4041239042',
    hours: '6:30 AM – 8:30 PM',
    bayType: 'Corporate Campus & Apartment Eco Hub',
    serviceIds: ['snow_foam', 'interior_steam', 'waterless_express', 'hard_water_clarity'],
  },
  {
    id: 'chn-adyar',
    name: 'Evolution Studio · Adyar',
    city: 'Chennai',
    area: 'Adyar',
    address: 'LB Road, Near Indira Nagar MRTS Station',
    pincode: '600020',
    phone: '+91 4441239051',
    hours: '6:30 AM – 8:30 PM',
    bayType: 'Anti-Rust Coastal Care Bay + Ceramic Studio',
    serviceIds: ['snow_foam', 'interior_steam', 'monsoon_underbody', 'ceramic_shield', 'hard_water_clarity'],
  },
  {
    id: 'chn-annanagar',
    name: 'Evolution Hub · Anna Nagar',
    city: 'Chennai',
    area: 'Anna Nagar',
    address: '2nd Avenue Main Road, Near Roundtana',
    pincode: '600040',
    phone: '+91 4441239052',
    hours: '7:00 AM – 8:30 PM',
    bayType: '2 Express Bays + Hard-Water Treatment Unit',
    serviceIds: ['snow_foam', 'interior_steam', 'waterless_express', 'hard_water_clarity'],
  },
];
