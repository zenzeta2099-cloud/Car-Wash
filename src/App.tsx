import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { CheckCircle2, X } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell } from './components/AppShell';
import { PublicSiteShell } from './components/PublicSiteShell';
import { OfflineIndicator } from './components/OfflineIndicator';
import { HeroSection } from './components/HeroSection';
import { ServicesSection } from './components/ServicesSection';
import { BookingFlow, type CreateBookingPayload } from './components/BookingFlow';
import {
  GarageView,
  type GarageInput,
  type VehicleInput,
} from './components/GarageView';
import { BookingsView } from './components/BookingsView';
import { PlansSection } from './components/PlansSection';
import { NotificationsView } from './components/NotificationsView';
import {
  AccountRegistrationView,
  type RegistrationPayload,
} from './components/AccountRegistrationView';
import {
  CustomerProfileView,
  type CustomerProfileSavePayload,
} from './components/CustomerProfileView';
import { Footer } from './components/Footer';
import { AboutUsView } from './components/AboutUsView';
import { StudioGaragesDirectory } from './components/StudioGaragesDirectory';
import { ContactUsView } from './components/ContactUsView';
import { PortalLoginView, type LoginScreenMode } from './components/PortalLoginView';
import { EmployeePortalView } from './components/EmployeePortalView';
import {
  AdminPortalView,
  type AdminBookingUpdateInput,
  type AdminCustomerUpdateInput,
  type EmployeeInput,
  type RoleInput,
  type SystemSettingsInput,
} from './components/AdminPortalView';
import { MEMBERSHIP_PLANS, SERVICES, STATUS_LABELS, STUDIO_GARAGES } from './lib/catalog';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isAdminUser,
  provisionEmployeeAuthAccount,
  sendEmployeePasswordReset,
  testConnection,
  type ProvisionAuthResult,
} from './lib/firebase';
import {
  DEFAULT_SYSTEM_SETTINGS,
  STARTER_ROLES,
  emailToEmployeeId,
  getAllowedEmployeeTabs,
  hasEmployeePermission,
  sanitizePermissions,
} from './lib/rbac';
import {
  DEFAULT_SITE_CONTENT,
  defaultPlanSeeds,
  defaultServiceSeeds,
  defaultStudioGarageSeeds,
  recordToMembershipPlan,
  recordToServiceDefinition,
  type MembershipPlanInput,
  type PublicServiceInput,
  type SiteContentInput,
  type StudioGarageInput,
} from './lib/siteContent';
import {
  OperationType,
  type ActiveTab,
  type AdminPortalTab,
  type Booking,
  type BookingStatus,
  type EmployeePortalTab,
  type EmployeeRecord,
  type EmployeeRole,
  type Garage,
  type MembershipPlanId,
  type MembershipPlanRecord,
  type NotificationCategory,
  type NotificationItem,
  type NotificationPrefs,
  type PortalMode,
  type PublicPageId,
  type PublicServiceRecord,
  type ServiceId,
  type SlotTime,
  type StudioGarage,
  type UserProfile,
  type Vehicle,
  type VehicleType,
} from './lib/types';
import {
  VALIDATION_LIMITS,
  clampText,
  generateBookingNumber,
  getBookingDisplayId,
} from './lib/validation';

const PORTAL_STORAGE_KEY = 'evolution_portal_mode';

function readInitialPortalState(): {
  portalMode: PortalMode;
  loginScreen: LoginScreenMode | null;
} {
  if (typeof window === 'undefined') {
    return { portalMode: 'customer', loginScreen: null };
  }
  const hash = window.location.hash.toLowerCase();
  const path = window.location.pathname.toLowerCase();
  let stored: PortalMode = 'customer';
  try {
    const val = window.sessionStorage.getItem(PORTAL_STORAGE_KEY);
    if (val === 'customer' || val === 'employee' || val === 'admin') {
      stored = val;
    }
  } catch {
    // ignore storage errors
  }

  if (hash === '#admin' || path === '/admin') {
    return { portalMode: 'admin', loginScreen: 'admin' };
  }
  if (hash === '#employee-login') {
    return { portalMode: 'employee', loginScreen: 'employee' };
  }
  if (hash === '#customer-login') {
    return { portalMode: 'customer', loginScreen: 'customer' };
  }
  if (hash === '#login') {
    return { portalMode: stored, loginScreen: 'chooser' };
  }
  return { portalMode: stored, loginScreen: null };
}

function writeHash(hash: string) {
  if (typeof window === 'undefined') return;
  if (window.location.hash !== hash) {
    window.history.replaceState(null, '', hash);
  }
}

const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  notifyBookingConfirm: true,
  notifyWasherAssigned: true,
  notifyWashProgress: true,
  notifyInvoiceReady: true,
  notifyReminders: true,
  notifyWhatsApp: true,
  notifySms: false,
  notifyBrowserPush: false,
};

interface ConfirmedBookingSummary {
  id: string;
  bookingNumber: string;
  serviceName: string;
  garageName: string;
  area: string;
  city: string;
  state?: string;
  slotDate: string;
  slotTime: SlotTime;
  status: BookingStatus;
  totalAmount: number;
  channelLabel: string;
}

function buildBookingNotificationBody(params: {
  bookingNumber: string;
  serviceName: string;
  garageName?: string;
  area?: string;
  city?: string;
  state?: string;
  slotDate: string;
  slotTime: string;
  statusLabel: string;
  extra?: string;
}): string {
  const locationParts = [params.area, params.city, params.state].filter(Boolean).join(', ');
  const garagePart = params.garageName
    ? `${params.garageName}${locationParts ? ` (${locationParts})` : ''}`
    : locationParts || 'Assigned garage';
  const base = `Booking ID: ${params.bookingNumber} | Service: ${params.serviceName} | Garage: ${garagePart} | Slot: ${params.slotDate} ${params.slotTime} | Status: ${params.statusLabel}`;
  return clampText(params.extra ? `${base}. ${params.extra}` : `${base}.`, VALIDATION_LIMITS.NOTIF_BODY_MAX);
}

function EvolutionApp() {
  const initialPortal = readInitialPortalState();
  const [portalMode, setPortalMode] = useState<PortalMode>(initialPortal.portalMode);
  const [loginScreen, setLoginScreen] = useState<LoginScreenMode | null>(initialPortal.loginScreen);
  const [publicPage, setPublicPage] = useState<PublicPageId>('home');
  const [activeTab, setActiveTab] = useState<ActiveTab>('services');
  const [employeeTab, setEmployeeTab] = useState<EmployeePortalTab>('bookings');
  const [adminTab, setAdminTab] = useState<AdminPortalTab>('bookings');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [unverifiedUser, setUnverifiedUser] = useState<User | null>(null);
  const [employeeRecord, setEmployeeRecord] = useState<EmployeeRecord | null>(null);

  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | null>(null);
  const [garages, setGarages] = useState<Garage[]>([]);
  const [garagesLoading, setGaragesLoading] = useState(false);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [vehiclesLoading, setVehiclesLoading] = useState(false);

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [allBookings, setAllBookings] = useState<Booking[]>([]);
  const [allCustomers, setAllCustomers] = useState<UserProfile[]>([]);
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [roles, setRoles] = useState<EmployeeRole[]>([]);
  const [systemSettings, setSystemSettings] = useState<SystemSettingsInput>(DEFAULT_SYSTEM_SETTINGS);
  const [siteContent, setSiteContent] = useState<SiteContentInput>(DEFAULT_SITE_CONTENT);
  const [serviceRecords, setServiceRecords] = useState<PublicServiceRecord[]>([]);
  const [planRecords, setPlanRecords] = useState<MembershipPlanRecord[]>([]);
  const [liveStudioGarages, setLiveStudioGarages] = useState<StudioGarage[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [adminDataLoading, setAdminDataLoading] = useState(false);
  const [adminMode, setAdminMode] = useState(false);

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);

  const [selectedVehicleType, setSelectedVehicleType] = useState<VehicleType>('compact_suv');
  const [preselectedServiceId, setPreselectedServiceId] = useState<ServiceId>('snow_foam');
  const [preselectedVehicleId, setPreselectedVehicleId] = useState<string | null>(null);
  const [preselectedGarageId, setPreselectedGarageId] = useState<string | null>(null);
  const [savingPlan, setSavingPlan] = useState<MembershipPlanId | null>(null);
  const [lastConfirmedBooking, setLastConfirmedBooking] = useState<ConfirmedBookingSummary | null>(null);
  const [bookingSearchQuery, setBookingSearchQuery] = useState('');
  const [bookingsSubTab, setBookingsSubTab] = useState<'new' | 'history'>('new');

  const [toast, setToast] = useState<string | null>(null);

  const effectiveServices = useMemo(() => {
    if (serviceRecords.length === 0) return SERVICES;
    return serviceRecords.map((rec, idx) => recordToServiceDefinition(rec, idx));
  }, [serviceRecords]);

  const effectivePlans = useMemo(() => {
    if (planRecords.length === 0) return MEMBERSHIP_PLANS;
    return planRecords.map((rec) => recordToMembershipPlan(rec));
  }, [planRecords]);

  const effectiveStudioGarages = useMemo(
    () => (liveStudioGarages.length > 0 ? liveStudioGarages : STUDIO_GARAGES),
    [liveStudioGarages],
  );

  const isSingleAdmin = isAdminUser(user?.email, user?.emailVerified);
  const allowedEmployeeTabs = employeeRecord
    ? getAllowedEmployeeTabs(employeeRecord.permissions)
    : [];
  const canManageBookings =
    isSingleAdmin || hasEmployeePermission(employeeRecord, 'manage_bookings');
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const defaultGarage = garages.find((g) => g.isDefault) || garages[0] || null;

  const persistPortalMode = useCallback((mode: PortalMode) => {
    setPortalMode(mode);
    try {
      window.sessionStorage.setItem(PORTAL_STORAGE_KEY, mode);
    } catch {
      // ignore storage errors
    }
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Startup connection check & real-time public content sync
  useEffect(() => {
    void testConnection();
    const unsubSettings = onSnapshot(
      doc(db, 'systemSettings', 'app'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<SystemSettingsInput>;
          setSystemSettings({ ...DEFAULT_SYSTEM_SETTINGS, ...data });
        }
      },
      () => {
        // fallback cleanly to defaults if settings doc not initialized yet
      },
    );

    const unsubContent = onSnapshot(
      doc(db, 'siteContent', 'main'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<SiteContentInput>;
          setSiteContent({ ...DEFAULT_SITE_CONTENT, ...data });
        }
      },
      () => {
        // fallback cleanly to default copy
      },
    );

    const unsubServices = onSnapshot(
      collection(db, 'services'),
      (snap) => {
        const list: PublicServiceRecord[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<PublicServiceRecord, 'id'>),
        }));
        list.sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
        setServiceRecords(list);
      },
      () => {
        // fallback cleanly to default catalog
      },
    );

    const unsubPlans = onSnapshot(
      collection(db, 'plans'),
      (snap) => {
        const list: MembershipPlanRecord[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MembershipPlanRecord, 'id'>),
        }));
        list.sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
        setPlanRecords(list);
      },
      () => {
        // fallback cleanly to default plans
      },
    );

    const unsubGarages = onSnapshot(
      collection(db, 'studioGarages'),
      (snap) => {
        const list: StudioGarage[] = snap.docs.map((d) => {
          const raw = d.data() as Omit<StudioGarage, 'id'>;
          return {
            id: d.id,
            name: raw.name,
            city: raw.city,
            area: raw.area,
            address: raw.address,
            pincode: raw.pincode,
            phone: raw.phone || '',
            hours: raw.hours || '',
            bayType: raw.bayType || '',
            serviceIds: raw.serviceIds || [],
          };
        });
        list.sort((a, b) => a.city.localeCompare(b.city) || a.name.localeCompare(b.name));
        setLiveStudioGarages(list);
      },
      () => {
        // fallback cleanly to default hubs
      },
    );

    return () => {
      unsubSettings();
      unsubContent();
      unsubServices();
      unsubPlans();
      unsubGarages();
    };
  }, []);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (!currentUser) {
        setUserProfile(null);
        setGarages([]);
        setVehicles([]);
        setBookings([]);
        setAllBookings([]);
        setAllCustomers([]);
        setEmployees([]);
        setRoles([]);
        setNotifications([]);
        setAdminMode(false);
        setEmployeeRecord(null);
      }
    });
    return unsubscribe;
  }, []);

  // Sync login modal screens on hash changes
  useEffect(() => {
    function handleHashChange() {
      const next = readInitialPortalState();
      setLoginScreen(next.loginScreen);
      if (next.loginScreen && next.loginScreen !== 'chooser') {
        persistPortalMode(next.loginScreen);
      }
    }
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [persistPortalMode]);

  const ensureUserProfile = useCallback(async (currentUser: User) => {
    const ref = doc(db, 'users', currentUser.uid);
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const data = snap.data() as Partial<UserProfile>;
        // Gracefully upgrade legacy v1 user profile docs missing registration / notification fields
        if (typeof data.isRegistered !== 'boolean' || typeof data.notifyBookingConfirm !== 'boolean') {
          await updateDoc(ref, {
            altPhone: data.altPhone ?? '',
            customerType: data.customerType ?? 'society',
            gstin: data.gstin ?? '',
            isRegistered: Boolean(data.phone && data.defaultAddress),
            notifyBookingConfirm: data.notifyBookingConfirm ?? true,
            notifyWasherAssigned: data.notifyWasherAssigned ?? true,
            notifyWashProgress: data.notifyWashProgress ?? true,
            notifyInvoiceReady: data.notifyInvoiceReady ?? true,
            notifyReminders: data.notifyReminders ?? true,
            notifyWhatsApp: data.notifyWhatsApp ?? true,
            notifySms: data.notifySms ?? false,
            notifyBrowserPush: data.notifyBrowserPush ?? false,
            updatedAt: serverTimestamp(),
          });
          const refreshed = await getDoc(ref);
          if (refreshed.exists()) setUserProfile(refreshed.data() as UserProfile);
        } else {
          setUserProfile(data as UserProfile);
        }
      } else {
        const displayName = clampText(
          currentUser.displayName || currentUser.email?.split('@')[0] || 'Evolution Member',
          VALIDATION_LIMITS.NAME_MAX,
        );
        const email = clampText(currentUser.email || '', VALIDATION_LIMITS.EMAIL_MAX);
        await setDoc(ref, {
          userId: currentUser.uid,
          displayName,
          email,
          phone: '',
          altPhone: '',
          customerType: 'society',
          gstin: '',
          defaultCity: 'Bengaluru',
          defaultArea: '',
          defaultAddress: '',
          defaultPincode: '',
          isRegistered: false,
          membershipPlan: 'none',
          ...DEFAULT_NOTIFICATION_PREFS,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const created = await getDoc(ref);
        if (created.exists()) {
          setUserProfile(created.data() as UserProfile);
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${currentUser.uid}`);
    }
  }, []);

  const loadUserAvatar = useCallback(async (uid: string) => {
    try {
      const snap = await getDoc(doc(db, 'users', uid, 'media', 'avatar'));
      if (snap.exists()) {
        const data = snap.data() as { dataUrl?: string };
        setAvatarDataUrl(typeof data.dataUrl === 'string' && data.dataUrl ? data.dataUrl : null);
      } else {
        setAvatarDataUrl(null);
      }
    } catch {
      setAvatarDataUrl(null);
    }
  }, []);

  const loadGarages = useCallback(async (uid: string) => {
    setGaragesLoading(true);
    try {
      const q = query(collection(db, 'garages'), where('ownerId', '==', uid), limit(30));
      const snap = await getDocs(q);
      const list: Garage[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Garage, 'id'>),
      }));
      list.sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
      setGarages(list);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'garages');
    } finally {
      setGaragesLoading(false);
    }
  }, []);

  const loadVehicles = useCallback(async (uid: string) => {
    setVehiclesLoading(true);
    try {
      const q = query(collection(db, 'vehicles'), where('ownerId', '==', uid), limit(50));
      const snap = await getDocs(q);
      const list: Vehicle[] = snap.docs.map((d) => {
        const raw = d.data() as Omit<Vehicle, 'id'>;
        return {
          ...raw,
          id: d.id,
          garageId: raw.garageId ?? '',
        };
      });
      list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      setVehicles(list);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'vehicles');
    } finally {
      setVehiclesLoading(false);
    }
  }, []);

  const loadBookings = useCallback(async (uid: string) => {
    setBookingsLoading(true);
    try {
      const ownQuery = query(collection(db, 'bookings'), where('userId', '==', uid), limit(50));
      const ownSnap = await getDocs(ownQuery);
      const ownList: Booking[] = ownSnap.docs.map((d) => {
        const raw = d.data() as Omit<Booking, 'id'>;
        return {
          ...raw,
          id: d.id,
          customerGstin: raw.customerGstin ?? '',
          garageId: raw.garageId ?? '',
          garageName: raw.garageName ?? '',
        };
      });
      ownList.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      setBookings(ownList);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'bookings');
    } finally {
      setBookingsLoading(false);
    }
  }, []);

  const loadEmployeeData = useCallback(async (emp: EmployeeRecord) => {
    const canReadBookings =
      hasEmployeePermission(emp, 'wash_queue') ||
      hasEmployeePermission(emp, 'manage_bookings') ||
      hasEmployeePermission(emp, 'schedule');
    const canReadCustomers = hasEmployeePermission(emp, 'customers');

    setBookingsLoading(true);
    try {
      if (canReadBookings) {
        const allSnap = await getDocs(query(collection(db, 'bookings'), limit(100)));
        const listAll: Booking[] = allSnap.docs.map((d) => {
          const raw = d.data() as Omit<Booking, 'id'>;
          return {
            ...raw,
            id: d.id,
            customerGstin: raw.customerGstin ?? '',
            garageId: raw.garageId ?? '',
            garageName: raw.garageName ?? '',
          };
        });
        listAll.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setAllBookings(listAll);
      } else {
        setAllBookings([]);
      }

      if (canReadCustomers) {
        const customersSnap = await getDocs(query(collection(db, 'users'), limit(100)));
        const custList: UserProfile[] = customersSnap.docs.map((d) => d.data() as UserProfile);
        custList.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setAllCustomers(custList);
      } else {
        setAllCustomers([]);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'bookings');
    } finally {
      setBookingsLoading(false);
    }
  }, []);

  const loadAdminData = useCallback(async () => {
    setAdminDataLoading(true);
    setBookingsLoading(true);
    try {
      const [allSnap, customersSnap, rolesSnap, empSnap, settingsSnap] = await Promise.all([
        getDocs(query(collection(db, 'bookings'), limit(150))),
        getDocs(query(collection(db, 'users'), limit(150))),
        getDocs(query(collection(db, 'roles'), limit(50))),
        getDocs(query(collection(db, 'employees'), limit(100))),
        getDoc(doc(db, 'systemSettings', 'app')),
      ]);

      const listAll: Booking[] = allSnap.docs.map((d) => {
        const raw = d.data() as Omit<Booking, 'id'>;
        return {
          ...raw,
          id: d.id,
          customerGstin: raw.customerGstin ?? '',
          garageId: raw.garageId ?? '',
          garageName: raw.garageName ?? '',
        };
      });
      listAll.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      setAllBookings(listAll);

      const custList: UserProfile[] = customersSnap.docs.map((d) => d.data() as UserProfile);
      custList.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      setAllCustomers(custList);

      const roleList: EmployeeRole[] = rolesSnap.docs.map((d) => {
        const raw = d.data() as Omit<EmployeeRole, 'id'>;
        return {
          ...raw,
          id: d.id,
          permissions: sanitizePermissions(raw.permissions),
        };
      });
      roleList.sort((a, b) => a.name.localeCompare(b.name));
      setRoles(roleList);

      const empList: EmployeeRecord[] = empSnap.docs.map((d) => {
        const raw = d.data() as Omit<EmployeeRecord, 'id'>;
        return {
          ...raw,
          id: d.id,
          permissions: sanitizePermissions(raw.permissions),
        };
      });
      empList.sort((a, b) => a.displayName.localeCompare(b.displayName));
      setEmployees(empList);

      if (settingsSnap.exists()) {
        const rawSettings = settingsSnap.data() as Partial<SystemSettingsInput>;
        setSystemSettings({ ...DEFAULT_SYSTEM_SETTINGS, ...rawSettings });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'admin');
    } finally {
      setAdminDataLoading(false);
      setBookingsLoading(false);
    }
  }, []);

  const loadNotifications = useCallback(async (uid: string) => {
    setNotificationsLoading(true);
    try {
      const q = query(collection(db, 'notifications'), where('userId', '==', uid), limit(50));
      const snap = await getDocs(q);
      const list: NotificationItem[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<NotificationItem, 'id'>),
      }));
      list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      setNotifications(list);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'notifications');
    } finally {
      setNotificationsLoading(false);
    }
  }, []);

  const pushNotificationRecord = useCallback(
    async (
      targetUserId: string,
      title: string,
      body: string,
      category: NotificationCategory,
      bookingId = '',
      channel: NotificationItem['channel'] = 'in_app',
      bookingNumber = '',
    ) => {
      try {
        await addDoc(collection(db, 'notifications'), {
          userId: targetUserId,
          title: clampText(title, VALIDATION_LIMITS.NOTIF_TITLE_MAX),
          body: clampText(body, VALIDATION_LIMITS.NOTIF_BODY_MAX),
          category,
          bookingId,
          ...(bookingNumber ? { bookingNumber: clampText(bookingNumber, VALIDATION_LIMITS.BOOKING_NUMBER_MAX) } : {}),
          channel,
          isRead: false,
          createdAt: serverTimestamp(),
        });
        if (user && targetUserId === user.uid) {
          await loadNotifications(user.uid);
          if (
            userProfile?.notifyBrowserPush &&
            typeof window !== 'undefined' &&
            'Notification' in window &&
            Notification.permission === 'granted'
          ) {
            new Notification(title, { body, icon: '/pwa-192x192.png' });
          }
        }
      } catch (error) {
        console.warn('Could not save notification record:', error);
      }
    },
    [user, userProfile?.notifyBrowserPush, loadNotifications],
  );

  const lookupEmployeeRecord = useCallback(async (candidate: User): Promise<EmployeeRecord | null> => {
    const cleanEmail = candidate.email?.trim().toLowerCase();
    if (!cleanEmail || !candidate.emailVerified) return null;
    try {
      const empId = emailToEmployeeId(cleanEmail);
      const snap = await getDoc(doc(db, 'employees', empId));
      if (!snap.exists()) return null;
      const raw = snap.data() as Omit<EmployeeRecord, 'id'>;
      if (raw.email !== cleanEmail || !raw.isActive) return null;
      return {
        ...raw,
        id: snap.id,
        permissions: sanitizePermissions(raw.permissions),
      };
    } catch {
      return null;
    }
  }, []);

  // Fetch data once auth is ready
  useEffect(() => {
    if (!authReady || !user) return;
    let cancelled = false;
    void (async () => {
      const singleAdmin = isAdminUser(user.email, user.emailVerified);

      if (portalMode === 'admin') {
        if (!singleAdmin) {
          setAuthError(
            `Access denied for ${user.email || 'this account'}. Only the single authorized Admin account (${ADMIN_EMAIL}) can access the Admin Console.`,
          );
          await signOut(auth);
          persistPortalMode('admin');
          setLoginScreen('admin');
          writeHash('#admin');
          return;
        }
        if (!cancelled) {
          void ensureUserProfile(user);
          void loadGarages(user.uid);
          void loadVehicles(user.uid);
          void loadBookings(user.uid);
          void loadAdminData();
          void loadNotifications(user.uid);
        }
        return;
      }

      if (portalMode === 'employee') {
        if (!user.emailVerified) {
          setEmployeeRecord(null);
          setUnverifiedUser(user);
          setLoginScreen('employee');
          writeHash('#employee-login');
          setAuthError(
            'Please verify your email address using the link sent to your inbox before accessing the Employee Portal.',
          );
          return;
        }
        const emp = await lookupEmployeeRecord(user);
        if (cancelled) return;
        if (!emp) {
          setEmployeeRecord(null);
          setAuthError(
            `Access denied for ${user.email || 'this account'}. Ask the Evolution Admin to add or activate your employee account before signing in.`,
          );
          await signOut(auth);
          persistPortalMode('employee');
          setLoginScreen('employee');
          writeHash('#employee-login');
          return;
        }
        setEmployeeRecord(emp);
        const tabs = getAllowedEmployeeTabs(emp.permissions);
        if (tabs.length > 0) {
          setEmployeeTab((prev) => (tabs.includes(prev) ? prev : tabs[0]));
        }
        void loadEmployeeData(emp);
        return;
      }

      // Customer Portal — load ONLY the signed-in customer's own records
      setAdminMode(false);
      setAllBookings([]);
      setAllCustomers([]);
      void ensureUserProfile(user);
      void loadUserAvatar(user.uid);
      void loadGarages(user.uid);
      void loadVehicles(user.uid);
      void loadBookings(user.uid);
      void loadNotifications(user.uid);
    })();
    return () => {
      cancelled = true;
    };
  }, [
    authReady,
    user,
    portalMode,
    lookupEmployeeRecord,
    persistPortalMode,
    ensureUserProfile,
    loadUserAvatar,
    loadGarages,
    loadVehicles,
    loadBookings,
    loadEmployeeData,
    loadAdminData,
    loadNotifications,
  ]);

  const handleOpenLoginChooser = useCallback(() => {
    setAuthError('');
    setAuthNotice('');
    setUnverifiedUser(null);
    setLoginScreen('chooser');
    writeHash('#login');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handlePortalSignIn = useCallback(
    async (mode: PortalMode) => {
      setAuthError('');
      setAuthNotice('');
      setUnverifiedUser(null);
      setAuthBusy(true);
      try {
        persistPortalMode(mode);
        const cred = await signInWithPopup(auth, googleProvider);
        if (mode === 'admin') {
          if (!isAdminUser(cred.user.email, cred.user.emailVerified)) {
            await signOut(auth);
            setAuthError(
              `Access denied for ${cred.user.email || 'this account'}. Only the authorized Admin account (${ADMIN_EMAIL}) can sign in here.`,
            );
            return;
          }
          setAdminTab('bookings');
          setLoginScreen(null);
          writeHash('');
          showToast('Signed in to Admin Console.');
        } else if (mode === 'employee') {
          const emp = await lookupEmployeeRecord(cred.user);
          if (!emp) {
            await signOut(auth);
            setAuthError(
              `Access denied for ${cred.user.email || 'this account'}. Your account is not active in the employee directory. Contact the Admin for access.`,
            );
            return;
          }
          setEmployeeRecord(emp);
          const tabs = getAllowedEmployeeTabs(emp.permissions);
          if (tabs.length > 0) setEmployeeTab(tabs[0]);
          setLoginScreen(null);
          writeHash('');
          showToast(`Signed in as ${emp.roleName || 'Employee'}.`);
        } else {
          const welcomeName =
            cred.user.displayName?.trim() ||
            cred.user.email?.split('@')[0] ||
            'Customer';
          setAdminMode(false);
          setAllBookings([]);
          setAllCustomers([]);
          setActiveTab('services');
          setLoginScreen(null);
          writeHash('');
          showToast(`Welcome to Evolution Auto Spa, ${welcomeName}!`);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Sign-in cancelled.';
        if (!msg.includes('popup-closed-by-user')) {
          setAuthError('Could not complete Google sign-in. Please try again.');
        }
      } finally {
        setAuthBusy(false);
      }
    },
    [lookupEmployeeRecord, persistPortalMode, showToast],
  );

  const handleEmployeeEmailSignIn = useCallback(
    async (email: string, password: string) => {
      setAuthError('');
      setAuthNotice('');
      setUnverifiedUser(null);
      setAuthBusy(true);
      try {
        persistPortalMode('employee');
        const cred = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
        if (!cred.user.emailVerified) {
          setUnverifiedUser(cred.user);
          setAuthError(
            'Please verify your email address using the link sent to your inbox before accessing the Employee Portal.',
          );
          return;
        }
        const emp = await lookupEmployeeRecord(cred.user);
        if (!emp) {
          await signOut(auth);
          setAuthError(
            `Access denied for ${cred.user.email || 'this account'}. Ask the Admin to activate your employee account.`,
          );
          return;
        }
        setEmployeeRecord(emp);
        const tabs = getAllowedEmployeeTabs(emp.permissions);
        if (tabs.length > 0) setEmployeeTab(tabs[0]);
        setLoginScreen(null);
        writeHash('');
        showToast(`Signed in as ${emp.roleName || 'Employee'}.`);
      } catch (err) {
        const code = (err as { code?: string })?.code || '';
        if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
          setAuthError('Invalid email or password. Please double-check your credentials or use Forgot password.');
        } else if (code === 'auth/operation-not-allowed') {
          setAuthError('Email/Password sign-in is not enabled in Firebase Authentication yet. Ask the Admin to enable it or use Google Sign-In.');
        } else if (code === 'auth/too-many-requests') {
          setAuthError('Too many failed attempts. Please wait a moment and try again.');
        } else {
          setAuthError('Could not sign in with email and password. Please try again.');
        }
      } finally {
        setAuthBusy(false);
      }
    },
    [lookupEmployeeRecord, persistPortalMode, showToast],
  );

  const handleResendVerification = useCallback(async () => {
    if (!unverifiedUser) return;
    try {
      await sendEmailVerification(unverifiedUser);
      setAuthNotice(`Verification email sent to ${unverifiedUser.email}. Verify it, then sign in again.`);
      setAuthError('');
      await signOut(auth);
      setUnverifiedUser(null);
    } catch {
      setAuthError('Could not resend verification email right now. Please try again shortly.');
    }
  }, [unverifiedUser]);

  const handleEmployeeResetPassword = useCallback(async (email: string) => {
    await sendEmployeePasswordReset(email);
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOut(auth);
    setAvatarDataUrl(null);
    persistPortalMode('customer');
    setLoginScreen(null);
    setPublicPage('home');
    writeHash('');
    showToast('Signed out.');
  }, [persistPortalMode, showToast]);

  // --- Multi-Garage CRUD (Admin-only) ---
  const handleAddGarage = useCallback(
    async (input: GarageInput): Promise<Garage> => {
      if (!user) throw new Error('Sign in required.');
      if (!isSingleAdmin) throw new Error('Only administrators can add or register garages.');
      try {
        if (input.isDefault && garages.some((g) => g.isDefault)) {
          const batch = writeBatch(db);
          garages.filter((g) => g.isDefault).forEach((g) => {
            batch.update(doc(db, 'garages', g.id), {
              isDefault: false,
              updatedAt: serverTimestamp(),
            });
          });
          await batch.commit();
        }
        const docRef = await addDoc(collection(db, 'garages'), {
          ownerId: user.uid,
          name: input.name,
          garageType: input.garageType,
          city: input.city,
          area: input.area,
          address: input.address,
          pincode: input.pincode,
          parkingBay: input.parkingBay,
          waterAccess: input.waterAccess,
          isDefault: garages.length === 0 ? true : input.isDefault,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await loadGarages(user.uid);
        showToast(`Garage "${input.name}" saved.`);
        return {
          id: docRef.id,
          ownerId: user.uid,
          ...input,
          createdAt: { toMillis: () => Date.now() } as unknown as Timestamp,
          updatedAt: { toMillis: () => Date.now() } as unknown as Timestamp,
        };
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'garages');
      }
    },
    [user, isSingleAdmin, garages, loadGarages, showToast],
  );

  const handleUpdateGarage = useCallback(
    async (id: string, input: GarageInput) => {
      if (!user || !isSingleAdmin) return;
      try {
        if (input.isDefault) {
          const batch = writeBatch(db);
          garages
            .filter((g) => g.id !== id && g.isDefault)
            .forEach((g) => {
              batch.update(doc(db, 'garages', g.id), {
                isDefault: false,
                updatedAt: serverTimestamp(),
              });
            });
          await batch.commit();
        }
        await updateDoc(doc(db, 'garages', id), {
          name: input.name,
          garageType: input.garageType,
          city: input.city,
          area: input.area,
          address: input.address,
          pincode: input.pincode,
          parkingBay: input.parkingBay,
          waterAccess: input.waterAccess,
          isDefault: input.isDefault,
          updatedAt: serverTimestamp(),
        });
        await loadGarages(user.uid);
        showToast('Garage updated.');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `garages/${id}`);
      }
    },
    [user, isSingleAdmin, garages, loadGarages, showToast],
  );

  const handleSetDefaultGarage = useCallback(
    async (id: string) => {
      if (!user || !isSingleAdmin) return;
      try {
        const batch = writeBatch(db);
        garages.forEach((g) => {
          batch.update(doc(db, 'garages', g.id), {
            isDefault: g.id === id,
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
        await loadGarages(user.uid);
        showToast('Default garage updated.');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `garages/${id}`);
      }
    },
    [user, isSingleAdmin, garages, loadGarages, showToast],
  );

  const handleDeleteGarage = useCallback(
    async (id: string) => {
      if (!user || !isSingleAdmin) return;
      try {
        await deleteDoc(doc(db, 'garages', id));
        await loadGarages(user.uid);
        showToast('Garage deleted.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `garages/${id}`);
      }
    },
    [user, isSingleAdmin, loadGarages, showToast],
  );

  // --- Vehicles CRUD ---
  const handleAddVehicle = useCallback(
    async (input: VehicleInput): Promise<Vehicle> => {
      if (!user) throw new Error('Sign in required.');
      try {
        const docRef = await addDoc(collection(db, 'vehicles'), {
          ownerId: user.uid,
          garageId: input.garageId || '',
          plateNumber: input.plateNumber,
          make: input.make,
          model: input.model,
          vehicleType: input.vehicleType,
          fuelType: input.fuelType,
          color: input.color,
          nickname: input.nickname,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await loadVehicles(user.uid);
        showToast(`${input.make} ${input.model} added.`);
        return {
          id: docRef.id,
          ownerId: user.uid,
          ...input,
          createdAt: { toMillis: () => Date.now() } as unknown as Timestamp,
          updatedAt: { toMillis: () => Date.now() } as unknown as Timestamp,
        };
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'vehicles');
      }
    },
    [user, loadVehicles, showToast],
  );

  const handleUpdateVehicle = useCallback(
    async (id: string, input: VehicleInput) => {
      if (!user) return;
      try {
        await updateDoc(doc(db, 'vehicles', id), {
          garageId: input.garageId || '',
          plateNumber: input.plateNumber,
          make: input.make,
          model: input.model,
          vehicleType: input.vehicleType,
          fuelType: input.fuelType,
          color: input.color,
          nickname: input.nickname,
          updatedAt: serverTimestamp(),
        });
        await loadVehicles(user.uid);
        showToast('Vehicle details updated.');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `vehicles/${id}`);
      }
    },
    [user, loadVehicles, showToast],
  );

  const handleDeleteVehicle = useCallback(
    async (id: string) => {
      if (!user) return;
      try {
        await deleteDoc(doc(db, 'vehicles', id));
        await loadVehicles(user.uid);
        if (preselectedVehicleId === id) setPreselectedVehicleId(null);
        showToast('Vehicle removed.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `vehicles/${id}`);
      }
    },
    [user, loadVehicles, preselectedVehicleId, showToast],
  );

  // --- Customer Registration ---
  const handleSaveRegistration = useCallback(
    async (payload: RegistrationPayload) => {
      if (!user) return;
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          displayName: payload.displayName,
          phone: payload.phone,
          altPhone: payload.altPhone,
          customerType: payload.customerType,
          gstin: payload.gstin,
          defaultCity: payload.defaultCity,
          defaultArea: payload.defaultArea,
          defaultAddress: payload.defaultAddress,
          defaultPincode: payload.defaultPincode,
          isRegistered: true,
          updatedAt: serverTimestamp(),
        });
        await ensureUserProfile(user);
        await pushNotificationRecord(
          user.uid,
          'Customer registration updated',
          `Your ${payload.customerType} profile for ${payload.defaultCity} (${payload.defaultPincode}) is active.`,
          'system',
        );
        showToast('Registration details saved.');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
      }
    },
    [user, ensureUserProfile, pushNotificationRecord, showToast],
  );

  const handleSaveCustomerProfile = useCallback(
    async (payload: CustomerProfileSavePayload) => {
      if (!user) return;
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          displayName: payload.displayName,
          phone: payload.phone,
          altPhone: payload.altPhone,
          customerType: payload.customerType,
          gstin: payload.gstin,
          defaultState: payload.defaultState,
          defaultCity: payload.defaultCity,
          defaultArea: payload.defaultArea,
          defaultAddress: payload.defaultAddress,
          defaultPincode: payload.defaultPincode,
          photoUrl: payload.photoUrl,
          isRegistered: true,
          updatedAt: serverTimestamp(),
        });

        const avatarRef = doc(db, 'users', user.uid, 'media', 'avatar');
        if (typeof payload.avatarDataUrl === 'string' && payload.avatarDataUrl) {
          await setDoc(avatarRef, {
            dataUrl: payload.avatarDataUrl,
            updatedAt: serverTimestamp(),
          });
          setAvatarDataUrl(payload.avatarDataUrl);
        } else if (payload.avatarDataUrl === null) {
          await deleteDoc(avatarRef).catch(() => {});
          setAvatarDataUrl(null);
        }

        await ensureUserProfile(user);
        showToast('Profile saved.');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
      }
    },
    [user, ensureUserProfile, showToast],
  );

  // --- Bookings CRUD ---
  const handleCreateBooking = useCallback(
    async (payload: CreateBookingPayload) => {
      if (!user) return;
      try {
        const bookingNumber = generateBookingNumber(payload.slotDate);
        const ref = await addDoc(collection(db, 'bookings'), {
          userId: user.uid,
          bookingNumber,
          customerName: payload.customerName,
          customerPhone: payload.customerPhone,
          customerGstin: payload.customerGstin || '',
          garageId: payload.garageId || '',
          garageName: payload.garageName || '',
          vehicleId: payload.vehicleId,
          vehicleLabel: payload.vehicleLabel,
          plateNumber: payload.plateNumber,
          vehicleType: payload.vehicleType,
          serviceId: payload.serviceId,
          serviceName: payload.serviceName,
          mode: payload.mode,
          addOns: payload.addOns,
          state: clampText(payload.state || '', VALIDATION_LIMITS.STATE_MAX),
          city: payload.city,
          area: payload.area,
          address: payload.address,
          pincode: payload.pincode,
          slotDate: payload.slotDate,
          slotTime: payload.slotTime,
          paymentMethod: payload.paymentMethod,
          basePrice: payload.basePrice,
          addOnTotal: payload.addOnTotal,
          gstAmount: payload.gstAmount,
          totalAmount: payload.totalAmount,
          status: 'scheduled',
          washerName: '',
          notes: payload.notes,
          rating: 0,
          reviewText: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await updateDoc(doc(db, 'users', user.uid), {
          displayName: payload.customerName,
          phone: payload.customerPhone,
          altPhone: userProfile?.altPhone || '',
          customerType: userProfile?.customerType || 'society',
          gstin: userProfile?.gstin || '',
          defaultCity: payload.city,
          defaultArea: payload.area,
          defaultAddress: payload.address,
          defaultPincode: payload.pincode,
          isRegistered: true,
          updatedAt: serverTimestamp(),
        });

        const selectedChannel: NotificationItem['channel'] = userProfile?.notifyBrowserPush
          ? 'push'
          : userProfile?.notifyWhatsApp
            ? 'whatsapp'
            : userProfile?.notifySms
              ? 'sms'
              : 'in_app';
        const channelLabel =
          selectedChannel === 'push'
            ? 'In-app & browser push'
            : selectedChannel === 'whatsapp'
              ? 'In-app (WhatsApp preference saved)'
              : selectedChannel === 'sms'
                ? 'In-app (SMS preference saved)'
                : 'In-app inbox';

        if (userProfile?.notifyBookingConfirm !== false) {
          await pushNotificationRecord(
            user.uid,
            `Booking confirmed · ${bookingNumber}`,
            buildBookingNotificationBody({
              bookingNumber,
              serviceName: payload.serviceName,
              garageName: payload.garageName,
              area: payload.area,
              city: payload.city,
              state: payload.state,
              slotDate: payload.slotDate,
              slotTime: payload.slotTime,
              statusLabel: STATUS_LABELS.scheduled,
            }),
            'booking',
            ref.id,
            selectedChannel,
            bookingNumber,
          );
        }

        setLastConfirmedBooking({
          id: ref.id,
          bookingNumber,
          serviceName: payload.serviceName,
          garageName: payload.garageName || 'Evolution Auto Spa',
          area: payload.area,
          city: payload.city,
          state: payload.state,
          slotDate: payload.slotDate,
          slotTime: payload.slotTime,
          status: 'scheduled',
          totalAmount: payload.totalAmount,
          channelLabel,
        });
        setBookingSearchQuery('');
        setBookingsSubTab('history');

        await Promise.all([
          ensureUserProfile(user),
          loadBookings(user.uid),
          portalMode === 'admin' && isSingleAdmin ? loadAdminData() : Promise.resolve(),
        ]);
        showToast(`Booking confirmed (${bookingNumber}).`);
        setAdminMode(false);
        if (portalMode === 'admin') {
          setAdminTab('user_bookings');
        } else {
          setActiveTab('bookings');
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'bookings');
      }
    },
    [
      user,
      userProfile,
      isSingleAdmin,
      portalMode,
      ensureUserProfile,
      loadBookings,
      loadAdminData,
      pushNotificationRecord,
      showToast,
    ],
  );

  const handleCancelBooking = useCallback(
    async (bookingId: string) => {
      if (!user) return;
      try {
        const target = bookings.find((b) => b.id === bookingId);
        await updateDoc(doc(db, 'bookings', bookingId), {
          status: 'cancelled',
          updatedAt: serverTimestamp(),
        });
        await loadBookings(user.uid);
        const displayId = target ? getBookingDisplayId(target) : '';
        await pushNotificationRecord(
          user.uid,
          displayId ? `Booking cancelled · ${displayId}` : 'Booking cancelled',
          target
            ? buildBookingNotificationBody({
                bookingNumber: displayId,
                serviceName: target.serviceName,
                garageName: target.garageName,
                area: target.area,
                city: target.city,
                state: target.state,
                slotDate: target.slotDate,
                slotTime: target.slotTime,
                statusLabel: STATUS_LABELS.cancelled,
                extra: 'You can rebook anytime',
              })
            : 'Your scheduled car wash slot has been cancelled. You can rebook anytime.',
          'booking',
          bookingId,
          'in_app',
          displayId,
        );
        showToast(displayId ? `Booking ${displayId} cancelled.` : 'Booking cancelled.');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `bookings/${bookingId}`);
      }
    },
    [user, bookings, loadBookings, pushNotificationRecord, showToast],
  );

  const handleRescheduleBooking = useCallback(
    async (
      bookingId: string,
      payload: { slotDate: string; slotTime: SlotTime; address: string; pincode: string; notes: string },
    ) => {
      if (!user) return;
      try {
        const target = bookings.find((b) => b.id === bookingId);
        await updateDoc(doc(db, 'bookings', bookingId), {
          slotDate: payload.slotDate,
          slotTime: payload.slotTime,
          address: payload.address,
          pincode: payload.pincode,
          notes: payload.notes,
          updatedAt: serverTimestamp(),
        });
        await loadBookings(user.uid);
        const displayId = target ? getBookingDisplayId(target) : '';
        await pushNotificationRecord(
          user.uid,
          displayId ? `Booking rescheduled · ${displayId}` : 'Booking rescheduled',
          target
            ? buildBookingNotificationBody({
                bookingNumber: displayId,
                serviceName: target.serviceName,
                garageName: target.garageName,
                area: target.area,
                city: target.city,
                state: target.state,
                slotDate: payload.slotDate,
                slotTime: payload.slotTime,
                statusLabel: STATUS_LABELS[target.status],
                extra: 'Slot updated',
              })
            : `Moved to ${payload.slotDate} at ${payload.slotTime}.`,
          'reminder',
          bookingId,
          'in_app',
          displayId,
        );
        showToast(`Rescheduled to ${payload.slotDate} at ${payload.slotTime}.`);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `bookings/${bookingId}`);
      }
    },
    [user, bookings, loadBookings, pushNotificationRecord, showToast],
  );

  const handleSubmitReview = useCallback(
    async (bookingId: string, rating: number, reviewText: string) => {
      if (!user) return;
      try {
        await updateDoc(doc(db, 'bookings', bookingId), {
          rating,
          reviewText,
          updatedAt: serverTimestamp(),
        });
        await loadBookings(user.uid);
        showToast('Thanks for rating your Evolution wash.');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `bookings/${bookingId}`);
      }
    },
    [user, loadBookings, showToast],
  );

  const handleAdminUpdateStatus = useCallback(
    async (bookingId: string, status: BookingStatus, washerName: string) => {
      if (!user || !canManageBookings) return;
      try {
        await updateDoc(doc(db, 'bookings', bookingId), {
          status,
          washerName: clampText(washerName, VALIDATION_LIMITS.WASHER_MAX),
          updatedAt: serverTimestamp(),
        });
        const target = allBookings.find((b) => b.id === bookingId);
        if (target && systemSettings.autoNotifyCustomers) {
          const displayId = getBookingDisplayId(target);
          const statusLabel = STATUS_LABELS[status];
          const title =
            status === 'washer_assigned'
              ? `Detailer assigned · ${displayId}`
              : status === 'in_progress'
                ? `Wash in progress · ${displayId}`
                : status === 'cancelled'
                  ? `Booking cancelled · ${displayId}`
                  : status === 'completed'
                    ? `Wash completed · ${displayId}`
                    : `Booking confirmed · ${displayId}`;
          const extra =
            status === 'completed'
              ? 'GST receipt is ready to view'
              : status === 'washer_assigned' && washerName
                ? `Detailer: ${washerName}`
                : undefined;
          const cat: NotificationCategory =
            status === 'washer_assigned'
              ? 'washer'
              : status === 'completed'
                ? 'invoice'
                : 'booking';
          await pushNotificationRecord(
            target.userId,
            title,
            buildBookingNotificationBody({
              bookingNumber: displayId,
              serviceName: target.serviceName,
              garageName: target.garageName,
              area: target.area,
              city: target.city,
              state: target.state,
              slotDate: target.slotDate,
              slotTime: target.slotTime,
              statusLabel,
              extra,
            }),
            cat,
            bookingId,
            'in_app',
            displayId,
          );
        }
        if (isSingleAdmin) {
          await loadAdminData();
        } else if (employeeRecord) {
          await loadEmployeeData(employeeRecord);
        }
        showToast(`Order marked ${STATUS_LABELS[status]}.`);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `bookings/${bookingId}`);
      }
    },
    [
      user,
      canManageBookings,
      allBookings,
      systemSettings.autoNotifyCustomers,
      isSingleAdmin,
      employeeRecord,
      loadAdminData,
      loadEmployeeData,
      pushNotificationRecord,
      showToast,
    ],
  );

  // --- Admin-Only RBAC & System Settings Handlers ---
  const handleSeedStarterRoles = useCallback(async () => {
    if (!isSingleAdmin) return;
    try {
      const existingIds = new Set(roles.map((r) => r.id));
      const toAdd = STARTER_ROLES.filter((seed) => !existingIds.has(seed.id));
      if (toAdd.length === 0) {
        showToast('All starter roles are already loaded.');
        return;
      }
      const batch = writeBatch(db);
      for (const seed of toAdd) {
        batch.set(doc(db, 'roles', seed.id), {
          name: seed.name,
          description: seed.description,
          permissions: sanitizePermissions(seed.permissions),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      await loadAdminData();
      showToast(`Added ${toAdd.length} starter ${toAdd.length === 1 ? 'role' : 'roles'}.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'roles');
    }
  }, [isSingleAdmin, roles, loadAdminData, showToast]);

  const handleSaveRole = useCallback(
    async (input: RoleInput) => {
      if (!isSingleAdmin) return;
      try {
        const cleanPerms = sanitizePermissions(input.permissions);
        if (input.id) {
          const batch = writeBatch(db);
          batch.update(doc(db, 'roles', input.id), {
            name: input.name,
            description: input.description,
            permissions: cleanPerms,
            updatedAt: serverTimestamp(),
          });
          // Atomically sync updated role name and permissions to assigned employees
          employees
            .filter((emp) => emp.roleId === input.id)
            .forEach((emp) => {
              batch.update(doc(db, 'employees', emp.id), {
                roleName: input.name,
                permissions: cleanPerms,
                updatedAt: serverTimestamp(),
              });
            });
          await batch.commit();
          showToast(`Role "${input.name}" updated & synced to staff.`);
        } else {
          await addDoc(collection(db, 'roles'), {
            name: input.name,
            description: input.description,
            permissions: cleanPerms,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          showToast(`Role "${input.name}" created.`);
        }
        await loadAdminData();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'roles');
      }
    },
    [isSingleAdmin, employees, loadAdminData, showToast],
  );

  const handleDeleteRole = useCallback(
    async (roleId: string) => {
      if (!isSingleAdmin) return;
      try {
        await deleteDoc(doc(db, 'roles', roleId));
        await loadAdminData();
        showToast('Role deleted.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `roles/${roleId}`);
      }
    },
    [isSingleAdmin, loadAdminData, showToast],
  );

  const handleSaveEmployee = useCallback(
    async (input: EmployeeInput): Promise<ProvisionAuthResult | void> => {
      if (!isSingleAdmin) return;
      try {
        const cleanEmail = input.email.trim().toLowerCase();
        const cleanPerms = sanitizePermissions(input.permissions);
        if (input.id) {
          await updateDoc(doc(db, 'employees', input.id), {
            displayName: input.displayName,
            phone: input.phone,
            roleId: input.roleId,
            roleName: input.roleName,
            permissions: cleanPerms,
            isActive: input.isActive,
            updatedAt: serverTimestamp(),
          });
          await loadAdminData();
          showToast(`Updated ${input.displayName}.`);
          return;
        }

        const empId = emailToEmployeeId(cleanEmail);
        await setDoc(doc(db, 'employees', empId), {
          email: cleanEmail,
          displayName: input.displayName,
          phone: input.phone,
          roleId: input.roleId,
          roleName: input.roleName,
          permissions: cleanPerms,
          isActive: input.isActive,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        let provisionResult: ProvisionAuthResult | undefined;
        if (input.initialPassword) {
          provisionResult = await provisionEmployeeAuthAccount(cleanEmail, input.initialPassword);
        }

        await loadAdminData();
        showToast(`Employee "${input.displayName}" added.`);
        return provisionResult;
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'employees');
      }
    },
    [isSingleAdmin, loadAdminData, showToast],
  );

  const handleSendEmployeeReset = useCallback(
    async (email: string) => {
      if (!isSingleAdmin) return;
      try {
        await sendEmployeePasswordReset(email);
        showToast(`Password reset link sent to ${email}.`);
      } catch {
        showToast('Could not send reset email. Check Firebase Auth Email/Password setup.');
      }
    },
    [isSingleAdmin, showToast],
  );

  const handleToggleEmployeeActive = useCallback(
    async (emp: EmployeeRecord) => {
      if (!isSingleAdmin) return;
      try {
        await updateDoc(doc(db, 'employees', emp.id), {
          isActive: !emp.isActive,
          updatedAt: serverTimestamp(),
        });
        await loadAdminData();
        showToast(
          !emp.isActive
            ? `${emp.displayName} activated.`
            : `${emp.displayName} suspended.`,
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `employees/${emp.id}`);
      }
    },
    [isSingleAdmin, loadAdminData, showToast],
  );

  const handleDeleteEmployee = useCallback(
    async (employeeId: string) => {
      if (!isSingleAdmin) return;
      try {
        await deleteDoc(doc(db, 'employees', employeeId));
        await loadAdminData();
        showToast('Employee removed.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `employees/${employeeId}`);
      }
    },
    [isSingleAdmin, loadAdminData, showToast],
  );

  const handleAdminUpdateBooking = useCallback(
    async (bookingId: string, input: AdminBookingUpdateInput) => {
      if (!isSingleAdmin) return;
      try {
        const prev = allBookings.find((b) => b.id === bookingId);
        await updateDoc(doc(db, 'bookings', bookingId), {
          status: input.status,
          washerName: input.washerName,
          slotDate: input.slotDate,
          slotTime: input.slotTime,
          address: input.address,
          pincode: input.pincode,
          notes: input.notes,
          updatedAt: serverTimestamp(),
        });
        if (prev && prev.status !== input.status && systemSettings.autoNotifyCustomers) {
          const displayId = getBookingDisplayId(prev);
          const statusLabel = STATUS_LABELS[input.status];
          const cat: NotificationCategory =
            input.status === 'washer_assigned'
              ? 'washer'
              : input.status === 'completed'
                ? 'invoice'
                : 'booking';
          await pushNotificationRecord(
            prev.userId,
            `${statusLabel} · ${displayId}`,
            buildBookingNotificationBody({
              bookingNumber: displayId,
              serviceName: prev.serviceName,
              garageName: prev.garageName,
              area: prev.area,
              city: prev.city,
              state: prev.state,
              slotDate: input.slotDate,
              slotTime: input.slotTime,
              statusLabel,
              extra: input.status === 'completed' ? 'GST receipt is ready to view' : undefined,
            }),
            cat,
            bookingId,
            'in_app',
            displayId,
          );
        }
        await loadAdminData();
        showToast('Booking updated.');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `bookings/${bookingId}`);
      }
    },
    [isSingleAdmin, allBookings, systemSettings.autoNotifyCustomers, pushNotificationRecord, loadAdminData, showToast],
  );

  const handleAdminDeleteBooking = useCallback(
    async (bookingId: string) => {
      if (!isSingleAdmin) return;
      try {
        await deleteDoc(doc(db, 'bookings', bookingId));
        await loadAdminData();
        showToast('Booking deleted.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `bookings/${bookingId}`);
      }
    },
    [isSingleAdmin, loadAdminData, showToast],
  );

  const handleAdminUpdateCustomer = useCallback(
    async (userId: string, input: AdminCustomerUpdateInput) => {
      if (!isSingleAdmin) return;
      try {
        await updateDoc(doc(db, 'users', userId), {
          displayName: input.displayName,
          phone: input.phone,
          customerType: input.customerType,
          defaultCity: input.defaultCity,
          defaultArea: input.defaultArea,
          defaultAddress: input.defaultAddress,
          defaultPincode: input.defaultPincode,
          membershipPlan: input.membershipPlan,
          updatedAt: serverTimestamp(),
        });
        await loadAdminData();
        showToast('Customer profile updated.');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
      }
    },
    [isSingleAdmin, loadAdminData, showToast],
  );

  const handleAdminDeleteCustomer = useCallback(
    async (userId: string) => {
      if (!isSingleAdmin) return;
      try {
        await deleteDoc(doc(db, 'users', userId));
        await loadAdminData();
        showToast('Customer profile deleted.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `users/${userId}`);
      }
    },
    [isSingleAdmin, loadAdminData, showToast],
  );

  const handleSaveSiteContent = useCallback(
    async (input: SiteContentInput) => {
      if (!isSingleAdmin) return;
      try {
        await setDoc(doc(db, 'siteContent', 'main'), {
          ...input,
          updatedAt: serverTimestamp(),
        });
        setSiteContent(input);
        showToast('Website content published.');
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'siteContent/main');
      }
    },
    [isSingleAdmin, showToast],
  );

  const handleSavePublicService = useCallback(
    async (input: PublicServiceInput) => {
      if (!isSingleAdmin) return;
      const docId = input.id || `service_${Date.now()}`;
      try {
        const { id: _ignored, ...fields } = input;
        void _ignored;
        await setDoc(doc(db, 'services', docId), {
          ...fields,
          updatedAt: serverTimestamp(),
        });
        showToast(`Service "${input.name}" saved.`);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `services/${docId}`);
      }
    },
    [isSingleAdmin, showToast],
  );

  const handleDeletePublicService = useCallback(
    async (serviceId: string) => {
      if (!isSingleAdmin) return;
      try {
        await deleteDoc(doc(db, 'services', serviceId));
        showToast('Service deleted.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `services/${serviceId}`);
      }
    },
    [isSingleAdmin, showToast],
  );

  const handleSeedDefaultServices = useCallback(async () => {
    if (!isSingleAdmin) return;
    try {
      const seeds = defaultServiceSeeds();
      const batch = writeBatch(db);
      for (const s of seeds) {
        const { id, ...fields } = s;
        batch.set(doc(db, 'services', id), {
          ...fields,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      showToast('Default services loaded into catalog.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'services');
    }
  }, [isSingleAdmin, showToast]);

  const handleSavePlan = useCallback(
    async (input: MembershipPlanInput) => {
      if (!isSingleAdmin) return;
      const docId = input.id || `plan_${Date.now()}`;
      try {
        const { id: _ignored, ...fields } = input;
        void _ignored;
        await setDoc(doc(db, 'plans', docId), {
          ...fields,
          updatedAt: serverTimestamp(),
        });
        showToast(`Plan "${input.name}" saved.`);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `plans/${docId}`);
      }
    },
    [isSingleAdmin, showToast],
  );

  const handleDeletePlan = useCallback(
    async (planId: string) => {
      if (!isSingleAdmin) return;
      try {
        await deleteDoc(doc(db, 'plans', planId));
        showToast('Plan deleted.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `plans/${planId}`);
      }
    },
    [isSingleAdmin, showToast],
  );

  const handleSeedDefaultPlans = useCallback(async () => {
    if (!isSingleAdmin) return;
    try {
      const seeds = defaultPlanSeeds();
      const batch = writeBatch(db);
      for (const p of seeds) {
        const { id, ...fields } = p;
        batch.set(doc(db, 'plans', id), {
          ...fields,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      showToast('Default plans loaded into catalog.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'plans');
    }
  }, [isSingleAdmin, showToast]);

  const handleSaveStudioGarage = useCallback(
    async (input: StudioGarageInput) => {
      if (!isSingleAdmin) return;
      const docId = input.id || `hub_${Date.now()}`;
      try {
        const { id: _ignored, ...fields } = input;
        void _ignored;
        await setDoc(doc(db, 'studioGarages', docId), {
          ...fields,
          updatedAt: serverTimestamp(),
        });
        showToast(`Garage hub "${input.name}" saved.`);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `studioGarages/${docId}`);
      }
    },
    [isSingleAdmin, showToast],
  );

  const handleDeleteStudioGarage = useCallback(
    async (garageId: string) => {
      if (!isSingleAdmin) return;
      try {
        await deleteDoc(doc(db, 'studioGarages', garageId));
        showToast('Garage hub deleted.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `studioGarages/${garageId}`);
      }
    },
    [isSingleAdmin, showToast],
  );

  const handleSeedDefaultStudioGarages = useCallback(async () => {
    if (!isSingleAdmin) return;
    try {
      const seeds = defaultStudioGarageSeeds();
      const batch = writeBatch(db);
      for (const g of seeds) {
        const { id, ...fields } = g;
        batch.set(doc(db, 'studioGarages', id), {
          ...fields,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      showToast('Default studio garages loaded.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'studioGarages');
    }
  }, [isSingleAdmin, showToast]);

  const handleSaveSystemSettings = useCallback(
    async (input: SystemSettingsInput) => {
      if (!isSingleAdmin) return;
      try {
        await setDoc(doc(db, 'systemSettings', 'app'), {
          ...input,
          updatedAt: serverTimestamp(),
        });
        setSystemSettings(input);
        showToast('System settings saved.');
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'systemSettings/app');
      }
    },
    [isSingleAdmin, showToast],
  );

  // --- Notification Preferences & Inbox ---
  const handleUpdatePrefs = useCallback(
    async (next: NotificationPrefs) => {
      if (!user) return;
      setSavingPrefs(true);
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          ...next,
          updatedAt: serverTimestamp(),
        });
        await ensureUserProfile(user);
        showToast('Notification preferences saved.');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
      } finally {
        setSavingPrefs(false);
      }
    },
    [user, ensureUserProfile, showToast],
  );

  const handleMarkRead = useCallback(
    async (id: string, isRead: boolean) => {
      if (!user) return;
      try {
        await updateDoc(doc(db, 'notifications', id), { isRead });
        await loadNotifications(user.uid);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `notifications/${id}`);
      }
    },
    [user, loadNotifications],
  );

  const handleMarkAllRead = useCallback(async () => {
    if (!user) return;
    const unread = notifications.filter((n) => !n.isRead);
    if (unread.length === 0) return;
    try {
      const batch = writeBatch(db);
      unread.forEach((n) => {
        batch.update(doc(db, 'notifications', n.id), { isRead: true });
      });
      await batch.commit();
      await loadNotifications(user.uid);
      showToast('All alerts marked read.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'notifications');
    }
  }, [user, notifications, loadNotifications, showToast]);

  const handleDeleteNotification = useCallback(
    async (id: string) => {
      if (!user) return;
      try {
        await deleteDoc(doc(db, 'notifications', id));
        await loadNotifications(user.uid);
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `notifications/${id}`);
      }
    },
    [user, loadNotifications],
  );

  const handleSelectPlan = useCallback(
    async (planId: MembershipPlanId) => {
      if (!user) {
        handleOpenLoginChooser();
        return;
      }
      setSavingPlan(planId);
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          membershipPlan: planId,
          updatedAt: serverTimestamp(),
        });
        await ensureUserProfile(user);
        showToast(
          planId === 'none'
            ? 'Monthly plan cancelled.'
            : 'Monthly wash plan saved to your account.',
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
      } finally {
        setSavingPlan(null);
      }
    },
    [user, handleOpenLoginChooser, ensureUserProfile, showToast],
  );

  const CUSTOMER_PORTAL_TABS: ActiveTab[] = [
    'services',
    'garage',
    'bookings',
    'plans',
    'notifications',
    'account',
  ];

  function navigateAppTab(tab: ActiveTab) {
    const resolvedTab: ActiveTab = tab === 'book' ? 'bookings' : tab;
    if (tab === 'book') {
      setBookingsSubTab('new');
    }
    if (
      user &&
      portalMode === 'admin' &&
      isSingleAdmin &&
      resolvedTab !== 'about' &&
      resolvedTab !== 'contact'
    ) {
      setAdminTab(resolvedTab === 'bookings' ? 'user_bookings' : resolvedTab);
    } else if (portalMode === 'customer' && !CUSTOMER_PORTAL_TABS.includes(resolvedTab)) {
      setActiveTab('services');
    } else {
      if (portalMode === 'admin' && (resolvedTab === 'about' || resolvedTab === 'contact')) {
        persistPortalMode('customer');
      }
      setActiveTab(resolvedTab);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function goToBook(serviceId?: ServiceId, vehicleId?: string | null, garageId?: string | null) {
    if (serviceId) setPreselectedServiceId(serviceId);
    if (vehicleId !== undefined) setPreselectedVehicleId(vehicleId);
    if (garageId !== undefined) setPreselectedGarageId(garageId);
    setBookingsSubTab('new');
    navigateAppTab('bookings');
  }

  const ADMIN_TO_APP_TAB: Partial<Record<AdminPortalTab, ActiveTab>> = {
    services: 'services',
    book: 'bookings',
    garage: 'garage',
    user_bookings: 'bookings',
    plans: 'plans',
    notifications: 'notifications',
    account: 'account',
  };
  const isAdminViewingAppModule = Boolean(
    user && portalMode === 'admin' && isSingleAdmin && ADMIN_TO_APP_TAB[adminTab],
  );
  const rawVisibleTab: ActiveTab = isAdminViewingAppModule
    ? (ADMIN_TO_APP_TAB[adminTab] as ActiveTab)
    : activeTab;
  const visibleAppTab: ActiveTab =
    !isAdminViewingAppModule && portalMode === 'customer' && !CUSTOMER_PORTAL_TABS.includes(rawVisibleTab)
      ? 'services'
      : rawVisibleTab;
  const customerWelcomeName =
    userProfile?.displayName?.trim() ||
    user?.displayName?.trim() ||
    user?.email?.split('@')[0] ||
    'Customer';
  const resolvedCustomerAvatarUrl =
    avatarDataUrl || userProfile?.photoUrl?.trim() || user?.photoURL || '';
  const activePlanName = useMemo(() => {
    const planId = userProfile?.membershipPlan || 'none';
    if (!planId || planId === 'none') return 'None';
    return effectivePlans.find((p) => p.id === planId)?.name || planId;
  }, [userProfile?.membershipPlan, effectivePlans]);

  const currentPrefs: NotificationPrefs = {
    notifyBookingConfirm: userProfile?.notifyBookingConfirm ?? true,
    notifyWasherAssigned: userProfile?.notifyWasherAssigned ?? true,
    notifyWashProgress: userProfile?.notifyWashProgress ?? true,
    notifyInvoiceReady: userProfile?.notifyInvoiceReady ?? true,
    notifyReminders: userProfile?.notifyReminders ?? true,
    notifyWhatsApp: userProfile?.notifyWhatsApp ?? true,
    notifySms: userProfile?.notifySms ?? false,
    notifyBrowserPush: userProfile?.notifyBrowserPush ?? false,
  };

  if (loginScreen && (!user || unverifiedUser)) {
    return (
      <>
        <PortalLoginView
          mode={loginScreen}
          busy={authBusy}
          error={authError}
          notice={authNotice}
          canResendVerification={Boolean(unverifiedUser)}
          onSignIn={(mode) => void handlePortalSignIn(mode)}
          onEmployeeEmailSignIn={(email, password) => void handleEmployeeEmailSignIn(email, password)}
          onEmployeeResetPassword={handleEmployeeResetPassword}
          onResendVerification={handleResendVerification}
          onSwitchMode={(next) => {
            if (unverifiedUser) void signOut(auth);
            setAuthError('');
            setAuthNotice('');
            setUnverifiedUser(null);
            setLoginScreen(next);
            if (next === 'chooser') {
              writeHash('#login');
            } else {
              persistPortalMode(next);
              writeHash(
                next === 'admin'
                  ? '#admin'
                  : next === 'employee'
                    ? '#employee-login'
                    : '#customer-login',
              );
            }
          }}
          onBack={() => {
            if (unverifiedUser) void signOut(auth);
            setAuthError('');
            setAuthNotice('');
            setUnverifiedUser(null);
            setLoginScreen(null);
            writeHash('');
          }}
        />
        <OfflineIndicator />
      </>
    );
  }

  // Public-facing website ONLY (no sidebar, no internal modules before login)
  if (!user) {
    return (
      <>
        <PublicSiteShell
          activePage={publicPage}
          businessName={systemSettings.businessName}
          footerTagline={siteContent.footerTagline}
          copyrightText={siteContent.copyrightText}
          operatingHoursStart={systemSettings.operatingHoursStart}
          operatingHoursEnd={systemSettings.operatingHoursEnd}
          onSelectPage={(page) => setPublicPage(page)}
          onSignIn={handleOpenLoginChooser}
        >
          {!systemSettings.bookingsEnabled && (
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-4">
              <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-4 py-3 text-xs font-medium">
                {systemSettings.maintenanceMessage ||
                  'New wash bookings are temporarily paused by the administrator. Please check back shortly.'}
              </div>
            </div>
          )}

          {publicPage === 'home' && (
            <>
              <HeroSection
                eyebrow={siteContent.heroEyebrow}
                title={siteContent.heroTitle}
                subtitle={siteContent.heroSubtitle}
                primaryCta={siteContent.heroPrimaryCta}
                secondaryCta={siteContent.heroSecondaryCta}
                onBookClick={handleOpenLoginChooser}
                onExploreServices={() => {
                  setPublicPage('services');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
              <ServicesSection
                services={effectiveServices}
                gstRatePercent={systemSettings.gstRatePercent}
                selectedVehicleType={selectedVehicleType}
                onChangeVehicleType={setSelectedVehicleType}
                onSelectServiceToBook={() => handleOpenLoginChooser()}
              />
            </>
          )}

          {publicPage === 'about' && (
            <AboutUsView
              siteContent={siteContent}
              studioCount={effectiveStudioGarages.length}
              gstRatePercent={systemSettings.gstRatePercent}
              onExploreServices={() => {
                setPublicPage('services');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onBookClick={handleOpenLoginChooser}
              onContactClick={() => {
                setPublicPage('contact');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

          {publicPage === 'services' && (
            <ServicesSection
              services={effectiveServices}
              gstRatePercent={systemSettings.gstRatePercent}
              selectedVehicleType={selectedVehicleType}
              onChangeVehicleType={setSelectedVehicleType}
              onSelectServiceToBook={() => handleOpenLoginChooser()}
            />
          )}

          {publicPage === 'contact' && (
            <ContactUsView
              businessName={systemSettings.businessName}
              supportEmail={systemSettings.supportEmail}
              supportPhone={systemSettings.supportPhone}
              operatingHoursStart={systemSettings.operatingHoursStart}
              operatingHoursEnd={systemSettings.operatingHoursEnd}
              studioGarages={effectiveStudioGarages}
            />
          )}
        </PublicSiteShell>

        <OfflineIndicator />

        {toast && (
          <div
            role="status"
            className="fixed bottom-6 right-4 md:right-6 z-50 bg-[#0F0F12] text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-3 max-w-sm"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-sm font-medium leading-snug">{toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="text-zinc-400 hover:text-white cursor-pointer ml-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <AppShell
        portalMode={portalMode}
        activeTab={activeTab}
        employeeTab={employeeTab}
        allowedEmployeeTabs={allowedEmployeeTabs}
        employeeRoleName={employeeRecord?.roleName}
        adminTab={adminTab}
        onSelectTab={(tab) => {
          navigateAppTab(tab);
        }}
        onSelectEmployeeTab={(tab) => {
          setEmployeeTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onSelectAdminTab={(tab) => {
          setAdminTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        user={user}
        authLoading={!authReady}
        isAdmin={isSingleAdmin}
        isRegistered={Boolean(userProfile?.isRegistered)}
        unreadCount={unreadCount}
        garageCount={garages.length}
        defaultGarageName={defaultGarage?.name || null}
        onSignIn={handleOpenLoginChooser}
        onSignOut={() => void handleSignOut()}
        onOpenAdminPortal={() => {
          persistPortalMode('admin');
          setAdminTab('bookings');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        customerAvatarUrl={resolvedCustomerAvatarUrl}
      >
        {user && portalMode === 'admin' && isSingleAdmin && !isAdminViewingAppModule ? (
          <AdminPortalView
            activeTab={adminTab}
            bookings={allBookings}
            customers={allCustomers}
            employees={employees}
            roles={roles}
            systemSettings={systemSettings}
            siteContent={siteContent}
            serviceRecords={serviceRecords}
            planRecords={planRecords}
            studioGarages={liveStudioGarages}
            loading={adminDataLoading}
            onUpdateBookingStatus={handleAdminUpdateStatus}
            onUpdateBooking={handleAdminUpdateBooking}
            onDeleteBooking={handleAdminDeleteBooking}
            onUpdateCustomer={handleAdminUpdateCustomer}
            onDeleteCustomer={handleAdminDeleteCustomer}
            onSaveEmployee={handleSaveEmployee}
            onSendEmployeeReset={handleSendEmployeeReset}
            onToggleEmployeeActive={handleToggleEmployeeActive}
            onDeleteEmployee={handleDeleteEmployee}
            onSaveRole={handleSaveRole}
            onDeleteRole={handleDeleteRole}
            onSeedStarterRoles={handleSeedStarterRoles}
            onSaveSystemSettings={handleSaveSystemSettings}
            onSaveSiteContent={handleSaveSiteContent}
            onSavePublicService={handleSavePublicService}
            onDeletePublicService={handleDeletePublicService}
            onSeedDefaultServices={handleSeedDefaultServices}
            onSavePlan={handleSavePlan}
            onDeletePlan={handleDeletePlan}
            onSeedDefaultPlans={handleSeedDefaultPlans}
            onSaveStudioGarage={handleSaveStudioGarage}
            onDeleteStudioGarage={handleDeleteStudioGarage}
            onSeedDefaultStudioGarages={handleSeedDefaultStudioGarages}
          />
        ) : user && portalMode === 'employee' ? (
          <EmployeePortalView
            activeTab={employeeTab}
            employee={employeeRecord}
            allowedTabs={allowedEmployeeTabs}
            bookings={allBookings}
            customers={allCustomers}
            loading={bookingsLoading}
            onUpdateBookingStatus={handleAdminUpdateStatus}
          />
        ) : (
          <>
        {!isAdminViewingAppModule && portalMode === 'customer' && (
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-5">
            <div className="bg-white border border-zinc-200 border-l-4 border-l-[#DC0600] rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-display text-lg sm:text-xl font-bold text-[#0A0A0C] tracking-tight truncate">
                  Welcome to Evolution Auto Spa, {customerWelcomeName}!
                </p>
                <p className="text-xs text-zinc-600 mt-0.5">
                  Browse services, view garages & vehicles, book a wash, review plans, manage your profile, and track your alerts.
                </p>
              </div>
              {unreadCount > 0 && visibleAppTab !== 'notifications' && (
                <button
                  type="button"
                  onClick={() => navigateAppTab('notifications')}
                  className="self-start sm:self-auto px-3 py-1.5 text-xs font-semibold text-[#C80600] bg-[#DC0600]/[0.08] hover:bg-[#DC0600]/[0.14] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {unreadCount} new {unreadCount === 1 ? 'alert' : 'alerts'}
                </button>
              )}
            </div>
          </div>
        )}

        {!systemSettings.bookingsEnabled && (
          <div className="max-w-[1180px] mx-auto px-4 sm:px-6 pt-4">
            <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-4 py-3 text-xs font-medium">
              {systemSettings.maintenanceMessage ||
                'New wash bookings are temporarily paused by the administrator. Please check back shortly.'}
            </div>
          </div>
        )}

        {visibleAppTab === 'services' && (
          <>
            <HeroSection
              eyebrow={siteContent.heroEyebrow}
              title={siteContent.heroTitle}
              subtitle={siteContent.heroSubtitle}
              primaryCta={siteContent.heroPrimaryCta}
              secondaryCta={siteContent.heroSecondaryCta}
              onBookClick={() => goToBook('snow_foam')}
              onExploreServices={() => {
                const el = document.getElementById('services-catalog');
                el?.scrollIntoView({ behavior: 'smooth' });
              }}
            />
            <ServicesSection
              services={effectiveServices}
              gstRatePercent={systemSettings.gstRatePercent}
              selectedVehicleType={selectedVehicleType}
              onChangeVehicleType={setSelectedVehicleType}
              onSelectServiceToBook={(svcId) => goToBook(svcId)}
            />
            <PlansSection
              plans={effectivePlans}
              gstRatePercent={systemSettings.gstRatePercent}
              currentPlan={userProfile?.membershipPlan || 'none'}
              savingPlan={savingPlan}
              isSignedIn={Boolean(user)}
              onSelectPlan={handleSelectPlan}
            />
            <Footer
              businessName={systemSettings.businessName}
              footerTagline={siteContent.footerTagline}
              copyrightText={siteContent.copyrightText}
              operatingHoursStart={systemSettings.operatingHoursStart}
              operatingHoursEnd={systemSettings.operatingHoursEnd}
              customerPortalOnly={!isAdminViewingAppModule}
              onSelectTab={(tab) => navigateAppTab(tab)}
            />
          </>
        )}

        {visibleAppTab === 'garage' && (
          <>
            <GarageView
              garages={garages}
              vehicles={vehicles}
              loading={garagesLoading || vehiclesLoading}
              isSignedIn={Boolean(user)}
              onSignIn={handleOpenLoginChooser}
              onAddGarage={handleAddGarage}
              onUpdateGarage={handleUpdateGarage}
              onSetDefaultGarage={handleSetDefaultGarage}
              onDeleteGarage={handleDeleteGarage}
              onAddVehicle={async (input) => {
                await handleAddVehicle(input);
              }}
              onUpdateVehicle={handleUpdateVehicle}
              onDeleteVehicle={handleDeleteVehicle}
              onBookVehicle={(vehicleId, garageId) =>
                goToBook(preselectedServiceId, vehicleId, garageId)
              }
              allowGarageManagement={isAdminViewingAppModule}
            />
            <StudioGaragesDirectory
              studioGarages={effectiveStudioGarages}
              services={effectiveServices}
              isSignedIn={Boolean(user)}
              onSignIn={handleOpenLoginChooser}
              onBookClick={() => goToBook('snow_foam')}
              compactHeader
            />
            <Footer
              businessName={systemSettings.businessName}
              footerTagline={siteContent.footerTagline}
              copyrightText={siteContent.copyrightText}
              operatingHoursStart={systemSettings.operatingHoursStart}
              operatingHoursEnd={systemSettings.operatingHoursEnd}
              customerPortalOnly={!isAdminViewingAppModule}
              onSelectTab={(tab) => navigateAppTab(tab)}
            />
          </>
        )}

        {visibleAppTab === 'about' && (
          <>
            <AboutUsView
              siteContent={siteContent}
              studioCount={effectiveStudioGarages.length}
              gstRatePercent={systemSettings.gstRatePercent}
              showGaragesButton
              onExploreServices={() => navigateAppTab('services')}
              onBrowseGarages={() => navigateAppTab('garage')}
              onBookClick={() => goToBook('snow_foam')}
              onContactClick={() => navigateAppTab('contact')}
            />
            <Footer
              businessName={systemSettings.businessName}
              footerTagline={siteContent.footerTagline}
              copyrightText={siteContent.copyrightText}
              operatingHoursStart={systemSettings.operatingHoursStart}
              operatingHoursEnd={systemSettings.operatingHoursEnd}
              onSelectTab={(tab) => navigateAppTab(tab)}
            />
          </>
        )}

        {visibleAppTab === 'contact' && (
          <>
            <ContactUsView
              businessName={systemSettings.businessName}
              supportEmail={systemSettings.supportEmail}
              supportPhone={systemSettings.supportPhone}
              operatingHoursStart={systemSettings.operatingHoursStart}
              operatingHoursEnd={systemSettings.operatingHoursEnd}
              studioGarages={effectiveStudioGarages}
            />
            <Footer
              businessName={systemSettings.businessName}
              footerTagline={siteContent.footerTagline}
              copyrightText={siteContent.copyrightText}
              operatingHoursStart={systemSettings.operatingHoursStart}
              operatingHoursEnd={systemSettings.operatingHoursEnd}
              onSelectTab={(tab) => navigateAppTab(tab)}
            />
          </>
        )}

        {visibleAppTab === 'bookings' && (
          <BookingsView
            bookings={bookings}
            allBookings={isAdminViewingAppModule ? allBookings : []}
            loading={bookingsLoading}
            isSignedIn={Boolean(user)}
            isAdmin={isAdminViewingAppModule && isSingleAdmin}
            adminMode={isAdminViewingAppModule && adminMode}
            activeSubTab={bookingsSubTab}
            onChangeSubTab={setBookingsSubTab}
            bookWashNode={
              <BookingFlow
                embedded
                garages={garages}
                vehicles={vehicles}
                userProfile={userProfile}
                userDisplayName={user?.displayName || ''}
                isSignedIn={Boolean(user)}
                initialServiceId={preselectedServiceId}
                initialVehicleId={preselectedVehicleId}
                initialGarageId={preselectedGarageId}
                initialVehicleType={selectedVehicleType}
                onSignIn={handleOpenLoginChooser}
                onQuickAddVehicle={handleAddVehicle}
                onCreateBooking={handleCreateBooking}
                services={effectiveServices}
                gstRatePercent={systemSettings.gstRatePercent}
              />
            }
            confirmedBooking={lastConfirmedBooking}
            initialSearchQuery={bookingSearchQuery}
            onSearchQueryChange={setBookingSearchQuery}
            onDismissConfirmation={() => setLastConfirmedBooking(null)}
            onToggleAdminMode={setAdminMode}
            onSignIn={handleOpenLoginChooser}
            onBookNew={() => setBookingsSubTab('new')}
            onCancelBooking={handleCancelBooking}
            onRescheduleBooking={handleRescheduleBooking}
            onSubmitReview={handleSubmitReview}
            onAdminUpdateStatus={handleAdminUpdateStatus}
          />
        )}

        {visibleAppTab === 'plans' && (
          <PlansSection
            plans={effectivePlans}
            gstRatePercent={systemSettings.gstRatePercent}
            currentPlan={userProfile?.membershipPlan || 'none'}
            savingPlan={savingPlan}
            isSignedIn={Boolean(user)}
            onSelectPlan={handleSelectPlan}
          />
        )}

        {visibleAppTab === 'notifications' && (
          <NotificationsView
            isSignedIn={Boolean(user)}
            prefs={currentPrefs}
            notifications={notifications}
            loading={notificationsLoading}
            savingPrefs={savingPrefs}
            onSignIn={handleOpenLoginChooser}
            onUpdatePrefs={handleUpdatePrefs}
            onSendTestNotification={async () => {
              if (!user) return;
              await pushNotificationRecord(
                user.uid,
                'Test alert delivered',
                'Your Evolution notification channels are ready for booking ID alerts, status updates, and GST invoices.',
                'system',
                '',
                currentPrefs.notifyBrowserPush ? 'push' : 'in_app',
              );
              showToast('Test alert added to your inbox.');
            }}
            onMarkRead={handleMarkRead}
            onMarkAllRead={handleMarkAllRead}
            onDeleteNotification={handleDeleteNotification}
            onOpenBooking={(bookingNumber) => {
              setBookingSearchQuery(bookingNumber || '');
              setBookingsSubTab('history');
              navigateAppTab('bookings');
            }}
          />
        )}

        {visibleAppTab === 'account' &&
          (isAdminViewingAppModule ? (
            <AccountRegistrationView
              isSignedIn={Boolean(user)}
              userEmail={user?.email || ''}
              userProfile={userProfile}
              garageCount={garages.length}
              vehicleCount={vehicles.length}
              bookingCount={bookings.length}
              onSignIn={handleOpenLoginChooser}
              onSignOut={() => void handleSignOut()}
              onSaveRegistration={handleSaveRegistration}
              onOpenGarages={() => navigateAppTab('garage')}
              onOpenNotifications={() => navigateAppTab('notifications')}
            />
          ) : (
            <CustomerProfileView
              userEmail={user?.email || ''}
              googlePhotoUrl={user?.photoURL || ''}
              userProfile={userProfile}
              avatarDataUrl={avatarDataUrl}
              vehicleCount={vehicles.length}
              bookingCount={bookings.length}
              unreadAlertsCount={unreadCount}
              activePlanName={activePlanName}
              onSaveProfile={handleSaveCustomerProfile}
              onOpenBookings={() => navigateAppTab('bookings')}
              onOpenAlerts={() => navigateAppTab('notifications')}
              onOpenPlans={() => navigateAppTab('plans')}
            />
          ))}
          </>
        )}
      </AppShell>

      <OfflineIndicator />

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-50 bg-[#0F0F12] text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-3 max-w-sm"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="text-sm font-medium leading-snug">{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="text-zinc-400 hover:text-white cursor-pointer ml-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <EvolutionApp />
    </ErrorBoundary>
  );
}
