import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CalendarCheck,
  Check,
  Copy,
  Eye,
  EyeOff,
  FileEdit,
  KeyRound,
  Mail,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Repeat,
  Search,
  Settings,
  Sparkles,
  Trash2,
  UserCog,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  ADMIN_WASHER_NAMES,
  CITY_LIST,
  MEMBERSHIP_PLANS,
  SLOT_TIMES,
  STATUS_LABELS,
  STATUS_TONES,
  formatINR,
} from '../lib/catalog';
import { generateSecurePassword, type ProvisionAuthResult } from '../lib/firebase';
import {
  EMPLOYEE_PERMISSION_DEFS,
  PERMISSION_LABEL_BY_ID,
  sanitizePermissions,
} from '../lib/rbac';
import {
  DEFAULT_SITE_CONTENT,
  type MembershipPlanInput,
  type PublicServiceInput,
  type SiteContentInput,
  type StudioGarageInput,
} from '../lib/siteContent';
import type {
  AdminPortalTab,
  Booking,
  BookingStatus,
  CustomerType,
  EmployeePermission,
  EmployeeRecord,
  EmployeeRole,
  IndianCity,
  MembershipPlanId,
  MembershipPlanRecord,
  PublicServiceRecord,
  ServiceId,
  ServiceMode,
  SlotTime,
  StudioGarage,
  SystemSettings,
  UserProfile,
} from '../lib/types';
import {
  VALIDATION_LIMITS,
  clampText,
  getBookingDisplayId,
  isValidIndianPhone,
  isValidIndianPincode,
  isValidSlotDate,
  normalizePhone,
} from '../lib/validation';

export interface RoleInput {
  id?: string;
  name: string;
  description: string;
  permissions: EmployeePermission[];
}

export interface EmployeeInput {
  id?: string;
  email: string;
  displayName: string;
  phone: string;
  roleId: string;
  roleName: string;
  permissions: EmployeePermission[];
  isActive: boolean;
  initialPassword?: string;
}

export interface AdminBookingUpdateInput {
  status: BookingStatus;
  washerName: string;
  slotDate: string;
  slotTime: SlotTime;
  address: string;
  pincode: string;
  notes: string;
}

export interface AdminCustomerUpdateInput {
  displayName: string;
  phone: string;
  customerType: CustomerType;
  defaultCity: string;
  defaultArea: string;
  defaultAddress: string;
  defaultPincode: string;
  membershipPlan: MembershipPlanId;
}

export type SystemSettingsInput = Omit<SystemSettings, 'updatedAt'>;

interface AdminPortalViewProps {
  activeTab: AdminPortalTab;
  bookings: Booking[];
  customers: UserProfile[];
  employees: EmployeeRecord[];
  roles: EmployeeRole[];
  systemSettings: SystemSettingsInput;
  siteContent: SiteContentInput;
  serviceRecords: PublicServiceRecord[];
  planRecords: MembershipPlanRecord[];
  studioGarages: StudioGarage[];
  loading: boolean;
  onUpdateBookingStatus: (
    bookingId: string,
    status: BookingStatus,
    washerName: string,
  ) => Promise<void>;
  onUpdateBooking: (bookingId: string, input: AdminBookingUpdateInput) => Promise<void>;
  onDeleteBooking: (bookingId: string) => Promise<void>;
  onUpdateCustomer: (userId: string, input: AdminCustomerUpdateInput) => Promise<void>;
  onDeleteCustomer: (userId: string) => Promise<void>;
  onSaveEmployee: (input: EmployeeInput) => Promise<ProvisionAuthResult | void>;
  onSendEmployeeReset: (email: string) => Promise<void>;
  onToggleEmployeeActive: (employee: EmployeeRecord) => Promise<void>;
  onDeleteEmployee: (employeeId: string) => Promise<void>;
  onSaveRole: (input: RoleInput) => Promise<void>;
  onDeleteRole: (roleId: string) => Promise<void>;
  onSeedStarterRoles: () => Promise<void>;
  onSaveSystemSettings: (input: SystemSettingsInput) => Promise<void>;
  onSaveSiteContent: (input: SiteContentInput) => Promise<void>;
  onSavePublicService: (input: PublicServiceInput) => Promise<void>;
  onDeletePublicService: (serviceId: string) => Promise<void>;
  onSeedDefaultServices: () => Promise<void>;
  onSavePlan: (input: MembershipPlanInput) => Promise<void>;
  onDeletePlan: (planId: string) => Promise<void>;
  onSeedDefaultPlans: () => Promise<void>;
  onSaveStudioGarage: (input: StudioGarageInput) => Promise<void>;
  onDeleteStudioGarage: (garageId: string) => Promise<void>;
  onSeedDefaultStudioGarages: () => Promise<void>;
}

const CUSTOM_ROLE_VALUE = '__custom__';
const ALL_STATUSES: BookingStatus[] = [
  'scheduled',
  'washer_assigned',
  'in_progress',
  'completed',
  'cancelled',
];

function slugifyId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
}

export function AdminPortalView({
  activeTab,
  bookings,
  customers,
  employees,
  roles,
  systemSettings,
  siteContent,
  serviceRecords,
  planRecords,
  studioGarages,
  loading,
  onUpdateBookingStatus,
  onUpdateBooking,
  onDeleteBooking,
  onUpdateCustomer,
  onDeleteCustomer,
  onSaveEmployee,
  onSendEmployeeReset,
  onToggleEmployeeActive,
  onDeleteEmployee,
  onSaveRole,
  onDeleteRole,
  onSeedStarterRoles,
  onSaveSystemSettings,
  onSaveSiteContent,
  onSavePublicService,
  onDeletePublicService,
  onSeedDefaultServices,
  onSavePlan,
  onDeletePlan,
  onSeedDefaultPlans,
  onSaveStudioGarage,
  onDeleteStudioGarage,
  onSeedDefaultStudioGarages,
}: AdminPortalViewProps) {
  // --- Bookings State ---
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'completed' | 'cancelled'>('all');
  const [searchText, setSearchText] = useState('');
  const [washerDrafts, setWasherDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingBookingId, setEditingBookingId] = useState<string | null>(null);
  const [bookingDraft, setBookingDraft] = useState<AdminBookingUpdateInput>({
    status: 'scheduled',
    washerName: '',
    slotDate: '',
    slotTime: '09:00 AM',
    address: '',
    pincode: '',
    notes: '',
  });
  const [bookingEditError, setBookingEditError] = useState('');
  const [bookingSaving, setBookingSaving] = useState(false);
  const [confirmDeleteBookingId, setConfirmDeleteBookingId] = useState<string | null>(null);

  // --- Customers State ---
  const [editingCustomerId, setEditingCustomerId] = useState<string | null>(null);
  const [customerDraft, setCustomerDraft] = useState<AdminCustomerUpdateInput>({
    displayName: '',
    phone: '',
    customerType: 'society',
    defaultCity: 'Bengaluru',
    defaultArea: '',
    defaultAddress: '',
    defaultPincode: '',
    membershipPlan: 'none',
  });
  const [customerEditError, setCustomerEditError] = useState('');
  const [customerSaving, setCustomerSaving] = useState(false);
  const [confirmDeleteCustomerId, setConfirmDeleteCustomerId] = useState<string | null>(null);

  // --- Role Form State ---
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  const [roleName, setRoleName] = useState('');
  const [roleDesc, setRoleDesc] = useState('');
  const [rolePerms, setRolePerms] = useState<EmployeePermission[]>(['wash_queue']);
  const [roleError, setRoleError] = useState('');
  const [roleSaving, setRoleSaving] = useState(false);
  const [seedingRoles, setSeedingRoles] = useState(false);
  const [confirmDeleteRoleId, setConfirmDeleteRoleId] = useState<string | null>(null);

  // --- Employee Form State ---
  const [editingEmpId, setEditingEmpId] = useState<string | null>(null);
  const [empEmail, setEmpEmail] = useState('');
  const [empName, setEmpName] = useState('');
  const [empPhone, setEmpPhone] = useState('');
  const [empRoleId, setEmpRoleId] = useState<string>(CUSTOM_ROLE_VALUE);
  const [empRoleName, setEmpRoleName] = useState('');
  const [empPerms, setEmpPerms] = useState<EmployeePermission[]>(['wash_queue']);
  const [empActive, setEmpActive] = useState(true);
  const [empPasswordMode, setEmpPasswordMode] = useState<'auto' | 'manual'>('auto');
  const [empPassword, setEmpPassword] = useState(() => generateSecurePassword(12));
  const [showEmpPassword, setShowEmpPassword] = useState(true);
  const [copiedEmpPw, setCopiedEmpPw] = useState(false);
  const [issuedCreds, setIssuedCreds] = useState<{
    name: string;
    email: string;
    password: string;
    result?: ProvisionAuthResult;
  } | null>(null);
  const [copiedIssuedCreds, setCopiedIssuedCreds] = useState(false);
  const [empError, setEmpError] = useState('');
  const [empSaving, setEmpSaving] = useState(false);
  const [resettingEmpId, setResettingEmpId] = useState<string | null>(null);
  const [confirmDeleteEmpId, setConfirmDeleteEmpId] = useState<string | null>(null);

  // --- Website Content Form State ---
  const [contentDraft, setContentDraft] = useState<SiteContentInput>(siteContent);
  const [contentError, setContentError] = useState('');
  const [contentSaving, setContentSaving] = useState(false);

  // --- Services Catalog Form State ---
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [svcName, setSvcName] = useState('');
  const [svcTagline, setSvcTagline] = useState('');
  const [svcDesc, setSvcDesc] = useState('');
  const [svcDuration, setSvcDuration] = useState(45);
  const [svcModes, setSvcModes] = useState<ServiceMode[]>(['doorstep']);
  const [svcHighlights, setSvcHighlights] = useState('');
  const [svcPriceHatch, setSvcPriceHatch] = useState(499);
  const [svcPriceSedan, setSvcPriceSedan] = useState(599);
  const [svcPriceCompactSuv, setSvcPriceCompactSuv] = useState(699);
  const [svcPriceSuvMpv, setSvcPriceSuvMpv] = useState(799);
  const [svcPriceLuxury, setSvcPriceLuxury] = useState(1099);
  const [svcSortOrder, setSvcSortOrder] = useState(1);
  const [svcError, setSvcError] = useState('');
  const [svcSaving, setSvcSaving] = useState(false);
  const [seedingServices, setSeedingServices] = useState(false);
  const [confirmDeleteSvcId, setConfirmDeleteSvcId] = useState<string | null>(null);

  // --- Membership Plans Form State ---
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planName, setPlanName] = useState('');
  const [planAudience, setPlanAudience] = useState('');
  const [planDesc, setPlanDesc] = useState('');
  const [planPrice, setPlanPrice] = useState(1499);
  const [planValidity, setPlanValidity] = useState('Monthly (30 days)');
  const [planBillingSuffix, setPlanBillingSuffix] = useState('/ month');
  const [planWashes, setPlanWashes] = useState('4 exterior washes / month');
  const [planFeatures, setPlanFeatures] = useState('');
  const [planRecommended, setPlanRecommended] = useState(false);
  const [planActive, setPlanActive] = useState(true);
  const [planSortOrder, setPlanSortOrder] = useState(1);
  const [planError, setPlanError] = useState('');
  const [planSaving, setPlanSaving] = useState(false);
  const [seedingPlans, setSeedingPlans] = useState(false);
  const [confirmDeletePlanId, setConfirmDeletePlanId] = useState<string | null>(null);

  // --- Studio Garages Form State ---
  const [editingGarageId, setEditingGarageId] = useState<string | null>(null);
  const [gName, setGName] = useState('');
  const [gCity, setGCity] = useState<IndianCity>('Bengaluru');
  const [gArea, setGArea] = useState('');
  const [gAddress, setGAddress] = useState('');
  const [gPincode, setGPincode] = useState('');
  const [gPhone, setGPhone] = useState('');
  const [gHours, setGHours] = useState('07:00 AM – 08:30 PM');
  const [gBayType, setGBayType] = useState('Enclosed Detailing Studio');
  const [gServiceIds, setGServiceIds] = useState<string[]>(['snow_foam']);
  const [gError, setGError] = useState('');
  const [gSaving, setGSaving] = useState(false);
  const [seedingGarages, setSeedingGarages] = useState(false);
  const [confirmDeleteGarageId, setConfirmDeleteGarageId] = useState<string | null>(null);

  // --- System Settings Form State ---
  const [settingsDraft, setSettingsDraft] = useState<SystemSettingsInput>(systemSettings);
  const [settingsError, setSettingsError] = useState('');
  const [settingsSaving, setSettingsSaving] = useState(false);

  useEffect(() => {
    setSettingsDraft(systemSettings);
  }, [systemSettings]);

  useEffect(() => {
    setContentDraft(siteContent);
  }, [siteContent]);

  const stats = useMemo(() => {
    const active = bookings.filter((b) => b.status !== 'completed' && b.status !== 'cancelled').length;
    const completed = bookings.filter((b) => b.status === 'completed').length;
    const revenue = bookings
      .filter((b) => b.status === 'completed')
      .reduce((sum, b) => sum + b.totalAmount, 0);
    return { total: bookings.length, active, completed, revenue };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter === 'active' && (b.status === 'completed' || b.status === 'cancelled')) {
        return false;
      }
      if (statusFilter === 'completed' && b.status !== 'completed') return false;
      if (statusFilter === 'cancelled' && b.status !== 'cancelled') return false;
      if (!q) return true;
      const displayId = getBookingDisplayId(b).toLowerCase();
      return (
        displayId.includes(q) ||
        b.id.toLowerCase().includes(q) ||
        b.customerName.toLowerCase().includes(q) ||
        b.customerPhone.toLowerCase().includes(q) ||
        b.plateNumber.toLowerCase().includes(q) ||
        b.serviceName.toLowerCase().includes(q) ||
        b.garageName.toLowerCase().includes(q) ||
        b.city.toLowerCase().includes(q) ||
        (b.state || '').toLowerCase().includes(q) ||
        b.area.toLowerCase().includes(q)
      );
    });
  }, [bookings, statusFilter, searchText]);

  const filteredCustomers = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.displayName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.defaultCity.toLowerCase().includes(q) ||
        c.defaultArea.toLowerCase().includes(q),
    );
  }, [customers, searchText]);

  const availableServiceOptions = useMemo(() => {
    if (serviceRecords.length > 0) {
      return serviceRecords.map((s) => ({ id: s.id, name: s.name }));
    }
    return [
      { id: 'waterless_express', name: 'Waterless Eco Wash' },
      { id: 'snow_foam', name: 'Signature Snow Foam Wash' },
      { id: 'monsoon_underbody', name: 'Monsoon Underbody Rinse' },
      { id: 'interior_steam', name: 'Interior Steam & Vacuum' },
      { id: 'hard_water_clarity', name: 'Hard-Water Glass Clarity' },
      { id: 'ceramic_shield', name: 'Ceramic Sealant Shield' },
    ];
  }, [serviceRecords]);

  // --- Helpers ---
  function copyText(text: string, onDone: (flag: boolean) => void) {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(text).then(() => {
        onDone(true);
        window.setTimeout(() => onDone(false), 2000);
      });
    }
  }

  function resetRoleForm() {
    setEditingRoleId(null);
    setRoleName('');
    setRoleDesc('');
    setRolePerms(['wash_queue']);
    setRoleError('');
  }

  function startEditRole(role: EmployeeRole) {
    setEditingRoleId(role.id);
    setRoleName(role.name);
    setRoleDesc(role.description);
    setRolePerms(sanitizePermissions(role.permissions));
    setRoleError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function resetEmpForm() {
    setEditingEmpId(null);
    setEmpEmail('');
    setEmpName('');
    setEmpPhone('');
    setEmpRoleId(roles[0]?.id ?? CUSTOM_ROLE_VALUE);
    setEmpRoleName(roles[0]?.name ?? 'Custom Role');
    setEmpPerms(roles[0] ? sanitizePermissions(roles[0].permissions) : ['wash_queue']);
    setEmpActive(true);
    setEmpPasswordMode('auto');
    setEmpPassword(generateSecurePassword(12));
    setShowEmpPassword(true);
    setEmpError('');
  }

  function startEditEmployee(emp: EmployeeRecord) {
    setEditingEmpId(emp.id);
    setEmpEmail(emp.email);
    setEmpName(emp.displayName);
    setEmpPhone(emp.phone);
    const matchingRole = roles.find((r) => r.id === emp.roleId);
    setEmpRoleId(matchingRole ? matchingRole.id : CUSTOM_ROLE_VALUE);
    setEmpRoleName(emp.roleName || (matchingRole ? matchingRole.name : 'Custom Role'));
    setEmpPerms(sanitizePermissions(emp.permissions));
    setEmpActive(emp.isActive);
    setEmpError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function resetServiceForm() {
    setEditingServiceId(null);
    setSvcName('');
    setSvcTagline('');
    setSvcDesc('');
    setSvcDuration(45);
    setSvcModes(['doorstep']);
    setSvcHighlights('');
    setSvcPriceHatch(499);
    setSvcPriceSedan(599);
    setSvcPriceCompactSuv(699);
    setSvcPriceSuvMpv(799);
    setSvcPriceLuxury(1099);
    setSvcSortOrder(serviceRecords.length + 1);
    setSvcError('');
  }

  function startEditService(svc: PublicServiceRecord) {
    setEditingServiceId(svc.id);
    setSvcName(svc.name);
    setSvcTagline(svc.tagline);
    setSvcDesc(svc.description);
    setSvcDuration(svc.durationMinutes);
    setSvcModes(svc.modes.length > 0 ? svc.modes : ['doorstep']);
    setSvcHighlights(svc.highlights.join('\n'));
    setSvcPriceHatch(svc.priceHatchback);
    setSvcPriceSedan(svc.priceSedan);
    setSvcPriceCompactSuv(svc.priceCompactSuv);
    setSvcPriceSuvMpv(svc.priceSuvMpv);
    setSvcPriceLuxury(svc.priceLuxury);
    setSvcSortOrder(svc.sortOrder);
    setSvcError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function resetPlanForm() {
    setEditingPlanId(null);
    setPlanName('');
    setPlanAudience('');
    setPlanDesc('');
    setPlanPrice(1499);
    setPlanValidity('Monthly (30 days)');
    setPlanBillingSuffix('/ month');
    setPlanWashes('4 exterior washes / month');
    setPlanFeatures('');
    setPlanRecommended(false);
    setPlanActive(true);
    setPlanSortOrder(planRecords.length + 1);
    setPlanError('');
  }

  function startEditPlan(p: MembershipPlanRecord) {
    setEditingPlanId(p.id);
    setPlanName(p.name);
    setPlanAudience(p.audience);
    setPlanDesc(p.description);
    setPlanPrice(p.monthlyPrice);
    setPlanValidity(p.validityPeriod);
    setPlanBillingSuffix(p.billingSuffix);
    setPlanWashes(p.washesPerMonth);
    setPlanFeatures(p.features.join('\n'));
    setPlanRecommended(p.recommended);
    setPlanActive(p.isActive);
    setPlanSortOrder(p.sortOrder);
    setPlanError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function resetGarageForm() {
    setEditingGarageId(null);
    setGName('');
    setGCity('Bengaluru');
    setGArea('');
    setGAddress('');
    setGPincode('');
    setGPhone('');
    setGHours('07:00 AM – 08:30 PM');
    setGBayType('Enclosed Detailing Studio');
    setGServiceIds(['snow_foam']);
    setGError('');
  }

  function startEditGarage(g: StudioGarage) {
    setEditingGarageId(g.id);
    setGName(g.name);
    setGCity(g.city);
    setGArea(g.area);
    setGAddress(g.address);
    setGPincode(g.pincode);
    setGPhone(g.phone);
    setGHours(g.hours);
    setGBayType(g.bayType);
    setGServiceIds(g.serviceIds);
    setGError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function togglePerm(
    list: EmployeePermission[],
    perm: EmployeePermission,
    setter: (next: EmployeePermission[]) => void,
  ) {
    if (list.includes(perm)) {
      setter(list.filter((p) => p !== perm));
    } else {
      setter(sanitizePermissions([...list, perm]));
    }
  }

  // --- Submit Handlers ---
  async function handleBookingAction(b: Booking, nextStatus: BookingStatus) {
    const washer = clampText(
      washerDrafts[b.id] ?? (b.washerName || systemSettings.defaultWasherName || ADMIN_WASHER_NAMES[0]),
      VALIDATION_LIMITS.WASHER_MAX,
    );
    setBusyId(b.id);
    try {
      await onUpdateBookingStatus(b.id, nextStatus, washer);
    } finally {
      setBusyId(null);
    }
  }

  function startEditBooking(b: Booking) {
    setEditingBookingId(b.id);
    setBookingDraft({
      status: b.status,
      washerName: b.washerName,
      slotDate: b.slotDate,
      slotTime: b.slotTime,
      address: b.address,
      pincode: b.pincode,
      notes: b.notes,
    });
    setBookingEditError('');
  }

  async function handleSaveBookingEdit(e: FormEvent, bookingId: string) {
    e.preventDefault();
    setBookingEditError('');
    if (!isValidSlotDate(bookingDraft.slotDate)) {
      setBookingEditError('Use YYYY-MM-DD format for the slot date.');
      return;
    }
    if (!isValidIndianPincode(bookingDraft.pincode)) {
      setBookingEditError('Enter a valid 6-digit Indian pincode.');
      return;
    }
    const cleanAddr = clampText(bookingDraft.address, VALIDATION_LIMITS.ADDRESS_MAX);
    if (cleanAddr.length < VALIDATION_LIMITS.ADDRESS_MIN) {
      setBookingEditError('Address must be at least 5 characters.');
      return;
    }
    setBookingSaving(true);
    try {
      await onUpdateBooking(bookingId, {
        ...bookingDraft,
        washerName: clampText(bookingDraft.washerName, VALIDATION_LIMITS.WASHER_MAX),
        address: cleanAddr,
        pincode: bookingDraft.pincode.trim(),
        notes: clampText(bookingDraft.notes, VALIDATION_LIMITS.NOTES_MAX),
      });
      setEditingBookingId(null);
    } catch {
      setBookingEditError('Could not update booking. Please try again.');
    } finally {
      setBookingSaving(false);
    }
  }

  function startEditCustomer(c: UserProfile) {
    setEditingCustomerId(c.userId);
    setCustomerDraft({
      displayName: c.displayName,
      phone: c.phone,
      customerType: c.customerType,
      defaultCity: c.defaultCity,
      defaultArea: c.defaultArea,
      defaultAddress: c.defaultAddress,
      defaultPincode: c.defaultPincode,
      membershipPlan: c.membershipPlan,
    });
    setCustomerEditError('');
  }

  async function handleSaveCustomerEdit(e: FormEvent, userId: string) {
    e.preventDefault();
    setCustomerEditError('');
    const cleanName = clampText(customerDraft.displayName, VALIDATION_LIMITS.NAME_MAX);
    const cleanPhone = customerDraft.phone.trim() ? normalizePhone(customerDraft.phone) : '';
    const cleanPin = customerDraft.defaultPincode.trim();
    if (!cleanName) {
      setCustomerEditError('Customer name is required.');
      return;
    }
    if (cleanPhone && !isValidIndianPhone(cleanPhone)) {
      setCustomerEditError('Enter a valid phone number (10–15 digits) or leave blank.');
      return;
    }
    if (cleanPin && !isValidIndianPincode(cleanPin)) {
      setCustomerEditError('Enter a valid 6-digit Indian pincode or leave blank.');
      return;
    }
    setCustomerSaving(true);
    try {
      await onUpdateCustomer(userId, {
        ...customerDraft,
        displayName: cleanName,
        phone: cleanPhone,
        defaultArea: clampText(customerDraft.defaultArea, VALIDATION_LIMITS.AREA_MAX),
        defaultAddress: clampText(customerDraft.defaultAddress, VALIDATION_LIMITS.ADDRESS_MAX),
        defaultPincode: cleanPin,
      });
      setEditingCustomerId(null);
    } catch {
      setCustomerEditError('Could not update customer details. Please try again.');
    } finally {
      setCustomerSaving(false);
    }
  }

  async function handleRoleSubmit(e: FormEvent) {
    e.preventDefault();
    setRoleError('');
    const cleanName = clampText(roleName, VALIDATION_LIMITS.ROLE_NAME_MAX);
    const cleanDesc = clampText(roleDesc, VALIDATION_LIMITS.ROLE_DESC_MAX);
    const cleanPerms = sanitizePermissions(rolePerms);

    if (cleanName.length < 2) {
      setRoleError('Enter a role name (at least 2 characters).');
      return;
    }

    setRoleSaving(true);
    try {
      await onSaveRole({
        id: editingRoleId ?? undefined,
        name: cleanName,
        description: cleanDesc,
        permissions: cleanPerms,
      });
      resetRoleForm();
    } catch {
      setRoleError('Could not save role. Please try again.');
    } finally {
      setRoleSaving(false);
    }
  }

  async function handleEmployeeSubmit(e: FormEvent) {
    e.preventDefault();
    setEmpError('');
    const cleanEmail = clampText(empEmail.toLowerCase(), VALIDATION_LIMITS.EMAIL_MAX);
    const cleanName = clampText(empName, VALIDATION_LIMITS.NAME_MAX);
    const cleanPhone = empPhone.trim() ? normalizePhone(empPhone) : '';
    const cleanPerms = sanitizePermissions(empPerms);

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setEmpError('Enter a valid employee email address.');
      return;
    }
    if (cleanName.length < 1) {
      setEmpError('Enter the employee display name.');
      return;
    }
    if (cleanPhone && !isValidIndianPhone(cleanPhone)) {
      setEmpError('Enter a valid phone number (10–15 digits) or leave blank.');
      return;
    }
    if (!editingEmpId && empPassword.length < 8) {
      setEmpError('Initial password must be at least 8 characters long.');
      return;
    }

    const selectedRole = empRoleId !== CUSTOM_ROLE_VALUE ? roles.find((r) => r.id === empRoleId) : undefined;
    const resolvedRoleId = selectedRole ? selectedRole.id : '';
    const resolvedRoleName = clampText(
      selectedRole ? selectedRole.name : empRoleName || 'Custom Access',
      VALIDATION_LIMITS.ROLE_NAME_MAX,
    );

    const passwordToProvision = editingEmpId ? undefined : empPassword;

    setEmpSaving(true);
    try {
      const result = await onSaveEmployee({
        id: editingEmpId ?? undefined,
        email: cleanEmail,
        displayName: cleanName,
        phone: cleanPhone,
        roleId: resolvedRoleId,
        roleName: resolvedRoleName,
        permissions: cleanPerms,
        isActive: empActive,
        initialPassword: passwordToProvision,
      });
      if (!editingEmpId && passwordToProvision) {
        setIssuedCreds({
          name: cleanName,
          email: cleanEmail,
          password: passwordToProvision,
          result: result || undefined,
        });
        setCopiedIssuedCreds(false);
      }
      resetEmpForm();
    } catch {
      setEmpError('Could not save employee account. Please try again.');
    } finally {
      setEmpSaving(false);
    }
  }

  async function handleContentSubmit(e: FormEvent) {
    e.preventDefault();
    setContentError('');
    const payload: SiteContentInput = {
      heroEyebrow: clampText(contentDraft.heroEyebrow, 120),
      heroTitle: clampText(contentDraft.heroTitle, 120),
      heroSubtitle: clampText(contentDraft.heroSubtitle, 300),
      heroPrimaryCta: clampText(contentDraft.heroPrimaryCta, 50),
      heroSecondaryCta: clampText(contentDraft.heroSecondaryCta, 50),
      aboutEyebrow: clampText(contentDraft.aboutEyebrow, 80),
      aboutTitle: clampText(contentDraft.aboutTitle, 140),
      aboutBody: clampText(contentDraft.aboutBody, 600),
      waterSavedStat: clampText(contentDraft.waterSavedStat, 30),
      waterSavedLabel: clampText(contentDraft.waterSavedLabel, 80),
      footerTagline: clampText(contentDraft.footerTagline, 240),
      copyrightText: clampText(contentDraft.copyrightText, 120),
    };
    if (payload.heroTitle.length < 2 || payload.aboutTitle.length < 2) {
      setContentError('Hero title and About title are required (at least 2 characters).');
      return;
    }
    if (!payload.heroPrimaryCta) {
      setContentError('Primary CTA button label is required.');
      return;
    }
    setContentSaving(true);
    try {
      await onSaveSiteContent(payload);
    } catch {
      setContentError('Could not save website content. Please try again.');
    } finally {
      setContentSaving(false);
    }
  }

  async function handleServiceSubmit(e: FormEvent) {
    e.preventDefault();
    setSvcError('');
    const cleanName = clampText(svcName, 80);
    if (cleanName.length < 2) {
      setSvcError('Service name must be at least 2 characters.');
      return;
    }
    if (svcModes.length === 0) {
      setSvcError('Select at least one mode (Doorstep or Studio).');
      return;
    }
    const duration = Number(svcDuration);
    if (!Number.isFinite(duration) || duration < 10 || duration > 600) {
      setSvcError('Duration must be between 10 and 600 minutes.');
      return;
    }
    const prices = [
      Number(svcPriceHatch),
      Number(svcPriceSedan),
      Number(svcPriceCompactSuv),
      Number(svcPriceSuvMpv),
      Number(svcPriceLuxury),
    ];
    if (prices.some((p) => !Number.isFinite(p) || p < 100 || p > 50000)) {
      setSvcError('All vehicle tier prices must be between ₹100 and ₹50,000.');
      return;
    }
    const highlights = svcHighlights
      .split(/\r?\n|,/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 6);

    const id = editingServiceId || slugifyId(cleanName) || `service_${Date.now()}`;
    setSvcSaving(true);
    try {
      await onSavePublicService({
        id,
        name: cleanName,
        tagline: clampText(svcTagline, 120),
        description: clampText(svcDesc, 400),
        durationMinutes: Math.round(duration),
        modes: svcModes,
        highlights,
        priceHatchback: Math.round(prices[0]),
        priceSedan: Math.round(prices[1]),
        priceCompactSuv: Math.round(prices[2]),
        priceSuvMpv: Math.round(prices[3]),
        priceLuxury: Math.round(prices[4]),
        sortOrder: Math.max(0, Math.min(999, Math.round(Number(svcSortOrder) || 1))),
      });
      resetServiceForm();
    } catch {
      setSvcError('Could not save service. Please try again.');
    } finally {
      setSvcSaving(false);
    }
  }

  async function handlePlanSubmit(e: FormEvent) {
    e.preventDefault();
    setPlanError('');
    const cleanName = clampText(planName, 80);
    if (cleanName.length < 2) {
      setPlanError('Plan name must be at least 2 characters.');
      return;
    }
    const priceNum = Number(planPrice);
    if (!Number.isFinite(priceNum) || priceNum < 100 || priceNum > 100000) {
      setPlanError('Plan price must be between ₹100 and ₹1,00,000.');
      return;
    }
    const cleanValidity = clampText(planValidity, 40);
    if (cleanValidity.length < 2) {
      setPlanError('Enter a validity period (e.g., Monthly (30 days)).');
      return;
    }
    const cleanSuffix = clampText(planBillingSuffix, 30);
    if (!cleanSuffix) {
      setPlanError('Enter a billing period label (e.g., / month).');
      return;
    }
    const cleanWashes = clampText(planWashes, 80);
    if (!cleanWashes) {
      setPlanError('Enter what is included (e.g., 4 exterior washes / month).');
      return;
    }
    const features = planFeatures
      .split(/\r?\n/)
      .map((f) => f.trim())
      .filter(Boolean)
      .slice(0, 10);

    const id = editingPlanId || slugifyId(cleanName) || `plan_${Date.now()}`;
    setPlanSaving(true);
    try {
      await onSavePlan({
        id,
        name: cleanName,
        audience: clampText(planAudience, 120),
        description: clampText(planDesc, 400),
        monthlyPrice: Math.round(priceNum),
        validityPeriod: cleanValidity,
        billingSuffix: cleanSuffix,
        washesPerMonth: cleanWashes,
        features,
        recommended: planRecommended,
        isActive: planActive,
        sortOrder: Math.max(0, Math.min(999, Math.round(Number(planSortOrder) || 1))),
      });
      resetPlanForm();
    } catch {
      setPlanError('Could not save plan. Please try again.');
    } finally {
      setPlanSaving(false);
    }
  }

  async function handleGarageSubmit(e: FormEvent) {
    e.preventDefault();
    setGError('');
    const cleanName = clampText(gName, 80);
    const cleanArea = clampText(gArea, 80);
    const cleanAddr = clampText(gAddress, 240);
    const cleanPhone = gPhone.trim() ? normalizePhone(gPhone) : '';
    if (cleanName.length < 2) {
      setGError('Garage name must be at least 2 characters.');
      return;
    }
    if (cleanArea.length < 2) {
      setGError('Area name must be at least 2 characters.');
      return;
    }
    if (cleanAddr.length < 5) {
      setGError('Address must be at least 5 characters.');
      return;
    }
    if (!isValidIndianPincode(gPincode)) {
      setGError('Enter a valid 6-digit Indian pincode.');
      return;
    }
    if (cleanPhone && !isValidIndianPhone(cleanPhone)) {
      setGError('Enter a valid phone number (10–15 digits) or leave blank.');
      return;
    }
    const id = editingGarageId || `${slugifyId(gCity)}_${slugifyId(cleanName)}`.slice(0, 80) || `hub_${Date.now()}`;
    setGSaving(true);
    try {
      await onSaveStudioGarage({
        id,
        name: cleanName,
        city: gCity,
        area: cleanArea,
        address: cleanAddr,
        pincode: gPincode.trim(),
        phone: cleanPhone,
        hours: clampText(gHours, 60),
        bayType: clampText(gBayType, 100),
        serviceIds: gServiceIds.slice(0, 12) as ServiceId[],
      });
      resetGarageForm();
    } catch {
      setGError('Could not save garage hub. Please try again.');
    } finally {
      setGSaving(false);
    }
  }

  async function handleSettingsSubmit(e: FormEvent) {
    e.preventDefault();
    setSettingsError('');
    const cleanBiz = clampText(settingsDraft.businessName, VALIDATION_LIMITS.BUSINESS_NAME_MAX);
    const cleanEmail = clampText(settingsDraft.supportEmail, VALIDATION_LIMITS.EMAIL_MAX);
    const cleanPhone = settingsDraft.supportPhone.trim()
      ? normalizePhone(settingsDraft.supportPhone)
      : '';

    if (!cleanBiz) {
      setSettingsError('Business name is required.');
      return;
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setSettingsError('Enter a valid support email.');
      return;
    }
    if (cleanPhone && !isValidIndianPhone(cleanPhone)) {
      setSettingsError('Enter a valid support phone number or leave blank.');
      return;
    }
    const gst = Number(settingsDraft.gstRatePercent);
    if (!Number.isFinite(gst) || gst < 0 || gst > 28) {
      setSettingsError('GST rate must be between 0% and 28%.');
      return;
    }

    setSettingsSaving(true);
    try {
      await onSaveSystemSettings({
        businessName: cleanBiz,
        supportEmail: cleanEmail,
        supportPhone: cleanPhone,
        operatingHoursStart: clampText(settingsDraft.operatingHoursStart, VALIDATION_LIMITS.TIME_MAX),
        operatingHoursEnd: clampText(settingsDraft.operatingHoursEnd, VALIDATION_LIMITS.TIME_MAX),
        gstRatePercent: gst,
        defaultWasherName: clampText(settingsDraft.defaultWasherName, VALIDATION_LIMITS.WASHER_MAX),
        bookingsEnabled: settingsDraft.bookingsEnabled,
        autoNotifyCustomers: settingsDraft.autoNotifyCustomers,
        maintenanceMessage: clampText(settingsDraft.maintenanceMessage, VALIDATION_LIMITS.MESSAGE_MAX),
      });
    } catch {
      setSettingsError('Could not save system settings. Please try again.');
    } finally {
      setSettingsSaving(false);
    }
  }

  // ========================================================================
  // TAB: WEBSITE CONTENT (SYNCED TO PUBLIC WEBSITE)
  // ========================================================================
  if (activeTab === 'content') {
    return (
      <section className="max-w-[960px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
        <div>
          <p className="text-xs font-semibold text-[#C80600] uppercase tracking-wider mb-1">Admin Only · Live Website Sync</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A0A0C] tracking-tight">
            Website content editor
          </h2>
          <p className="text-sm text-zinc-600 mt-1">
            Any changes saved here immediately update the Home, About Us, and Footer sections of the public-facing website.
          </p>
        </div>

        <form
          onSubmit={(e) => void handleContentSubmit(e)}
          className="bg-white border border-zinc-200 rounded-2xl p-5 sm:p-7 space-y-6"
        >
          {contentError && (
            <div role="alert" className="bg-red-50 border border-red-200 text-red-800 rounded-xl px-4 py-3 text-xs font-medium">
              {contentError}
            </div>
          )}

          {/* Hero Section */}
          <div className="space-y-4">
            <h3 className="font-display text-base font-bold text-[#0A0A0C] border-b border-zinc-100 pb-2">
              Home Hero Banner
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1.5 sm:col-span-2">
                <span className="text-xs font-semibold text-zinc-700">Hero Eyebrow Line</span>
                <input
                  type="text"
                  maxLength={120}
                  value={contentDraft.heroEyebrow}
                  onChange={(e) => setContentDraft((p) => ({ ...p, heroEyebrow: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600]"
                />
              </label>
              <label className="space-y-1.5 sm:col-span-2">
                <span className="text-xs font-semibold text-zinc-700">Hero Headline</span>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={contentDraft.heroTitle}
                  onChange={(e) => setContentDraft((p) => ({ ...p, heroTitle: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600]"
                />
              </label>
              <label className="space-y-1.5 sm:col-span-2">
                <span className="text-xs font-semibold text-zinc-700">Hero Subtitle</span>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={contentDraft.heroSubtitle}
                  onChange={(e) => setContentDraft((p) => ({ ...p, heroSubtitle: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600]"
                />
              </label>
              <label className="space-y-1.5">
                <span className="text-xs font-semibold text-zinc-700">Primary CTA Label</span>
                <input
                  type="text"
                  required
                  maxLength={50}
                  value={contentDraft.heroPrimaryCta}
                  onChange={(e) => setContentDraft((p) => ({ ...p, heroPrimaryCta: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600]"
                />
              </label>
              <label className="space-y-1.5">
                <span className="text-xs font-semibold text-zinc-700">Secondary CTA Label</span>
                <input
                  type="text"
                  maxLength={50}
                  value={contentDraft.heroSecondaryCta}
                  onChange={(e) => setContentDraft((p) => ({ ...p, heroSecondaryCta: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600]"
                />
              </label>
            </div>
          </div>

          {/* About Us Section */}
          <div className="space-y-4">
            <h3 className="font-display text-base font-bold text-[#0A0A0C] border-b border-zinc-100 pb-2">
              About Us Page
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1.5 sm:col-span-2">
                <span className="text-xs font-semibold text-zinc-700">About Eyebrow</span>
                <input
                  type="text"
                  maxLength={80}
                  value={contentDraft.aboutEyebrow}
                  onChange={(e) => setContentDraft((p) => ({ ...p, aboutEyebrow: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600]"
                />
              </label>
              <label className="space-y-1.5 sm:col-span-2">
                <span className="text-xs font-semibold text-zinc-700">About Title</span>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={contentDraft.aboutTitle}
                  onChange={(e) => setContentDraft((p) => ({ ...p, aboutTitle: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600]"
                />
              </label>
              <label className="space-y-1.5 sm:col-span-2">
                <span className="text-xs font-semibold text-zinc-700">About Story Copy</span>
                <textarea
                  rows={3}
                  maxLength={600}
                  value={contentDraft.aboutBody}
                  onChange={(e) => setContentDraft((p) => ({ ...p, aboutBody: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600]"
                />
              </label>
              <label className="space-y-1.5">
                <span className="text-xs font-semibold text-zinc-700">Eco Highlight Stat</span>
                <input
                  type="text"
                  maxLength={30}
                  value={contentDraft.waterSavedStat}
                  onChange={(e) => setContentDraft((p) => ({ ...p, waterSavedStat: e.target.value }))}
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600]"
                />
              </label>
              <label className="space-y-1.5">
                <span className="text-xs font-semibold text-zinc-700">Eco Stat Caption</span>
                <input
                  type="text"
                  maxLength={80}
                  value={contentDraft.waterSavedLabel}
                  onChange={(e) => setContentDraft((p) => ({ ...p, waterSavedLabel: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600]"
                />
              </label>
            </div>
          </div>

          {/* Footer Section */}
          <div className="space-y-4">
            <h3 className="font-display text-base font-bold text-[#0A0A0C] border-b border-zinc-100 pb-2">
              Footer &amp; Legal Line
            </h3>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-zinc-700">Footer Description</span>
              <textarea
                rows={2}
                maxLength={240}
                value={contentDraft.footerTagline}
                onChange={(e) => setContentDraft((p) => ({ ...p, footerTagline: e.target.value }))}
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600]"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-zinc-700">Copyright Text</span>
              <input
                type="text"
                maxLength={120}
                value={contentDraft.copyrightText}
                onChange={(e) => setContentDraft((p) => ({ ...p, copyrightText: e.target.value }))}
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600]"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => setContentDraft(DEFAULT_SITE_CONTENT)}
              className="min-h-[42px] px-4 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg cursor-pointer"
            >
              Reset to Defaults
            </button>
            <button
              type="submit"
              disabled={contentSaving}
              className="inline-flex items-center gap-2 min-h-[42px] px-5 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg cursor-pointer disabled:opacity-60"
            >
              <FileEdit className="w-4 h-4" />
              <span>{contentSaving ? 'Publishing...' : 'Publish Content Changes'}</span>
            </button>
          </div>
        </form>
      </section>
    );
  }

  // ========================================================================
  // TAB: SERVICES CATALOG (SYNCED TO WEBSITE & BOOKING FLOW)
  // ========================================================================
  if (activeTab === 'admin_services') {
    return (
      <section className="max-w-[1180px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#C80600] uppercase tracking-wider mb-1">Admin Only · Live Catalog Sync</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A0A0C] tracking-tight">
              Services &amp; INR pricing
            </h2>
            <p className="text-sm text-zinc-600 mt-1">
              Create, edit, or delete services. Saved services automatically sync to the public Services page and booking flow.
            </p>
          </div>
          <button
            type="button"
            disabled={seedingServices}
            onClick={() => {
              setSeedingServices(true);
              void onSeedDefaultServices().finally(() => setSeedingServices(false));
            }}
            className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 text-xs font-semibold text-[#0A0A0C] bg-white border border-zinc-300 hover:bg-zinc-50 rounded-lg cursor-pointer disabled:opacity-60 shrink-0"
          >
            <Sparkles className="w-4 h-4 text-[#DC0600]" />
            <span>{seedingServices ? 'Loading...' : 'Load Default Services'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={(e) => void handleServiceSubmit(e)}
            className="lg:col-span-5 bg-white border border-zinc-200 rounded-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#0A0A0C]">
                {editingServiceId ? 'Edit service' : 'Add new service'}
              </h3>
              {editingServiceId && (
                <button
                  type="button"
                  onClick={resetServiceForm}
                  className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-[#0A0A0C] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel
                </button>
              )}
            </div>

            {svcError && (
              <div role="alert" className="bg-red-50 border border-red-200 text-red-800 rounded-xl px-3.5 py-2.5 text-xs font-medium">
                {svcError}
              </div>
            )}

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-zinc-700">Service Name</span>
              <input
                type="text"
                required
                maxLength={80}
                value={svcName}
                onChange={(e) => setSvcName(e.target.value)}
                placeholder="e.g. Signature Snow Foam Wash"
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-zinc-700">Short Tagline</span>
              <input
                type="text"
                maxLength={120}
                value={svcTagline}
                onChange={(e) => setSvcTagline(e.target.value)}
                placeholder="pH-neutral thick foam wash"
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-zinc-700">Description</span>
              <textarea
                rows={2}
                maxLength={400}
                value={svcDesc}
                onChange={(e) => setSvcDesc(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-xs font-semibold text-zinc-700">Duration (mins)</span>
                <input
                  type="number"
                  min={10}
                  max={600}
                  value={svcDuration}
                  onChange={(e) => setSvcDuration(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-zinc-300 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-zinc-700">Sort Order</span>
                <input
                  type="number"
                  min={0}
                  max={999}
                  value={svcSortOrder}
                  onChange={(e) => setSvcSortOrder(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-zinc-300 rounded-lg"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-zinc-700">Service Modes</span>
              <div className="flex gap-3">
                {(['doorstep', 'studio'] as ServiceMode[]).map((mode) => (
                  <label key={mode} className="inline-flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={svcModes.includes(mode)}
                      onChange={() =>
                        setSvcModes((prev) =>
                          prev.includes(mode) ? prev.filter((m) => m !== mode) : [...prev, mode],
                        )
                      }
                      className="accent-[#DC0600]"
                    />
                    <span className="capitalize">{mode}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-zinc-600">Hatchback (₹)</span>
                <input type="number" min={100} max={50000} value={svcPriceHatch} onChange={(e) => setSvcPriceHatch(Number(e.target.value))} className="w-full px-2.5 py-1.5 text-xs font-mono border border-zinc-300 rounded-lg" />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-zinc-600">Sedan (₹)</span>
                <input type="number" min={100} max={50000} value={svcPriceSedan} onChange={(e) => setSvcPriceSedan(Number(e.target.value))} className="w-full px-2.5 py-1.5 text-xs font-mono border border-zinc-300 rounded-lg" />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-zinc-600">Compact SUV</span>
                <input type="number" min={100} max={50000} value={svcPriceCompactSuv} onChange={(e) => setSvcPriceCompactSuv(Number(e.target.value))} className="w-full px-2.5 py-1.5 text-xs font-mono border border-zinc-300 rounded-lg" />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-zinc-600">SUV / MPV (₹)</span>
                <input type="number" min={100} max={50000} value={svcPriceSuvMpv} onChange={(e) => setSvcPriceSuvMpv(Number(e.target.value))} className="w-full px-2.5 py-1.5 text-xs font-mono border border-zinc-300 rounded-lg" />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-zinc-600">Luxury (₹)</span>
                <input type="number" min={100} max={50000} value={svcPriceLuxury} onChange={(e) => setSvcPriceLuxury(Number(e.target.value))} className="w-full px-2.5 py-1.5 text-xs font-mono border border-zinc-300 rounded-lg" />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-zinc-700">Highlights (one per line, max 6)</span>
              <textarea
                rows={3}
                value={svcHighlights}
                onChange={(e) => setSvcHighlights(e.target.value)}
                placeholder={'Two-bucket microfiber wash\nTyre & arch dressing'}
                className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg"
              />
            </label>

            <button
              type="submit"
              disabled={svcSaving}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] px-4 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg cursor-pointer disabled:opacity-60"
            >
              {editingServiceId ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>{svcSaving ? 'Saving...' : editingServiceId ? 'Update Service' : 'Add Service'}</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {serviceRecords.length === 0 ? (
              <div className="bg-white border border-zinc-200 rounded-2xl p-10 text-center space-y-2">
                <Wrench className="w-8 h-8 text-zinc-400 mx-auto" />
                <p className="text-sm font-semibold text-[#0A0A0C]">Using default catalog services</p>
                <p className="text-xs text-zinc-600">
                  Click &ldquo;Load Default Services&rdquo; to copy the built-in catalog into Firestore so you can edit or remove any package.
                </p>
              </div>
            ) : (
              serviceRecords.map((svc) => (
                <article key={svc.id} className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h4 className="font-display text-base font-bold text-[#0A0A0C]">{svc.name}</h4>
                      <p className="text-xs text-zinc-600 mt-0.5">{svc.tagline}</p>
                      <p className="text-[11px] text-zinc-500 mt-1">
                        {svc.durationMinutes} mins · {svc.modes.join(' & ')} · Order #{svc.sortOrder}
                      </p>
                    </div>
                    <p className="font-display text-lg font-bold text-[#C80600] tabular-nums shrink-0">
                      {formatINR(svc.priceCompactSuv)}
                    </p>
                  </div>
                  <div className="text-[11px] font-mono text-zinc-600 flex flex-wrap gap-x-4 gap-y-1">
                    <span>Hatch {formatINR(svc.priceHatchback)}</span>
                    <span>Sedan {formatINR(svc.priceSedan)}</span>
                    <span>C-SUV {formatINR(svc.priceCompactSuv)}</span>
                    <span>SUV {formatINR(svc.priceSuvMpv)}</span>
                    <span>Lux {formatINR(svc.priceLuxury)}</span>
                  </div>
                  <div className="pt-2 border-t border-zinc-100 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => startEditService(svc)}
                      className="inline-flex items-center gap-1.5 min-h-[34px] px-3 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    {confirmDeleteSvcId === svc.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            void onDeletePublicService(svc.id);
                            setConfirmDeleteSvcId(null);
                          }}
                          className="min-h-[34px] px-3 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSvcId(null)}
                          className="min-h-[34px] px-2.5 text-xs text-zinc-600 hover:bg-zinc-100 rounded-lg cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteSvcId(svc.id)}
                        className="inline-flex items-center gap-1.5 min-h-[34px] px-3 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      </section>
    );
  }

  // ========================================================================
  // TAB: MEMBERSHIP PLANS (SYNCED TO ALL PLANS MODULES)
  // ========================================================================
  if (activeTab === 'admin_plans') {
    return (
      <section className="max-w-[1180px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#C80600] uppercase tracking-wider mb-1">Admin Only · Live Plans Sync</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A0A0C] tracking-tight">
              Plans &amp; membership pricing
            </h2>
            <p className="text-sm text-zinc-600 mt-1">
              Add, edit, hide, or delete plans. Changes sync automatically everywhere the Plans module is displayed.
            </p>
          </div>
          <button
            type="button"
            disabled={seedingPlans}
            onClick={() => {
              setSeedingPlans(true);
              void onSeedDefaultPlans().finally(() => setSeedingPlans(false));
            }}
            className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 text-xs font-semibold text-[#0A0A0C] bg-white border border-zinc-300 hover:bg-zinc-50 rounded-lg cursor-pointer disabled:opacity-60 shrink-0"
          >
            <Sparkles className="w-4 h-4 text-[#DC0600]" />
            <span>{seedingPlans ? 'Loading...' : 'Load Default Plans'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={(e) => void handlePlanSubmit(e)}
            className="lg:col-span-5 bg-white border border-zinc-200 rounded-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#0A0A0C]">
                {editingPlanId ? 'Edit plan' : 'Add new plan'}
              </h3>
              {editingPlanId && (
                <button
                  type="button"
                  onClick={resetPlanForm}
                  className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-[#0A0A0C] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel
                </button>
              )}
            </div>

            {planError && (
              <div role="alert" className="bg-red-50 border border-red-200 text-red-800 rounded-xl px-3.5 py-2.5 text-xs font-medium">
                {planError}
              </div>
            )}

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-zinc-700">Plan Name</span>
              <input
                type="text"
                required
                maxLength={80}
                value={planName}
                onChange={(e) => setPlanName(e.target.value)}
                placeholder="e.g. Monsoon Guard Pro"
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-zinc-700">Ideal For / Audience Subtitle</span>
              <input
                type="text"
                maxLength={120}
                value={planAudience}
                onChange={(e) => setPlanAudience(e.target.value)}
                placeholder="e.g. For SUVs, highway drivers & coastal cities"
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-zinc-700">Description</span>
              <textarea
                rows={2}
                maxLength={400}
                value={planDesc}
                onChange={(e) => setPlanDesc(e.target.value)}
                placeholder="Short overview of what this plan delivers..."
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-xs font-semibold text-zinc-700">Price (₹)</span>
                <input
                  type="number"
                  min={100}
                  max={100000}
                  required
                  value={planPrice}
                  onChange={(e) => setPlanPrice(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-zinc-300 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-zinc-700">Billing Label</span>
                <input
                  type="text"
                  required
                  maxLength={30}
                  list="plan-billing-suffix-options"
                  value={planBillingSuffix}
                  onChange={(e) => setPlanBillingSuffix(e.target.value)}
                  placeholder="/ month"
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
                />
                <datalist id="plan-billing-suffix-options">
                  <option value="/ month" />
                  <option value="/ quarter" />
                  <option value="/ 6 months" />
                  <option value="/ year" />
                </datalist>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-xs font-semibold text-zinc-700">Validity Period</span>
                <input
                  type="text"
                  required
                  maxLength={40}
                  list="plan-validity-options"
                  value={planValidity}
                  onChange={(e) => setPlanValidity(e.target.value)}
                  placeholder="Monthly (30 days)"
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
                />
                <datalist id="plan-validity-options">
                  <option value="Monthly (30 days)" />
                  <option value="Quarterly (90 days)" />
                  <option value="Half-Yearly (180 days)" />
                  <option value="Annual (365 days)" />
                </datalist>
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-zinc-700">Sort Order</span>
                <input
                  type="number"
                  min={0}
                  max={999}
                  value={planSortOrder}
                  onChange={(e) => setPlanSortOrder(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-zinc-300 rounded-lg"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-zinc-700">Washes Included Summary</span>
              <input
                type="text"
                required
                maxLength={80}
                value={planWashes}
                onChange={(e) => setPlanWashes(e.target.value)}
                placeholder="e.g. 4 washes + underbody rinse"
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-zinc-700">Features (one per line, max 10)</span>
              <textarea
                rows={4}
                value={planFeatures}
                onChange={(e) => setPlanFeatures(e.target.value)}
                placeholder={'3 High-Pressure Snow Foam Washes\n1 Studio Underbody Rinse\nPriority morning slots'}
                className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg"
              />
            </label>

            <div className="flex flex-wrap gap-5 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={planRecommended}
                  onChange={(e) => setPlanRecommended(e.target.checked)}
                  className="accent-[#DC0600]"
                />
                <span>Mark as Most Chosen</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={planActive}
                  onChange={(e) => setPlanActive(e.target.checked)}
                  className="accent-[#DC0600]"
                />
                <span>Visible to customers</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={planSaving}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] px-4 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg cursor-pointer disabled:opacity-60"
            >
              {editingPlanId ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>{planSaving ? 'Saving...' : editingPlanId ? 'Update Plan' : 'Add Plan'}</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {planRecords.length === 0 ? (
              <div className="bg-white border border-zinc-200 rounded-2xl p-10 text-center space-y-2">
                <Repeat className="w-8 h-8 text-zinc-400 mx-auto" />
                <p className="text-sm font-semibold text-[#0A0A0C]">Using default care plans</p>
                <p className="text-xs text-zinc-600">
                  Click &ldquo;Load Default Plans&rdquo; to copy the built-in plans into Firestore so you can edit, hide, or remove any tier.
                </p>
              </div>
            ) : (
              planRecords.map((p) => (
                <article
                  key={p.id}
                  className={`bg-white border rounded-2xl p-5 space-y-3 ${
                    p.recommended ? 'border-[#DC0600]' : 'border-zinc-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-display text-base font-bold text-[#0A0A0C]">{p.name}</h4>
                        {p.recommended && (
                          <span className="text-[11px] font-semibold text-[#C80600]">Most Chosen</span>
                        )}
                        <span
                          className={`text-[11px] font-semibold ${
                            p.isActive ? 'text-[#15803D]' : 'text-zinc-400'
                          }`}
                        >
                          {p.isActive ? 'Active' : 'Hidden'}
                        </span>
                      </div>
                      {p.audience && <p className="text-xs text-zinc-600 mt-0.5">{p.audience}</p>}
                      {p.description && (
                        <p className="text-xs text-zinc-500 mt-1 leading-relaxed">{p.description}</p>
                      )}
                      <p className="text-[11px] text-zinc-500 mt-1.5">
                        Validity: <span className="font-medium text-zinc-700">{p.validityPeriod}</span> · {p.washesPerMonth} · Order #{p.sortOrder}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-display text-lg font-bold text-[#C80600] tabular-nums">
                        {formatINR(p.monthlyPrice)}
                      </p>
                      <p className="text-[11px] text-zinc-500">{p.billingSuffix}</p>
                    </div>
                  </div>
                  {p.features.length > 0 && (
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-zinc-600 pt-1">
                      {p.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-1.5">
                          <Check className="w-3.5 h-3.5 text-[#DC0600] shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="pt-2 border-t border-zinc-100 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => startEditPlan(p)}
                      className="inline-flex items-center gap-1.5 min-h-[34px] px-3 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    {confirmDeletePlanId === p.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            void onDeletePlan(p.id);
                            setConfirmDeletePlanId(null);
                          }}
                          className="min-h-[34px] px-3 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePlanId(null)}
                          className="min-h-[34px] px-2.5 text-xs text-zinc-600 hover:bg-zinc-100 rounded-lg cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeletePlanId(p.id)}
                        className="inline-flex items-center gap-1.5 min-h-[34px] px-3 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      </section>
    );
  }

  // ========================================================================
  // TAB: STUDIO GARAGES (SYNCED TO CONTACT & PORTAL DIRECTORY)
  // ========================================================================
  if (activeTab === 'admin_garages') {
    return (
      <section className="max-w-[1180px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#C80600] uppercase tracking-wider mb-1">Admin Only · Hub Directory Sync</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A0A0C] tracking-tight">
              Studio &amp; partner garages
            </h2>
            <p className="text-sm text-zinc-600 mt-1">
              Manage hub locations shown on the Contact Us page and Customer Garage directory.
            </p>
          </div>
          <button
            type="button"
            disabled={seedingGarages}
            onClick={() => {
              setSeedingGarages(true);
              void onSeedDefaultStudioGarages().finally(() => setSeedingGarages(false));
            }}
            className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 text-xs font-semibold text-[#0A0A0C] bg-white border border-zinc-300 hover:bg-zinc-50 rounded-lg cursor-pointer disabled:opacity-60 shrink-0"
          >
            <Sparkles className="w-4 h-4 text-[#DC0600]" />
            <span>{seedingGarages ? 'Loading...' : 'Load Default Garages'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={(e) => void handleGarageSubmit(e)}
            className="lg:col-span-5 bg-white border border-zinc-200 rounded-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#0A0A0C]">
                {editingGarageId ? 'Edit garage hub' : 'Add garage hub'}
              </h3>
              {editingGarageId && (
                <button
                  type="button"
                  onClick={resetGarageForm}
                  className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-[#0A0A0C] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel
                </button>
              )}
            </div>

            {gError && (
              <div role="alert" className="bg-red-50 border border-red-200 text-red-800 rounded-xl px-3.5 py-2.5 text-xs font-medium">
                {gError}
              </div>
            )}

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-zinc-700">Garage Name</span>
              <input type="text" required maxLength={80} value={gName} onChange={(e) => setGName(e.target.value)} placeholder="Evolution Indiranagar Studio" className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg" />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-xs font-semibold text-zinc-700">City</span>
                <select value={gCity} onChange={(e) => setGCity(e.target.value as IndianCity)} className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white">
                  {CITY_LIST.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-zinc-700">Area</span>
                <input type="text" required maxLength={80} value={gArea} onChange={(e) => setGArea(e.target.value)} placeholder="Indiranagar" className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg" />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-zinc-700">Street Address</span>
              <textarea rows={2} required maxLength={240} value={gAddress} onChange={(e) => setGAddress(e.target.value)} className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg" />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-xs font-semibold text-zinc-700">Pincode</span>
                <input type="text" required maxLength={6} value={gPincode} onChange={(e) => setGPincode(e.target.value.replace(/\D/g, ''))} placeholder="560038" className="w-full px-3 py-2 text-sm font-mono border border-zinc-300 rounded-lg" />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-zinc-700">Phone</span>
                <input type="tel" maxLength={15} value={gPhone} onChange={(e) => setGPhone(e.target.value)} placeholder="+91 8041239000" className="w-full px-3 py-2 text-sm font-mono border border-zinc-300 rounded-lg" />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-xs font-semibold text-zinc-700">Operating Hours</span>
                <input type="text" maxLength={60} value={gHours} onChange={(e) => setGHours(e.target.value)} className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg" />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-zinc-700">Bay Type</span>
                <input type="text" maxLength={100} value={gBayType} onChange={(e) => setGBayType(e.target.value)} className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg" />
              </label>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-zinc-700">Available Services</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {availableServiceOptions.map((svc) => (
                  <label key={svc.id} className="inline-flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={gServiceIds.includes(svc.id)}
                      onChange={() =>
                        setGServiceIds((prev) =>
                          prev.includes(svc.id) ? prev.filter((id) => id !== svc.id) : [...prev, svc.id],
                        )
                      }
                      className="accent-[#DC0600]"
                    />
                    <span className="truncate">{svc.name}</span>
                  </label>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={gSaving}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] px-4 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg cursor-pointer disabled:opacity-60"
            >
              {editingGarageId ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>{gSaving ? 'Saving...' : editingGarageId ? 'Update Garage Hub' : 'Add Garage Hub'}</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {studioGarages.length === 0 ? (
              <div className="bg-white border border-zinc-200 rounded-2xl p-10 text-center space-y-2">
                <MapPin className="w-8 h-8 text-zinc-400 mx-auto" />
                <p className="text-sm font-semibold text-[#0A0A0C]">No custom studio hubs yet</p>
                <p className="text-xs text-zinc-600">
                  Click &ldquo;Load Default Garages&rdquo; to seed the flagship city hubs into Firestore for live editing.
                </p>
              </div>
            ) : (
              studioGarages.map((g) => (
                <article key={g.id} className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#C80600]">{g.city} · {g.area}</p>
                      <h4 className="font-display text-base font-bold text-[#0A0A0C]">{g.name}</h4>
                      <p className="text-xs text-zinc-600 mt-0.5">{g.address} ({g.pincode})</p>
                      <p className="text-[11px] text-zinc-500 mt-0.5">{g.hours} · {g.bayType}{g.phone ? ` · ${g.phone}` : ''}</p>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-zinc-100 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => startEditGarage(g)}
                      className="inline-flex items-center gap-1.5 min-h-[34px] px-3 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    {confirmDeleteGarageId === g.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            void onDeleteStudioGarage(g.id);
                            setConfirmDeleteGarageId(null);
                          }}
                          className="min-h-[34px] px-3 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteGarageId(null)}
                          className="min-h-[34px] px-2.5 text-xs text-zinc-600 hover:bg-zinc-100 rounded-lg cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteGarageId(g.id)}
                        className="inline-flex items-center gap-1.5 min-h-[34px] px-3 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      </section>
    );
  }

  // ========================================================================
  // TAB: SYSTEM SETTINGS (ADMIN ONLY)
  // ========================================================================
  if (activeTab === 'settings') {
    return (
      <section className="max-w-[960px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
        <div>
          <p className="text-xs font-semibold text-[#C80600] uppercase tracking-wider mb-1">Admin Only · Configuration</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A0A0C] tracking-tight">
            System settings
          </h2>
          <p className="text-sm text-zinc-600 mt-1">
            Global application controls managed exclusively by the single Evolution Admin. Changes reflect across the public website and portals.
          </p>
        </div>

        <form
          onSubmit={(e) => void handleSettingsSubmit(e)}
          className="bg-white border border-zinc-200 rounded-2xl p-5 sm:p-7 space-y-6"
        >
          {settingsError && (
            <div role="alert" className="bg-red-50 border border-red-200 text-red-800 rounded-xl px-4 py-3 text-xs font-medium">
              {settingsError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1.5">
              <span className="text-xs font-semibold text-zinc-700">Business Name</span>
              <input
                type="text"
                required
                maxLength={VALIDATION_LIMITS.BUSINESS_NAME_MAX}
                value={settingsDraft.businessName}
                onChange={(e) => setSettingsDraft((prev) => ({ ...prev, businessName: e.target.value }))}
                className="w-full px-3 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600]"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-semibold text-zinc-700">Support Email</span>
              <input
                type="email"
                required
                maxLength={VALIDATION_LIMITS.EMAIL_MAX}
                value={settingsDraft.supportEmail}
                onChange={(e) => setSettingsDraft((prev) => ({ ...prev, supportEmail: e.target.value }))}
                className="w-full px-3 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600]"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-semibold text-zinc-700">Support Phone</span>
              <input
                type="tel"
                maxLength={VALIDATION_LIMITS.PHONE_MAX}
                value={settingsDraft.supportPhone}
                onChange={(e) => setSettingsDraft((prev) => ({ ...prev, supportPhone: e.target.value }))}
                placeholder="+91 8041239000"
                className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600]"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-semibold text-zinc-700">GST Rate (%)</span>
              <input
                type="number"
                min={0}
                max={28}
                step={0.5}
                value={settingsDraft.gstRatePercent}
                onChange={(e) =>
                  setSettingsDraft((prev) => ({ ...prev, gstRatePercent: Number(e.target.value) }))
                }
                className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600]"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-semibold text-zinc-700">Operating Hours Start</span>
              <input
                type="text"
                maxLength={VALIDATION_LIMITS.TIME_MAX}
                value={settingsDraft.operatingHoursStart}
                onChange={(e) =>
                  setSettingsDraft((prev) => ({ ...prev, operatingHoursStart: e.target.value }))
                }
                placeholder="06:30"
                className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600]"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-semibold text-zinc-700">Operating Hours End</span>
              <input
                type="text"
                maxLength={VALIDATION_LIMITS.TIME_MAX}
                value={settingsDraft.operatingHoursEnd}
                onChange={(e) =>
                  setSettingsDraft((prev) => ({ ...prev, operatingHoursEnd: e.target.value }))
                }
                placeholder="20:30"
                className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600]"
              />
            </label>

            <label className="space-y-1.5 sm:col-span-2">
              <span className="text-xs font-semibold text-zinc-700">Default Assigned Detailer</span>
              <select
                value={settingsDraft.defaultWasherName}
                onChange={(e) =>
                  setSettingsDraft((prev) => ({ ...prev, defaultWasherName: e.target.value }))
                }
                className="w-full px-3 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600]"
              >
                {ADMIN_WASHER_NAMES.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="border-t border-zinc-100 pt-5 space-y-3">
            <label className="flex items-start justify-between gap-4 p-3.5 rounded-xl border border-zinc-200 cursor-pointer hover:bg-zinc-50">
              <div>
                <p className="text-sm font-semibold text-[#0A0A0C]">Accept New Customer Bookings</p>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Turn off during maintenance or peak capacity to pause new customer wash requests.
                </p>
              </div>
              <input
                type="checkbox"
                checked={settingsDraft.bookingsEnabled}
                onChange={(e) =>
                  setSettingsDraft((prev) => ({ ...prev, bookingsEnabled: e.target.checked }))
                }
                className="w-5 h-5 mt-0.5 accent-[#DC0600] shrink-0"
              />
            </label>

            <label className="flex items-start justify-between gap-4 p-3.5 rounded-xl border border-zinc-200 cursor-pointer hover:bg-zinc-50">
              <div>
                <p className="text-sm font-semibold text-[#0A0A0C]">Auto-Notify Customers on Status Updates</p>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Automatically send in-app alerts when Admin or authorized employees update a booking status.
                </p>
              </div>
              <input
                type="checkbox"
                checked={settingsDraft.autoNotifyCustomers}
                onChange={(e) =>
                  setSettingsDraft((prev) => ({ ...prev, autoNotifyCustomers: e.target.checked }))
                }
                className="w-5 h-5 mt-0.5 accent-[#DC0600] shrink-0"
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-zinc-700">
              Maintenance / Notice Banner Message (optional)
            </span>
            <textarea
              rows={2}
              maxLength={VALIDATION_LIMITS.MESSAGE_MAX}
              value={settingsDraft.maintenanceMessage}
              onChange={(e) =>
                setSettingsDraft((prev) => ({ ...prev, maintenanceMessage: e.target.value }))
              }
              placeholder="Shown to customers if bookings are paused or delayed..."
              className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600]"
            />
          </label>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setSettingsDraft(systemSettings)}
              className="min-h-[42px] px-4 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg cursor-pointer"
            >
              Reset
            </button>
            <button
              type="submit"
              disabled={settingsSaving}
              className="inline-flex items-center gap-2 min-h-[42px] px-5 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg cursor-pointer disabled:opacity-60"
            >
              <Settings className="w-4 h-4" />
              <span>{settingsSaving ? 'Saving...' : 'Save System Settings'}</span>
            </button>
          </div>
        </form>
      </section>
    );
  }

  // ========================================================================
  // TAB: ROLES & PERMISSIONS (ADMIN ONLY)
  // ========================================================================
  if (activeTab === 'roles') {
    return (
      <section className="max-w-[1180px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#C80600] uppercase tracking-wider mb-1">Admin Only · Access Control</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A0A0C] tracking-tight">
              Roles &amp; module permissions
            </h2>
            <p className="text-sm text-zinc-600 mt-1">
              Define reusable roles and choose which Employee Portal modules each role can access. Editing a role automatically syncs permissions to every assigned employee.
            </p>
          </div>

          <button
            type="button"
            disabled={seedingRoles}
            onClick={() => {
              setSeedingRoles(true);
              void onSeedStarterRoles().finally(() => setSeedingRoles(false));
            }}
            className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 text-xs font-semibold text-[#0A0A0C] bg-white border border-zinc-300 hover:bg-zinc-50 rounded-lg cursor-pointer disabled:opacity-60 shrink-0"
          >
            <Sparkles className="w-4 h-4 text-[#DC0600]" />
            <span>{seedingRoles ? 'Loading...' : 'Load Starter Roles'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={(e) => void handleRoleSubmit(e)}
            className="lg:col-span-5 bg-white border border-zinc-200 rounded-2xl p-5 sm:p-6 space-y-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold text-[#0A0A0C]">
                {editingRoleId ? 'Edit role' : 'Create new role'}
              </h3>
              {editingRoleId && (
                <button
                  type="button"
                  onClick={resetRoleForm}
                  className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-[#0A0A0C] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel
                </button>
              )}
            </div>

            {roleError && (
              <div role="alert" className="bg-red-50 border border-red-200 text-red-800 rounded-xl px-3.5 py-2.5 text-xs font-medium">
                {roleError}
              </div>
            )}

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-zinc-700">Role Name</span>
              <input
                type="text"
                required
                maxLength={VALIDATION_LIMITS.ROLE_NAME_MAX}
                value={roleName}
                onChange={(e) => setRoleName(e.target.value)}
                placeholder="e.g. Wash Technician"
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-zinc-700">Description</span>
              <textarea
                rows={2}
                maxLength={VALIDATION_LIMITS.ROLE_DESC_MAX}
                value={roleDesc}
                onChange={(e) => setRoleDesc(e.target.value)}
                placeholder="What this role is responsible for..."
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600]"
              />
            </label>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-zinc-700">
                Assigned Portal Modules
              </span>
              {EMPLOYEE_PERMISSION_DEFS.map((perm) => {
                const checked = rolePerms.includes(perm.id);
                return (
                  <label
                    key={perm.id}
                    className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                      checked
                        ? 'bg-[#DC0600]/5 border-[#DC0600]/40'
                        : 'bg-white border-zinc-200 hover:bg-zinc-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => togglePerm(rolePerms, perm.id, setRolePerms)}
                      className="w-4 h-4 mt-0.5 accent-[#DC0600] shrink-0"
                    />
                    <span className="text-xs">
                      <span className="block font-semibold text-[#0A0A0C]">{perm.label}</span>
                      <span className="block text-zinc-500 mt-0.5">{perm.description}</span>
                    </span>
                  </label>
                );
              })}
            </div>

            <button
              type="submit"
              disabled={roleSaving}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] px-4 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg cursor-pointer disabled:opacity-60"
            >
              {editingRoleId ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>{roleSaving ? 'Saving...' : editingRoleId ? 'Update Role & Sync Staff' : 'Create Role'}</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {loading ? (
              <div className="space-y-3">
                {[1, 2].map((n) => (
                  <div key={n} className="bg-white border border-zinc-200 rounded-xl h-28 animate-pulse" />
                ))}
              </div>
            ) : roles.length === 0 ? (
              <div className="bg-white border border-zinc-200 rounded-2xl p-10 text-center space-y-2">
                <KeyRound className="w-8 h-8 text-zinc-400 mx-auto" />
                <p className="text-sm font-semibold text-[#0A0A0C]">No roles created yet</p>
                <p className="text-xs text-zinc-600">
                  Create a role on the left or click &ldquo;Load Starter Roles&rdquo; to add recommended Evolution templates.
                </p>
              </div>
            ) : (
              roles.map((role) => {
                const assignedCount = employees.filter((emp) => emp.roleId === role.id).length;
                return (
                  <article key={role.id} className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h4 className="font-display text-base font-bold text-[#0A0A0C]">{role.name}</h4>
                        <p className="text-xs text-zinc-600 mt-0.5">
                          {role.description || 'No description provided.'}
                        </p>
                      </div>
                      <span className="text-[11px] font-mono text-zinc-500 shrink-0 tabular-nums">
                        {assignedCount} staff
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {role.permissions.length > 0 ? (
                        role.permissions.map((p) => (
                          <span
                            key={p}
                            className="text-[11px] font-medium px-2.5 py-1 rounded-md bg-[#DC0600]/10 text-[#C80600]"
                          >
                            {PERMISSION_LABEL_BY_ID[p]}
                          </span>
                        ))
                      ) : (
                        <span className="text-[11px] text-zinc-500">No module permissions</span>
                      )}
                    </div>

                    <div className="pt-2 border-t border-zinc-100 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => startEditRole(role)}
                        className="inline-flex items-center gap-1.5 min-h-[34px] px-3 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>

                      {confirmDeleteRoleId === role.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              void onDeleteRole(role.id);
                              setConfirmDeleteRoleId(null);
                            }}
                            className="min-h-[34px] px-3 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteRoleId(null)}
                            className="min-h-[34px] px-2.5 text-xs text-zinc-600 hover:bg-zinc-100 rounded-lg cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteRoleId(role.id)}
                          className="inline-flex items-center gap-1.5 min-h-[34px] px-3 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      </section>
    );
  }

  // ========================================================================
  // TAB: EMPLOYEES (ADMIN ONLY — MANUAL OR AUTO-GENERATED PASSWORD)
  // ========================================================================
  if (activeTab === 'employees') {
    return (
      <section className="max-w-[1180px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
        <div>
          <p className="text-xs font-semibold text-[#C80600] uppercase tracking-wider mb-1">Admin Only · Staff Access</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A0A0C] tracking-tight">
            Employee accounts
          </h2>
          <p className="text-sm text-zinc-600 mt-1">
            Add staff accounts with a manual or auto-generated initial login password, assign roles, and control exactly which modules each employee can open.
          </p>
        </div>

        {/* One-time in-memory issued credentials card (never stored in Firestore) */}
        {issuedCreds && (
          <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-emerald-800">
                  Credentials ready for {issuedCreds.name} (shown once)
                </p>
                <p className="text-xs text-emerald-900/80 mt-0.5">
                  Copy and share securely with the employee. For security, this password is never stored in the database.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIssuedCreds(null)}
                aria-label="Dismiss credentials card"
                className="text-emerald-700 hover:text-emerald-950 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-white border border-emerald-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="font-mono text-xs text-[#0A0A0C] space-y-1 break-all">
                <p><span className="text-zinc-500">Email:</span> {issuedCreds.email}</p>
                <p><span className="text-zinc-500">Initial Password:</span> {issuedCreds.password}</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  copyText(
                    `Email: ${issuedCreds.email}\nInitial Password: ${issuedCreds.password}`,
                    setCopiedIssuedCreds,
                  )
                }
                className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer shrink-0"
              >
                {copiedIssuedCreds ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedIssuedCreds ? 'Copied' : 'Copy Credentials'}</span>
              </button>
            </div>

            {issuedCreds.result?.message && (
              <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                {issuedCreds.result.message}
              </p>
            )}
            {issuedCreds.result?.created && issuedCreds.result.verificationSent && (
              <p className="text-xs text-emerald-800">
                A verification email was sent to {issuedCreds.email}. They should verify it before their first password login.
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={(e) => void handleEmployeeSubmit(e)}
            className="lg:col-span-5 bg-white border border-zinc-200 rounded-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold text-[#0A0A0C]">
                {editingEmpId ? 'Edit employee' : 'Create employee account'}
              </h3>
              {editingEmpId && (
                <button
                  type="button"
                  onClick={resetEmpForm}
                  className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-[#0A0A0C] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel
                </button>
              )}
            </div>

            {empError && (
              <div role="alert" className="bg-red-50 border border-red-200 text-red-800 rounded-xl px-3.5 py-2.5 text-xs font-medium">
                {empError}
              </div>
            )}

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-zinc-700">Employee Email Address</span>
              <input
                type="email"
                required
                disabled={Boolean(editingEmpId)}
                maxLength={VALIDATION_LIMITS.EMAIL_MAX}
                value={empEmail}
                onChange={(e) => setEmpEmail(e.target.value)}
                placeholder="staff.member@example.com"
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600] disabled:bg-zinc-100 disabled:text-zinc-500"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-zinc-700">Full Name</span>
              <input
                type="text"
                required
                maxLength={VALIDATION_LIMITS.NAME_MAX}
                value={empName}
                onChange={(e) => setEmpName(e.target.value)}
                placeholder="Rohan Kulkarni"
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-zinc-700">Phone (optional)</span>
              <input
                type="tel"
                maxLength={VALIDATION_LIMITS.PHONE_MAX}
                value={empPhone}
                onChange={(e) => setEmpPhone(e.target.value)}
                placeholder="+91 9845012345"
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600]"
              />
            </label>

            {/* Initial Password Section (create mode only) */}
            {!editingEmpId && (
              <div className="space-y-2.5 p-3.5 rounded-xl bg-zinc-50 border border-zinc-200">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-zinc-700">Initial Login Password</span>
                  <div className="inline-flex rounded-lg bg-white border border-zinc-200 p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => {
                        setEmpPasswordMode('auto');
                        setEmpPassword(generateSecurePassword(12));
                        setShowEmpPassword(true);
                      }}
                      className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                        empPasswordMode === 'auto'
                          ? 'bg-[#0F0F12] text-white'
                          : 'text-zinc-600 hover:text-[#0A0A0C]'
                      }`}
                    >
                      Auto-Generate
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEmpPasswordMode('manual');
                        setEmpPassword('');
                        setShowEmpPassword(false);
                      }}
                      className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                        empPasswordMode === 'manual'
                          ? 'bg-[#0F0F12] text-white'
                          : 'text-zinc-600 hover:text-[#0A0A0C]'
                      }`}
                    >
                      Set Manually
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <input
                      type={showEmpPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={empPassword}
                      onChange={(e) => setEmpPassword(e.target.value)}
                      placeholder="Min. 8 characters"
                      className="w-full pl-3 pr-9 py-2 text-xs font-mono bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowEmpPassword((p) => !p)}
                      aria-label={showEmpPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 p-0.5 cursor-pointer"
                    >
                      {showEmpPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  {empPasswordMode === 'auto' && (
                    <button
                      type="button"
                      title="Generate new password"
                      onClick={() => setEmpPassword(generateSecurePassword(12))}
                      className="p-2 rounded-lg border border-zinc-300 bg-white hover:bg-zinc-100 text-zinc-700 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    title="Copy password"
                    disabled={!empPassword}
                    onClick={() => copyText(empPassword, setCopiedEmpPw)}
                    className="p-2 rounded-lg border border-zinc-300 bg-white hover:bg-zinc-100 text-zinc-700 cursor-pointer disabled:opacity-50"
                  >
                    {copiedEmpPw ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <p className="text-[11px] text-zinc-500">
                  Sent directly to Firebase Auth. Never stored as plaintext in the database.
                </p>
              </div>
            )}

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-zinc-700">Assign Role Template</span>
              <select
                value={empRoleId}
                onChange={(e) => {
                  const val = e.target.value;
                  setEmpRoleId(val);
                  const found = roles.find((r) => r.id === val);
                  if (found) {
                    setEmpRoleName(found.name);
                    setEmpPerms(sanitizePermissions(found.permissions));
                  } else {
                    setEmpRoleName('Custom Role');
                  }
                }}
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600]"
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
                <option value={CUSTOM_ROLE_VALUE}>Custom permissions</option>
              </select>
            </label>

            {empRoleId === CUSTOM_ROLE_VALUE && (
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-zinc-700">Custom Role Label</span>
                <input
                  type="text"
                  maxLength={VALIDATION_LIMITS.ROLE_NAME_MAX}
                  value={empRoleName}
                  onChange={(e) => setEmpRoleName(e.target.value)}
                  placeholder="e.g. Weekend Assistant"
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600]"
                />
              </label>
            )}

            <div className="space-y-2 pt-1">
              <span className="block text-xs font-semibold text-zinc-700">Module Permissions</span>
              {EMPLOYEE_PERMISSION_DEFS.map((perm) => {
                const checked = empPerms.includes(perm.id);
                return (
                  <label
                    key={perm.id}
                    className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                      checked
                        ? 'bg-[#DC0600]/5 border-[#DC0600]/40'
                        : 'bg-white border-zinc-200 hover:bg-zinc-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        setEmpRoleId(CUSTOM_ROLE_VALUE);
                        togglePerm(empPerms, perm.id, setEmpPerms);
                      }}
                      className="w-4 h-4 mt-0.5 accent-[#DC0600] shrink-0"
                    />
                    <span className="text-xs">
                      <span className="block font-semibold text-[#0A0A0C]">{perm.label}</span>
                      <span className="block text-zinc-500">{perm.description}</span>
                    </span>
                  </label>
                );
              })}
            </div>

            <label className="flex items-center justify-between gap-3 p-3 rounded-lg bg-zinc-50 border border-zinc-200 cursor-pointer">
              <span className="text-xs font-semibold text-[#0A0A0C]">Account Active (allow login)</span>
              <input
                type="checkbox"
                checked={empActive}
                onChange={(e) => setEmpActive(e.target.checked)}
                className="w-4 h-4 accent-[#DC0600]"
              />
            </label>

            <button
              type="submit"
              disabled={empSaving}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] px-4 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg cursor-pointer disabled:opacity-60"
            >
              {editingEmpId ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>{empSaving ? 'Saving...' : editingEmpId ? 'Save Changes' : 'Create Employee Account'}</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {loading ? (
              <div className="space-y-3">
                {[1, 2].map((n) => (
                  <div key={n} className="bg-white border border-zinc-200 rounded-xl h-28 animate-pulse" />
                ))}
              </div>
            ) : employees.length === 0 ? (
              <div className="bg-white border border-zinc-200 rounded-2xl p-10 text-center space-y-2">
                <UserCog className="w-8 h-8 text-zinc-400 mx-auto" />
                <p className="text-sm font-semibold text-[#0A0A0C]">No employees added yet</p>
                <p className="text-xs text-zinc-600">
                  Create an employee account on the left with a manual or auto-generated initial password.
                </p>
              </div>
            ) : (
              employees.map((emp) => (
                <article key={emp.id} className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-display text-base font-bold text-[#0A0A0C]">
                          {emp.displayName}
                        </h4>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                            emp.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-zinc-200 text-zinc-600'
                          }`}
                        >
                          {emp.isActive ? 'Active' : 'Suspended'}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-600 mt-0.5 break-all">{emp.email}</p>
                      {emp.phone && (
                        <p className="text-xs font-mono text-zinc-500 mt-0.5 tabular-nums">{emp.phone}</p>
                      )}
                    </div>

                    <span className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg self-start shrink-0">
                      {emp.roleName || 'Custom Access'}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {emp.permissions.length > 0 ? (
                      emp.permissions.map((p) => (
                        <span
                          key={p}
                          className="text-[11px] font-medium px-2.5 py-1 rounded-md bg-[#DC0600]/10 text-[#C80600]"
                        >
                          {PERMISSION_LABEL_BY_ID[p]}
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] text-amber-700">No modules assigned</span>
                    )}
                  </div>

                  <div className="pt-2 border-t border-zinc-100 flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={resettingEmpId === emp.id}
                      onClick={() => {
                        setResettingEmpId(emp.id);
                        void onSendEmployeeReset(emp.email).finally(() => setResettingEmpId(null));
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[34px] px-3 text-xs font-medium text-[#C80600] bg-[#DC0600]/10 hover:bg-[#DC0600]/15 rounded-lg cursor-pointer disabled:opacity-60"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>{resettingEmpId === emp.id ? 'Sending...' : 'Send Reset Email'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void onToggleEmployeeActive(emp)}
                      className="min-h-[34px] px-3 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg cursor-pointer"
                    >
                      {emp.isActive ? 'Suspend' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditEmployee(emp)}
                      className="inline-flex items-center gap-1.5 min-h-[34px] px-3 text-xs font-medium text-[#0A0A0C] bg-zinc-100 hover:bg-zinc-200 rounded-lg cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>

                    {confirmDeleteEmpId === emp.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            void onDeleteEmployee(emp.id);
                            setConfirmDeleteEmpId(null);
                          }}
                          className="min-h-[34px] px-3 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
                        >
                          Confirm Remove
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteEmpId(null)}
                          className="min-h-[34px] px-2.5 text-xs text-zinc-600 hover:bg-zinc-100 rounded-lg cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteEmpId(emp.id)}
                        className="inline-flex items-center gap-1.5 min-h-[34px] px-3 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      </section>
    );
  }

  // ========================================================================
  // TAB: CUSTOMERS (ADMIN ONLY — EDITABLE & DELETABLE)
  // ========================================================================
  if (activeTab === 'customers') {
    return (
      <section className="max-w-[1180px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#C80600] uppercase tracking-wider mb-1">Admin Console · Customers</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A0A0C] tracking-tight">
              Customer directory
            </h2>
            <p className="text-sm text-zinc-600 mt-1">
              {customers.length} registered customer {customers.length === 1 ? 'account' : 'accounts'}. Click Edit to update profile details or Remove to delete a record.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              placeholder="Search name, email, city..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-zinc-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600]"
            />
          </div>
        </div>

        {loading ? (
          <div className="bg-white border border-zinc-200 rounded-xl h-48 animate-pulse" />
        ) : filteredCustomers.length === 0 ? (
          <div className="bg-white border border-zinc-200 rounded-xl p-10 text-center">
            <Users className="w-8 h-8 text-zinc-400 mx-auto mb-3" />
            <p className="text-sm font-semibold text-[#0A0A0C]">No customers found</p>
            <p className="text-xs text-zinc-600 mt-1">
              Registered customers will appear here once they sign in to the Customer Portal.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredCustomers.map((c) => {
              const isEditing = editingCustomerId === c.userId;
              return (
                <article key={c.userId} className="bg-white border border-zinc-200 rounded-xl p-4 sm:p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#0A0A0C]">{c.displayName}</p>
                      <p className="text-xs text-zinc-500 break-all">{c.email}</p>
                      <p className="text-xs text-zinc-600 mt-1">
                        {c.phone || 'No phone'} · {c.defaultCity}
                        {c.defaultArea ? ` · ${c.defaultArea}` : ''} ·{' '}
                        <span className="capitalize">{c.customerType}</span> ·{' '}
                        <span className="font-medium text-[#C80600]">
                          {c.membershipPlan === 'none'
                            ? 'Pay-per-wash'
                            : (planRecords.find((p) => p.id === c.membershipPlan)?.name ||
                                MEMBERSHIP_PLANS.find((p) => p.id === c.membershipPlan)?.name ||
                                c.membershipPlan)}
                        </span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => (isEditing ? setEditingCustomerId(null) : startEditCustomer(c))}
                        className="inline-flex items-center gap-1.5 min-h-[34px] px-3 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>{isEditing ? 'Close' : 'Edit'}</span>
                      </button>
                      {confirmDeleteCustomerId === c.userId ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              void onDeleteCustomer(c.userId);
                              setConfirmDeleteCustomerId(null);
                            }}
                            className="min-h-[34px] px-3 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteCustomerId(null)}
                            className="min-h-[34px] px-2.5 text-xs text-zinc-600 hover:bg-zinc-100 rounded-lg cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCustomerId(c.userId)}
                          className="inline-flex items-center gap-1.5 min-h-[34px] px-3 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isEditing && (
                    <form
                      onSubmit={(e) => void handleSaveCustomerEdit(e, c.userId)}
                      className="pt-3 border-t border-zinc-100 space-y-3"
                    >
                      {customerEditError && (
                        <p role="alert" className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                          {customerEditError}
                        </p>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <label className="space-y-1">
                          <span className="text-[11px] font-semibold text-zinc-600">Full Name</span>
                          <input type="text" required value={customerDraft.displayName} onChange={(e) => setCustomerDraft((p) => ({ ...p, displayName: e.target.value }))} className="w-full px-2.5 py-1.5 text-xs border border-zinc-300 rounded-lg" />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] font-semibold text-zinc-600">Phone</span>
                          <input type="tel" value={customerDraft.phone} onChange={(e) => setCustomerDraft((p) => ({ ...p, phone: e.target.value }))} className="w-full px-2.5 py-1.5 text-xs font-mono border border-zinc-300 rounded-lg" />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] font-semibold text-zinc-600">City</span>
                          <select value={customerDraft.defaultCity} onChange={(e) => setCustomerDraft((p) => ({ ...p, defaultCity: e.target.value }))} className="w-full px-2.5 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white">
                            {!CITY_LIST.includes(customerDraft.defaultCity as IndianCity) && (
                              <option value={customerDraft.defaultCity}>{customerDraft.defaultCity}</option>
                            )}
                            {CITY_LIST.map((city) => <option key={city} value={city}>{city}</option>)}
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] font-semibold text-zinc-600">Area</span>
                          <input type="text" value={customerDraft.defaultArea} onChange={(e) => setCustomerDraft((p) => ({ ...p, defaultArea: e.target.value }))} className="w-full px-2.5 py-1.5 text-xs border border-zinc-300 rounded-lg" />
                        </label>
                        <label className="space-y-1 sm:col-span-2">
                          <span className="text-[11px] font-semibold text-zinc-600">Address</span>
                          <input type="text" value={customerDraft.defaultAddress} onChange={(e) => setCustomerDraft((p) => ({ ...p, defaultAddress: e.target.value }))} className="w-full px-2.5 py-1.5 text-xs border border-zinc-300 rounded-lg" />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] font-semibold text-zinc-600">Pincode</span>
                          <input type="text" maxLength={6} value={customerDraft.defaultPincode} onChange={(e) => setCustomerDraft((p) => ({ ...p, defaultPincode: e.target.value.replace(/\D/g, '') }))} className="w-full px-2.5 py-1.5 text-xs font-mono border border-zinc-300 rounded-lg" />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] font-semibold text-zinc-600">Customer Type</span>
                          <select value={customerDraft.customerType} onChange={(e) => setCustomerDraft((p) => ({ ...p, customerType: e.target.value as CustomerType }))} className="w-full px-2.5 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white">
                            <option value="residential">Residential</option>
                            <option value="society">Society</option>
                            <option value="commercial">Commercial</option>
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] font-semibold text-zinc-600">Plan</span>
                          <select value={customerDraft.membershipPlan} onChange={(e) => setCustomerDraft((p) => ({ ...p, membershipPlan: e.target.value as MembershipPlanId }))} className="w-full px-2.5 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white">
                            <option value="none">Pay-per-wash</option>
                            {(planRecords.length > 0 ? planRecords : MEMBERSHIP_PLANS).map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                            {customerDraft.membershipPlan !== 'none' &&
                              !(planRecords.length > 0 ? planRecords : MEMBERSHIP_PLANS).some(
                                (p) => p.id === customerDraft.membershipPlan,
                              ) && (
                                <option value={customerDraft.membershipPlan}>
                                  {customerDraft.membershipPlan}
                                </option>
                              )}
                          </select>
                        </label>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => setEditingCustomerId(null)} className="min-h-[34px] px-3 text-xs text-zinc-600 bg-zinc-100 rounded-lg cursor-pointer">
                          Cancel
                        </button>
                        <button type="submit" disabled={customerSaving} className="min-h-[34px] px-4 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg cursor-pointer disabled:opacity-60">
                          {customerSaving ? 'Saving...' : 'Save Customer'}
                        </button>
                      </div>
                    </form>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  // ========================================================================
  // TAB: ALL BOOKINGS (ADMIN DEFAULT — EDITABLE & DELETABLE)
  // ========================================================================
  return (
    <section className="max-w-[1180px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      <div>
        <p className="text-xs font-semibold text-[#C80600] uppercase tracking-wider mb-1">Admin Console · Operations</p>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A0A0C] tracking-tight">
          All wash bookings
        </h2>
        <p className="text-sm text-zinc-600 mt-1">
          Full administrative oversight across all bookings, employees, roles, website content, services, garages, and system settings.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-zinc-200 rounded-xl p-4">
          <p className="text-xs text-zinc-500">Total Bookings</p>
          <p className="font-display text-2xl font-bold text-[#0A0A0C] tabular-nums mt-1">{stats.total}</p>
        </div>
        <div className="bg-white border border-zinc-200 rounded-xl p-4">
          <p className="text-xs text-zinc-500">Active Queue</p>
          <p className="font-display text-2xl font-bold text-[#C80600] tabular-nums mt-1">{stats.active}</p>
        </div>
        <div className="bg-white border border-zinc-200 rounded-xl p-4">
          <p className="text-xs text-zinc-500">Staff Accounts</p>
          <p className="font-display text-2xl font-bold text-amber-700 tabular-nums mt-1">
            {employees.filter((e) => e.isActive).length}
          </p>
        </div>
        <div className="bg-white border border-zinc-200 rounded-xl p-4">
          <p className="text-xs text-zinc-500">Completed Revenue</p>
          <p className="font-display text-2xl font-bold text-[#15803D] tabular-nums mt-1">
            {formatINR(stats.revenue)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'active', label: 'Active' },
              { id: 'completed', label: 'Completed' },
              { id: 'cancelled', label: 'Cancelled' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`min-h-[36px] px-3.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                statusFilter === f.id
                  ? 'bg-[#0F0F12] text-white border-[#0A0A0C]'
                  : 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            placeholder="Search Booking ID, plate, customer..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-zinc-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/25 focus:border-[#DC0600]"
          />
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="bg-white border border-zinc-200 rounded-xl h-28 animate-pulse" />
          ))}
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-xl p-10 text-center">
          <CalendarCheck className="w-8 h-8 text-zinc-400 mx-auto mb-3" />
          <p className="text-sm font-semibold text-[#0A0A0C]">No bookings match your filter</p>
          <p className="text-xs text-zinc-600 mt-1">
            Customer bookings will appear here for full administrative control.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredBookings.map((b) => {
            const busy = busyId === b.id;
            const isEditing = editingBookingId === b.id;
            const selectedWasher =
              washerDrafts[b.id] ?? (b.washerName || systemSettings.defaultWasherName || ADMIN_WASHER_NAMES[0]);

            return (
              <article key={b.id} className="bg-white border border-zinc-200 rounded-xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const id = getBookingDisplayId(b);
                          void navigator.clipboard?.writeText(id);
                        }}
                        title="Copy Booking ID"
                        className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#0A0A0C] bg-zinc-100 hover:bg-zinc-200 px-2 py-0.5 rounded transition-colors cursor-pointer"
                      >
                        <span>{getBookingDisplayId(b)}</span>
                        <Copy className="w-3 h-3 text-zinc-500" />
                      </button>
                      <span className="font-mono text-xs font-semibold text-zinc-700 bg-zinc-50 border border-zinc-200 px-2 py-0.5 rounded">
                        {b.plateNumber}
                      </span>
                      <span className={`text-xs font-semibold ${STATUS_TONES[b.status]}`}>
                        {STATUS_LABELS[b.status]}
                      </span>
                      {b.garageName && <span className="text-xs text-zinc-500">· {b.garageName}</span>}
                    </div>
                    <h3 className="font-display text-base sm:text-lg font-semibold text-[#0A0A0C]">
                      {b.serviceName}
                    </h3>
                    <p className="text-xs text-zinc-600">
                      {b.customerName} · {b.customerPhone} · {b.vehicleLabel}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {b.slotDate} · {b.slotTime} IST · {b.area}, {b.city}
                      {b.state ? `, ${b.state}` : ''} ·{' '}
                      <span className="capitalize">{b.mode}</span>
                    </p>
                  </div>

                  <div className="sm:text-right shrink-0 space-y-2">
                    <div>
                      <p className="font-display text-xl font-bold text-[#0A0A0C] tabular-nums">
                        {formatINR(b.totalAmount)}
                      </p>
                      <p className="text-[11px] text-zinc-500 capitalize">
                        {b.paymentMethod.replace(/_/g, ' ')}
                      </p>
                    </div>
                    <div className="flex sm:justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => (isEditing ? setEditingBookingId(null) : startEditBooking(b))}
                        className="inline-flex items-center gap-1 min-h-[30px] px-2.5 text-[11px] font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>{isEditing ? 'Close' : 'Edit'}</span>
                      </button>
                      {confirmDeleteBookingId === b.id ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              void onDeleteBooking(b.id);
                              setConfirmDeleteBookingId(null);
                            }}
                            className="min-h-[30px] px-2.5 text-[11px] font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteBookingId(null)}
                            className="min-h-[30px] px-2 text-[11px] text-zinc-600 hover:bg-zinc-100 rounded-lg cursor-pointer"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteBookingId(b.id)}
                          className="inline-flex items-center gap-1 min-h-[30px] px-2.5 text-[11px] font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {isEditing && (
                  <form
                    onSubmit={(e) => void handleSaveBookingEdit(e, b.id)}
                    className="pt-3 border-t border-zinc-100 space-y-3"
                  >
                    {bookingEditError && (
                      <p role="alert" className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                        {bookingEditError}
                      </p>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <label className="space-y-1">
                        <span className="text-[11px] font-semibold text-zinc-600">Status</span>
                        <select
                          value={bookingDraft.status}
                          onChange={(e) =>
                            setBookingDraft((p) => ({ ...p, status: e.target.value as BookingStatus }))
                          }
                          className="w-full px-2.5 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white"
                        >
                          {ALL_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {STATUS_LABELS[st]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] font-semibold text-zinc-600">Assigned Detailer</span>
                        <input
                          type="text"
                          value={bookingDraft.washerName}
                          onChange={(e) => setBookingDraft((p) => ({ ...p, washerName: e.target.value }))}
                          className="w-full px-2.5 py-1.5 text-xs border border-zinc-300 rounded-lg"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] font-semibold text-zinc-600">Slot Date</span>
                        <input
                          type="text"
                          placeholder="YYYY-MM-DD"
                          value={bookingDraft.slotDate}
                          onChange={(e) => setBookingDraft((p) => ({ ...p, slotDate: e.target.value }))}
                          className="w-full px-2.5 py-1.5 text-xs font-mono border border-zinc-300 rounded-lg"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] font-semibold text-zinc-600">Slot Time</span>
                        <select
                          value={bookingDraft.slotTime}
                          onChange={(e) =>
                            setBookingDraft((p) => ({ ...p, slotTime: e.target.value as SlotTime }))
                          }
                          className="w-full px-2.5 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white"
                        >
                          {SLOT_TIMES.map((slot) => (
                            <option key={slot} value={slot}>
                              {slot}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1 sm:col-span-2">
                        <span className="text-[11px] font-semibold text-zinc-600">Address</span>
                        <input
                          type="text"
                          value={bookingDraft.address}
                          onChange={(e) => setBookingDraft((p) => ({ ...p, address: e.target.value }))}
                          className="w-full px-2.5 py-1.5 text-xs border border-zinc-300 rounded-lg"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] font-semibold text-zinc-600">Pincode</span>
                        <input
                          type="text"
                          maxLength={6}
                          value={bookingDraft.pincode}
                          onChange={(e) =>
                            setBookingDraft((p) => ({ ...p, pincode: e.target.value.replace(/\D/g, '') }))
                          }
                          className="w-full px-2.5 py-1.5 text-xs font-mono border border-zinc-300 rounded-lg"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] font-semibold text-zinc-600">Notes</span>
                        <input
                          type="text"
                          value={bookingDraft.notes}
                          onChange={(e) => setBookingDraft((p) => ({ ...p, notes: e.target.value }))}
                          className="w-full px-2.5 py-1.5 text-xs border border-zinc-300 rounded-lg"
                        />
                      </label>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingBookingId(null)}
                        className="min-h-[34px] px-3 text-xs text-zinc-600 bg-zinc-100 rounded-lg cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={bookingSaving}
                        className="min-h-[34px] px-4 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg cursor-pointer disabled:opacity-60"
                      >
                        {bookingSaving ? 'Saving...' : 'Save Booking'}
                      </button>
                    </div>
                  </form>
                )}

                {!isEditing && b.status !== 'completed' && b.status !== 'cancelled' && (
                  <div className="pt-3 border-t border-zinc-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <label htmlFor={`admin-washer-${b.id}`} className="text-xs text-zinc-500 shrink-0">
                        Detailer:
                      </label>
                      <select
                        id={`admin-washer-${b.id}`}
                        value={selectedWasher}
                        onChange={(e) =>
                          setWasherDrafts((prev) => ({ ...prev, [b.id]: e.target.value }))
                        }
                        className="px-2.5 py-1.5 text-xs bg-white border border-zinc-300 rounded-lg"
                      >
                        {ADMIN_WASHER_NAMES.map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {b.status === 'scheduled' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleBookingAction(b, 'washer_assigned')}
                          className="min-h-[36px] px-3 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg cursor-pointer disabled:opacity-60"
                        >
                          Assign Detailer
                        </button>
                      )}
                      {(b.status === 'scheduled' || b.status === 'washer_assigned') && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleBookingAction(b, 'in_progress')}
                          className="min-h-[36px] px-3 text-xs font-semibold text-[#0A0A0C] bg-zinc-100 hover:bg-zinc-200 rounded-lg cursor-pointer disabled:opacity-60"
                        >
                          Start Wash
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleBookingAction(b, 'completed')}
                        className="min-h-[36px] px-3 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-lg cursor-pointer disabled:opacity-60"
                      >
                        Mark Completed
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleBookingAction(b, 'cancelled')}
                        className="min-h-[36px] px-3 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer disabled:opacity-60"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
