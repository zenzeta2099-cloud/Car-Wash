import { useState, type FormEvent } from 'react';
import { CheckCircle2, Clock, Mail, MapPin, Phone, Send } from 'lucide-react';
import { CITY_LIST, STUDIO_GARAGES } from '../lib/catalog';
import type { IndianCity } from '../lib/types';
import { VALIDATION_LIMITS, clampText, isValidIndianPhone, normalizePhone } from '../lib/validation';

interface ContactUsViewProps {
  businessName: string;
  supportEmail: string;
  supportPhone: string;
  operatingHoursStart: string;
  operatingHoursEnd: string;
  studioGarages?: { id: string; city: IndianCity; area: string; address: string; pincode: string }[];
}

const TOPICS = [
  'Booking & Scheduling',
  'Monthly Wash Plans',
  'Apartment Society Tie-Up',
  'Corporate / Fleet GST Billing',
  'Feedback or Support',
];

export function ContactUsView({
  businessName,
  supportEmail,
  supportPhone,
  operatingHoursStart,
  operatingHoursEnd,
  studioGarages = STUDIO_GARAGES,
}: ContactUsViewProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState<IndianCity>('Bengaluru');
  const [topic, setTopic] = useState(TOPICS[0]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    const cleanName = clampText(name, VALIDATION_LIMITS.NAME_MAX);
    const cleanEmail = clampText(email, VALIDATION_LIMITS.EMAIL_MAX);
    const cleanPhone = phone.trim() ? normalizePhone(phone) : '';
    const cleanMessage = clampText(message, 600);

    if (!cleanName) {
      setError('Please enter your name.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (cleanPhone && !isValidIndianPhone(cleanPhone)) {
      setError('Please enter a valid phone number (10–15 digits) or leave blank.');
      return;
    }
    if (cleanMessage.length < 10) {
      setError('Please enter a brief message (at least 10 characters).');
      return;
    }

    setSubmitted(true);
  }

  function resetForm() {
    setName('');
    setEmail('');
    setPhone('');
    setMessage('');
    setError('');
    setSubmitted(false);
  }

  return (
    <div className="max-w-[1180px] mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-12">
      <div className="max-w-2xl space-y-3">
        <p className="text-xs font-semibold text-[#C80600]">Contact Us</p>
        <h1
          className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#0A0A0C]"
          style={{ textWrap: 'balance' }}
        >
          Get in touch with {businessName || 'Evolution'}
        </h1>
        <p className="text-sm sm:text-base text-zinc-600 leading-relaxed">
          Have a question about doorstep washes, apartment society approvals, or commercial fleet plans? Reach out directly or send us a message below.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Direct Contact Details */}
        <div className="lg:col-span-5 space-y-4">
          <article className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-5">
            <h2 className="font-display text-lg font-bold text-[#0A0A0C]">Support channels</h2>

            <div className="space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#DC0600]/10 text-[#C80600] flex items-center justify-center shrink-0">
                  <Mail className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-zinc-500">Email</p>
                  <a
                    href={`mailto:${supportEmail}`}
                    className="font-medium text-[#0A0A0C] hover:text-[#C80600] break-all"
                  >
                    {supportEmail}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#DC0600]/10 text-[#C80600] flex items-center justify-center shrink-0">
                  <Phone className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-zinc-500">Phone</p>
                  <a
                    href={`tel:${supportPhone.replace(/\s+/g, '')}`}
                    className="font-mono text-sm font-medium text-[#0A0A0C] hover:text-[#C80600] tabular-nums"
                  >
                    {supportPhone || '+91 8041239000'}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#DC0600]/10 text-[#C80600] flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-zinc-500">Operating Hours</p>
                  <p className="font-medium text-[#0A0A0C] tabular-nums">
                    {operatingHoursStart} – {operatingHoursEnd} IST, Monday – Sunday
                  </p>
                </div>
              </div>
            </div>
          </article>

          <article className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-3">
            <h2 className="font-display text-lg font-bold text-[#0A0A0C]">Flagship city hubs</h2>
            <ul className="space-y-3 text-xs text-zinc-600">
              {CITY_LIST.map((c) => {
                const hub = studioGarages.find((g) => g.city === c);
                if (!hub) return null;
                return (
                  <li key={c} className="flex items-start gap-2.5 pb-2.5 border-b border-zinc-100 last:border-b-0 last:pb-0">
                    <MapPin className="w-3.5 h-3.5 text-[#C80600] mt-0.5 shrink-0" />
                    <div>
                      <p className="font-semibold text-[#0A0A0C]">{hub.city} · {hub.area}</p>
                      <p className="mt-0.5">
                        {hub.address} ({hub.pincode})
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </article>
        </div>

        {/* Inquiry Form */}
        <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-2xl p-6 sm:p-8">
          {submitted ? (
            <div className="py-10 text-center space-y-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h2 className="font-display text-2xl font-bold text-[#0A0A0C]">
                  Message received
                </h2>
                <p className="text-sm text-zinc-600 max-w-md mx-auto leading-relaxed">
                  Thank you, <span className="font-semibold text-[#0A0A0C]">{name}</span>. Our {city} team will respond to <span className="font-semibold text-[#0A0A0C]">{email}</span> regarding <span className="font-semibold text-[#0A0A0C]">{topic}</span>.
                </p>
              </div>
              <button
                type="button"
                onClick={resetForm}
                className="min-h-[42px] px-5 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-xl cursor-pointer"
              >
                Send another message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <h2 className="font-display text-xl font-bold text-[#0A0A0C]">Send us a message</h2>
                <p className="text-xs text-zinc-500 mt-1">
                  Tell us how we can help and our support desk will get back to you.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="bg-red-50 border border-red-200 text-red-800 rounded-xl px-4 py-3 text-xs font-medium"
                >
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="space-y-1.5">
                  <span className="text-xs font-semibold text-zinc-700">Full Name</span>
                  <input
                    type="text"
                    required
                    maxLength={VALIDATION_LIMITS.NAME_MAX}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ananya Rao"
                    className="w-full px-3 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="text-xs font-semibold text-zinc-700">Email Address</span>
                  <input
                    type="email"
                    required
                    maxLength={VALIDATION_LIMITS.EMAIL_MAX}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="text-xs font-semibold text-zinc-700">Phone (optional)</span>
                  <input
                    type="tel"
                    maxLength={VALIDATION_LIMITS.PHONE_MAX}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 9845012345"
                    className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="text-xs font-semibold text-zinc-700">City</span>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value as IndianCity)}
                    className="w-full px-3 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                  >
                    {CITY_LIST.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-zinc-700">Topic</span>
                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                >
                  {TOPICS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-zinc-700">Message</span>
                <textarea
                  rows={4}
                  required
                  maxLength={600}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share your vehicle details, apartment society name, or question..."
                  className="w-full px-3 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC0600]/30 focus:border-[#DC0600]"
                />
              </label>

              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 text-sm font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-xl transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>Send Message</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
