import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  CalendarDays,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  MapPin,
  Search,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import {
  ADMIN_WASHER_NAMES,
  ADD_ONS,
  SLOT_TIMES,
  STATUS_LABELS,
  STATUS_TONES,
  formatINR,
} from '../lib/catalog';
import type { Booking, BookingStatus, SlotTime } from '../lib/types';
import {
  VALIDATION_LIMITS,
  clampText,
  getBookingDisplayId,
  getUpcomingDates,
  isValidIndianPincode,
} from '../lib/validation';

interface ConfirmedBookingBannerData {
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

interface BookingsViewProps {
  bookings: Booking[];
  allBookings: Booking[];
  loading: boolean;
  isSignedIn: boolean;
  isAdmin: boolean;
  adminMode: boolean;
  activeSubTab?: 'new' | 'history';
  onChangeSubTab?: (tab: 'new' | 'history') => void;
  bookWashNode?: ReactNode;
  confirmedBooking?: ConfirmedBookingBannerData | null;
  initialSearchQuery?: string;
  onSearchQueryChange?: (q: string) => void;
  onDismissConfirmation?: () => void;
  onToggleAdminMode: (val: boolean) => void;
  onSignIn: () => void;
  onBookNew: () => void;
  onCancelBooking: (bookingId: string) => Promise<void>;
  onRescheduleBooking: (
    bookingId: string,
    payload: { slotDate: string; slotTime: SlotTime; address: string; pincode: string; notes: string },
  ) => Promise<void>;
  onSubmitReview: (bookingId: string, rating: number, reviewText: string) => Promise<void>;
  onAdminUpdateStatus: (bookingId: string, status: BookingStatus, washerName: string) => Promise<void>;
}

const TRACKING_STEPS: { status: BookingStatus; label: string }[] = [
  { status: 'scheduled', label: 'Confirmed' },
  { status: 'washer_assigned', label: 'Detailer Assigned' },
  { status: 'in_progress', label: 'In Progress' },
  { status: 'completed', label: 'Completed' },
];

const STATUS_STEP_INDEX: Record<BookingStatus, number> = {
  scheduled: 0,
  washer_assigned: 1,
  in_progress: 2,
  completed: 3,
  cancelled: -1,
};

const FILTERS: { id: 'all' | 'active' | 'completed' | 'cancelled'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Upcoming' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
];

const UPCOMING_DATES = getUpcomingDates(7);

function InvoiceModal({ booking, onClose }: { booking: Booking; onClose: () => void }) {
  const cgst = Math.round(booking.gstAmount / 2);
  const sgst = booking.gstAmount - cgst;
  const paymentLabel =
    booking.paymentMethod === 'upi'
      ? 'UPI (GPay / PhonePe / Paytm)'
      : booking.paymentMethod === 'card'
        ? 'Credit / Debit Card'
        : 'Pay After Wash';

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F0F12]/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Tax Invoice"
    >
      <div className="bg-white border border-zinc-200 rounded-xl max-w-lg w-full p-6 sm:p-8 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-zinc-200">
          <div>
            <img
              src="/assets/aistudio/Evolution_Auto_Spa_Logo_ce2c629b.png"
              alt="Evolution Auto Spa"
              className="h-10 w-auto object-contain mb-1"
            />
            <p className="text-xs text-zinc-500 mt-0.5">Tax Invoice · SAC 998714 (Vehicle Care)</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close invoice"
            className="p-1.5 text-zinc-500 hover:text-[#0A0A0C] rounded-lg hover:bg-zinc-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <dl className="grid grid-cols-2 gap-4 py-5 border-b border-zinc-100 text-xs">
          <div>
            <dt className="text-zinc-500 mb-0.5">Booking ID / Invoice</dt>
            <dd className="font-mono font-semibold text-[#0A0A0C] break-all">
              {getBookingDisplayId(booking)}
            </dd>
          </div>
          <div className="text-right">
            <dt className="text-zinc-500 mb-0.5">Service Date</dt>
            <dd className="font-mono font-semibold text-[#0A0A0C] tabular-nums">
              {booking.slotDate} · {booking.slotTime}
            </dd>
          </div>
          <div>
            <dt className="text-zinc-500 mb-0.5">Customer</dt>
            <dd className="font-semibold text-[#0A0A0C]">{booking.customerName}</dd>
            <dd className="text-zinc-600">{booking.customerPhone}</dd>
            {booking.customerGstin && (
              <dd className="font-mono text-[11px] text-[#0A0A0C] mt-0.5">
                GSTIN: {booking.customerGstin}
              </dd>
            )}
          </div>
          <div className="text-right">
            <dt className="text-zinc-500 mb-0.5">Vehicle</dt>
            <dd className="font-semibold text-[#0A0A0C]">{booking.vehicleLabel}</dd>
            <dd className="font-mono text-zinc-600">{booking.plateNumber}</dd>
          </div>
          <div className="col-span-2">
            <dt className="text-zinc-500 mb-0.5">Service Location</dt>
            <dd className="text-zinc-700">
              {booking.address}, {booking.area}, {booking.city}
              {booking.state ? `, ${booking.state}` : ''} — {booking.pincode}
            </dd>
          </div>
        </dl>

        <dl className="space-y-2.5 py-5 border-b border-zinc-100 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-700">
              {booking.serviceName} ({booking.mode})
            </dt>
            <dd className="font-mono tabular-nums text-[#0A0A0C]">{formatINR(booking.basePrice)}</dd>
          </div>
          {booking.addOns.map((id) => {
            const addon = ADD_ONS.find((a) => a.id === id);
            return (
              <div key={id} className="flex justify-between gap-4 text-xs text-zinc-600">
                <dt>Add-on: {addon?.name || id}</dt>
                <dd className="font-mono tabular-nums">{formatINR(addon?.price || 0)}</dd>
              </div>
            );
          })}
          <div className="flex justify-between gap-4 text-xs text-zinc-600 pt-2 border-t border-zinc-100">
            <dt>CGST (9%)</dt>
            <dd className="font-mono tabular-nums">{formatINR(cgst)}</dd>
          </div>
          <div className="flex justify-between gap-4 text-xs text-zinc-600">
            <dt>SGST (9%)</dt>
            <dd className="font-mono tabular-nums">{formatINR(sgst)}</dd>
          </div>
        </dl>

        <div className="flex items-baseline justify-between gap-4 py-4">
          <div>
            <p className="text-sm font-semibold text-[#0A0A0C]">Grand Total</p>
            <p className="text-xs text-zinc-500">{paymentLabel}</p>
          </div>
          <p className="font-display text-2xl font-bold text-[#0A0A0C] tabular-nums">
            {formatINR(booking.totalAmount)}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full mt-2 py-2.5 px-4 text-sm font-semibold text-white bg-[#0F0F12] hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
        >
          Close Invoice
        </button>
      </div>
    </div>
  );
}

export function BookingsView({
  bookings,
  allBookings,
  loading,
  isSignedIn,
  isAdmin,
  adminMode,
  activeSubTab = 'history',
  onChangeSubTab,
  bookWashNode,
  confirmedBooking,
  initialSearchQuery = '',
  onSearchQueryChange,
  onDismissConfirmation,
  onToggleAdminMode,
  onSignIn,
  onBookNew,
  onCancelBooking,
  onRescheduleBooking,
  onSubmitReview,
  onAdminUpdateStatus,
}: BookingsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'completed' | 'cancelled'>('all');
  const [searchText, setSearchText] = useState(initialSearchQuery);
  const [invoiceBooking, setInvoiceBooking] = useState<Booking | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [trackingId, setTrackingId] = useState<string | null>(null);

  useEffect(() => {
    setSearchText(initialSearchQuery);
  }, [initialSearchQuery]);

  // Reschedule state
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [rsDate, setRsDate] = useState('');
  const [rsTime, setRsTime] = useState<SlotTime>('09:00 AM');
  const [rsAddress, setRsAddress] = useState('');
  const [rsPin, setRsPin] = useState('');
  const [rsNotes, setRsNotes] = useState('');
  const [rsError, setRsError] = useState('');

  // Review state
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [reviewStars, setReviewStars] = useState(5);
  const [reviewNote, setReviewNote] = useState('');

  // Admin washer drafts
  const [washerDrafts, setWasherDrafts] = useState<Record<string, string>>({});

  // Cancel confirmation inline
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);

  const sourceList = adminMode && isAdmin ? allBookings : bookings;

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return sourceList.filter((b) => {
      if (statusFilter === 'active' && !['scheduled', 'washer_assigned', 'in_progress'].includes(b.status)) {
        return false;
      }
      if (statusFilter === 'completed' && b.status !== 'completed') return false;
      if (statusFilter === 'cancelled' && b.status !== 'cancelled') return false;
      if (!q) return true;
      const displayId = getBookingDisplayId(b).toLowerCase();
      return (
        displayId.includes(q) ||
        b.id.toLowerCase().includes(q) ||
        b.serviceName.toLowerCase().includes(q) ||
        b.plateNumber.toLowerCase().includes(q) ||
        b.vehicleLabel.toLowerCase().includes(q) ||
        b.city.toLowerCase().includes(q) ||
        (b.state || '').toLowerCase().includes(q) ||
        b.area.toLowerCase().includes(q) ||
        b.garageName.toLowerCase().includes(q) ||
        b.customerName.toLowerCase().includes(q)
      );
    });
  }, [sourceList, statusFilter, searchText]);

  function handleSearchChange(val: string) {
    setSearchText(val);
    onSearchQueryChange?.(val);
  }

  async function copyBookingId(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(value);
      window.setTimeout(() => setCopiedId((prev) => (prev === value ? null : prev)), 2000);
    } catch {
      // Clipboard unavailable
    }
  }

  if (!isSignedIn) {
    return (
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-zinc-200 rounded-xl p-10 max-w-xl">
          <p className="text-xs font-semibold text-[#C80600] mb-2">Bookings</p>
          <h2 className="font-display text-3xl font-bold text-[#0A0A0C] tracking-tight mb-3">
            Track wash slots and download GST invoices
          </h2>
          <p className="text-sm text-zinc-600 leading-relaxed mb-6">
            Sign in with Google to view upcoming doorstep visits, reschedule around rain, rate completed washes, and open itemised INR receipts.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg transition-colors cursor-pointer"
          >
            Sign In with Google
          </button>
        </div>
      </section>
    );
  }

  function startReschedule(b: Booking) {
    setRescheduleId(b.id);
    setRsDate(b.slotDate);
    setRsTime(b.slotTime);
    setRsAddress(b.address);
    setRsPin(b.pincode);
    setRsNotes(b.notes);
    setRsError('');
  }

  async function saveReschedule(id: string) {
    if (rsAddress.trim().length < VALIDATION_LIMITS.ADDRESS_MIN) {
      setRsError('Address must be at least 5 characters.');
      return;
    }
    if (!isValidIndianPincode(rsPin)) {
      setRsError('Enter a valid 6-digit Indian PIN code.');
      return;
    }
    setBusyId(id);
    try {
      await onRescheduleBooking(id, {
        slotDate: rsDate,
        slotTime: rsTime,
        address: clampText(rsAddress, VALIDATION_LIMITS.ADDRESS_MAX),
        pincode: rsPin.trim(),
        notes: clampText(rsNotes, VALIDATION_LIMITS.NOTES_MAX),
      });
      setRescheduleId(null);
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveReview(id: string) {
    setBusyId(id);
    try {
      await onSubmitReview(id, reviewStars, clampText(reviewNote, VALIDATION_LIMITS.REVIEW_MAX));
      setReviewId(null);
      setReviewNote('');
    } finally {
      setBusyId(null);
    }
  }

  async function handleAdminAction(b: Booking, nextStatus: BookingStatus) {
    const selectedWasher = washerDrafts[b.id] ?? (b.washerName || ADMIN_WASHER_NAMES[0]);
    setBusyId(b.id);
    try {
      await onAdminUpdateStatus(b.id, nextStatus, selectedWasher);
    } finally {
      setBusyId(null);
    }
  }

  const revenueTotal = allBookings
    .filter((b) => b.status === 'completed')
    .reduce((sum, b) => sum + b.totalAmount, 0);

  const isBookView = Boolean(bookWashNode && activeSubTab === 'new');

  return (
    <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-semibold text-[#C80600] mb-1.5">
            {isBookView
              ? 'Book Wash & Bookings'
              : adminMode && isAdmin
                ? 'Operations Console'
                : 'Book Wash & Bookings'}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A0A0C] tracking-tight">
            {isBookView
              ? 'Schedule a doorstep or studio wash'
              : adminMode && isAdmin
                ? 'All customer wash orders'
                : 'Wash schedule & history'}
          </h2>
          <p className="text-sm text-zinc-600 mt-1">
            {isBookView
              ? 'Enter your 6-digit PIN code to fetch State and City options, pick a garage, and get an instant Booking ID.'
              : adminMode && isAdmin
                ? `${allBookings.length} total bookings · ${formatINR(revenueTotal)} completed INR value`
                : 'Track live booking status, reschedule free for monsoon showers, or open any GST receipt.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!isBookView && isAdmin && (
            <button
              type="button"
              onClick={() => onToggleAdminMode(!adminMode)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                adminMode
                  ? 'bg-[#0F0F12] text-white border-[#0A0A0C]'
                  : 'bg-white text-[#0A0A0C] border-zinc-300 hover:border-zinc-400'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{adminMode ? 'My Personal View' : 'Operations Console'}</span>
            </button>
          )}
          {!bookWashNode && (
            <button
              type="button"
              onClick={onBookNew}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              New Booking
            </button>
          )}
        </div>
      </div>

      {bookWashNode && onChangeSubTab && (
        <div
          role="tablist"
          aria-label="Book Wash and Bookings views"
          className="inline-flex p-1 bg-zinc-200/80 rounded-xl gap-1 mb-6"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'new'}
            onClick={() => onChangeSubTab('new')}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeSubTab === 'new'
                ? 'bg-white text-[#0A0A0C] shadow-sm'
                : 'text-zinc-600 hover:text-[#0A0A0C]'
            }`}
          >
            Book a Wash
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'history'}
            onClick={() => onChangeSubTab('history')}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeSubTab === 'history'
                ? 'bg-white text-[#0A0A0C] shadow-sm'
                : 'text-zinc-600 hover:text-[#0A0A0C]'
            }`}
          >
            My Bookings ({sourceList.length})
          </button>
        </div>
      )}

      {isBookView ? (
        bookWashNode
      ) : (
        <>

      {confirmedBooking && (
        <div
          role="status"
          className="mb-6 bg-white border border-zinc-200 border-l-4 border-l-[#DC0600] rounded-xl p-5 sm:p-6 shadow-sm"
        >
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div className="space-y-3 min-w-0">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#15803D] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-[#15803D] uppercase tracking-wider">
                    Booking Confirmed
                  </p>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-[#0A0A0C] mt-0.5">
                    {confirmedBooking.serviceName}
                  </h3>
                  <p className="text-xs text-zinc-600 mt-1">
                    Confirmation alert sent via {confirmedBooking.channelLabel}.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 bg-zinc-50 border border-zinc-200 rounded-lg px-3.5 py-2.5">
                <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wide">
                  Booking ID
                </span>
                <span className="font-mono text-sm sm:text-base font-bold text-[#0A0A0C] tracking-wider tabular-nums">
                  {confirmedBooking.bookingNumber}
                </span>
                <button
                  type="button"
                  onClick={() => void copyBookingId(confirmedBooking.bookingNumber)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#0A0A0C] bg-white border border-zinc-300 hover:border-[#DC0600] hover:text-[#C80600] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedId === confirmedBooking.bookingNumber ? (
                    <>
                      <Check className="w-3 h-3 text-[#15803D]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy ID</span>
                    </>
                  )}
                </button>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
                <div>
                  <dt className="text-zinc-500">Garage & Location</dt>
                  <dd className="font-medium text-[#0A0A0C] mt-0.5 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#C80600] shrink-0" />
                    <span className="truncate">
                      {confirmedBooking.garageName} · {confirmedBooking.area}, {confirmedBooking.city}
                      {confirmedBooking.state ? `, ${confirmedBooking.state}` : ''}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-zinc-500">Date & Time</dt>
                  <dd className="font-mono font-medium text-[#0A0A0C] tabular-nums mt-0.5">
                    {confirmedBooking.slotDate} · {confirmedBooking.slotTime}
                  </dd>
                </div>
                <div>
                  <dt className="text-zinc-500">Status & Total</dt>
                  <dd className="font-medium text-[#0A0A0C] mt-0.5 tabular-nums">
                    <span className="text-[#C80600] font-semibold">{STATUS_LABELS[confirmedBooking.status]}</span>
                    {' · '}
                    {formatINR(confirmedBooking.totalAmount)}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="flex flex-wrap md:flex-col items-center md:items-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  handleSearchChange(confirmedBooking.bookingNumber);
                  setTrackingId(confirmedBooking.id);
                }}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Track Booking
              </button>
              {(() => {
                const match = sourceList.find((item) => item.id === confirmedBooking.id);
                if (!match) return null;
                return (
                  <button
                    type="button"
                    onClick={() => setInvoiceBooking(match)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>View Invoice</span>
                  </button>
                );
              })()}
              {onDismissConfirmation && (
                <button
                  type="button"
                  onClick={onDismissConfirmation}
                  aria-label="Dismiss confirmation"
                  className="text-xs text-zinc-500 hover:text-[#0A0A0C] px-2 py-1 cursor-pointer"
                >
                  Dismiss
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Filter & search toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div className="inline-flex p-1 bg-zinc-200/75 rounded-lg gap-1 self-start">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === f.id
                  ? 'bg-white text-[#0A0A0C] shadow-sm'
                  : 'text-zinc-600 hover:text-[#0A0A0C]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search Booking ID, plate, service..."
            value={searchText}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
          />
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div key={n} className="bg-white border border-zinc-200 rounded-xl h-36 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-xl p-10 text-center">
          <CalendarDays className="w-9 h-9 text-zinc-400 mx-auto mb-3" />
          <h3 className="font-display text-lg font-semibold text-[#0A0A0C] mb-1">
            {sourceList.length === 0 ? 'No wash bookings yet' : 'No matching bookings'}
          </h3>
          <p className="text-sm text-zinc-600 max-w-md mx-auto mb-5">
            {sourceList.length === 0
              ? 'Book your first doorstep snow foam wash or monsoon underbody check to see live updates here.'
              : 'Try clearing your search or switching status filters.'}
          </p>
          {sourceList.length === 0 && (
            <button
              type="button"
              onClick={() => (onChangeSubTab ? onChangeSubTab('new') : onBookNew())}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg transition-colors cursor-pointer"
            >
              Book a Wash
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((b) => {
            const statusText = STATUS_LABELS[b.status];
            const statusTone = STATUS_TONES[b.status];
            const isBusy = busyId === b.id;
            const displayId = getBookingDisplayId(b);
            const activeStepIndex = STATUS_STEP_INDEX[b.status];
            const isTrackingOpen =
              trackingId === b.id ||
              (searchText.trim().length >= 4 &&
                displayId.toLowerCase().includes(searchText.trim().toLowerCase()));

            return (
              <article key={b.id} className="bg-white border border-zinc-200 rounded-xl p-6">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs mb-2">
                      <button
                        type="button"
                        onClick={() => void copyBookingId(displayId)}
                        title="Copy Booking ID"
                        className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#0A0A0C] bg-zinc-100 hover:bg-zinc-200 px-2 py-0.5 rounded transition-colors cursor-pointer"
                      >
                        <span>{displayId}</span>
                        {copiedId === displayId ? (
                          <Check className="w-3 h-3 text-[#15803D]" />
                        ) : (
                          <Copy className="w-3 h-3 text-zinc-500" />
                        )}
                      </button>
                      <span className={`font-semibold ${statusTone}`}>{statusText}</span>
                      <span className="text-zinc-300" aria-hidden="true">·</span>
                      <span className="font-mono text-zinc-500 tabular-nums">
                        {b.slotDate} · {b.slotTime}
                      </span>
                      <span className="text-zinc-300" aria-hidden="true">·</span>
                      <span className="capitalize text-zinc-500">{b.mode}</span>
                    </div>

                    <h3 className="font-display text-xl font-semibold text-[#0A0A0C]">
                      {b.serviceName}
                    </h3>
                    <p className="text-sm text-zinc-600 mt-1">
                      {b.vehicleLabel} ·{' '}
                      <span className="font-mono text-xs font-semibold text-[#0A0A0C]">
                        {b.plateNumber}
                      </span>
                    </p>
                    <p className="text-xs text-zinc-500 mt-1.5">
                      {b.garageName ? `${b.garageName} · ` : ''}
                      {b.address}, {b.area}, {b.city}
                      {b.state ? `, ${b.state}` : ''} — {b.pincode}
                    </p>
                    {adminMode && isAdmin && (
                      <p className="text-xs text-zinc-600 mt-1">
                        Customer: <span className="font-medium text-[#0A0A0C]">{b.customerName}</span> ({b.customerPhone})
                      </p>
                    )}
                    {b.washerName && (
                      <p className="text-xs text-[#C80600] font-medium mt-2">
                        Assigned detailer: {b.washerName}
                      </p>
                    )}
                    {b.rating > 0 && (
                      <p className="text-xs text-zinc-600 mt-2 flex items-center gap-1.5">
                        <span className="font-semibold text-[#B45309] tabular-nums">
                          {b.rating}/5 Stars
                        </span>
                        {b.reviewText && <span>· &ldquo;{b.reviewText}&rdquo;</span>}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col lg:items-end justify-between gap-3 shrink-0">
                    <div className="lg:text-right">
                      <p className="font-display text-2xl font-bold text-[#0A0A0C] tabular-nums">
                        {formatINR(b.totalAmount)}
                      </p>
                      <p className="text-xs text-zinc-500">Incl. {formatINR(b.gstAmount)} GST</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setTrackingId((prev) => (prev === b.id ? null : b.id))}
                        className="px-3 py-1.5 text-xs font-medium text-[#0A0A0C] border border-zinc-300 hover:border-[#DC0600] hover:text-[#C80600] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {isTrackingOpen ? 'Hide Tracking' : 'Track Status'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setInvoiceBooking(b)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>GST Invoice</span>
                      </button>

                      {!adminMode && b.status === 'scheduled' && (
                        <>
                          <button
                            type="button"
                            onClick={() => startReschedule(b)}
                            className="px-3 py-1.5 text-xs font-medium text-[#0A0A0C] border border-zinc-300 hover:border-zinc-400 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                          >
                            Reschedule
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(b.id)}
                            className="px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                          >
                            Cancel
                          </button>
                        </>
                      )}

                      {!adminMode && b.status === 'completed' && b.rating === 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setReviewId(b.id);
                            setReviewStars(5);
                            setReviewNote('');
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Star className="w-3.5 h-3.5" />
                          <span>Rate Wash</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Booking Status Tracking Timeline */}
                {isTrackingOpen && (
                  <div className="mt-4 pt-4 border-t border-zinc-100">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <p className="text-xs font-semibold text-[#0A0A0C]">
                        Tracking ID:{' '}
                        <span className="font-mono text-[#C80600]">{displayId}</span>
                      </p>
                      <span className="text-[11px] text-zinc-500">
                        {b.garageName ? `${b.garageName} · ` : ''}
                        {b.slotDate} at {b.slotTime}
                      </span>
                    </div>
                    {b.status === 'cancelled' ? (
                      <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
                        This booking ({displayId}) has been cancelled. You can schedule a new wash anytime.
                      </div>
                    ) : (
                      <ol className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {TRACKING_STEPS.map((step, idx) => {
                          const done = idx <= activeStepIndex;
                          const isCurrent = idx === activeStepIndex;
                          return (
                            <li
                              key={step.status}
                              className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                                isCurrent
                                  ? 'border-[#DC0600] bg-[#DC0600]/[0.05] text-[#0A0A0C] font-semibold'
                                  : done
                                    ? 'border-[#15803D]/30 bg-[#15803D]/[0.05] text-[#15803D] font-medium'
                                    : 'border-zinc-200 bg-zinc-50 text-zinc-400'
                              }`}
                            >
                              <span
                                className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                                  isCurrent
                                    ? 'bg-[#DC0600] text-white'
                                    : done
                                      ? 'bg-[#15803D] text-white'
                                      : 'bg-zinc-200 text-zinc-500'
                                }`}
                              >
                                {done && !isCurrent ? <Check className="w-3 h-3" /> : idx + 1}
                              </span>
                              <span className="truncate">{step.label}</span>
                            </li>
                          );
                        })}
                      </ol>
                    )}
                  </div>
                )}

                {/* Inline Cancel confirmation */}
                {confirmCancelId === b.id && (
                  <div className="mt-4 pt-4 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs font-medium text-red-700">
                      Cancel this booking for {b.slotDate} at {b.slotTime}?
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          setBusyId(b.id);
                          try {
                            await onCancelBooking(b.id);
                            setConfirmCancelId(null);
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="px-3.5 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer disabled:opacity-60"
                      >
                        {isBusy ? 'Cancelling...' : 'Confirm Cancel'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmCancelId(null)}
                        className="px-3 py-1.5 text-xs font-medium text-zinc-600 hover:text-[#0A0A0C] cursor-pointer"
                      >
                        Keep Booking
                      </button>
                    </div>
                  </div>
                )}

                {/* Inline Reschedule panel */}
                {rescheduleId === b.id && (
                  <div className="mt-4 pt-4 border-t border-zinc-200 space-y-3">
                    <p className="text-xs font-semibold text-[#0A0A0C]">Update slot or address</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <select
                        value={rsDate}
                        onChange={(e) => setRsDate(e.target.value)}
                        className="px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                      >
                        {!UPCOMING_DATES.some((d) => d.iso === rsDate) && (
                          <option value={rsDate}>{rsDate}</option>
                        )}
                        {UPCOMING_DATES.map((d) => (
                          <option key={d.iso} value={d.iso}>
                            {d.day} ({d.dateLabel})
                          </option>
                        ))}
                      </select>
                      <select
                        value={rsTime}
                        onChange={(e) => setRsTime(e.target.value as SlotTime)}
                        className="px-3 py-2 text-xs font-mono border border-zinc-300 rounded-lg bg-white"
                      >
                        {SLOT_TIMES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        maxLength={6}
                        value={rsPin}
                        onChange={(e) => setRsPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="PIN Code"
                        className="px-3 py-2 text-xs font-mono border border-zinc-300 rounded-lg bg-white"
                      />
                    </div>
                    <input
                      type="text"
                      maxLength={VALIDATION_LIMITS.ADDRESS_MAX}
                      value={rsAddress}
                      onChange={(e) => setRsAddress(e.target.value)}
                      placeholder="Full address"
                      className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                    />
                    <input
                      type="text"
                      maxLength={VALIDATION_LIMITS.NOTES_MAX}
                      value={rsNotes}
                      onChange={(e) => setRsNotes(e.target.value)}
                      placeholder="Gate notes (optional)"
                      className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                    />
                    {rsError && <p className="text-xs text-red-700">{rsError}</p>}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => saveReschedule(b.id)}
                        className="px-4 py-1.5 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg cursor-pointer disabled:opacity-60"
                      >
                        {isBusy ? 'Saving...' : 'Save Changes'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setRescheduleId(null)}
                        className="px-3 py-1.5 text-xs font-medium text-zinc-600 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* Inline Review panel */}
                {reviewId === b.id && (
                  <div className="mt-4 pt-4 border-t border-zinc-200 space-y-3">
                    <p className="text-xs font-semibold text-[#0A0A0C]">How was your wash?</p>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setReviewStars(star)}
                          className={`p-1.5 rounded-md border text-xs font-semibold cursor-pointer ${
                            star <= reviewStars
                              ? 'border-[#B45309] bg-[#B45309]/10 text-[#B45309]'
                              : 'border-zinc-200 text-zinc-400'
                          }`}
                        >
                          {star}★
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      maxLength={VALIDATION_LIMITS.REVIEW_MAX}
                      placeholder="Short note about shine, punctuality, or interior finish (optional)"
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSaveReview(b.id)}
                        className="px-4 py-1.5 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg cursor-pointer disabled:opacity-60"
                      >
                        {isBusy ? 'Submitting...' : 'Submit Rating'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setReviewId(null)}
                        className="px-3 py-1.5 text-xs font-medium text-zinc-600 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* Admin Operations bar */}
                {adminMode && isAdmin && b.status !== 'completed' && b.status !== 'cancelled' && (
                  <div className="mt-4 pt-4 border-t border-zinc-200 flex flex-wrap items-center gap-3">
                    <label className="text-xs font-medium text-zinc-600">Detailer:</label>
                    <select
                      value={washerDrafts[b.id] ?? (b.washerName || ADMIN_WASHER_NAMES[0])}
                      onChange={(e) =>
                        setWasherDrafts((prev) => ({ ...prev, [b.id]: e.target.value }))
                      }
                      className="px-2.5 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white"
                    >
                      {ADMIN_WASHER_NAMES.map((w) => (
                        <option key={w} value={w}>
                          {w}
                        </option>
                      ))}
                    </select>

                    {b.status === 'scheduled' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleAdminAction(b, 'washer_assigned')}
                        className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-blue-800 rounded-lg cursor-pointer disabled:opacity-60"
                      >
                        Assign Detailer
                      </button>
                    )}
                    {b.status === 'washer_assigned' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleAdminAction(b, 'in_progress')}
                        className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#B45309] hover:bg-amber-800 rounded-lg cursor-pointer disabled:opacity-60"
                      >
                        Start Wash
                      </button>
                    )}
                    {(b.status === 'in_progress' || b.status === 'washer_assigned') && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleAdminAction(b, 'completed')}
                        className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#15803D] hover:bg-green-800 rounded-lg cursor-pointer disabled:opacity-60"
                      >
                        Mark Completed
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleAdminAction(b, 'cancelled')}
                      className="px-3.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer disabled:opacity-60"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
        </>
      )}

      {invoiceBooking && (
        <InvoiceModal booking={invoiceBooking} onClose={() => setInvoiceBooking(null)} />
      )}
    </section>
  );
}
