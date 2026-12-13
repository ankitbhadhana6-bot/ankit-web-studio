import { ArrowUpRight, ChevronDown, MessageSquareQuote } from 'lucide-react';
import { useState } from 'react';
import type { FAQItem, TestimonialItem } from '../config/agencyConfig';

interface TestimonialsAndFAQProps {
  testimonials: TestimonialItem[];
  faqs: FAQItem[];
  onStartProject: () => void;
}

export function TestimonialsAndFAQ({
  testimonials,
  faqs,
  onStartProject,
}: TestimonialsAndFAQProps) {
  const [openFaqId, setOpenFaqId] = useState<string>(faqs[0]?.id || '');

  return (
    <>
      {/* 8. Client Testimonials */}
      <section
        id="testimonials"
        className="py-20 sm:py-24 border-b border-white/10 bg-[#05070C]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-mono tracking-[0.16em] text-[#60A5FA] mb-3">
              CLIENT TESTIMONIALS
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F8FAFC]">
              Verified Client Perspectives
            </h2>
            <p className="text-base text-[#94A3B8] mt-3 leading-relaxed">
              We publish only genuine feedback shared directly by clients after
              project delivery.
            </p>
          </div>

          {testimonials.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {testimonials.map((item) => (
                <article
                  key={item.id}
                  className="bg-[#0C111D] border border-white/10 rounded-2xl p-7 flex flex-col justify-between gap-6"
                >
                  <div>
                    <MessageSquareQuote className="w-6 h-6 text-[#60A5FA] mb-4" />
                    <p className="text-sm sm:text-base text-[#F8FAFC]/90 leading-relaxed">
                      &ldquo;{item.quote}&rdquo;
                    </p>
                  </div>
                  <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-display text-sm font-semibold text-[#F8FAFC]">
                        {item.clientName}
                      </p>
                      <p className="text-xs text-[#94A3B8] mt-0.5">
                        {item.businessRole}
                      </p>
                    </div>
                    {item.projectUrl && (
                      <a
                        href={item.projectUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#60A5FA] hover:underline"
                      >
                        <span>Project</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="bg-[#0C111D] border border-white/10 rounded-2xl p-8 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="max-w-2xl space-y-2">
                <p className="font-display text-xl font-semibold text-[#F8FAFC]">
                  Verified Reviews Are Published Only From Completed Engagements
                </p>
                <p className="text-sm text-[#94A3B8] leading-relaxed">
                  In keeping with our transparent agency policy, we never display
                  fabricated testimonials or stock star ratings. Explore our live
                  work for{' '}
                  <a
                    href="https://khasiyat-restaurant-1.ai.studio/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#60A5FA] hover:underline"
                  >
                    Khasiyat Restaurant
                  </a>{' '}
                  or request direct references during your discovery call.
                </p>
              </div>
              <button
                type="button"
                onClick={onStartProject}
                className="px-5 py-3 text-sm font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Book a Discovery Call
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 9. Frequently Asked Questions */}
      <section
        id="faq"
        className="py-20 sm:py-24 border-b border-white/10 bg-[#05070C]"
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-12">
            <p className="text-xs font-mono tracking-[0.16em] text-[#60A5FA] mb-3">
              FREQUENTLY ASKED QUESTIONS
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F8FAFC]">
              Answers Before We Begin
            </h2>
          </div>

          <div className="space-y-3">
            {faqs.map((faq) => {
              const isOpen = openFaqId === faq.id;
              return (
                <div
                  key={faq.id}
                  className="bg-[#0C111D] border border-white/10 rounded-2xl overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqId(isOpen ? '' : faq.id)}
                    className="w-full px-6 py-5 text-left flex items-center justify-between gap-4 cursor-pointer hover:bg-white/[0.02] transition-colors"
                  >
                    <span className="font-display text-base sm:text-lg font-semibold text-[#F8FAFC]">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-[#60A5FA] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 pt-1 text-sm sm:text-base text-[#94A3B8] leading-relaxed border-t border-white/10">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
