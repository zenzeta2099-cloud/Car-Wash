import { useState, type ReactNode } from 'react';
import { Menu, X } from 'lucide-react';
import { CITY_LIST } from '../lib/catalog';
import type { PublicPageId } from '../lib/types';

interface PublicSiteShellProps {
  activePage: PublicPageId;
  businessName: string;
  footerTagline: string;
  copyrightText: string;
  operatingHoursStart: string;
  operatingHoursEnd: string;
  onSelectPage: (page: PublicPageId) => void;
  onSignIn: () => void;
  children: ReactNode;
}

const PUBLIC_LINKS: { id: PublicPageId; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'about', label: 'About Us' },
  { id: 'services', label: 'Services' },
  { id: 'contact', label: 'Contact Us' },
];

export function PublicSiteShell({
  activePage,
  businessName,
  footerTagline,
  copyrightText,
  operatingHoursStart,
  operatingHoursEnd,
  onSelectPage,
  onSignIn,
  children,
}: PublicSiteShellProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const brand = businessName || 'Evolution';

  function handleNav(page: PublicPageId) {
    setMenuOpen(false);
    onSelectPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="min-h-dvh bg-[#F5F5F6] text-[#0A0A0C] flex flex-col">
      {/* Clean Public Website Header — No Internal Modules */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-zinc-200">
        <div className="max-w-[1200px] mx-auto h-16 px-4 sm:px-6 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="flex items-center cursor-pointer shrink-0"
            aria-label={brand}
          >
            <img
              src="/assets/aistudio/Evolution_Auto_Spa_Logo_ce2c629b.png"
              alt={brand}
              className="h-9 sm:h-10 w-auto object-contain"
            />
          </button>

          {/* Desktop Public Navigation */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
            {PUBLIC_LINKS.map((link) => {
              const active = activePage === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => handleNav(link.id)}
                  className={`relative px-3.5 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-[#0A0A0C] font-semibold bg-zinc-100/80'
                      : 'text-zinc-600 hover:bg-zinc-100 hover:text-[#0A0A0C]'
                  }`}
                >
                  {link.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="block absolute left-3.5 right-3.5 bottom-1 h-[2px] bg-[#DC0600] rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onSignIn}
              className="hidden md:inline-flex items-center min-h-[38px] px-4 text-sm font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>

            <button
              type="button"
              onClick={onSignIn}
              className="md:hidden inline-flex items-center min-h-[36px] px-3.5 text-xs font-semibold text-white bg-[#DC0600] hover:bg-[#B80500] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              className="md:hidden min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-zinc-700 hover:bg-zinc-100 cursor-pointer"
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
        <div aria-hidden="true" className="h-[2px] w-full bg-[#DC0600]" />

        {/* Mobile Public Menu */}
        {menuOpen && (
          <nav
            className="md:hidden bg-white border-t border-zinc-200 px-4 py-3 space-y-1"
            aria-label="Mobile navigation"
          >
            {PUBLIC_LINKS.map((link) => {
              const active = activePage === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => handleNav(link.id)}
                  className={`w-full text-left px-3 py-2.5 text-sm font-medium rounded-lg cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#DC0600]/8 text-[#C80600] font-semibold'
                      : 'text-zinc-700 hover:bg-zinc-100'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>
        )}
      </header>

      {/* Main Public Content */}
      <main className="flex-1">{children}</main>

      {/* Clean Public Footer */}
      <footer className="bg-white border-t border-zinc-200 mt-12">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-zinc-100">
            <div className="md:col-span-5">
              <img
                src="/assets/aistudio/Evolution_Auto_Spa_Logo_ce2c629b.png"
                alt={brand}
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
              <p className="text-xs font-semibold text-[#0A0A0C] mb-3">Pages</p>
              <div className="flex flex-col items-start gap-2 text-sm text-zinc-600">
                {PUBLIC_LINKS.map((link) => (
                  <button
                    key={link.id}
                    type="button"
                    onClick={() => handleNav(link.id)}
                    className="hover:text-[#0A0A0C] transition-colors cursor-pointer"
                  >
                    {link.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={onSignIn}
                  className="text-[#C80600] font-semibold hover:text-[#B80500] transition-colors cursor-pointer pt-1"
                >
                  Portal Sign In
                </button>
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-zinc-500">
            <p>© {new Date().getFullYear()} {copyrightText}</p>
            <p>GST invoices issued on all completed bookings.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
