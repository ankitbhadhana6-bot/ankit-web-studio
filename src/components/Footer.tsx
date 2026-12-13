import {
  ArrowUpRight,
  Instagram,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
} from 'lucide-react';
import {
  AGENCY_CONFIG,
  buildWhatsAppUrl,
  type ServiceDefinition,
  type WebsiteContentState,
} from '../config/agencyConfig';

interface FooterProps {
  services: ServiceDefinition[];
  websiteContent: WebsiteContentState;
  onNavigateSection: (sectionId: string) => void;
  onOpenAdmin: () => void;
}

export function Footer({
  services,
  websiteContent,
  onNavigateSection,
  onOpenAdmin,
}: FooterProps) {
  const currentYear = new Date().getFullYear();

  const quickLinks = [
    { id: 'home', label: 'Home' },
    { id: 'about', label: 'About Me' },
    { id: 'services', label: 'My Services' },
    { id: 'portfolio', label: 'Portfolio' },
    { id: 'pricing', label: 'Pricing' },
    { id: 'process', label: 'Working Process' },
    { id: 'testimonials', label: 'Testimonials' },
    { id: 'faq', label: 'FAQ' },
    { id: 'contact', label: 'Contact Us' },
  ];

  return (
    <footer className="bg-[#05070C] text-[#94A3B8]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Column 1: Brand */}
          <div className="space-y-4">
            <p className="font-display text-xl font-bold tracking-tight text-[#F8FAFC]">
              {websiteContent.brandName}
            </p>
            <p className="text-xs font-mono tracking-[0.16em] text-[#60A5FA]">
              {websiteContent.tagline}
            </p>
            <p className="text-sm leading-relaxed">
              Modern, responsive, and performance-focused websites crafted for
              businesses across India and globally.
            </p>
            <a
              href={buildWhatsAppUrl(undefined, websiteContent.whatsappNumber)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#0C111D] border border-white/15 hover:border-[#60A5FA] text-[#F8FAFC] transition-colors"
            >
              <MessageCircle className="w-4 h-4 text-[#60A5FA]" />
              <span>WhatsApp Consultation</span>
            </a>
          </div>

          {/* Column 2: Quick Links */}
          <div>
            <h3 className="font-display text-sm font-semibold text-[#F8FAFC] mb-4">
              Quick Links
            </h3>
            <ul className="space-y-2 text-sm">
              {quickLinks.map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigateSection(item.id);
                    }}
                    className="hover:text-[#F8FAFC] transition-colors"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Our Services */}
          <div>
            <h3 className="font-display text-sm font-semibold text-[#F8FAFC] mb-4">
              Our Services
            </h3>
            <ul className="space-y-2 text-sm">
              {services.slice(0, 8).map((service) => (
                <li key={service.id}>
                  <a
                    href="#services"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigateSection('services');
                    }}
                    className="hover:text-[#F8FAFC] transition-colors"
                  >
                    {service.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Contact Information */}
          <div>
            <h3 className="font-display text-sm font-semibold text-[#F8FAFC] mb-4">
              Contact Information
            </h3>
            <ul className="space-y-3 text-sm">
              <li>
                <a
                  href={`tel:${websiteContent.contactPhone.replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-2.5 hover:text-[#F8FAFC] transition-colors"
                >
                  <Phone className="w-4 h-4 text-[#60A5FA] shrink-0" />
                  <span className="tabular-nums">
                    {websiteContent.contactPhone}
                  </span>
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${websiteContent.contactEmail}`}
                  className="inline-flex items-center gap-2.5 hover:text-[#F8FAFC] transition-colors break-all"
                >
                  <Mail className="w-4 h-4 text-[#60A5FA] shrink-0" />
                  <span>{websiteContent.contactEmail}</span>
                </a>
              </li>
              <li className="inline-flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#60A5FA] shrink-0 mt-0.5" />
                <span>{websiteContent.contactAddress}</span>
              </li>
              <li>
                <a
                  href={websiteContent.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-[#F8FAFC] hover:text-[#60A5FA] transition-colors"
                >
                  <Instagram className="w-4 h-4 text-[#60A5FA] shrink-0" />
                  <span>Instagram ({AGENCY_CONFIG.instagramHandle})</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Legal Bar */}
        <div className="mt-12 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <p>
            © {currentYear} {websiteContent.brandName}. All Rights Reserved.
          </p>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex items-center gap-1.5 text-[#94A3B8]/80 hover:text-[#F8FAFC] transition-colors cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Admin Login</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
