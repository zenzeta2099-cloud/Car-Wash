import { useState } from 'react';
import { Bell, CheckCheck, Send, Trash2 } from 'lucide-react';
import type { NotificationItem, NotificationPrefs } from '../lib/types';

interface NotificationsViewProps {
  isSignedIn: boolean;
  prefs: NotificationPrefs;
  notifications: NotificationItem[];
  loading: boolean;
  savingPrefs: boolean;
  onSignIn: () => void;
  onUpdatePrefs: (next: NotificationPrefs) => Promise<void>;
  onSendTestNotification: () => Promise<void>;
  onMarkRead: (id: string, isRead: boolean) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onDeleteNotification: (id: string) => Promise<void>;
  onOpenBooking: (bookingNumber?: string) => void;
}

function getBrowserPushState(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

const EVENT_ROWS: {
  key: keyof NotificationPrefs;
  title: string;
  description: string;
}[] = [
  {
    key: 'notifyBookingConfirm',
    title: 'Booking confirmation',
    description: 'Instant alert with unique Booking ID, wash service, garage details, date/time, and status.',
  },
  {
    key: 'notifyWasherAssigned',
    title: 'Detailer assigned',
    description: 'Get notified with your Booking ID when an Evolution specialist is assigned.',
  },
  {
    key: 'notifyWashProgress',
    title: 'Status updates (In Progress, Completed, Cancelled)',
    description: 'Live alerts with your Booking ID whenever the garage updates your wash status.',
  },
  {
    key: 'notifyInvoiceReady',
    title: 'GST invoice ready',
    description: 'Alert when your itemised 18% GST tax receipt is available.',
  },
  {
    key: 'notifyReminders',
    title: 'Weekly wash & monsoon reminders',
    description: 'Helpful reminders to rinse underbody after heavy rains.',
  },
];

const CHANNEL_ROWS: {
  key: keyof NotificationPrefs;
  title: string;
  description: string;
}[] = [
  {
    key: 'notifyWhatsApp',
    title: 'WhatsApp updates',
    description: 'Saves your WhatsApp preference (external gateway setup required for off-app delivery).',
  },
  {
    key: 'notifySms',
    title: 'SMS alerts',
    description: 'Saves your +91 SMS preference (external gateway setup required for off-app delivery).',
  },
];

export function NotificationsView({
  isSignedIn,
  prefs,
  notifications,
  loading,
  savingPrefs,
  onSignIn,
  onUpdatePrefs,
  onSendTestNotification,
  onMarkRead,
  onMarkAllRead,
  onDeleteNotification,
  onOpenBooking,
}: NotificationsViewProps) {
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [permState, setPermState] = useState<NotificationPermission | 'unsupported'>(
    getBrowserPushState,
  );
  const [pushMessage, setPushMessage] = useState('');
  const [sendingTest, setSendingTest] = useState(false);

  if (!isSignedIn) {
    return (
      <section className="max-w-[1100px] mx-auto px-4 sm:px-6 py-10">
        <div className="bg-white border border-zinc-200 rounded-xl p-8 max-w-xl">
          <p className="text-xs font-semibold text-[#C80600] mb-2">Notifications</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A0A0C] tracking-tight mb-3">
            Configure wash alerts & reminders
          </h2>
          <p className="text-sm text-zinc-600 leading-relaxed mb-6">
            Sign in with Google to enable device push alerts, configure WhatsApp/SMS preferences, and track booking updates in one inbox.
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

  async function handleToggle(key: keyof NotificationPrefs) {
    const nextVal = !prefs[key];
    if (key === 'notifyBrowserPush' && nextVal) {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        try {
          const result = await Notification.requestPermission();
          setPermState(result);
          if (result === 'denied') {
            setPushMessage('Device notifications are blocked in browser settings. In-app alerts remain active.');
            return;
          }
          setPushMessage(
            result === 'granted'
              ? 'Device push notifications enabled for this app.'
              : 'Permission dismissed. In-app alerts remain enabled.',
          );
        } catch {
          setPushMessage('Browser notification prompt unavailable here. In-app alerts remain enabled.');
        }
      } else {
        setPermState('unsupported');
        setPushMessage('This browser view does not expose native push. In-app alerts remain active.');
      }
    }
    await onUpdatePrefs({ ...prefs, [key]: nextVal });
  }

  async function handleTest() {
    setSendingTest(true);
    try {
      await onSendTestNotification();
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        new Notification('Evolution Car Care', {
          body: 'Notifications are active. You will receive wash updates and GST invoice alerts here.',
          icon: '/pwa-192x192.png',
        });
      }
      setPushMessage('Test alert delivered to your inbox.');
    } finally {
      setSendingTest(false);
    }
  }

  const visible = notifications.filter((n) => (filter === 'unread' ? !n.isRead : true));
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <section className="max-w-[1100px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#C80600] mb-1">Notification Setup</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A0A0C] tracking-tight">
            Alerts & delivery channels
          </h2>
          <p className="text-sm text-zinc-600 mt-1">
            Choose how Evolution notifies you about doorstep arrivals, detailer assignments, and GST receipts.
          </p>
        </div>

        <button
          type="button"
          disabled={sendingTest}
          onClick={handleTest}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{sendingTest ? 'Sending...' : 'Send Test Alert'}</span>
        </button>
      </div>

      {pushMessage && (
        <p className="text-xs font-medium text-[#C80600] bg-[#DC0600]/5 border border-[#DC0600]/20 rounded-lg px-4 py-2.5">
          {pushMessage}
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Notification Preferences */}
        <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-xl divide-y divide-zinc-100">
          <div className="p-5">
            <h3 className="font-display text-base font-semibold text-[#0A0A0C]">
              Device & Channel Setup
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              Device permission status:{' '}
              <span className="font-medium text-[#0A0A0C] capitalize">{permState}</span>
            </p>
          </div>

          <div className="p-5 flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[#0A0A0C]">Device Push Notifications</p>
              <p className="text-xs text-zinc-500 mt-0.5 leading-relaxed">
                Native banner alerts on Android, desktop, or installed home-screen app.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={prefs.notifyBrowserPush}
              disabled={savingPrefs}
              onClick={() => void handleToggle('notifyBrowserPush')}
              className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer ${
                prefs.notifyBrowserPush ? 'bg-[#DC0600]' : 'bg-zinc-300'
              }`}
            >
              <span
                className={`block w-4 h-4 bg-white rounded-full transition-transform ${
                  prefs.notifyBrowserPush ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {CHANNEL_ROWS.map((row) => (
            <div key={row.key} className="p-5 flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[#0A0A0C]">{row.title}</p>
                <p className="text-xs text-zinc-500 mt-0.5 leading-relaxed">{row.description}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={prefs[row.key]}
                disabled={savingPrefs}
                onClick={() => void handleToggle(row.key)}
                className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer ${
                  prefs[row.key] ? 'bg-[#DC0600]' : 'bg-zinc-300'
                }`}
              >
                <span
                  className={`block w-4 h-4 bg-white rounded-full transition-transform ${
                    prefs[row.key] ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          ))}

          <div className="p-5 bg-zinc-50/60">
            <h4 className="text-xs font-semibold text-zinc-700">Event Triggers</h4>
          </div>

          {EVENT_ROWS.map((row) => (
            <div key={row.key} className="px-5 py-4 flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[#0A0A0C]">{row.title}</p>
                <p className="text-xs text-zinc-500 mt-0.5 leading-relaxed">{row.description}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={prefs[row.key]}
                disabled={savingPrefs}
                onClick={() => void handleToggle(row.key)}
                className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer ${
                  prefs[row.key] ? 'bg-[#DC0600]' : 'bg-zinc-300'
                }`}
              >
                <span
                  className={`block w-4 h-4 bg-white rounded-full transition-transform ${
                    prefs[row.key] ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          ))}
        </div>

        {/* Right: Persistent In-App Alert Inbox */}
        <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-zinc-100 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex p-1 bg-zinc-100 rounded-lg gap-1">
              {(['all', 'unread'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    filter === f
                      ? 'bg-white text-[#0A0A0C] shadow-sm'
                      : 'text-zinc-600 hover:text-[#0A0A0C]'
                  }`}
                >
                  {f === 'all' ? `All (${notifications.length})` : `Unread (${unreadCount})`}
                </button>
              ))}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void onMarkAllRead()}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C80600] hover:text-[#B80500] cursor-pointer"
              >
                <CheckCheck className="w-4 h-4" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-16 bg-zinc-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : visible.length === 0 ? (
            <div className="p-10 text-center">
              <Bell className="w-8 h-8 text-zinc-300 mx-auto mb-3" />
              <p className="text-sm font-semibold text-[#0A0A0C] mb-1">
                {filter === 'unread' ? 'No unread alerts' : 'Your alert inbox is empty'}
              </p>
              <p className="text-xs text-zinc-500 max-w-xs mx-auto">
                Tap &ldquo;Send Test Alert&rdquo; above or book a car wash to receive live status updates here.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {visible.map((item) => (
                <li
                  key={item.id}
                  className={`p-5 transition-colors ${
                    item.isRead ? 'bg-white' : 'bg-[#DC0600]/[0.03]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 mb-1">
                        <span className="capitalize font-medium text-[#C80600]">
                          {item.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{item.channel.replace('_', ' ')}</span>
                        {item.bookingNumber && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono font-semibold text-[#0A0A0C] bg-zinc-100 px-1.5 py-0.5 rounded">
                              {item.bookingNumber}
                            </span>
                          </>
                        )}
                        {!item.isRead && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-[#0A0A0C]">Unread</span>
                          </>
                        )}
                      </div>
                      <h4 className="text-sm font-semibold text-[#0A0A0C]">{item.title}</h4>
                      <p className="text-xs text-zinc-600 mt-1 leading-relaxed">{item.body}</p>

                      <div className="flex items-center gap-4 mt-3">
                        <button
                          type="button"
                          onClick={() => void onMarkRead(item.id, !item.isRead)}
                          className="text-xs font-medium text-[#C80600] hover:text-[#B80500] cursor-pointer"
                        >
                          {item.isRead ? 'Mark unread' : 'Mark read'}
                        </button>
                        {item.bookingId && (
                          <button
                            type="button"
                            onClick={() => onOpenBooking(item.bookingNumber || '')}
                            className="text-xs font-medium text-zinc-600 hover:text-[#0A0A0C] cursor-pointer"
                          >
                            Track booking
                          </button>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void onDeleteNotification(item.id)}
                      aria-label={`Delete notification ${item.title}`}
                      className="p-1.5 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
