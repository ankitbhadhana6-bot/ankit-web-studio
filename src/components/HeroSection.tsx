import { ArrowRight, Mail, MessageCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import {
  AGENCY_CONFIG,
  buildWhatsAppUrl,
  type WebsiteContentState,
} from '../config/agencyConfig';

interface HeroSectionProps {
  websiteContent: WebsiteContentState;
  onStartProject: () => void;
  onExploreWork: () => void;
}

export function HeroSection({
  websiteContent,
  onStartProject,
  onExploreWork,
}: HeroSectionProps) {
  const [portraitError, setPortraitError] = useState(false);

  return (
    <section
      id="home"
      className="relative overflow-hidden bg-gradient-to-b from-[#05070C] via-[#090E1A] to-[#05070C] pt-12 sm:pt-16 lg:pt-20 border-b border-white/10"
    >
      {/* Subtle dark gradient & ambient blue glow separate from the foreground portrait */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_55%_60%_at_78%_55%,rgba(59,130,246,0.14),transparent_70%),radial-gradient(ellipse_45%_45%_at_18%_25%,rgba(37,99,235,0.08),transparent_65%)]"
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-10 lg:gap-12">
          {/* Left Content Column */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex flex-col justify-center pb-4 lg:pb-16"
          >
            <p className="text-base sm:text-lg font-medium text-[#94A3B8] mb-2">
              {websiteContent.heroGreeting}
            </p>

            <h1 className="font-display font-bold tracking-tight text-white leading-[1.04] text-[clamp(2.4rem,4.5vw,4.15rem)] mb-3">
              {websiteContent.heroTitle}
            </h1>

            <p className="font-display text-xl sm:text-2xl font-semibold text-[#60A5FA] mb-6">
              {websiteContent.heroRole}
            </p>

            <p className="text-base sm:text-lg text-[#CBD5E1] leading-relaxed max-w-xl mb-8">
              {websiteContent.heroSubtitle}
            </p>

            {/* Primary Two CTA Buttons */}
            <div className="flex flex-wrap items-center gap-4 mb-10">
              <button
                type="button"
                onClick={onExploreWork}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-sm sm:text-base font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
              >
                <span>View My Work</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onStartProject}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-sm sm:text-base font-semibold rounded-lg border border-white/20 bg-white/5 hover:bg-white/10 hover:border-[#60A5FA]/70 text-white transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
              >
                <Mail className="w-4 h-4 text-[#60A5FA]" />
                <span>Get a Free Quote</span>
              </button>
            </div>

            {/* Quiet Brand & Direct WhatsApp Row */}
            <div className="pt-6 border-t border-white/10 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-[#94A3B8]">
              <span className="font-semibold text-white">
                {websiteContent.brandName}
              </span>
              <span aria-hidden="true" className="text-white/25">
                ·
              </span>
              <span className="font-mono text-[#60A5FA]">
                {websiteContent.tagline}
              </span>
              <span aria-hidden="true" className="text-white/25">
                ·
              </span>
              <a
                href={buildWhatsAppUrl(undefined, websiteContent.whatsappNumber)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[#CBD5E1] hover:text-[#60A5FA] transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#60A5FA]" />
                <span>WhatsApp {websiteContent.contactPhone}</span>
              </a>
            </div>
          </motion.div>

          {/* Right Foreground Portrait Column — never background, never stretched, zero overlap */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.5,
              delay: 0.08,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="lg:col-span-6 flex items-end justify-center self-end"
          >
            <div className="relative w-full px-4 sm:px-6 flex items-end justify-center">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-6 w-[72%] h-[72%] rounded-full bg-[#3B82F6]/15 blur-3xl"
              />

              {!portraitError ? (
                <img
                  src="/assets/aistudio/ankit_portrait_cutout.png"
                  alt="Ankit Bhadana, Professional Web Developer and Founder of ANKIT WEB STUDIO"
                  referrerPolicy="no-referrer"
                  onError={() => setPortraitError(true)}
                  className="relative z-10 w-auto max-w-full max-h-[380px] sm:max-h-[450px] lg:max-h-[540px] object-contain object-bottom select-none drop-shadow-[0_24px_38px_rgba(0,0,0,0.85)]"
                />
              ) : (
                <div className="relative z-10 w-72 h-96 rounded-2xl border border-white/10 bg-[#0C111D] flex flex-col items-center justify-center p-6 text-center mb-8">
                  <span className="font-display text-2xl font-bold text-white">
                    {AGENCY_CONFIG.founder}
                  </span>
                  <span className="text-sm text-[#60A5FA] mt-2">
                    Professional Web Developer
                  </span>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
