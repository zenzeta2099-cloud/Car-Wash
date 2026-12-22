import { ADMIN_WASHER_NAMES } from './catalog';
import type {
  EmployeePermission,
  EmployeePortalTab,
  EmployeeRecord,
  SystemSettings,
} from './types';

export interface PermissionDefinition {
  id: EmployeePermission;
  label: string;
  description: string;
}

export const EMPLOYEE_PERMISSION_DEFS: PermissionDefinition[] = [
  {
    id: 'wash_queue',
    label: 'Wash Queue (View)',
    description: 'View incoming, active, and completed wash bookings.',
  },
  {
    id: 'manage_bookings',
    label: 'Manage Bookings (Edit)',
    description: 'Assign detailers, start washes, mark jobs completed, or cancel.',
  },
  {
    id: 'schedule',
    label: 'Daily Schedule',
    description: 'Access the chronological dispatch board grouped by date.',
  },
  {
    id: 'customers',
    label: 'Customer Directory',
    description: 'View registered customer profiles, phone numbers, and cities.',
  },
];

export const ALL_EMPLOYEE_PERMISSIONS: EmployeePermission[] = EMPLOYEE_PERMISSION_DEFS.map(
  (p) => p.id,
);

export const PERMISSION_LABEL_BY_ID: Record<EmployeePermission, string> =
  EMPLOYEE_PERMISSION_DEFS.reduce(
    (acc, item) => {
      acc[item.id] = item.label;
      return acc;
    },
    {} as Record<EmployeePermission, string>,
  );

export interface StarterRoleSeed {
  id: string;
  name: string;
  description: string;
  permissions: EmployeePermission[];
}

export const STARTER_ROLES: StarterRoleSeed[] = [
  {
    id: 'role-wash-technician',
    name: 'Wash Technician',
    description: 'Handles assigned washes and updates job status in the Wash Queue.',
    permissions: ['wash_queue', 'manage_bookings'],
  },
  {
    id: 'role-dispatcher',
    name: 'Operations Dispatcher',
    description: 'Coordinates the daily wash schedule, detailer assignments, and live queue.',
    permissions: ['wash_queue', 'manage_bookings', 'schedule'],
  },
  {
    id: 'role-support-agent',
    name: 'Customer Support',
    description: 'Views customer directory and tracks bookings in read-only mode.',
    permissions: ['wash_queue', 'customers'],
  },
  {
    id: 'role-shift-supervisor',
    name: 'Shift Supervisor',
    description: 'Full access to wash queue, booking updates, schedule, and customer directory.',
    permissions: ['wash_queue', 'manage_bookings', 'schedule', 'customers'],
  },
];

export const DEFAULT_SYSTEM_SETTINGS: Omit<SystemSettings, 'updatedAt'> = {
  businessName: 'Evolution Auto Care',
  supportEmail: 'support@evolutionautocare.in',
  supportPhone: '+91 8041239000',
  operatingHoursStart: '06:30',
  operatingHoursEnd: '20:30',
  gstRatePercent: 18,
  defaultWasherName: ADMIN_WASHER_NAMES[0],
  bookingsEnabled: true,
  autoNotifyCustomers: true,
  maintenanceMessage: '',
};

/**
 * Matches Firestore rules helper:
 * request.auth.token.email.lower().replace('[^a-z0-9]', '_')
 */
export function emailToEmployeeId(email: string): string {
  return email
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_')
    .slice(0, 128);
}

export function sanitizePermissions(input: unknown): EmployeePermission[] {
  if (!Array.isArray(input)) return [];
  const allowed = new Set<string>(ALL_EMPLOYEE_PERMISSIONS);
  const unique = new Set<EmployeePermission>();
  for (const item of input) {
    if (typeof item === 'string' && allowed.has(item)) {
      unique.add(item as EmployeePermission);
    }
  }
  return Array.from(unique);
}

export function hasEmployeePermission(
  employee: EmployeeRecord | null,
  permission: EmployeePermission,
): boolean {
  if (!employee || !employee.isActive) return false;
  return employee.permissions.includes(permission);
}

export function getAllowedEmployeeTabs(
  permissions: EmployeePermission[],
): EmployeePortalTab[] {
  const tabs: EmployeePortalTab[] = [];
  if (permissions.includes('wash_queue') || permissions.includes('manage_bookings')) {
    tabs.push('bookings');
  }
  if (permissions.includes('schedule')) {
    tabs.push('schedule');
  }
  if (permissions.includes('customers')) {
    tabs.push('customers');
  }
  return tabs;
}
