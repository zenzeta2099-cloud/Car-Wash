import type { Timestamp } from 'firebase/firestore';

export type IndianCity =
  | 'Bengaluru'
  | 'Mumbai'
  | 'Delhi NCR'
  | 'Pune'
  | 'Hyderabad'
  | 'Chennai';

export type VehicleType =
  | 'hatchback'
  | 'sedan'
  | 'compact_suv'
  | 'suv_mpv'
  | 'luxury';

export type FuelType = 'petrol' | 'diesel' | 'cng' | 'ev' | 'hybrid';

export type GarageType = 'home' | 'apartment' | 'office' | 'villa' | 'fleet';

export type WaterAccess = 'tap_available' | 'waterless_only' | 'power_and_water';

export type CustomerType = 'residential' | 'society' | 'commercial';

export type ServiceId =
  | 'waterless_express'
  | 'snow_foam'
  | 'monsoon_underbody'
  | 'interior_steam'
  | 'hard_water_clarity'
  | 'ceramic_shield';

export type ServiceMode = 'doorstep' | 'studio';

export type SlotTime =
  | '07:00 AM'
  | '09:00 AM'
  | '11:30 AM'
  | '02:00 PM'
  | '04:30 PM'
  | '06:30 PM';

export type PaymentMethod = 'upi' | 'card' | 'pay_after_wash';

export type BookingStatus =
  | 'scheduled'
  | 'washer_assigned'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export type MembershipPlanId = string;

export type NotificationCategory =
  | 'booking'
  | 'washer'
  | 'invoice'
  | 'reminder'
  | 'system';

export type NotificationChannel = 'in_app' | 'push' | 'whatsapp' | 'sms' | 'email';

export type PortalMode = 'customer' | 'employee' | 'admin';

export type EmployeePermission =
  | 'wash_queue'
  | 'manage_bookings'
  | 'schedule'
  | 'customers';

export type EmployeePortalTab = 'bookings' | 'schedule' | 'customers';

export type AdminPortalTab =
  | 'bookings'
  | 'employees'
  | 'roles'
  | 'customers'
  | 'content'
  | 'admin_services'
  | 'admin_plans'
  | 'admin_garages'
  | 'settings'
  | 'services'
  | 'book'
  | 'garage'
  | 'user_bookings'
  | 'plans'
  | 'notifications'
  | 'account';

export type PublicPageId = 'home' | 'about' | 'services' | 'contact';

export type ActiveTab =
  | 'services'
  | 'book'
  | 'garage'
  | 'bookings'
  | 'plans'
  | 'notifications'
  | 'account'
  | 'about'
  | 'contact';

export interface EmployeeRole {
  id: string;
  name: string;
  description: string;
  permissions: EmployeePermission[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface EmployeeRecord {
  id: string;
  email: string;
  displayName: string;
  phone: string;
  roleId: string;
  roleName: string;
  permissions: EmployeePermission[];
  isActive: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface SystemSettings {
  businessName: string;
  supportEmail: string;
  supportPhone: string;
  operatingHoursStart: string;
  operatingHoursEnd: string;
  gstRatePercent: number;
  defaultWasherName: string;
  bookingsEnabled: boolean;
  autoNotifyCustomers: boolean;
  maintenanceMessage: string;
  updatedAt: Timestamp;
}

export interface SiteContent {
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  aboutEyebrow: string;
  aboutTitle: string;
  aboutBody: string;
  waterSavedStat: string;
  waterSavedLabel: string;
  footerTagline: string;
  copyrightText: string;
  updatedAt: Timestamp;
}

export interface PublicServiceRecord {
  id: string;
  name: string;
  tagline: string;
  description: string;
  durationMinutes: number;
  modes: ServiceMode[];
  highlights: string[];
  priceHatchback: number;
  priceSedan: number;
  priceCompactSuv: number;
  priceSuvMpv: number;
  priceLuxury: number;
  sortOrder: number;
  updatedAt: Timestamp;
}

export interface MembershipPlanRecord {
  id: string;
  name: string;
  audience: string;
  description: string;
  monthlyPrice: number;
  validityPeriod: string;
  billingSuffix: string;
  washesPerMonth: string;
  features: string[];
  recommended: boolean;
  isActive: boolean;
  sortOrder: number;
  updatedAt: Timestamp;
}

export interface NotificationPrefs {
  notifyBookingConfirm: boolean;
  notifyWasherAssigned: boolean;
  notifyWashProgress: boolean;
  notifyInvoiceReady: boolean;
  notifyReminders: boolean;
  notifyWhatsApp: boolean;
  notifySms: boolean;
  notifyBrowserPush: boolean;
}

export interface UserProfile extends NotificationPrefs {
  userId: string;
  displayName: string;
  email: string;
  phone: string;
  altPhone: string;
  customerType: CustomerType;
  gstin: string;
  defaultState?: string;
  defaultCity: string;
  defaultArea: string;
  defaultAddress: string;
  defaultPincode: string;
  photoUrl?: string;
  isRegistered: boolean;
  membershipPlan: MembershipPlanId;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface UserAvatar {
  dataUrl: string;
  updatedAt: Timestamp;
}

export interface Garage {
  id: string;
  ownerId: string;
  name: string;
  garageType: GarageType;
  city: IndianCity;
  area: string;
  address: string;
  pincode: string;
  parkingBay: string;
  waterAccess: WaterAccess;
  isDefault: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Vehicle {
  id: string;
  ownerId: string;
  garageId: string;
  plateNumber: string;
  make: string;
  model: string;
  vehicleType: VehicleType;
  fuelType: FuelType;
  color: string;
  nickname: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Booking {
  id: string;
  bookingNumber?: string;
  userId: string;
  customerName: string;
  customerPhone: string;
  customerGstin: string;
  garageId: string;
  garageName: string;
  vehicleId: string;
  vehicleLabel: string;
  plateNumber: string;
  vehicleType: VehicleType;
  serviceId: ServiceId;
  serviceName: string;
  mode: ServiceMode;
  addOns: string[];
  state?: string;
  city: string;
  area: string;
  address: string;
  pincode: string;
  slotDate: string;
  slotTime: SlotTime;
  paymentMethod: PaymentMethod;
  basePrice: number;
  addOnTotal: number;
  gstAmount: number;
  totalAmount: number;
  status: BookingStatus;
  washerName: string;
  notes: string;
  rating: number;
  reviewText: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  body: string;
  category: NotificationCategory;
  bookingId: string;
  bookingNumber?: string;
  channel: NotificationChannel;
  isRead: boolean;
  createdAt: Timestamp;
}

export interface ServiceDefinition {
  id: ServiceId;
  number: string;
  name: string;
  tagline: string;
  description: string;
  durationMinutes: number;
  modes: ServiceMode[];
  highlights: string[];
  image?: string;
  imageAlt?: string;
  prices: Record<VehicleType, number>;
  featured?: boolean;
}

export interface StudioGarage {
  id: string;
  name: string;
  city: IndianCity;
  area: string;
  address: string;
  pincode: string;
  phone: string;
  hours: string;
  bayType: string;
  serviceIds: ServiceId[];
}

export interface AddOnDefinition {
  id: string;
  name: string;
  description: string;
  price: number;
  durationMinutes: number;
}

export interface MembershipPlan {
  id: string;
  name: string;
  audience: string;
  description?: string;
  monthlyPrice: number;
  validityPeriod?: string;
  billingSuffix?: string;
  washesPerMonth: string;
  features: string[];
  recommended?: boolean;
  isActive?: boolean;
  sortOrder?: number;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}
