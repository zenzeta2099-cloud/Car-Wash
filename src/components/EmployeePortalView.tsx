import { useMemo, useState } from 'react';
import {
  CalendarCheck,
  CalendarDays,
  Check,
  Copy,
  Eye,
  Lock,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  ADMIN_WASHER_NAMES,
  STATUS_LABELS,
  STATUS_TONES,
  formatINR,
} from '../lib/catalog';
import { PERMISSION_LABEL_BY_ID, hasEmployeePermission } from '../lib/rbac';
import type {
  Booking,
  BookingStatus,
  EmployeePortalTab,
  EmployeeRecord,
  UserProfile,
} from '../lib/types';
import { VALIDATION_LIMITS, clampText, getBookingDisplayId } from '../lib/validation';

interface EmployeePortalViewProps {
  activeTab: EmployeePortalTab;
  employee: EmployeeRecord | null;
  allowedTabs: EmployeePortalTab[];
  bookings: Booking[];
  customers: UserProfile[];
  loading: boolean;
  onUpdateBookingStatus: (
    bookingId: string,
    status: BookingStatus,
    washerName: string,
  ) => Promise<void>;
}

export function EmployeePortalView({
  activeTab,
  employee,
  allowedTabs,
  bookings,
  customers,
  loading,
  onUpdateBookingStatus,
}: EmployeePortalViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'completed' | 'cancelled'>('all');
  const [searchText, setSearchText] = useState('');
  const [washerDrafts, setWasherDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function copyBookingId(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(value);
      window.setTimeout(() => setCopiedId((prev) => (prev === value ? null : prev)), 2000);
    } catch {
      // Clipboard unavailable
    }
  }

  const canManageBookings = hasEmployeePermission(employee, 'manage_bookings');
  const roleLabel = employee?.roleName || 'Assigned Staff';

  const stats = useMemo(() => {
    const active = bookings.filter((b) => b.status !== 'completed' && b.status !== 'cancelled').length;
    const completed = bookings.filter((b) => b.status === 'completed').length;
    const revenue = bookings
      .filter((b) => b.status === 'completed')
      .reduce((sum, b) => sum + b.totalAmount, 0);
    return {
      total: bookings.length,
      active,
      completed,
      revenue,
    };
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

  const groupedSchedule = useMemo(() => {
    const upcoming = bookings
      .filter((b) => b.status !== 'cancelled')
      .slice()
      .sort((a, b) => {
        if (a.slotDate !== b.slotDate) return a.slotDate.localeCompare(b.slotDate);
        return a.slotTime.localeCompare(b.slotTime);
      });
    const map = new Map<string, Booking[]>();
    for (const b of upcoming) {
      const list = map.get(b.slotDate) ?? [];
      list.push(b);
      map.set(b.slotDate, list);
    }
    return Array.from(map.entries());
  }, [bookings]);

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

  async function handleAction(b: Booking, nextStatus: BookingStatus) {
    if (!canManageBookings) return;
    const washer = clampText(
      washerDrafts[b.id] ?? (b.washerName || ADMIN_WASHER_NAMES[0]),
      VALIDATION_LIMITS.WASHER_MAX,
    );
    setBusyId(b.id);
    try {
      await onUpdateBookingStatus(b.id, nextStatus, washer);
    } finally {
      setBusyId(null);
    }
  }

  const accessSummaryBar = (
    <div className="bg-white border border-zinc-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
      <div className="flex items-center gap-2 text-xs text-zinc-600 min-w-0">
        <ShieldCheck className="w-4 h-4 text-[#C80600] shrink-0" />
        <span className="font-semibold text-[#0A0A0C] shrink-0">{roleLabel}</span>
        <span className="text-zinc-300">|</span>
        <span className="truncate">
          {employee?.permissions.length
            ? employee.permissions.map((p) => PERMISSION_LABEL_BY_ID[p]).join(' · ')
            : 'No modules assigned'}
        </span>
      </div>
      <span className="text-[11px] text-zinc-500 shrink-0">
        Managed by Evolution Admin
      </span>
    </div>
  );

  // Empty permissions fallback
  if (allowedTabs.length === 0) {
    return (
      <section className="max-w-[760px] mx-auto px-4 sm:px-6 py-12 sm:py-20">
        <div className="bg-white border border-zinc-200 rounded-2xl p-8 sm:p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-amber-700">{roleLabel}</p>
            <h2 className="font-display text-2xl font-bold text-[#0A0A0C]">
              No modules assigned yet
            </h2>
            <p className="text-sm text-zinc-600 max-w-md mx-auto leading-relaxed">
              Your employee account is active, but the Admin has not assigned any portal modules to your role yet. Please contact the Evolution Admin to request module access.
            </p>
          </div>
        </div>
      </section>
    );
  }

  // Defensive guard: never render an unassigned tab
  if (!allowedTabs.includes(activeTab)) {
    return (
      <section className="max-w-[760px] mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white border border-zinc-200 rounded-2xl p-8 text-center space-y-2">
          <Lock className="w-7 h-7 text-zinc-400 mx-auto" />
          <h2 className="font-display text-lg font-bold text-[#0A0A0C]">Module restricted</h2>
          <p className="text-xs text-zinc-600">
            This module is not included in your assigned permissions.
          </p>
        </div>
      </section>
    );
  }

  if (activeTab === 'customers') {
    return (
      <section className="max-w-[1180px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
        {accessSummaryBar}

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#C80600] mb-1">Employee Portal · Customers</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A0A0C] tracking-tight">
              Customer directory
            </h2>
            <p className="text-sm text-zinc-600 mt-1">
              {customers.length} registered customer {customers.length === 1 ? 'account' : 'accounts'}.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              placeholder="Search name, email, city..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-zinc-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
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
          <div className="bg-white border border-zinc-200 rounded-xl overflow-x-auto">
            <table className="w-full min-w-[660px] text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-semibold text-zinc-500 uppercase tracking-wide">
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Phone</th>
                  <th className="py-3 px-4">City / Area</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Plan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-sm">
                {filteredCustomers.map((c) => (
                  <tr key={c.userId} className="hover:bg-zinc-50/70">
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#0A0A0C]">{c.displayName}</p>
                      <p className="text-xs text-zinc-500">{c.email}</p>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-zinc-700 tabular-nums">
                      {c.phone || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-zinc-700">
                      {c.defaultCity}
                      {c.defaultArea ? ` · ${c.defaultArea}` : ''}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-zinc-600 capitalize">
                      {c.customerType}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium text-[#C80600] capitalize">
                      {c.membershipPlan === 'none' ? 'Pay-per-wash' : c.membershipPlan}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    );
  }

  if (activeTab === 'schedule') {
    return (
      <section className="max-w-[1180px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
        {accessSummaryBar}

        <div>
          <p className="text-xs font-semibold text-[#C80600] mb-1">Employee Portal · Schedule</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A0A0C] tracking-tight">
            Daily wash schedule
          </h2>
          <p className="text-sm text-zinc-600 mt-1">
            All non-cancelled wash slots grouped chronologically for crew dispatch.
          </p>
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2].map((n) => (
              <div key={n} className="bg-white border border-zinc-200 rounded-xl h-32 animate-pulse" />
            ))}
          </div>
        ) : groupedSchedule.length === 0 ? (
          <div className="bg-white border border-zinc-200 rounded-xl p-10 text-center">
            <CalendarDays className="w-8 h-8 text-zinc-400 mx-auto mb-3" />
            <p className="text-sm font-semibold text-[#0A0A0C]">No scheduled jobs yet</p>
            <p className="text-xs text-zinc-600 mt-1">
              Confirmed customer bookings will show up on the daily dispatch board here.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {groupedSchedule.map(([date, items]) => (
              <div key={date} className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-zinc-200">
                  <h3 className="font-mono text-sm font-semibold text-[#0A0A0C] tabular-nums">
                    {date}
                  </h3>
                  <span className="text-xs text-zinc-500">
                    {items.length} {items.length === 1 ? 'job' : 'jobs'}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {items.map((b) => (
                    <article
                      key={b.id}
                      className="bg-white border border-zinc-200 rounded-xl p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-[#C80600] tabular-nums">
                            {b.slotTime} IST
                          </span>
                          <button
                            type="button"
                            onClick={() => void copyBookingId(getBookingDisplayId(b))}
                            title="Copy Booking ID"
                            className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#0A0A0C] bg-zinc-100 hover:bg-zinc-200 px-2 py-0.5 rounded transition-colors cursor-pointer"
                          >
                            <span>{getBookingDisplayId(b)}</span>
                            {copiedId === getBookingDisplayId(b) ? (
                              <Check className="w-3 h-3 text-[#15803D]" />
                            ) : (
                              <Copy className="w-3 h-3 text-zinc-500" />
                            )}
                          </button>
                        </div>
                        <span className={`text-xs font-semibold ${STATUS_TONES[b.status]}`}>
                          {STATUS_LABELS[b.status]}
                        </span>
                      </div>
                      <p className="font-display text-base font-semibold text-[#0A0A0C]">
                        {b.serviceName}
                      </p>
                      <p className="text-xs text-zinc-700">
                        {b.customerName} · <span className="font-mono">{b.plateNumber}</span>
                      </p>
                      <p className="text-xs text-zinc-500">
                        {b.address}, {b.area}, {b.city}
                        {b.state ? `, ${b.state}` : ''} — {b.pincode}
                      </p>
                      <p className="text-[11px] text-zinc-500 pt-1">
                        Detailer: <span className="font-medium text-[#0A0A0C]">{b.washerName || 'Unassigned'}</span>
                      </p>
                    </article>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="max-w-[1180px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      {accessSummaryBar}

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#C80600] mb-1">Employee Portal · Wash Queue</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A0A0C] tracking-tight">
            {canManageBookings ? 'Manage wash bookings' : 'View wash bookings'}
          </h2>
          <p className="text-sm text-zinc-600 mt-1">
            {canManageBookings
              ? 'Assign detailers, start washes, and complete jobs to notify customers.'
              : 'Read-only view of wash bookings. Contact the Admin if you need editing permissions.'}
          </p>
        </div>

        {!canManageBookings && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-100 border border-zinc-200 text-xs font-medium text-zinc-700 self-start sm:self-auto">
            <Eye className="w-3.5 h-3.5 text-zinc-500" />
            <span>Read-only access</span>
          </div>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-zinc-200 rounded-xl p-4">
          <p className="text-xs text-zinc-500">Total Bookings</p>
          <p className="font-display text-2xl font-bold text-[#0A0A0C] tabular-nums mt-1">
            {stats.total}
          </p>
        </div>
        <div className="bg-white border border-zinc-200 rounded-xl p-4">
          <p className="text-xs text-zinc-500">Active Queue</p>
          <p className="font-display text-2xl font-bold text-[#C80600] tabular-nums mt-1">
            {stats.active}
          </p>
        </div>
        <div className="bg-white border border-zinc-200 rounded-xl p-4">
          <p className="text-xs text-zinc-500">Completed</p>
          <p className="font-display text-2xl font-bold text-[#15803D] tabular-nums mt-1">
            {stats.completed}
          </p>
        </div>
        <div className="bg-white border border-zinc-200 rounded-xl p-4">
          <p className="text-xs text-zinc-500">Completed Revenue</p>
          <p className="font-display text-2xl font-bold text-[#0A0A0C] tabular-nums mt-1">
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
                  ? 'bg-[#DC0600] text-white border-[#DC0600]'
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
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-zinc-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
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
            Customer bookings will show up here when scheduled.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredBookings.map((b) => {
            const busy = busyId === b.id;
            const selectedWasher = washerDrafts[b.id] ?? (b.washerName || ADMIN_WASHER_NAMES[0]);

            return (
              <article
                key={b.id}
                className="bg-white border border-zinc-200 rounded-xl p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void copyBookingId(getBookingDisplayId(b))}
                        title="Copy Booking ID"
                        className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#0A0A0C] bg-zinc-100 hover:bg-zinc-200 px-2 py-0.5 rounded transition-colors cursor-pointer"
                      >
                        <span>{getBookingDisplayId(b)}</span>
                        {copiedId === getBookingDisplayId(b) ? (
                          <Check className="w-3 h-3 text-[#15803D]" />
                        ) : (
                          <Copy className="w-3 h-3 text-zinc-500" />
                        )}
                      </button>
                      <span className="font-mono text-xs font-semibold text-zinc-700 bg-zinc-50 border border-zinc-200 px-2 py-0.5 rounded">
                        {b.plateNumber}
                      </span>
                      <span className={`text-xs font-semibold ${STATUS_TONES[b.status]}`}>
                        {STATUS_LABELS[b.status]}
                      </span>
                      {b.garageName && (
                        <span className="text-xs text-zinc-500">· {b.garageName}</span>
                      )}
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

                  <div className="sm:text-right shrink-0">
                    <p className="font-display text-xl font-bold text-[#0A0A0C] tabular-nums">
                      {formatINR(b.totalAmount)}
                    </p>
                    <p className="text-[11px] text-zinc-500 capitalize">
                      {b.paymentMethod.replace(/_/g, ' ')}
                    </p>
                  </div>
                </div>

                {b.status !== 'completed' && b.status !== 'cancelled' && (
                  canManageBookings ? (
                    <div className="pt-3 border-t border-zinc-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <label htmlFor={`emp-washer-${b.id}`} className="text-xs text-zinc-500 shrink-0">
                          Detailer:
                        </label>
                        <select
                          id={`emp-washer-${b.id}`}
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
                            onClick={() => void handleAction(b, 'washer_assigned')}
                            className="min-h-[36px] px-3 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg cursor-pointer disabled:opacity-60"
                          >
                            Assign Detailer
                          </button>
                        )}
                        {(b.status === 'scheduled' || b.status === 'washer_assigned') && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleAction(b, 'in_progress')}
                            className="min-h-[36px] px-3 text-xs font-semibold text-[#0A0A0C] bg-zinc-100 hover:bg-zinc-200 rounded-lg cursor-pointer disabled:opacity-60"
                          >
                            Start Wash
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleAction(b, 'completed')}
                          className="min-h-[36px] px-3 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-lg cursor-pointer disabled:opacity-60"
                        >
                          Mark Completed
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleAction(b, 'cancelled')}
                          className="min-h-[36px] px-3 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer disabled:opacity-60"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="pt-3 border-t border-zinc-100 flex items-center justify-between gap-2 text-xs text-zinc-500">
                      <span>
                        Assigned detailer:{' '}
                        <strong className="text-[#0A0A0C]">{b.washerName || 'Unassigned'}</strong>
                      </span>
                      <span className="text-[11px]">View only</span>
                    </div>
                  )
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
