import { ArrowUpRight, Instagram, Mail, MapPin, User } from 'lucide-react';
import { useState } from 'react';
import { AGENCY_CONFIG, type WebsiteContentState } from '../config/agencyConfig';

interface AboutSectionProps {
  websiteContent: WebsiteContentState;
}

export function AboutSection({ websiteContent }: AboutSectionProps) {
  const [workspaceImgError, setWorkspaceImgError] = useState(false);

  return (
    <section
      id="about"
      className="py-20 sm:py-24 border-b border-white/10 bg-[#05070C]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-mono tracking-[0.16em] text-[#60A5FA] mb-3">
            ABOUT ME
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
            {websiteContent.aboutHeading}
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:items-stretch">
          {/* Left: Studio Visual + Founder Profile */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            <div className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-white/10 bg-[#0C111D]">
              {!workspaceImgError ? (
                <img
                  src={AGENCY_CONFIG.aboutWorkspaceImage}
                  alt="ANKIT WEB STUDIO minimalist engineering and interface design workspace"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() => setWorkspaceImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#0C111D] to-[#05070C] flex items-center justify-center p-6">
                  <span className="text-sm font-medium text-[#94A3B8]">
                    {websiteContent.brandName} Studio
                  </span>
                </div>
              )}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#05070C]/80 via-transparent to-transparent"
              />
              <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-xs text-white">
                <span>{AGENCY_CONFIG.shortLocation}</span>
                <span className="font-mono text-[#60A5FA]">
                  {websiteContent.tagline}
                </span>
              </div>
            </div>

            {/* Founder Profile Card */}
            <div className="bg-[#0C111D] border border-white/10 rounded-2xl p-6 flex items-start gap-5">
              {AGENCY_CONFIG.founderPhotoUrl ? (
                <div className="w-16 h-16 rounded-xl bg-[#05070C] border border-white/15 overflow-hidden shrink-0 flex items-end justify-center">
                  <img
                    src={AGENCY_CONFIG.founderPhotoUrl}
                    alt={AGENCY_CONFIG.founder}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain object-bottom"
                  />
                </div>
              ) : (
                <div
                  aria-label="Founder portrait slot"
                  className="w-16 h-16 rounded-xl border border-dashed border-white/25 bg-[#05070C] flex flex-col items-center justify-center shrink-0 text-[#94A3B8]"
                >
                  <User className="w-5 h-5 text-[#60A5FA]" />
                  <span className="text-[10px] font-mono mt-1">AB</span>
                </div>
              )}

              <div className="min-w-0 flex-1">
                <h3 className="font-display text-lg font-semibold text-white">
                  {AGENCY_CONFIG.founder}
                </h3>
                <p className="text-sm text-[#94A3B8] mt-0.5">
                  Founder &amp; Professional Web Developer
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
                  <a
                    href={`mailto:${websiteContent.contactEmail}`}
                    className="inline-flex items-center gap-1.5 text-[#60A5FA] hover:text-white transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>{websiteContent.contactEmail}</span>
                  </a>
                  <a
                    href={websiteContent.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#94A3B8] hover:text-white transition-colors"
                  >
                    <Instagram className="w-3.5 h-3.5" />
                    <span>{AGENCY_CONFIG.instagramHandle}</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Agency Story, Key Facts & Target Industries */}
          <div className="lg:col-span-7 bg-[#0C111D] border border-white/10 rounded-2xl p-8 sm:p-10 flex flex-col justify-between gap-8">
            <div className="space-y-4">
              <p className="text-base sm:text-lg text-white leading-relaxed">
                {websiteContent.aboutParagraph1}
              </p>
              <p className="text-base text-[#94A3B8] leading-relaxed">
                {websiteContent.aboutParagraph2}
              </p>
            </div>

            {/* Structured Fact Grid */}
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-6 border-y border-white/10">
              <div>
                <dt className="text-xs font-mono text-[#94A3B8] mb-1">
                  FOUNDER
                </dt>
                <dd className="text-base font-semibold text-white">
                  {AGENCY_CONFIG.founder}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-mono text-[#94A3B8] mb-1">
                  BASED IN
                </dt>
                <dd className="text-base font-semibold text-white inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#60A5FA] shrink-0" />
                  <span>{websiteContent.contactAddress}</span>
                </dd>
              </div>
              <div>
                <dt className="text-xs font-mono text-[#94A3B8] mb-1">FOCUS</dt>
                <dd className="text-base font-semibold text-white">
                  Website Design &amp; Development
                </dd>
              </div>
              <div>
                <dt className="text-xs font-mono text-[#94A3B8] mb-1">
                  TAGLINE
                </dt>
                <dd className="text-base font-semibold text-[#60A5FA]">
                  {websiteContent.tagline}
                </dd>
              </div>
            </dl>

            {/* Target Industries */}
            <div>
              <h3 className="text-xs font-mono tracking-wider text-[#94A3B8] mb-3">
                INDUSTRIES WE SERVE ACROSS INDIA &amp; GLOBALLY
              </h3>
              <p className="text-sm text-[#CBD5E1] leading-relaxed">
                {AGENCY_CONFIG.targetCustomers.join(' · ')}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
