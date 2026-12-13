import { ArrowRight, ArrowUpRight, ExternalLink, Layers, X } from 'lucide-react';
import { useState } from 'react';
import type { PortfolioDefinition } from '../config/agencyConfig';

interface PortfolioSectionProps {
  projects: PortfolioDefinition[];
  onStartSimilar: (websiteType: string) => void;
}

export function PortfolioSection({
  projects,
  onStartSimilar,
}: PortfolioSectionProps) {
  const [selectedConcept, setSelectedConcept] =
    useState<PortfolioDefinition | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const featuredProject =
    projects.find((p) => p.featured) || projects[0] || null;
  const secondaryProjects = projects.filter(
    (p) => !featuredProject || p.id !== featuredProject.id
  );

  const handleImageError = (id: string) => {
    setFailedImages((prev) => ({ ...prev, [id]: true }));
  };

  return (
    <section
      id="portfolio"
      className="py-20 sm:py-24 border-b border-white/10 bg-[#05070C]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-mono tracking-[0.16em] text-[#60A5FA] mb-3">
            PORTFOLIO &amp; CONCEPT ARCHITECTURE
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F8FAFC]">
            Selected Work &amp; Industry Concepts
          </h2>
          <p className="text-base text-[#94A3B8] mt-3 leading-relaxed">
            Explore our live client deployment alongside clearly labeled studio
            concept designs built to demonstrate industry-specific architecture.
          </p>
        </div>

        {/* Featured Live Project */}
        {featuredProject && (
          <article className="mb-10 bg-[#0C111D] border border-white/10 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 lg:items-stretch">
            <div className="lg:col-span-7 relative min-h-[260px] sm:min-h-[340px] bg-[#05070C]">
              {!failedImages[featuredProject.id] ? (
                <img
                  src={featuredProject.imageUrl}
                  alt={`${featuredProject.name} - ${featuredProject.category}`}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() => handleImageError(featuredProject.id)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-8 bg-gradient-to-br from-[#0C111D] to-[#05070C]">
                  <span className="font-display text-xl text-[#F8FAFC]">
                    {featuredProject.name}
                  </span>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 p-8 sm:p-10 flex flex-col justify-between gap-6">
              <div>
                <div className="flex items-center gap-2.5 text-xs font-mono text-[#60A5FA] mb-3">
                  <span>
                    {featuredProject.isConcept
                      ? 'CONCEPT DESIGN'
                      : 'FEATURED LIVE PROJECT'}
                  </span>
                  <span aria-hidden="true" className="text-white/25">
                    ·
                  </span>
                  <span className="text-[#94A3B8]">
                    {featuredProject.category}
                  </span>
                </div>

                <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#F8FAFC] mb-4">
                  {featuredProject.name}
                </h3>

                <p className="text-sm sm:text-base text-[#94A3B8] leading-relaxed mb-6">
                  {featuredProject.description}
                </p>

                {featuredProject.deliverables &&
                  featuredProject.deliverables.length > 0 && (
                    <div className="pt-4 border-t border-white/10">
                      <p className="text-xs font-mono text-[#94A3B8] mb-2">
                        KEY DELIVERABLES
                      </p>
                      <p className="text-sm text-[#F8FAFC]/90">
                        {featuredProject.deliverables.join(' · ')}
                      </p>
                    </div>
                  )}
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                {featuredProject.liveUrl ? (
                  <a
                    href={featuredProject.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
                  >
                    <span>View Live Project</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => setSelectedConcept(featuredProject)}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>View Project</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    onStartSimilar(
                      featuredProject.category.includes('Restaurant')
                        ? 'Restaurant Website Development'
                        : 'Business Website Development'
                    )
                  }
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#94A3B8] hover:text-[#F8FAFC] transition-colors cursor-pointer"
                >
                  <span>Request Similar Build</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </article>
        )}

        {/* Secondary Concepts & Open Client Slot */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {secondaryProjects.map((project) => (
            <article
              key={project.id}
              className="bg-[#0C111D] border border-white/10 rounded-2xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="relative aspect-[4/3] bg-[#05070C] overflow-hidden border-b border-white/10">
                  {!failedImages[project.id] ? (
                    <img
                      src={project.imageUrl}
                      alt={`${project.name} - ${project.category}`}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={() => handleImageError(project.id)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center p-6">
                      <Layers className="w-8 h-8 text-[#60A5FA]" />
                    </div>
                  )}
                </div>

                <div className="p-6">
                  <div className="flex items-center gap-2 text-xs font-mono text-[#94A3B8] mb-2">
                    <span className="text-[#60A5FA]">
                      {project.isConcept ? 'Concept Design' : 'Live Project'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{project.category}</span>
                  </div>

                  <h3 className="font-display text-xl font-semibold text-[#F8FAFC] mb-2.5">
                    {project.name}
                  </h3>
                  <p className="text-sm text-[#94A3B8] leading-relaxed">
                    {project.description}
                  </p>
                </div>
              </div>

              <div className="px-6 pb-6 pt-3 border-t border-white/10 flex items-center justify-between gap-3">
                {project.liveUrl ? (
                  <a
                    href={project.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#60A5FA] hover:text-[#F8FAFC] transition-colors"
                  >
                    <span>View Live Project</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => setSelectedConcept(project)}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#60A5FA] hover:text-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    <span>View Project</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </article>
          ))}

          {/* Honest Future Project Slot */}
          <article className="bg-[#0C111D]/50 border border-dashed border-white/20 rounded-2xl p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs font-mono text-[#60A5FA] mb-3">
                RESERVED PORTFOLIO SLOT
              </p>
              <h3 className="font-display text-2xl font-semibold text-[#F8FAFC] mb-3">
                Your Brand Website Next
              </h3>
              <p className="text-sm text-[#94A3B8] leading-relaxed">
                We partner with businesses across India and internationally to
                launch custom websites, storefronts, and hospitality experiences
                built from the ground up.
              </p>
            </div>

            <div className="pt-6 mt-6 border-t border-white/10">
              <button
                type="button"
                onClick={() => onStartSimilar('Business Website Development')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-[#F8FAFC] transition-colors cursor-pointer"
              >
                <span>Start Your Project</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </article>
        </div>
      </div>

      {/* Concept Brief Modal */}
      {selectedConcept && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="concept-modal-title"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="max-w-lg w-full bg-[#0C111D] border border-white/15 rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
              <div className="text-xs font-mono text-[#60A5FA]">
                {selectedConcept.isConcept
                  ? 'STUDIO CONCEPT DESIGN'
                  : 'PROJECT BRIEF'}
              </div>
              <button
                type="button"
                onClick={() => setSelectedConcept(null)}
                aria-label="Close project preview"
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/5 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <h3
                id="concept-modal-title"
                className="font-display text-2xl font-bold text-[#F8FAFC]"
              >
                {selectedConcept.name}
              </h3>
              <p className="text-xs font-mono text-[#94A3B8]">
                {selectedConcept.category}
              </p>
              <p className="text-sm text-[#94A3B8] leading-relaxed">
                {selectedConcept.description}
              </p>

              {selectedConcept.deliverables && (
                <div className="pt-3 border-t border-white/10">
                  <p className="text-xs font-mono text-[#F8FAFC] mb-2">
                    INCLUDED ARCHITECTURE
                  </p>
                  <ul className="space-y-1.5 text-sm text-[#94A3B8]">
                    {selectedConcept.deliverables.map((item) => (
                      <li key={item}>· {item}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="pt-4 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedConcept(null)}
                  className="px-4 py-2 text-sm font-medium text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const cat = selectedConcept.category;
                    setSelectedConcept(null);
                    onStartSimilar(
                      cat.includes('E-Commerce')
                        ? 'E-commerce Website Development'
                        : cat.includes('Hotel')
                          ? 'Custom Website Development'
                          : 'Business Website Development'
                    );
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-[#F8FAFC] cursor-pointer"
                >
                  <span>Request This Architecture</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
