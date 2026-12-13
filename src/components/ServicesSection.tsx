import {
  ArrowRight,
  Briefcase,
  Building2,
  Check,
  Cpu,
  Globe,
  GraduationCap,
  Hotel,
  LayoutDashboard,
  MessageCircle,
  Plus,
  RefreshCw,
  Rocket,
  ShoppingBag,
  Utensils,
  Wrench,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import {
  buildWhatsAppUrl,
  type ServiceDefinition,
} from '../config/agencyConfig';

interface ServicesSectionProps {
  services: ServiceDefinition[];
  whatsappNumber: string;
  onRequestQuote: (serviceTitle: string) => void;
}

type FilterKey = 'all' | 'business' | 'hospitality' | 'growth';

const FILTER_TABS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'All Services' },
  { key: 'business', label: 'Business & Commerce' },
  { key: 'hospitality', label: 'Hospitality & Custom' },
  { key: 'growth', label: 'Growth & Care' },
];

function getServiceIcon(iconKey: string): ReactNode {
  const iconClass = 'w-5 h-5 text-[#60A5FA]';
  switch (iconKey) {
    case 'building':
      return <Building2 className={iconClass} />;
    case 'utensils':
      return <Utensils className={iconClass} />;
    case 'hotel':
      return <Hotel className={iconClass} />;
    case 'shoppingBag':
      return <ShoppingBag className={iconClass} />;
    case 'briefcase':
      return <Briefcase className={iconClass} />;
    case 'graduationCap':
      return <GraduationCap className={iconClass} />;
    case 'rocket':
      return <Rocket className={iconClass} />;
    case 'refresh':
      return <RefreshCw className={iconClass} />;
    case 'layoutDashboard':
      return <LayoutDashboard className={iconClass} />;
    case 'wrench':
      return <Wrench className={iconClass} />;
    case 'globe':
      return <Globe className={iconClass} />;
    default:
      return <Cpu className={iconClass} />;
  }
}

export function ServicesSection({
  services,
  whatsappNumber,
  onRequestQuote,
}: ServicesSectionProps) {
  const [activeFilter, setActiveFilter] = useState<FilterKey>('all');

  const filteredServices =
    activeFilter === 'all'
      ? services
      : services.filter((item) => item.category === activeFilter);

  return (
    <section
      id="services"
      className="py-20 sm:py-24 border-b border-white/10 bg-[#05070C]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
          <div className="max-w-2xl">
            <p className="text-xs font-mono tracking-[0.16em] text-[#60A5FA] mb-3">
              MY SERVICES
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F8FAFC]">
              Full-Spectrum Web Solutions Built for Real Growth
            </h2>
            <p className="text-base text-[#94A3B8] mt-3 leading-relaxed">
              Every service includes clean responsive engineering. Optional
              third-party integrations, domains, and paid APIs are quoted
              transparently upfront.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter services by category"
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#0C111D] border border-white/10 rounded-lg self-start lg:self-auto"
          >
            {FILTER_TABS.map((tab) => {
              const active = activeFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveFilter(tab.key)}
                  className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#2563EB] text-[#F8FAFC]'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredServices.map((service, index) => {
            const indexLabel = String(index + 1).padStart(2, '0');
            return (
              <article
                key={service.id}
                className="group bg-[#0C111D] border border-white/10 hover:border-[#2563EB]/50 rounded-2xl p-6 sm:p-7 flex flex-col justify-between transition-colors duration-150"
              >
                <div>
                  <div className="flex items-center justify-between gap-4 mb-5">
                    <div className="w-11 h-11 rounded-xl bg-[#05070C] border border-white/10 flex items-center justify-center">
                      {getServiceIcon(service.iconKey)}
                    </div>
                    <span className="text-xs font-mono tabular-nums text-[#94A3B8]">
                      {indexLabel}
                    </span>
                  </div>

                  <h3 className="font-display text-xl font-semibold text-[#F8FAFC] mb-2.5">
                    {service.title}
                  </h3>
                  <p className="text-sm text-[#94A3B8] leading-relaxed mb-6">
                    {service.description}
                  </p>

                  <div className="mb-5">
                    <p className="text-xs font-mono text-[#60A5FA] mb-2.5">
                      INCLUDED DELIVERABLES
                    </p>
                    <ul className="space-y-2">
                      {service.includedFeatures.map((feat) => (
                        <li
                          key={feat}
                          className="flex items-start gap-2.5 text-sm text-[#F8FAFC]/90"
                        >
                          <Check className="w-4 h-4 text-[#60A5FA] shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {service.optionalAddons.length > 0 && (
                    <div className="pt-4 border-t border-white/10 mb-6">
                      <p className="text-xs font-mono text-[#94A3B8] mb-2">
                        OPTIONAL PAID ADD-ONS
                      </p>
                      <ul className="space-y-1.5">
                        {service.optionalAddons.map((addon) => (
                          <li
                            key={addon}
                            className="flex items-start gap-2 text-xs text-[#94A3B8]"
                          >
                            <Plus className="w-3.5 h-3.5 text-[#2563EB] shrink-0 mt-0.5" />
                            <span>{addon}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onRequestQuote(service.title)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
                  >
                    <span>Get a Quote</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <a
                    href={buildWhatsAppUrl(
                      `Hello ANKIT WEB STUDIO, I want a quote for ${service.title}.`,
                      whatsappNumber
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Discuss ${service.title} on WhatsApp`}
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium text-[#94A3B8] hover:text-[#60A5FA] transition-colors whitespace-nowrap shrink-0"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>WhatsApp</span>
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
