import { CITY_LIST } from '../lib/catalog';
import type { ActiveTab } from '../lib/types';

interface FooterProps {
  businessName?: string;
  footerTagline?: string;
  copyrightText?: string;
  operatingHoursStart?: string;
  operatingHoursEnd?: string;
  customerPortalOnly?: boolean;
  onSelectTab: (tab: ActiveTab) => void;
}

export function Footer({
  businessName = 'Evolution',
  footerTagline = 'Doorstep foam wash, monsoon underbody rinsing, and studio detailing built for Indian apartments, driveways, and road conditions.',
  copyrightText = 'Evolution Auto Care India. All prices quoted in INR.',
  operatingHoursStart = '06:30',
  operatingHoursEnd = '20:30',
  customerPortalOnly = false,
  onSelectTab,
}: FooterProps) {
  return (
    <footer className="bg-white border-t border-zinc-200 mt-16">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-zinc-100">
          <div className="md:col-span-5">
            <img
              src="/assets/aistudio/Evolution_Auto_Spa_Logo_ce2c629b.png"
              alt={businessName || 'Evolution Auto Spa'}
              className="h-11 sm:h-12 w-auto object-contain mb-3"
            />
            <div aria-hidden="true" className="h-[2px] w-12 bg-[#DC0600] mb-3" />
            <p className="text-sm text-zinc-600 leading-relaxed max-w-sm">
              {footerTagline}
            </p>
          </div>

          <div className="md:col-span-4">
            <p className="text-xs font-semibold text-[#0A0A0C] mb-3">Active Cities</p>
            <p className="text-sm text-zinc-600 leading-relaxed">
              {CITY_LIST.join(' · ')}
            </p>
            <p className="text-xs text-zinc-500 mt-3 tabular-nums">
              Support hours: {operatingHoursStart} – {operatingHoursEnd} IST, Monday – Sunday
            </p>
          </div>

          <div className="md:col-span-3">
            <p className="text-xs font-semibold text-[#0A0A0C] mb-3">Quick Links</p>
            <div className="flex flex-col items-start gap-2 text-sm text-zinc-600">
              {!customerPortalOnly && (
                <button
                  type="button"
                  onClick={() => onSelectTab('about')}
                  className="hover:text-[#C80600] transition-colors cursor-pointer"
                >
                  About Us
                </button>
              )}
              <button
                type="button"
                onClick={() => onSelectTab('services')}
                className="hover:text-[#C80600] transition-colors cursor-pointer"
              >
                Services
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('garage')}
                className="hover:text-[#C80600] transition-colors cursor-pointer"
              >
                Garages
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('book')}
                className="hover:text-[#C80600] transition-colors cursor-pointer"
              >
                Book Wash
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('plans')}
                className="hover:text-[#C80600] transition-colors cursor-pointer"
              >
                Plans
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('notifications')}
                className="hover:text-[#C80600] transition-colors cursor-pointer"
              >
                Alerts
              </button>
              {customerPortalOnly && (
                <button
                  type="button"
                  onClick={() => onSelectTab('account')}
                  className="hover:text-[#C80600] transition-colors cursor-pointer"
                >
                  Profile
                </button>
              )}
              {!customerPortalOnly && (
                <button
                  type="button"
                  onClick={() => onSelectTab('contact')}
                  className="hover:text-[#C80600] transition-colors cursor-pointer"
                >
                  Contact Us
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-zinc-500">
          <p>© {new Date().getFullYear()} {copyrightText}</p>
          <p>GST invoices issued on all completed bookings.</p>
        </div>
      </div>
    </footer>
  );
}
