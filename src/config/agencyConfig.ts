export type BudgetBracket =
  | '₹10,000 – ₹15,000'
  | '₹15,000 – ₹25,000'
  | '₹25,000 – ₹50,000'
  | '₹50,000+';

export interface ServiceDefinition {
  id: string;
  title: string;
  category: 'business' | 'hospitality' | 'growth';
  description: string;
  includedFeatures: string[];
  optionalAddons: string[];
  iconKey: string;
  sortOrder: number;
}

export interface PortfolioDefinition {
  id: string;
  name: string;
  category: string;
  description: string;
  imageUrl: string;
  liveUrl?: string;
  isConcept: boolean;
  featured: boolean;
  sortOrder: number;
  deliverables?: string[];
}

export interface PricingPackageDefinition {
  id: string;
  name: string;
  priceInr: number;
  startingAt: boolean;
  isCustomPrice?: boolean;
  audience: string;
  features: string[];
  highlighted: boolean;
  sortOrder: number;
  recommendedBudget: BudgetBracket;
}

export interface ProcessStep {
  number: string;
  title: string;
  summary: string;
  deliverable: string;
}

export interface TestimonialItem {
  id: string;
  clientName: string;
  businessRole: string;
  quote: string;
  projectUrl?: string;
}

export interface FAQItem {
  id: string;
  question: string;
  answer: string;
}

export interface WebsiteContentState {
  brandName: string;
  tagline: string;
  heroGreeting: string;
  heroTitle: string;
  heroRole: string;
  heroSubtitle: string;
  aboutHeading: string;
  aboutParagraph1: string;
  aboutParagraph2: string;
  contactEmail: string;
  contactPhone: string;
  whatsappNumber: string;
  contactAddress: string;
  instagramUrl: string;
  seoTitle: string;
  seoDescription: string;
  testimonials: TestimonialItem[];
  faqs: FAQItem[];
}

export interface AdminSettingsState {
  autoSaveEnabled: boolean;
  autoBackupFrequency: 'daily' | 'weekly' | 'manual';
  emailNotificationsEnabled: boolean;
  lastAutoBackupAt?: string;
}

export const VALIDATION_LIMITS = {
  fullName: { min: 2, max: 100 },
  businessName: { min: 1, max: 120 },
  email: { min: 5, max: 160, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  phone: { min: 7, max: 25, pattern: /^[0-9+\-\s()]{7,25}$/ },
  websiteType: { min: 2, max: 80 },
  projectDetails: { min: 10, max: 2000 },
  adminNotes: { max: 1000 },
  minPackagePriceInr: 10000,
} as const;

export const AGENCY_CONFIG = {
  brandName: 'ANKIT WEB STUDIO',
  tagline: 'WE BUILD. YOU GROW.',
  founder: 'Ankit Bhadana',
  founderPhotoUrl: '/assets/aistudio/ankit_portrait_cutout.png',
  email: 'ankitbhadhana6@gmail.com',
  phoneDisplay: '+91 8440895870',
  whatsappNumber: '918440895870',
  whatsappDefaultMessage:
    'Hello ANKIT WEB STUDIO, I want to discuss a website development project.',
  address: 'Gokulpura, Sikar, Rajasthan, India',
  shortLocation: 'Gokulpura, Sikar, Rajasthan',
  primaryMarket: 'India & International Clients',
  instagramUrl:
    'https://www.instagram.com/ankitbhadana__?lqvp=N3Q5bzRnajhlN2lh',
  instagramHandle: '@ankitbhadana__',
  heroImage: '/src/assets/images/hero_agency_architecture_1797159588935.jpg',
  aboutWorkspaceImage:
    '/src/assets/images/about_studio_workspace_1797159589394.jpg',
  targetCustomers: [
    'Restaurants & Cafes',
    'Hotels & Resorts',
    'Small & Medium Businesses',
    'E-commerce Businesses',
    'Educational Institutes & Coaching Centers',
    'Gyms & Fitness Centers',
    'Salons & Beauty Businesses',
    'Startups & Entrepreneurs',
    'Local Shops & Service Providers',
    'International Clients',
  ],
  budgetOptions: [
    '₹10,000 – ₹15,000',
    '₹15,000 – ₹25,000',
    '₹25,000 – ₹50,000',
    '₹50,000+',
  ] as BudgetBracket[],
  whyChooseUs: [
    {
      title: 'Premium Custom Design',
      description:
        'Tailored visual interfaces engineered to match your brand identity rather than recycled templates.',
      iconKey: 'palette',
    },
    {
      title: 'Mobile-First Development',
      description:
        'Every layout is crafted and tested for effortless thumb navigation across phones, tablets, and desktops.',
      iconKey: 'smartphone',
    },
    {
      title: 'Modern Technology',
      description:
        'Built on clean React, TypeScript, and modern web standards for lasting maintainability.',
      iconKey: 'cpu',
    },
    {
      title: 'User-Friendly Experience',
      description:
        'Clear navigation paths and focused calls to action designed to turn visitors into real inquiries.',
      iconKey: 'compass',
    },
    {
      title: 'Performance-Focused Websites',
      description:
        'Lean assets, semantic HTML, and technical SEO foundations built for fast load times.',
      iconKey: 'gauge',
    },
    {
      title: 'Transparent Pricing',
      description:
        'Upfront INR package tiers starting at ₹10,000 with clear scope boundaries before development begins.',
      iconKey: 'receipt',
    },
    {
      title: 'Direct Communication',
      description:
        'Collaborate directly with founder Ankit Bhadana via WhatsApp, phone, or email at every milestone.',
      iconKey: 'message',
    },
    {
      title: 'Post-Launch Support',
      description:
        'Structured handover documentation plus optional ongoing maintenance and security care.',
      iconKey: 'shield',
    },
  ],
  processSteps: [
    {
      number: '01',
      title: 'Discovery',
      summary:
        "Understand the client's business, target audience, goals, and functional requirements.",
      deliverable: 'Project brief & scope alignment',
    },
    {
      number: '02',
      title: 'Planning',
      summary:
        'Finalize the sitemap, page structure, key integrations, and written project quotation.',
      deliverable: 'Architecture map & fixed quotation',
    },
    {
      number: '03',
      title: 'Design',
      summary:
        'Create a bespoke, brand-aligned UI/UX direction with clean typography and responsive layouts.',
      deliverable: 'Visual direction & layout approval',
    },
    {
      number: '04',
      title: 'Development',
      summary:
        'Build the website with clean, modular, maintainable code and performance best practices.',
      deliverable: 'Staging build & interactive features',
    },
    {
      number: '05',
      title: 'Testing',
      summary:
        'Verify mobile responsiveness, links, inquiry forms, loading speed, and cross-browser behavior.',
      deliverable: 'QA checklist & speed verification',
    },
    {
      number: '06',
      title: 'Launch',
      summary:
        'Deploy the website to production, verify live SSL/DNS, and provide clear handover instructions.',
      deliverable: 'Live deployment & handover guide',
    },
  ] as ProcessStep[],
};

export const DEFAULT_FAQS: FAQItem[] = [
  {
    id: 'faq-pricing',
    question: 'What is the starting cost of a website at ANKIT WEB STUDIO?',
    answer:
      'Our website development packages start at ₹10,000 for a Basic Business Website (up to 5 pages). Professional, E-commerce, and Custom Web Applications scale transparently based on page count, features, and integrations.',
  },
  {
    id: 'faq-timeline',
    question: 'How long does it take to design and launch a website?',
    answer:
      'Standard business and portfolio websites typically take 7 to 14 working days after content and requirements are finalized. E-commerce stores and custom web applications take 3 to 5 weeks depending on complexity.',
  },
  {
    id: 'faq-domain-hosting',
    question: 'Are domain registration and hosting included in the package?',
    answer:
      'Domain names, cloud hosting, premium third-party APIs, and payment gateway charges are billed separately unless explicitly included in your written project quotation. We handle full setup, DNS, and SSL configuration for you.',
  },
  {
    id: 'faq-mobile-seo',
    question: 'Will my website work properly on mobile phones and search engines?',
    answer:
      'Yes. Every website is built mobile-first, tested across mobile, tablet, and desktop viewports, and includes semantic HTML, Open Graph tags, sitemap, and foundational SEO setup.',
  },
  {
    id: 'faq-admin-updates',
    question: 'Can I update my website content, portfolio, and pricing myself?',
    answer:
      'Yes. For projects that include an Admin Dashboard or CMS integration, you receive secure authenticated access to manage content, images, and enquiries without editing code.',
  },
  {
    id: 'faq-support',
    question: 'Do you provide post-launch maintenance and support?',
    answer:
      'Yes. We provide handover guidance at launch along with optional ongoing website maintenance packages covering updates, bug fixes, backups, and security checks.',
  },
];

export const DEFAULT_WEBSITE_CONTENT: WebsiteContentState = {
  brandName: AGENCY_CONFIG.brandName,
  tagline: AGENCY_CONFIG.tagline,
  heroGreeting: "Hello, I'm",
  heroTitle: 'ANKIT BHADANA',
  heroRole: 'Professional Web Developer',
  heroSubtitle:
    'I create modern, responsive and premium websites that help businesses grow online.',
  aboutHeading: 'Your Vision. Our Digital Expertise.',
  aboutParagraph1:
    'ANKIT WEB STUDIO is a web development brand founded by Ankit Bhadana. We help businesses establish a professional online presence through modern, responsive, and user-friendly websites.',
  aboutParagraph2:
    'Our focus is simple: understand your business, create a powerful digital experience, and help you connect with more customers online.',
  contactEmail: AGENCY_CONFIG.email,
  contactPhone: AGENCY_CONFIG.phoneDisplay,
  whatsappNumber: AGENCY_CONFIG.whatsappNumber,
  contactAddress: AGENCY_CONFIG.address,
  instagramUrl: AGENCY_CONFIG.instagramUrl,
  seoTitle: 'ANKIT WEB STUDIO | Premium Website Design & Development',
  seoDescription:
    'ANKIT WEB STUDIO builds premium business, restaurant, educational, and e-commerce websites. Contact us for professional website development.',
  testimonials: [],
  faqs: DEFAULT_FAQS,
};

export const DEFAULT_ADMIN_SETTINGS: AdminSettingsState = {
  autoSaveEnabled: true,
  autoBackupFrequency: 'daily',
  emailNotificationsEnabled: true,
};

export const DEFAULT_SERVICES: ServiceDefinition[] = [
  {
    id: 'business-website',
    title: 'Business Website Development',
    category: 'business',
    description:
      'Professional multi-page websites built for companies, local shops, and growing service businesses.',
    includedFeatures: [
      'Responsive custom UI/UX layout',
      'Contact form & WhatsApp integration',
      'Foundational on-page SEO setup',
    ],
    optionalAddons: [
      'Domain & cloud hosting configuration',
      'Custom CMS or admin panel',
    ],
    iconKey: 'building',
    sortOrder: 1,
  },
  {
    id: 'restaurant-website',
    title: 'Restaurant Website Development',
    category: 'hospitality',
    description:
      'Appetizing digital menus, food galleries, location details, table inquiries, and WhatsApp ordering links.',
    includedFeatures: [
      'Interactive digital menu & dish gallery',
      'Table reservation inquiry & Google Maps',
      'Direct WhatsApp ordering link',
    ],
    optionalAddons: [
      'POS or third-party delivery integrations',
      'Dynamic menu management dashboard',
    ],
    iconKey: 'utensils',
    sortOrder: 2,
  },
  {
    id: 'ecommerce-website',
    title: 'E-commerce Website Development',
    category: 'business',
    description:
      'Structured online stores featuring product catalogs, detail views, shopping carts, and checkout flows.',
    includedFeatures: [
      'Product catalog & detail pages',
      'Shopping cart & order inquiry flow',
      'Responsive mobile storefront',
    ],
    optionalAddons: [
      'Payment gateway setup (Razorpay / Stripe)',
      'Inventory & order admin dashboard',
    ],
    iconKey: 'shoppingBag',
    sortOrder: 3,
  },
  {
    id: 'portfolio-website',
    title: 'Portfolio Website Development',
    category: 'business',
    description:
      'Editorial-grade personal and studio portfolios for creators, consultants, architects, and agencies.',
    includedFeatures: [
      'Case study & visual gallery layout',
      'Bio, credentials & inquiry capture',
      'Fast-loading image presentation',
    ],
    optionalAddons: [
      'Custom blog or journal CMS',
      'Bespoke interactive motion sequences',
    ],
    iconKey: 'briefcase',
    sortOrder: 4,
  },
  {
    id: 'landing-page',
    title: 'Landing Page Development',
    category: 'growth',
    description:
      'Focused, high-converting single-page experiences engineered for product launches and ad campaigns.',
    includedFeatures: [
      'Conversion-oriented copy hierarchy',
      'Lead capture form & WhatsApp CTA',
      'Analytics & pixel readiness',
    ],
    optionalAddons: [
      'CRM or email marketing webhook setup',
      'A/B variant sections',
    ],
    iconKey: 'rocket',
    sortOrder: 5,
  },
  {
    id: 'educational-website',
    title: 'Educational Website Development',
    category: 'business',
    description:
      'Clear, trustworthy websites for schools, coaching institutes, academies, and course creators.',
    includedFeatures: [
      'Course & batch curriculum showcases',
      'Student admission enquiry forms',
      'Faculty profiles & announcement sections',
    ],
    optionalAddons: [
      'Student portal or LMS integration',
      'Online fee payment setup',
    ],
    iconKey: 'graduationCap',
    sortOrder: 6,
  },
  {
    id: 'custom-website',
    title: 'Custom Website Development',
    category: 'hospitality',
    description:
      'Bespoke web applications, hotel & resort booking portals, and authenticated admin dashboards tailored to your workflow.',
    includedFeatures: [
      'Custom requirements & UI/UX planning',
      'Database & authentication integration',
      'Custom admin dashboard where required',
    ],
    optionalAddons: [
      'Third-party API & CRM integrations',
      'Dedicated cloud infrastructure setup',
    ],
    iconKey: 'layoutDashboard',
    sortOrder: 7,
  },
  {
    id: 'website-redesign',
    title: 'Website Redesign',
    category: 'growth',
    description:
      'Transform outdated, slow websites into modern, trustworthy, mobile-first digital experiences.',
    includedFeatures: [
      'UX & visual hierarchy overhaul',
      'Mobile responsiveness & speed tuning',
      'Clean SEO URL preservation',
    ],
    optionalAddons: [
      'Copywriting & photography direction',
      'Legacy data migration',
    ],
    iconKey: 'refresh',
    sortOrder: 8,
  },
  {
    id: 'website-maintenance',
    title: 'Website Maintenance',
    category: 'growth',
    description:
      'Scheduled content updates, bug fixes, dependency checks, and ongoing technical support.',
    includedFeatures: [
      'Bug fixes & uptime checks',
      'Security & dependency updates',
      'Scheduled minor content edits',
    ],
    optionalAddons: [
      'Major feature additions',
      'Dedicated SLA priority retainer',
    ],
    iconKey: 'wrench',
    sortOrder: 9,
  },
  {
    id: 'domain-hosting',
    title: 'Domain and Hosting Assistance',
    category: 'growth',
    description:
      'End-to-end assistance with domain registration, DNS routing, SSL certificates, and live deployment.',
    includedFeatures: [
      'DNS & SSL certificate configuration',
      'Production build deployment',
      'Launch checklist verification',
    ],
    optionalAddons: [
      'Third-party domain & cloud hosting fees',
      'Custom business email workspace setup',
    ],
    iconKey: 'globe',
    sortOrder: 10,
  },
];

export const DEFAULT_PORTFOLIO: PortfolioDefinition[] = [
  {
    id: 'khasiyat-restaurant',
    name: 'KHASIYAT RESTAURANT',
    category: 'Restaurant Website',
    description:
      'A bespoke restaurant website crafted for Khasiyat Restaurant featuring curated culinary presentation, clear menu navigation, atmosphere storytelling, and mobile-first inquiry access.',
    imageUrl: '/src/assets/images/regenerated_image_1797170870730.png',
    liveUrl: 'https://khasiyat-restaurant-1.ai.studio/',
    isConcept: false,
    featured: true,
    sortOrder: 1,
    deliverables: [
      'Custom Restaurant UI/UX',
      'Digital Menu Presentation',
      'Mobile-First Responsive Build',
    ],
  },
  {
    id: 'vanguard-commerce-concept',
    name: 'VANGUARD COMMERCE',
    category: 'E-Commerce Concept Design',
    description:
      'Concept storefront architecture for luxury hardware and lifestyle brands with distraction-free product cards, quick variant selection, and streamlined checkout UX.',
    imageUrl: '/src/assets/images/portfolio_ecommerce_concept_1797159586993.jpg',
    isConcept: true,
    featured: false,
    sortOrder: 2,
    deliverables: [
      'Product Catalog Architecture',
      'Cart & Checkout Flow Concept',
      'Editorial Merchandising Grid',
    ],
  },
  {
    id: 'aravalli-heritage-concept',
    name: 'ARAVALLI HERITAGE RETREAT',
    category: 'Hotel & Resort Concept Design',
    description:
      'Concept hospitality experience for boutique Rajasthan resorts, highlighting architectural photography, suite breakdowns, amenity highlights, and direct booking inquiries.',
    imageUrl: '/src/assets/images/portfolio_hotel_concept_1797159587328.jpg',
    isConcept: true,
    featured: false,
    sortOrder: 3,
    deliverables: [
      'Suite & Amenities Showcase',
      'Direct Booking Inquiry Flow',
      'Atmospheric Editorial Design',
    ],
  },
];

export const DEFAULT_PRICING: PricingPackageDefinition[] = [
  {
    id: 'basic-business',
    name: 'Basic Business Website',
    priceInr: 10000,
    startingAt: true,
    audience: 'Local shops, coaches & emerging businesses',
    features: [
      'Up to 5 pages',
      'Premium responsive design',
      'Mobile-friendly layout',
      'Contact information & inquiry form',
      'WhatsApp integration',
      'Basic SEO setup',
      'Social media links',
      'Basic performance optimization',
    ],
    highlighted: false,
    sortOrder: 1,
    recommendedBudget: '₹10,000 – ₹15,000',
  },
  {
    id: 'professional-business',
    name: 'Professional Business Website',
    priceInr: 15000,
    startingAt: true,
    audience: 'Growing companies, clinics & service brands',
    features: [
      'Up to 8 pages',
      'Custom premium UI/UX',
      'Responsive design',
      'Advanced contact forms',
      'WhatsApp integration',
      'Image gallery & Google Maps',
      'SEO-friendly structure',
      'Performance optimization',
    ],
    highlighted: false,
    sortOrder: 2,
    recommendedBudget: '₹15,000 – ₹25,000',
  },
  {
    id: 'restaurant-hospitality',
    name: 'Restaurant / Hospitality Website',
    priceInr: 18000,
    startingAt: true,
    audience: 'Restaurants, cafes, resorts & boutique stays',
    features: [
      'Premium restaurant or hotel UI',
      'Digital menu or room listing',
      'Food & property gallery',
      'Location & Google Maps details',
      'WhatsApp & table/booking inquiry',
      'Mobile-first responsive build',
      'Foundational SEO setup',
    ],
    highlighted: false,
    sortOrder: 3,
    recommendedBudget: '₹15,000 – ₹25,000',
  },
  {
    id: 'premium-business',
    name: 'Premium Business Website',
    priceInr: 25000,
    startingAt: true,
    audience: 'Established brands & multi-service teams',
    features: [
      'Up to 12 pages',
      'Custom luxury design & animations',
      'Dynamic CMS content sections',
      'Advanced enquiry & email alerts',
      'Admin dashboard where supported',
      'SEO-friendly structure & analytics',
      'Deployment assistance',
    ],
    highlighted: true,
    sortOrder: 4,
    recommendedBudget: '₹25,000 – ₹50,000',
  },
  {
    id: 'ecommerce-website',
    name: 'E-Commerce Website',
    priceInr: 35000,
    startingAt: true,
    audience: 'Retail brands & online product stores',
    features: [
      'Product catalog & detail pages',
      'Shopping cart & checkout flow',
      'Order inquiry or management features',
      'Payment gateway integration where configured',
      'Responsive mobile storefront',
      'Admin product management where supported',
      'Basic SEO setup',
    ],
    highlighted: false,
    sortOrder: 5,
    recommendedBudget: '₹25,000 – ₹50,000',
  },
  {
    id: 'custom-website',
    name: 'Custom Website',
    priceInr: 50000,
    startingAt: true,
    isCustomPrice: true,
    audience: 'Startups, institutions & bespoke platforms',
    features: [
      'Custom requirements analysis',
      'UI/UX architecture planning',
      'Custom frontend & backend APIs',
      'Database & authentication integration',
      'Custom admin dashboard',
      'Deployment, QA & handover',
    ],
    highlighted: false,
    sortOrder: 6,
    recommendedBudget: '₹50,000+',
  },
];

export function buildWhatsAppUrl(
  customMessage?: string,
  whatsappNumber = AGENCY_CONFIG.whatsappNumber
): string {
  const cleanNumber = whatsappNumber.replace(/[^0-9]/g, '') || AGENCY_CONFIG.whatsappNumber;
  const text = encodeURIComponent(
    customMessage || AGENCY_CONFIG.whatsappDefaultMessage
  );
  return `https://wa.me/${cleanNumber}?text=${text}`;
}

export function formatInr(amount: number): string {
  const safeAmount = Math.max(VALIDATION_LIMITS.minPackagePriceInr, Math.round(amount));
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safeAmount);
}
