import {
  AlertCircle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AGENCY_CONFIG,
  buildWhatsAppUrl,
  VALIDATION_LIMITS,
  type BudgetBracket,
  type ServiceDefinition,
  type WebsiteContentState,
} from '../config/agencyConfig';
import { db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreError';

interface ContactSectionProps {
  services: ServiceDefinition[];
  websiteContent: WebsiteContentState;
  preselectedWebsiteType?: string;
  preselectedBudget?: BudgetBracket;
}

function generateEnquiryId(): string {
  const randomPart = Math.random().toString(36).slice(2, 10);
  return `enq_${Date.now()}_${randomPart}`;
}

export function ContactSection({
  services,
  websiteContent,
  preselectedWebsiteType,
  preselectedBudget,
}: ContactSectionProps) {
  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [websiteType, setWebsiteType] = useState(
    preselectedWebsiteType || services[0]?.title || 'Business Website Development'
  );
  const [requiredServices, setRequiredServices] = useState<string[]>([
    preselectedWebsiteType || services[0]?.title || 'Business Website Development',
  ]);
  const [budget, setBudget] = useState<BudgetBracket>(
    preselectedBudget || AGENCY_CONFIG.budgetOptions[0]
  );
  const [projectDetails, setProjectDetails] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submissionResult, setSubmissionResult] = useState<{
    id: string;
    emailDelivered: boolean;
    whatsappMessage: string;
  } | null>(null);

  const lastSubmitFingerprintRef = useRef<{ hash: string; timestamp: number } | null>(
    null
  );

  useEffect(() => {
    if (preselectedWebsiteType) {
      setWebsiteType(preselectedWebsiteType);
      setRequiredServices((prev) =>
        prev.includes(preselectedWebsiteType)
          ? prev
          : [preselectedWebsiteType, ...prev].slice(0, 12)
      );
    }
  }, [preselectedWebsiteType]);

  useEffect(() => {
    if (preselectedBudget) {
      setBudget(preselectedBudget);
    }
  }, [preselectedBudget]);

  const toggleServiceSelection = (serviceTitle: string) => {
    setRequiredServices((prev) => {
      if (prev.includes(serviceTitle)) {
        return prev.length > 1 ? prev.filter((s) => s !== serviceTitle) : prev;
      }
      return [...prev, serviceTitle].slice(0, 12);
    });
  };

  const validateForm = (): string | null => {
    const cleanName = fullName.trim();
    const cleanBiz = businessName.trim();
    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();
    const cleanWebsiteType = websiteType.trim();
    const cleanDetails = projectDetails.trim();
    const cleanServices = requiredServices
      .map((s) => s.trim().slice(0, 100))
      .filter(Boolean);

    if (
      cleanName.length < VALIDATION_LIMITS.fullName.min ||
      cleanName.length > VALIDATION_LIMITS.fullName.max
    ) {
      return `Please enter your full name (${VALIDATION_LIMITS.fullName.min}–${VALIDATION_LIMITS.fullName.max} characters).`;
    }
    if (
      cleanBiz.length < VALIDATION_LIMITS.businessName.min ||
      cleanBiz.length > VALIDATION_LIMITS.businessName.max
    ) {
      return 'Please enter your business or brand name.';
    }
    if (
      cleanEmail.length < VALIDATION_LIMITS.email.min ||
      cleanEmail.length > VALIDATION_LIMITS.email.max ||
      !VALIDATION_LIMITS.email.pattern.test(cleanEmail)
    ) {
      return 'Please enter a valid email address.';
    }
    if (
      cleanPhone.length < VALIDATION_LIMITS.phone.min ||
      cleanPhone.length > VALIDATION_LIMITS.phone.max ||
      !VALIDATION_LIMITS.phone.pattern.test(cleanPhone)
    ) {
      return 'Please enter a valid phone or WhatsApp number (7–25 digits).';
    }
    if (
      cleanWebsiteType.length < VALIDATION_LIMITS.websiteType.min ||
      cleanWebsiteType.length > VALIDATION_LIMITS.websiteType.max
    ) {
      return 'Please select a valid website type.';
    }
    if (cleanServices.length === 0) {
      return 'Please select at least one required service.';
    }
    if (!AGENCY_CONFIG.budgetOptions.includes(budget)) {
      return 'Please select a valid estimated budget.';
    }
    if (
      cleanDetails.length < VALIDATION_LIMITS.projectDetails.min ||
      cleanDetails.length > VALIDATION_LIMITS.projectDetails.max
    ) {
      return `Please describe your project (${VALIDATION_LIMITS.projectDetails.min}–${VALIDATION_LIMITS.projectDetails.max} characters).`;
    }
    return null;
  };

  const buildPrefilledMessage = (overrides?: {
    name?: string;
    biz?: string;
    srvList?: string[];
    type?: string;
    estBudget?: string;
    mail?: string;
    tel?: string;
    details?: string;
  }) => {
    const n = overrides?.name ?? fullName.trim();
    const b = overrides?.biz ?? businessName.trim();
    const t = overrides?.type ?? websiteType;
    const s = (overrides?.srvList ?? requiredServices).join(', ');
    const bg = overrides?.estBudget ?? budget;
    const em = overrides?.mail ?? email.trim();
    const ph = overrides?.tel ?? phone.trim();
    const dt = overrides?.details ?? projectDetails.trim();

    return `Hello ANKIT WEB STUDIO,\nName: ${n || 'Prospective Client'}\nBusiness: ${b || 'N/A'}\nWebsite Type: ${t}\nRequired Services: ${s}\nEstimated Budget: ${bg}\nEmail: ${em || 'N/A'}\nPhone: ${ph || 'N/A'}\nDetails: ${dt || 'I would like to discuss a website project.'}`;
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    setValidationError(null);
    setSubmitError(null);
    setSubmissionResult(null);

    const err = validateForm();
    if (err) {
      setValidationError(err);
      return;
    }

    const cleanServices = requiredServices
      .map((s) => s.trim().slice(0, 100))
      .filter(Boolean)
      .slice(0, 12);

    const safeBudget = AGENCY_CONFIG.budgetOptions.includes(budget)
      ? budget
      : AGENCY_CONFIG.budgetOptions[0];

    const fingerprint = [
      email.trim().toLowerCase(),
      phone.replace(/\s+/g, ''),
      businessName.trim().toLowerCase(),
      websiteType.trim().toLowerCase(),
      projectDetails.trim().toLowerCase(),
    ].join('|');

    const lastSub = lastSubmitFingerprintRef.current;
    if (lastSub && lastSub.hash === fingerprint && Date.now() - lastSub.timestamp < 120_000) {
      setValidationError(
        'This enquiry was just submitted. Please use the WhatsApp button below or wait a moment before sending another request.'
      );
      return;
    }

    setSubmitting(true);
    const enquiryId = generateEnquiryId();
    const docPath = `enquiries/${enquiryId}`;
    const cleanPayload = {
      fullName: fullName.trim().slice(0, VALIDATION_LIMITS.fullName.max),
      businessName: businessName
        .trim()
        .slice(0, VALIDATION_LIMITS.businessName.max),
      email: email.trim().slice(0, VALIDATION_LIMITS.email.max),
      phone: phone.trim().slice(0, VALIDATION_LIMITS.phone.max),
      websiteType: websiteType.trim().slice(0, VALIDATION_LIMITS.websiteType.max),
      requiredServices: cleanServices,
      budget: safeBudget,
      projectDetails: projectDetails
        .trim()
        .slice(0, VALIDATION_LIMITS.projectDetails.max),
    };

    try {
      // 1. Save permanently in Firebase Firestore first
      await setDoc(doc(db, 'enquiries', enquiryId), {
        ...cleanPayload,
        status: 'New',
        emailNotified: false,
        createdAt: serverTimestamp(),
      });

      lastSubmitFingerprintRef.current = {
        hash: fingerprint,
        timestamp: Date.now(),
      };

      // 2. Attempt backend email notification to ankitbhadhana6@gmail.com
      let emailDelivered = false;
      try {
        const resp = await fetch('/api/enquiries/notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...cleanPayload,
            submittedAt: new Date().toLocaleString('en-IN', {
              dateStyle: 'medium',
              timeStyle: 'short',
            }),
          }),
        });
        if (resp.ok) {
          const data = (await resp.json()) as { delivered?: boolean };
          emailDelivered = Boolean(data.delivered);
        }
      } catch {
        emailDelivered = false;
      }

      const whatsappMessage = buildPrefilledMessage({
        name: cleanPayload.fullName,
        biz: cleanPayload.businessName,
        type: cleanPayload.websiteType,
        srvList: cleanPayload.requiredServices,
        estBudget: cleanPayload.budget,
        mail: cleanPayload.email,
        tel: cleanPayload.phone,
        details: cleanPayload.projectDetails,
      });

      setSubmissionResult({
        id: enquiryId,
        emailDelivered,
        whatsappMessage,
      });

      setFullName('');
      setBusinessName('');
      setEmail('');
      setPhone('');
      setProjectDetails('');
    } catch (error) {
      const rawMessage = error instanceof Error ? error.message : String(error);
      try {
        handleFirestoreError(error, OperationType.CREATE, docPath);
      } catch {
        const isPermission = rawMessage.toLowerCase().includes('permission');
        setSubmitError(
          isPermission
            ? 'Your enquiry details could not be accepted by database validation. Please check your email/phone format or send directly via WhatsApp below.'
            : 'Unable to save your enquiry to the database right now. Please check your connection or send your project brief directly via WhatsApp or Email below.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const baseWebsiteTypeOptions = [
    ...services.map((s) => ({ value: s.title, label: s.title })),
    { value: 'Basic Business Website', label: 'Basic Business Website (Starting ₹10,000)' },
    { value: 'Professional Business Website', label: 'Professional Business Website (Starting ₹15,000)' },
    { value: 'Restaurant / Hospitality Website', label: 'Restaurant / Hospitality Website (Starting ₹18,000)' },
    { value: 'Premium Business Website', label: 'Premium Business Website (Starting ₹25,000)' },
    { value: 'E-Commerce Website', label: 'E-Commerce Website (Starting ₹35,000)' },
    { value: 'Custom Website', label: 'Custom Website (Price based on requirements)' },
  ];
  const websiteTypeOptions = baseWebsiteTypeOptions.some(
    (opt) => opt.value === websiteType
  )
    ? baseWebsiteTypeOptions
    : [{ value: websiteType, label: websiteType }, ...baseWebsiteTypeOptions];

  return (
    <section
      id="contact"
      className="py-20 sm:py-24 border-b border-white/10 bg-[#05070C]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:items-start">
          {/* Left Direct Contact Info */}
          <div className="lg:col-span-5 space-y-8">
            <div>
              <p className="text-xs font-mono tracking-[0.16em] text-[#60A5FA] mb-3">
                CONTACT US
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F8FAFC] mb-4">
                LET&apos;S BUILD SOMETHING GREAT.
              </h2>
              <p className="text-base text-[#94A3B8] leading-relaxed">
                Have a project in mind? Tell us about your business and
                let&apos;s create something amazing together.
              </p>
            </div>

            <div className="bg-[#0C111D] border border-white/10 rounded-2xl p-6 sm:p-7 space-y-5">
              <div>
                <p className="text-xs font-mono text-[#94A3B8] mb-1">FOUNDER</p>
                <p className="text-base font-semibold text-[#F8FAFC]">
                  {AGENCY_CONFIG.founder}
                </p>
              </div>

              <div className="pt-4 border-t border-white/10">
                <p className="text-xs font-mono text-[#94A3B8] mb-1.5">
                  PHONE / WHATSAPP
                </p>
                <a
                  href={`tel:${websiteContent.contactPhone.replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-2.5 text-base font-medium text-[#F8FAFC] hover:text-[#60A5FA] transition-colors"
                >
                  <Phone className="w-4 h-4 text-[#60A5FA]" />
                  <span className="tabular-nums">
                    {websiteContent.contactPhone}
                  </span>
                </a>
              </div>

              <div className="pt-4 border-t border-white/10">
                <p className="text-xs font-mono text-[#94A3B8] mb-1.5">EMAIL</p>
                <a
                  href={`mailto:${websiteContent.contactEmail}`}
                  className="inline-flex items-center gap-2.5 text-base font-medium text-[#F8FAFC] hover:text-[#60A5FA] transition-colors break-all"
                >
                  <Mail className="w-4 h-4 text-[#60A5FA] shrink-0" />
                  <span>{websiteContent.contactEmail}</span>
                </a>
              </div>

              <div className="pt-4 border-t border-white/10">
                <p className="text-xs font-mono text-[#94A3B8] mb-1.5">
                  STUDIO ADDRESS
                </p>
                <p className="inline-flex items-start gap-2.5 text-sm text-[#F8FAFC]/90">
                  <MapPin className="w-4 h-4 text-[#60A5FA] shrink-0 mt-0.5" />
                  <span>{websiteContent.contactAddress}</span>
                </p>
              </div>

              <div className="pt-4 border-t border-white/10 flex flex-wrap items-center gap-3">
                <a
                  href={buildWhatsAppUrl(undefined, websiteContent.whatsappNumber)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#60A5FA] hover:bg-[#3B82F6] text-[#05070C] transition-colors whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Chat on WhatsApp</span>
                </a>

                <a
                  href={websiteContent.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-white/15 text-[#F8FAFC] hover:border-[#2563EB] transition-colors whitespace-nowrap shrink-0"
                >
                  <Instagram className="w-4 h-4 text-[#60A5FA]" />
                  <span>Instagram</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>

          {/* Right Enquiry Form */}
          <div className="lg:col-span-7 bg-[#0C111D] border border-white/10 rounded-2xl p-6 sm:p-8 lg:p-10">
            <h3 className="font-display text-2xl font-bold text-[#F8FAFC] mb-2">
              Project Enquiry Form
            </h3>
            <p className="text-sm text-[#94A3B8] mb-6">
              Submit your project details directly to our studio database or
              connect immediately via WhatsApp.
            </p>

            {submissionResult && (
              <div
                role="status"
                className="mb-6 rounded-xl bg-[#05070C] border border-[#60A5FA]/50 p-5 space-y-3"
              >
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[#60A5FA] shrink-0 mt-0.5" />
                  <div className="text-sm">
                    <p className="font-semibold text-[#F8FAFC]">
                      Enquiry saved permanently in ANKIT WEB STUDIO database
                    </p>
                    <p className="text-[#94A3B8] mt-1">
                      Reference ID:{' '}
                      <span className="font-mono text-[#60A5FA]">
                        {submissionResult.id}
                      </span>
                      .{' '}
                      {submissionResult.emailDelivered
                        ? `An email notification was also delivered to ${websiteContent.contactEmail}.`
                        : 'For immediate response, you can also open your pre-filled WhatsApp message below.'}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3 pl-8">
                  <a
                    href={buildWhatsAppUrl(
                      submissionResult.whatsappMessage,
                      websiteContent.whatsappNumber
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Send Enquiry via WhatsApp</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setSubmissionResult(null)}
                    className="text-xs font-medium text-[#94A3B8] hover:text-white cursor-pointer"
                  >
                    Submit another enquiry
                  </button>
                </div>
              </div>
            )}

            {(validationError || submitError) && (
              <div
                role="alert"
                className="mb-6 rounded-xl bg-red-950/40 border border-red-500/40 p-4 flex items-start gap-3 text-sm text-red-200"
              >
                <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                <p>{validationError || submitError}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label
                    htmlFor="enquiry-fullName"
                    className="block text-xs font-medium text-[#94A3B8] mb-2"
                  >
                    Full Name *
                  </label>
                  <input
                    id="enquiry-fullName"
                    type="text"
                    required
                    maxLength={VALIDATION_LIMITS.fullName.max}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full px-4 py-3 rounded-lg bg-[#05070C] border border-white/15 text-sm text-[#F8FAFC] placeholder-[#94A3B8]/50 focus:outline-none focus:border-[#60A5FA]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="enquiry-businessName"
                    className="block text-xs font-medium text-[#94A3B8] mb-2"
                  >
                    Business Name *
                  </label>
                  <input
                    id="enquiry-businessName"
                    type="text"
                    required
                    maxLength={VALIDATION_LIMITS.businessName.max}
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="Company, restaurant, school, or brand"
                    className="w-full px-4 py-3 rounded-lg bg-[#05070C] border border-white/15 text-sm text-[#F8FAFC] placeholder-[#94A3B8]/50 focus:outline-none focus:border-[#60A5FA]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label
                    htmlFor="enquiry-email"
                    className="block text-xs font-medium text-[#94A3B8] mb-2"
                  >
                    Email Address *
                  </label>
                  <input
                    id="enquiry-email"
                    type="email"
                    required
                    maxLength={VALIDATION_LIMITS.email.max}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full px-4 py-3 rounded-lg bg-[#05070C] border border-white/15 text-sm text-[#F8FAFC] placeholder-[#94A3B8]/50 focus:outline-none focus:border-[#60A5FA]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="enquiry-phone"
                    className="block text-xs font-medium text-[#94A3B8] mb-2"
                  >
                    Phone / WhatsApp Number *
                  </label>
                  <input
                    id="enquiry-phone"
                    type="tel"
                    required
                    maxLength={VALIDATION_LIMITS.phone.max}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                    className="w-full px-4 py-3 rounded-lg bg-[#05070C] border border-white/15 text-sm text-[#F8FAFC] placeholder-[#94A3B8]/50 focus:outline-none focus:border-[#60A5FA]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label
                    htmlFor="enquiry-websiteType"
                    className="block text-xs font-medium text-[#94A3B8] mb-2"
                  >
                    Website Type *
                  </label>
                  <select
                    id="enquiry-websiteType"
                    value={websiteType}
                    onChange={(e) => setWebsiteType(e.target.value)}
                    className="w-full px-4 py-3 rounded-lg bg-[#05070C] border border-white/15 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#60A5FA]"
                  >
                    {websiteTypeOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="enquiry-budget"
                    className="block text-xs font-medium text-[#94A3B8] mb-2"
                  >
                    Estimated Budget *
                  </label>
                  <select
                    id="enquiry-budget"
                    value={budget}
                    onChange={(e) =>
                      setBudget(e.target.value as BudgetBracket)
                    }
                    className="w-full px-4 py-3 rounded-lg bg-[#05070C] border border-white/15 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#60A5FA]"
                  >
                    {AGENCY_CONFIG.budgetOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Required Services Multi-Select */}
              <div>
                <p className="block text-xs font-medium text-[#94A3B8] mb-2.5">
                  Required Services * (Select one or more)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {services.map((srv) => {
                    const checked = requiredServices.includes(srv.title);
                    return (
                      <button
                        key={srv.id}
                        type="button"
                        onClick={() => toggleServiceSelection(srv.title)}
                        aria-pressed={checked}
                        className={`px-3 py-2 text-left text-xs rounded-lg border flex items-center gap-2 transition-colors cursor-pointer ${
                          checked
                            ? 'bg-[#2563EB]/20 border-[#2563EB] text-white'
                            : 'bg-[#05070C] border-white/10 text-[#94A3B8] hover:border-white/25'
                        }`}
                      >
                        <span
                          className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                            checked
                              ? 'bg-[#2563EB] border-[#2563EB] text-white'
                              : 'border-white/25'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3" />}
                        </span>
                        <span className="truncate">{srv.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="enquiry-details"
                  className="block text-xs font-medium text-[#94A3B8] mb-2"
                >
                  Project Details *
                </label>
                <textarea
                  id="enquiry-details"
                  rows={4}
                  required
                  maxLength={VALIDATION_LIMITS.projectDetails.max}
                  value={projectDetails}
                  onChange={(e) => setProjectDetails(e.target.value)}
                  placeholder="Share your business goals, pages needed, features, or reference websites..."
                  className="w-full px-4 py-3 rounded-lg bg-[#05070C] border border-white/15 text-sm text-[#F8FAFC] placeholder-[#94A3B8]/50 focus:outline-none focus:border-[#60A5FA]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-[#F8FAFC] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA]"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {submitting ? 'Saving Enquiry...' : 'Submit Project Enquiry'}
                  </span>
                </button>

                <a
                  href={buildWhatsAppUrl(
                    buildPrefilledMessage(),
                    websiteContent.whatsappNumber
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3.5 text-sm font-medium rounded-lg border border-white/15 hover:border-[#60A5FA] text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="w-4 h-4 text-[#60A5FA]" />
                  <span>Send via WhatsApp</span>
                </a>

                <a
                  href={`mailto:${websiteContent.contactEmail}?subject=${encodeURIComponent(
                    `Website Enquiry: ${websiteType}`
                  )}&body=${encodeURIComponent(buildPrefilledMessage())}`}
                  className="inline-flex items-center gap-2 px-4 py-3.5 text-sm font-medium text-[#94A3B8] hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0"
                >
                  <Mail className="w-4 h-4" />
                  <span>Email Brief</span>
                </a>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
