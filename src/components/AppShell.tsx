import { useState, type ReactNode } from 'react';
import type { User } from 'firebase/auth';
import {
  Bell,
  Building2,
  CalendarCheck,
  CalendarDays,
  CarFront,
  Compass,
  FileEdit,
  Info,
  KeyRound,
  LayoutGrid,
  LogOut,
  Mail,
  MapPin,
  PlusCircle,
  Repeat,
  Settings,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserCog,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import type {
  ActiveTab,
  AdminPortalTab,
  EmployeePortalTab,
  PortalMode,
} from '../lib/types';
import { PWAInstallButton } from './PWAInstallButton';

interface AppShellProps {
  portalMode: PortalMode;
  activeTab: ActiveTab;
  employeeTab: EmployeePortalTab;
  allowedEmployeeTabs: EmployeePortalTab[];
  employeeRoleName?: string;
  adminTab: AdminPortalTab;
  onSelectTab: (tab: ActiveTab) => void;
  onSelectEmployeeTab: (tab: EmployeePortalTab) => void;
  onSelectAdminTab: (tab: AdminPortalTab) => void;
  user: User | null;
  authLoading: boolean;
  isAdmin: boolean;
  isRegistered: boolean;
  unreadCount: number;
  garageCount: number;
  defaultGarageName: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenAdminPortal: () => void;
  children: ReactNode;
}

const TAB_TITLES: Record<ActiveTab, string> = {
  services: 'Explore Services',
  book: 'Book a Wash',
  garage: 'Garages & Vehicles',
  bookings: 'Bookings & Invoices',
  plans: 'Monthly Plans',
  notifications: 'Notifications',
  account: 'Customer Account',
  about: 'About Us',
  contact: 'Contact Us',
};

const EMPLOYEE_TAB_TITLES: Record<EmployeePortalTab, string> = {
  bookings: 'Wash Queue',
  schedule: 'Daily Schedule',
  customers: 'Customer Directory',
};

const ADMIN_TAB_TITLES: Record<AdminPortalTab, string> = {
  bookings: 'All Wash Bookings',
  employees: 'Employee Accounts',
  roles: 'Roles & Permissions',
  customers: 'Customer Directory',
  content: 'Website Content',
  admin_services: 'Services Catalog',
  admin_garages: 'Studio Garages',
  settings: 'System Settings',
  services: 'Explore Services',
  book: 'Book a Wash',
  garage: 'Garages & Vehicles',
  user_bookings: 'Bookings & Invoices',
  plans: 'Monthly Plans',
  notifications: 'Notifications',
  account: 'Account Registration',
};

const SIDEBAR_ITEMS: {
  id: ActiveTab;
  label: string;
  icon: typeof Compass;
}[] = [
  { id: 'services', label: 'Services', icon: Compass },
  { id: 'book', label: 'Book Wash', icon: PlusCircle },
  { id: 'garage', label: 'Garages', icon: Building2 },
  { id: 'bookings', label: 'Bookings', icon: CalendarCheck },
  { id: 'plans', label: 'Plans', icon: Repeat },
  { id: 'notifications', label: 'Alerts', icon: Bell },
  { id: 'account', label: 'Registration', icon: UserCheck },
  { id: 'about', label: 'About Us', icon: Info },
  { id: 'contact', label: 'Contact Us', icon: Mail },
];

const PUBLIC_NAV_ITEMS: {
  id: ActiveTab;
  label: string;
  mobileLabel: string;
  icon: typeof Compass;
}[] = [
  { id: 'about', label: 'About Us', mobileLabel: 'About', icon: Info },
  { id: 'services', label: 'Services', mobileLabel: 'Services', icon: Compass },
  { id: 'garage', label: 'Garages', mobileLabel: 'Garages', icon: Building2 },
  { id: 'contact', label: 'Contact Us', mobileLabel: 'Contact', icon: Mail },
];

const MOBILE_TABS: {
  id: ActiveTab;
  label: string;
  icon: typeof Compass;
}[] = [
  { id: 'services', label: 'Home', icon: Compass },
  { id: 'book', label: 'Book', icon: PlusCircle },
  { id: 'garage', label: 'Garages', icon: CarFront },
  { id: 'bookings', label: 'Bookings', icon: CalendarCheck },
  { id: 'notifications', label: 'Alerts', icon: Bell },
];

const EMPLOYEE_ITEMS: {
  id: EmployeePortalTab;
  label: string;
  mobileLabel: string;
  icon: typeof CalendarCheck;
}[] = [
  { id: 'bookings', label: 'Wash Queue', mobileLabel: 'Queue', icon: CalendarCheck },
  { id: 'schedule', label: 'Schedule', mobileLabel: 'Schedule', icon: CalendarDays },
  { id: 'customers', label: 'Customers', mobileLabel: 'Customers', icon: Users },
];

const ADMIN_ITEMS: {
  id: AdminPortalTab;
  label: string;
  mobileLabel: string;
  icon: typeof CalendarCheck;
}[] = [
  { id: 'bookings', label: 'All Bookings', mobileLabel: 'Bookings', icon: CalendarCheck },
  { id: 'employees', label: 'Employees', mobileLabel: 'Staff', icon: UserCog },
  { id: 'roles', label: 'Roles & Access', mobileLabel: 'Roles', icon: KeyRound },
  { id: 'customers', label: 'Customers', mobileLabel: 'Clients', icon: Users },
  { id: 'content', label: 'Website Content', mobileLabel: 'Content', icon: FileEdit },
  { id: 'admin_services', label: 'Services Catalog', mobileLabel: 'Services', icon: Wrench },
  { id: 'admin_garages', label: 'Studio Garages', mobileLabel: 'Garages', icon: MapPin },
  { id: 'settings', label: 'System Settings', mobileLabel: 'Settings', icon: Settings },
];

const ADMIN_APP_MODULE_ITEMS: {
  id: AdminPortalTab;
  label: string;
  icon: typeof Compass;
}[] = [
  { id: 'services', label: 'Services', icon: Compass },
  { id: 'book', label: 'Book Wash', icon: PlusCircle },
  { id: 'garage', label: 'Garages', icon: Building2 },
  { id: 'user_bookings', label: 'Bookings', icon: CalendarCheck },
  { id: 'plans', label: 'Plans', icon: Repeat },
  { id: 'notifications', label: 'Alerts', icon: Bell },
  { id: 'account', label: 'Registration', icon: UserCheck },
];

const ADMIN_MOBILE_BAR_ITEMS: {
  id: AdminPortalTab;
  label: string;
  icon: typeof CalendarCheck;
}[] = [
  { id: 'bookings', label: 'Bookings', icon: CalendarCheck },
  { id: 'employees', label: 'Staff', icon: UserCog },
  { id: 'roles', label: 'Roles', icon: KeyRound },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function AppShell({
  portalMode,
  activeTab,
  employeeTab,
  allowedEmployeeTabs,
  employeeRoleName,
  adminTab,
  onSelectTab,
  onSelectEmployeeTab,
  onSelectAdminTab,
  user,
  authLoading,
  isAdmin,
  isRegistered,
  unreadCount,
  garageCount,
  defaultGarageName,
  onSignIn,
  onSignOut,
  onOpenAdminPortal,
  children,
}: AppShellProps) {
  const [adminModulesOpen, setAdminModulesOpen] = useState(false);
  const isAdminPortal = portalMode === 'admin';
  const isEmployee = portalMode === 'employee';
  const isDark = isAdminPortal || isEmployee;
  const isAdminModuleActive = ADMIN_APP_MODULE_ITEMS.some((m) => m.id === adminTab) || adminTab === 'customers';

  const visibleEmployeeItems = EMPLOYEE_ITEMS.filter((item) =>
    allowedEmployeeTabs.includes(item.id),
  );

  const mobileEmpGridClass =
    visibleEmployeeItems.length <= 1
      ? 'grid-cols-1'
      : visibleEmployeeItems.length === 2
        ? 'grid-cols-2'
        : 'grid-cols-3';

  const firstName =
    user?.displayName?.split(' ')[0] ||
    (isAdminPortal ? 'Admin' : isEmployee ? 'Employee' : 'Customer');

  const headerTitle = isAdminPortal
    ? ADMIN_TAB_TITLES[adminTab]
    : isEmployee
      ? visibleEmployeeItems.length > 0
        ? EMPLOYEE_TAB_TITLES[employeeTab]
        : 'Employee Portal'
      : TAB_TITLES[activeTab];

  return (
    <div className="min-h-dvh bg-[#F5F5F6] text-[#0A0A0C] flex">
      {/* Desktop Left Application Sidebar */}
      <aside
        className={`hidden md:flex md:flex-col md:w-60 md:fixed md:inset-y-0 md:left-0 border-r z-30 ${
          isDark
            ? 'bg-[#0F0F12] border-zinc-800 text-zinc-200'
            : 'bg-white border-zinc-200 text-[#0A0A0C]'
        }`}
      >
        <div
          className={`px-4 py-3 flex flex-col gap-1.5 border-b shrink-0 ${
            isDark ? 'border-zinc-800' : 'border-zinc-100'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              if (isAdminPortal) {
                onSelectAdminTab('bookings');
              } else if (isEmployee) {
                const first = visibleEmployeeItems[0];
                if (first) onSelectEmployeeTab(first.id);
              } else {
                onSelectTab('services');
              }
            }}
            className={`text-left w-full cursor-pointer rounded-lg ${
              isDark ? 'bg-white px-2 py-1.5' : ''
            }`}
            aria-label="Evolution Auto Spa"
          >
            <img
              src="/assets/aistudio/Evolution_Auto_Spa_Logo_ce2c629b.png"
              alt="Evolution Auto Spa"
              className="h-9 w-auto max-w-full object-contain"
            />
          </button>
          <div aria-hidden="true" className="h-[2px] w-full bg-[#DC0600]/80 rounded-full mt-0.5" />
          {isAdminPortal && (
            <span className="text-[10px] font-semibold text-[#FF6B63] px-0.5 uppercase tracking-wider truncate">
              Admin Console
            </span>
          )}
          {isEmployee && (
            <span className="text-[10px] font-medium text-[#FF6B63] px-0.5 truncate">
              {employeeRoleName || 'Employee Portal'}
            </span>
          )}
        </div>

        <nav
          className="flex-1 px-3 py-4 space-y-1 overflow-y-auto"
          aria-label={
            isAdminPortal
              ? 'Admin navigation'
              : isEmployee
                ? 'Employee portal navigation'
                : 'Application navigation'
          }
        >
          {isAdminPortal
            ? (
              <>
                <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Administration
                </p>
                {ADMIN_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = adminTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectAdminTab(item.id)}
                      className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#DC0600] text-white font-semibold'
                          : 'text-zinc-300 hover:bg-zinc-800 hover:text-white'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}

                <div className="pt-3 mt-3 border-t border-zinc-800">
                  <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                    Modules
                  </p>
                  <div className="space-y-1">
                    {ADMIN_APP_MODULE_ITEMS.map((item) => {
                      const Icon = item.icon;
                      const active = adminTab === item.id;
                      const countText =
                        item.id === 'notifications' && unreadCount > 0
                          ? String(unreadCount > 99 ? '99+' : unreadCount)
                          : item.id === 'garage' && garageCount > 0
                            ? String(garageCount)
                            : null;
                      const needsReg = item.id === 'account' && user && !isRegistered;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelectAdminTab(item.id)}
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-zinc-800 text-white ring-1 ring-[#DC0600]/65 font-semibold'
                              : 'text-zinc-300 hover:bg-zinc-800 hover:text-white'
                          }`}
                        >
                          <span className="flex items-center gap-3 min-w-0">
                            <Icon className="w-4 h-4 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {countText && (
                            <span
                              className={`font-mono text-xs tabular-nums ${
                                active
                                  ? 'text-white'
                                  : item.id === 'notifications'
                                    ? 'text-[#FF6B63] font-semibold'
                                    : 'text-zinc-400'
                              }`}
                            >
                              {countText}
                            </span>
                          )}
                          {needsReg && !countText && (
                            <span className="text-[11px] font-semibold text-amber-300">Setup</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )
            : isEmployee
              ? visibleEmployeeItems.length > 0
                ? visibleEmployeeItems.map((item) => {
                    const Icon = item.icon;
                    const active = employeeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectEmployeeTab(item.id)}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#DC0600] text-white font-semibold'
                            : 'text-zinc-300 hover:bg-zinc-800 hover:text-white'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })
                : (
                  <p className="px-3 py-2 text-xs text-zinc-400 leading-relaxed">
                    No modules assigned to your role yet.
                  </p>
                )
              : SIDEBAR_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  const countText =
                    item.id === 'notifications' && unreadCount > 0
                      ? String(unreadCount > 99 ? '99+' : unreadCount)
                      : item.id === 'garage' && garageCount > 0
                        ? String(garageCount)
                        : null;
                  const needsReg = item.id === 'account' && user && !isRegistered;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectTab(item.id)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#DC0600]/10 text-[#C80600] font-semibold'
                          : 'text-zinc-600 hover:bg-zinc-100 hover:text-[#0A0A0C]'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {countText && (
                        <span
                          className={`font-mono text-xs tabular-nums ${
                            item.id === 'notifications'
                              ? 'text-[#C80600] font-semibold'
                              : 'text-zinc-400'
                          }`}
                        >
                          {countText}
                        </span>
                      )}
                      {needsReg && !countText && (
                        <span className="text-[11px] font-semibold text-[#B45309]">Setup</span>
                      )}
                    </button>
                  );
                })}

          {!isDark && isAdmin && (
            <div className="pt-3 mt-3 border-t border-zinc-100">
              <button
                type="button"
                onClick={onOpenAdminPortal}
                className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-[#C80600] hover:bg-red-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>Admin Console</span>
              </button>
            </div>
          )}
        </nav>

        <div
          className={`p-3 border-t space-y-2.5 shrink-0 ${
            isDark ? 'border-zinc-800' : 'border-zinc-100'
          }`}
        >
          {!isDark && <PWAInstallButton />}

          {authLoading ? (
            <div
              className={`h-10 rounded-lg animate-pulse ${
                isDark ? 'bg-zinc-800' : 'bg-zinc-100'
              }`}
            />
          ) : user ? (
            <div className="flex items-center justify-between gap-2 px-2 py-1.5">
              <button
                type="button"
                onClick={() => {
                  if (isAdminPortal) onSelectAdminTab('settings');
                  else if (isEmployee) {
                    const first = visibleEmployeeItems[0];
                    if (first) onSelectEmployeeTab(first.id);
                  } else onSelectTab('account');
                }}
                className="min-w-0 text-left cursor-pointer"
              >
                <p
                  className={`text-xs font-semibold truncate flex items-center gap-1.5 ${
                    isDark ? 'text-white' : 'text-[#0A0A0C]'
                  }`}
                >
                  {isAdminPortal && <ShieldAlert className="w-3.5 h-3.5 text-[#FF6B63] shrink-0" />}
                  {isEmployee && <ShieldCheck className="w-3.5 h-3.5 text-[#FF6B63] shrink-0" />}
                  <span className="truncate">{user.displayName || firstName}</span>
                </p>
                <p className={`text-[11px] truncate ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                  {user.email}
                </p>
              </button>
              <button
                type="button"
                onClick={onSignOut}
                aria-label="Sign out"
                title="Sign out"
                className={`p-1.5 rounded-lg transition-colors shrink-0 cursor-pointer ${
                  isDark
                    ? 'text-zinc-400 hover:text-red-300 hover:bg-zinc-800'
                    : 'text-zinc-500 hover:text-red-600 hover:bg-red-50'
                }`}
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="w-full py-2.5 px-3 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg transition-colors cursor-pointer"
            >
              Sign In
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 md:pl-60">
        {/* Compact Sticky App Bar */}
        <header
          className={`sticky top-0 z-20 backdrop-blur-sm border-b ${
            isDark
              ? 'bg-[#0F0F12]/95 border-zinc-800 text-white'
              : 'bg-white/95 border-zinc-200 text-[#0A0A0C]'
          }`}
          style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
        >
          <div className="h-[52px] md:h-14 px-4 sm:px-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className={`md:hidden shrink-0 inline-flex items-center ${
                  isDark ? 'bg-white rounded-md px-1.5 py-0.5' : ''
                }`}
              >
                <img
                  src="/assets/aistudio/Evolution_Auto_Spa_Logo_ce2c629b.png"
                  alt="Evolution Auto Spa"
                  className="h-6 w-auto object-contain"
                />
              </span>
              <div className="min-w-0">
                <h1 className="font-display text-base font-semibold truncate leading-tight">
                  {headerTitle}
                </h1>
                {isAdminPortal && (
                  <p className="md:hidden text-[10px] leading-none text-[#FF6B63] mt-0.5">
                    Admin Console
                  </p>
                )}
                {isEmployee && (
                  <p className="md:hidden text-[10px] leading-none text-[#FF6B63] mt-0.5 truncate">
                    {employeeRoleName || 'Employee Portal'}
                  </p>
                )}
              </div>
              {!isDark && defaultGarageName && (
                <span className="hidden lg:inline text-xs text-zinc-500 truncate">
                  · {defaultGarageName}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!isDark && (
                <div className="md:hidden">
                  <PWAInstallButton compact />
                </div>
              )}

              {isDark ? (
                <button
                  type="button"
                  onClick={onSignOut}
                  aria-label="Sign out"
                  className="md:hidden min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-zinc-300 hover:bg-zinc-800 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              ) : user ? (
                <>
                  <button
                    type="button"
                    onClick={() => onSelectTab('account')}
                    aria-label="Account and Registration"
                    className="md:hidden min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-zinc-700 hover:bg-zinc-100 cursor-pointer"
                  >
                    <UserCheck className="w-5 h-5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectTab('notifications')}
                    className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Bell className="w-4 h-4" />
                    <span className="tabular-nums">
                      {unreadCount > 0 ? `${unreadCount} unread` : 'Alerts'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectTab('book')}
                    className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Book Wash</span>
                  </button>
                </>
              ) : (
                <div className="flex items-center gap-1 sm:gap-2">
                  <nav className="hidden lg:flex items-center gap-1 mr-1" aria-label="Public navigation">
                    {PUBLIC_NAV_ITEMS.map((item) => {
                      const active = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelectTab(item.id)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? 'bg-[#DC0600]/10 text-[#C80600] font-semibold'
                              : 'text-zinc-600 hover:bg-zinc-100 hover:text-[#0A0A0C]'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </nav>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="inline-flex items-center px-3.5 py-1.5 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Sign In
                  </button>
                </div>
              )}
            </div>
          </div>
          <div aria-hidden="true" className="h-[2px] w-full bg-[#DC0600]" />
        </header>

        {/* Scrollable App Viewport */}
        <main className="flex-1 pb-[calc(env(safe-area-inset-bottom,0px)+4.5rem)] md:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom Tab Bar */}
      {(isAdminPortal || !isEmployee || visibleEmployeeItems.length > 0) && (
        <nav
          className={`md:hidden fixed bottom-0 left-0 right-0 z-30 backdrop-blur-md border-t ${
            isDark ? 'bg-[#0F0F12]/95 border-zinc-800' : 'bg-white/95 border-zinc-200'
          }`}
          style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
          aria-label={
            isAdminPortal
              ? 'Mobile admin navigation'
              : isEmployee
                ? 'Mobile employee navigation'
                : 'Mobile bottom navigation'
          }
        >
          <div
            className={`h-14 grid items-center ${
              isAdminPortal
                ? 'grid-cols-5'
                : isEmployee
                  ? mobileEmpGridClass
                  : user
                    ? 'grid-cols-5'
                    : 'grid-cols-4'
            }`}
          >
            {isAdminPortal
              ? (
                <>
                  {ADMIN_MOBILE_BAR_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const active = adminTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setAdminModulesOpen(false);
                          onSelectAdminTab(item.id);
                        }}
                        className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                          active ? 'text-[#FF6B63]' : 'text-zinc-400'
                        }`}
                      >
                        <Icon className="w-[19px] h-[19px]" />
                        <span className="text-[10px] font-medium leading-none tracking-tight">
                          {item.label}
                        </span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setAdminModulesOpen((prev) => !prev)}
                    className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                      adminModulesOpen || isAdminModuleActive ? 'text-white' : 'text-zinc-400'
                    }`}
                  >
                    <LayoutGrid className="w-[19px] h-[19px]" />
                    <span className="text-[10px] font-medium leading-none tracking-tight">
                      Modules
                    </span>
                  </button>
                </>
              )
              : isEmployee
                ? visibleEmployeeItems.map((item) => {
                    const Icon = item.icon;
                    const active = employeeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectEmployeeTab(item.id)}
                        className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                          active ? 'text-[#FF6B63]' : 'text-zinc-400'
                        }`}
                      >
                        <Icon className="w-[19px] h-[19px]" />
                        <span className="text-[10px] font-medium leading-none tracking-tight">
                          {item.mobileLabel}
                        </span>
                      </button>
                    );
                  })
                : user
                  ? MOBILE_TABS.map((item) => {
                      const Icon = item.icon;
                      const active = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelectTab(item.id)}
                          className={`relative h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                            active ? 'text-[#C80600]' : 'text-zinc-500'
                          }`}
                        >
                          <Icon className="w-[19px] h-[19px]" />
                          <span className="text-[10px] font-medium leading-none tracking-tight">
                            {item.label}
                          </span>
                          {item.id === 'notifications' && unreadCount > 0 && (
                            <span className="absolute top-1.5 right-[22%] text-[9px] font-mono font-bold text-white bg-[#DC0600] rounded-full min-w-[15px] h-[15px] px-1 flex items-center justify-center tabular-nums">
                              {unreadCount > 9 ? '9+' : unreadCount}
                            </span>
                          )}
                        </button>
                      );
                    })
                  : PUBLIC_NAV_ITEMS.map((item) => {
                      const Icon = item.icon;
                      const active = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelectTab(item.id)}
                          className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                            active ? 'text-[#C80600]' : 'text-zinc-500'
                          }`}
                        >
                          <Icon className="w-[19px] h-[19px]" />
                          <span className="text-[10px] font-medium leading-none tracking-tight">
                            {item.mobileLabel}
                          </span>
                        </button>
                      );
                    })}
          </div>
        </nav>
      )}

      {/* Mobile Admin All Modules Drawer */}
      {isAdminPortal && adminModulesOpen && (
        <div
          className="md:hidden fixed inset-0 z-40 flex items-end bg-black/60 backdrop-blur-[1px]"
          onClick={() => setAdminModulesOpen(false)}
        >
          <div
            className="w-full bg-[#0F0F12] border-t border-zinc-700 rounded-t-2xl p-4 pb-[calc(env(safe-area-inset-bottom,0px)+4.5rem)] space-y-4 max-h-[82dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-zinc-800">
              <p className="font-display text-sm font-bold text-white">All Admin Modules</p>
              <button
                type="button"
                onClick={() => setAdminModulesOpen(false)}
                aria-label="Close modules menu"
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Administration
              </p>
              <div className="grid grid-cols-2 gap-2">
                {ADMIN_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = adminTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectAdminTab(item.id);
                        setAdminModulesOpen(false);
                      }}
                      className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#DC0600] text-white font-semibold'
                          : 'bg-zinc-800/80 text-zinc-200 hover:bg-zinc-800'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Modules
              </p>
              <div className="grid grid-cols-2 gap-2">
                {ADMIN_APP_MODULE_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = adminTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectAdminTab(item.id);
                        setAdminModulesOpen(false);
                      }}
                      className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                        active
                          ? 'bg-zinc-800 text-white ring-1 ring-[#DC0600]/65 font-semibold'
                          : 'bg-zinc-800/80 text-zinc-200 hover:bg-zinc-800'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.id === 'notifications' && unreadCount > 0 && (
                        <span className="font-mono text-[10px] text-[#FF6B63] tabular-nums">
                          {unreadCount}
                        </span>
                      )}
                      {item.id === 'garage' && garageCount > 0 && (
                        <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
                          {garageCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
