import { Menu, Shield, X } from 'lucide-react';
import { useState } from 'react';
import { AGENCY_CONFIG } from '../config/agencyConfig';

interface NavbarProps {
  onNavigateSection: (sectionId: string) => void;
  onOpenAdmin: () => void;
}

const NAV_LINKS = [
  { id: 'home', label: 'Home' },
  { id: 'about', label: 'About' },
  { id: 'services', label: 'Services' },
  { id: 'portfolio', label: 'Portfolio' },
  { id: 'pricing', label: 'Pricing' },
  { id: 'contact', label: 'Contact' },
];

export function Navbar({ onNavigateSection, onOpenAdmin }: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLinkClick = (sectionId: string) => {
    setMobileMenuOpen(false);
    onNavigateSection(sectionId);
  };

  const handleAdminClick = () => {
    setMobileMenuOpen(false);
    onOpenAdmin();
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-[#05070C]/90 backdrop-blur-md border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#home"
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('home');
          }}
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA] rounded"
        >
          {AGENCY_CONFIG.brandName}
        </a>

        {/* Zone 2: Concise Single-Line Navigation Links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden lg:flex items-center gap-6"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.id}
              href={`#${link.id}`}
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick(link.id);
              }}
              className="text-sm font-medium text-[#94A3B8] hover:text-white transition-colors duration-150 whitespace-nowrap shrink-0 relative py-1 after:content-[''] after:absolute after:left-0 after:bottom-0 after:w-0 after:h-[1.5px] after:bg-[#3B82F6] hover:after:w-full after:transition-all after:duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA] rounded"
            >
              {link.label}
            </a>
          ))}
          <a
            href="/admin"
            onClick={(e) => {
              e.preventDefault();
              handleAdminClick();
            }}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#94A3B8] hover:text-[#60A5FA] transition-colors duration-150 whitespace-nowrap shrink-0 relative py-1 after:content-[''] after:absolute after:left-0 after:bottom-0 after:w-0 after:h-[1.5px] after:bg-[#3B82F6] hover:after:w-full after:transition-all after:duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA] rounded"
          >
            <Shield className="w-3.5 h-3.5 text-[#60A5FA]" />
            <span>Admin</span>
          </a>
        </nav>

        {/* Zone 3: Single Primary Action + Mobile Menu Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleLinkClick('contact')}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
          >
            Let&apos;s Build Your Website
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-white/10 bg-[#0C111D] text-white hover:border-white/25 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-white/10 bg-[#05070C] px-4 py-5">
          <nav aria-label="Mobile Navigation" className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.id}
                href={`#${link.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick(link.id);
                }}
                className="px-3 py-2.5 text-base font-medium text-[#94A3B8] hover:text-white hover:bg-[#0C111D] rounded-lg transition-colors"
              >
                {link.label}
              </a>
            ))}
            <a
              href="/admin"
              onClick={(e) => {
                e.preventDefault();
                handleAdminClick();
              }}
              className="px-3 py-2.5 text-base font-medium text-[#94A3B8] hover:text-[#60A5FA] hover:bg-[#0C111D] rounded-lg transition-colors inline-flex items-center gap-2"
            >
              <Shield className="w-4 h-4 text-[#60A5FA]" />
              <span>Admin</span>
            </a>
          </nav>
          <div className="mt-4 pt-4 border-t border-white/10">
            <button
              type="button"
              onClick={() => handleLinkClick('contact')}
              className="w-full py-3 px-4 text-sm font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white transition-colors cursor-pointer"
            >
              Let&apos;s Build Your Website
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
