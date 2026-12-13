import { ArrowRight, Check, Info, MessageCircle } from 'lucide-react';
import {
  buildWhatsAppUrl,
  formatInr,
  type BudgetBracket,
  type PricingPackageDefinition,
} from '../config/agencyConfig';

interface PricingSectionProps {
  packages: PricingPackageDefinition[];
  whatsappNumber: string;
  onSelectPackage: (pkgName: string, budget: BudgetBracket) => void;
}

export function PricingSection({
  packages,
  whatsappNumber,
  onSelectPackage,
}: PricingSectionProps) {
  return (
    <section
      id="pricing"
      className="py-20 sm:py-24 border-b border-white/10 bg-[#05070C]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-mono tracking-[0.16em] text-[#60A5FA] mb-3">
            WEBSITE PRICING (INR)
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F8FAFC]">
            Structured Packages Built for Business ROI
          </h2>
          <p className="text-base text-[#94A3B8] mt-3 leading-relaxed">
            Clear investment tiers starting at ₹10,000. Final pricing depends on
            project requirements, page count, and integrations.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {packages.map((pkg) => {
            const formattedPrice = formatInr(pkg.priceInr);
            return (
              <article
                key={pkg.id}
                className={`rounded-2xl p-7 sm:p-8 flex flex-col justify-between transition-colors ${
                  pkg.highlighted
                    ? 'bg-[#0C111D] border-2 border-[#2563EB]'
                    : 'bg-[#0C111D] border border-white/10 hover:border-white/25'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-3 mb-4">
                    <span className="text-xs font-mono text-[#60A5FA]">
                      {pkg.highlighted ? 'MOST POPULAR TIER' : 'PACKAGE'}
                    </span>
                    {pkg.startingAt && (
                      <span className="text-xs font-mono text-[#94A3B8]">
                        Starting Tier
                      </span>
                    )}
                  </div>

                  <h3 className="font-display text-xl font-bold text-[#F8FAFC]">
                    {pkg.name}
                  </h3>
                  <p className="text-xs text-[#94A3B8] mt-1 mb-6">
                    {pkg.audience}
                  </p>

                  <div className="pb-6 mb-6 border-b border-white/10">
                    {pkg.isCustomPrice ? (
                      <>
                        <p className="text-xs font-mono text-[#94A3B8] mb-1">
                          Price based on requirements
                        </p>
                        <p className="font-display text-2xl sm:text-3xl font-bold tabular-nums text-[#F8FAFC]">
                          Starting {formattedPrice}
                        </p>
                      </>
                    ) : (
                      <>
                        {pkg.startingAt && (
                          <p className="text-xs font-mono text-[#94A3B8] mb-1">
                            Starting
                          </p>
                        )}
                        <p className="font-display text-3xl sm:text-4xl font-bold tabular-nums text-[#F8FAFC]">
                          {formattedPrice}
                        </p>
                      </>
                    )}
                  </div>

                  <ul className="space-y-3 mb-8">
                    {pkg.features.map((feature) => (
                      <li
                        key={feature}
                        className="flex items-start gap-2.5 text-sm text-[#F8FAFC]/90"
                      >
                        <Check className="w-4 h-4 text-[#60A5FA] shrink-0 mt-0.5" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-3 pt-4 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() =>
                      onSelectPackage(pkg.name, pkg.recommendedBudget)
                    }
                    className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA] ${
                      pkg.highlighted
                        ? 'bg-[#2563EB] hover:bg-[#1D4ED8] text-[#F8FAFC]'
                        : 'bg-[#05070C] hover:bg-[#2563EB] border border-white/15 hover:border-[#2563EB] text-[#F8FAFC]'
                    }`}
                  >
                    <span>Get Custom Quote</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <a
                    href={buildWhatsAppUrl(
                      `Hello ANKIT WEB STUDIO, I am interested in the ${pkg.name} (${pkg.isCustomPrice ? 'Custom Quote starting ' : 'Starting '}${formattedPrice}) package.`,
                      whatsappNumber
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-[#94A3B8] hover:text-[#60A5FA] transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Discuss on WhatsApp</span>
                  </a>
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-10 bg-[#0C111D] border border-white/10 rounded-2xl p-6 sm:p-8 flex items-start gap-4">
          <Info className="w-5 h-5 text-[#60A5FA] shrink-0 mt-0.5" />
          <div className="space-y-2 text-sm text-[#94A3B8] leading-relaxed">
            <p className="font-semibold text-[#F8FAFC]">
              Pricing &amp; Scope Terms
            </p>
            <p>
              All website packages begin at a minimum of ₹10,000. Final pricing
              depends on your exact project requirements, total pages, custom
              integrations, and complexity.
            </p>
            <p>
              Domain registration, web hosting, premium APIs, paid third-party
              plugins, payment gateway charges, and external SaaS services are
              extra unless explicitly included in a written quotation.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
