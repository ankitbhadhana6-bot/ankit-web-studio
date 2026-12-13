import {
  Compass,
  Cpu,
  Gauge,
  MessageSquare,
  Palette,
  Receipt,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { AGENCY_CONFIG } from '../config/agencyConfig';

function getReasonIcon(iconKey: string): ReactNode {
  const cls = 'w-5 h-5 text-[#60A5FA]';
  switch (iconKey) {
    case 'palette':
      return <Palette className={cls} />;
    case 'smartphone':
      return <Smartphone className={cls} />;
    case 'cpu':
      return <Cpu className={cls} />;
    case 'compass':
      return <Compass className={cls} />;
    case 'gauge':
      return <Gauge className={cls} />;
    case 'receipt':
      return <Receipt className={cls} />;
    case 'message':
      return <MessageSquare className={cls} />;
    case 'shield':
      return <ShieldCheck className={cls} />;
    default:
      return <Cpu className={cls} />;
  }
}

export function WhyChooseAndProcess() {
  const [activeStepIdx, setActiveStepIdx] = useState(0);

  return (
    <>
      {/* Why Choose Us */}
      <section className="py-20 sm:py-24 border-b border-white/10 bg-[#05070C]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-mono tracking-[0.16em] text-[#60A5FA] mb-3">
              WHY CHOOSE ANKIT WEB STUDIO
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F8FAFC]">
              Built With Craft, Clarity &amp; Accountability
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {AGENCY_CONFIG.whyChooseUs.map((item) => (
              <div
                key={item.title}
                className="bg-[#0C111D] border border-white/10 rounded-2xl p-6 flex flex-col gap-3"
              >
                <div className="w-10 h-10 rounded-lg bg-[#05070C] border border-white/10 flex items-center justify-center">
                  {getReasonIcon(item.iconKey)}
                </div>
                <h3 className="font-display text-lg font-semibold text-[#F8FAFC]">
                  {item.title}
                </h3>
                <p className="text-sm text-[#94A3B8] leading-relaxed">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Our Work Process */}
      <section
        id="process"
        className="py-20 sm:py-24 border-b border-white/10 bg-[#05070C]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-mono tracking-[0.16em] text-[#60A5FA] mb-3">
              OUR WORK PROCESS
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F8FAFC]">
              Six Disciplined Phases From Idea to Live Launch
            </h2>
            <p className="text-base text-[#94A3B8] mt-3 leading-relaxed">
              Every project follows a clear sequence so you always know what is
              being designed, engineered, and tested next.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {AGENCY_CONFIG.processSteps.map((step, index) => {
              const isSelected = activeStepIdx === index;
              return (
                <button
                  key={step.number}
                  type="button"
                  onClick={() => setActiveStepIdx(index)}
                  className={`text-left rounded-2xl p-6 sm:p-7 border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA] ${
                    isSelected
                      ? 'bg-[#0C111D] border-[#2563EB]'
                      : 'bg-[#0C111D]/70 border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-4 mb-4">
                    <span className="font-mono text-sm font-semibold tabular-nums text-[#60A5FA]">
                      Step {step.number}
                    </span>
                    <span className="text-xs text-[#94A3B8]">
                      {step.deliverable}
                    </span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#F8FAFC] mb-2">
                    {step.title}
                  </h3>
                  <p className="text-sm text-[#94A3B8] leading-relaxed">
                    {step.summary}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
