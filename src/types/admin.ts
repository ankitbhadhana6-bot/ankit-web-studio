import type {
  AdminSettingsState,
  PortfolioDefinition,
  PricingPackageDefinition,
  ServiceDefinition,
  WebsiteContentState,
} from '../config/agencyConfig';

export type SidebarSection =
  | 'dashboard'
  | 'enquiries'
  | 'clients'
  | 'projects'
  | 'payments'
  | 'portfolio'
  | 'services'
  | 'pricing'
  | 'content'
  | 'settings'
  | 'backup'
  | 'profile';

export type EnquiryStatus =
  | 'New'
  | 'Contacted'
  | 'In Discussion'
  | 'Completed'
  | 'Converted'
  | 'Rejected';

export type ProjectStatus = 'Confirmed' | 'Active' | 'Completed' | 'Cancelled';

export type ProjectStage =
  | 'Discovery'
  | 'Planning'
  | 'Design'
  | 'Development'
  | 'Testing'
  | 'Launched';

export type PaymentMethod =
  | 'UPI'
  | 'Bank Transfer'
  | 'Card'
  | 'Cash'
  | 'Razorpay'
  | 'Other';

export type AutoSaveStatus = 'idle' | 'saving' | 'saved' | 'failed';

export interface EnquiryRecord {
  id: string;
  collectionName: 'enquiries' | 'inquiries';
  fullName: string;
  businessName: string;
  email: string;
  phone: string;
  websiteType: string;
  requiredServices: string[];
  budget: string;
  projectDetails: string;
  status: EnquiryStatus;
  adminNotes: string;
  convertedClientId?: string;
  convertedProjectId?: string;
  createdAtMs: number;
  createdDateLabel: string;
  createdTimeLabel: string;
  createdAtLabel: string;
}

export interface ClientRecord {
  id: string;
  fullName: string;
  businessName: string;
  email: string;
  phone: string;
  city: string;
  notes: string;
  sourceEnquiryId?: string;
  createdAtMs: number;
  createdDateLabel: string;
}

export interface ProjectRecord {
  id: string;
  clientId: string;
  clientName: string;
  businessName: string;
  title: string;
  websiteType: string;
  status: ProjectStatus;
  stage: ProjectStage;
  agreedAmountInr: number;
  startDate: string;
  deadlineDate: string;
  liveUrl: string;
  notes: string;
  sourceEnquiryId?: string;
  createdAtMs: number;
}

export interface PaymentRecord {
  id: string;
  projectId: string;
  clientId: string;
  projectTitle: string;
  clientName: string;
  amountInr: number;
  paymentMethod: PaymentMethod;
  paymentDate: string;
  referenceId: string;
  notes: string;
  createdAtMs: number;
}

export interface BackupRecord {
  id: string;
  label: string;
  trigger: 'auto' | 'manual';
  actorEmail: string;
  itemCounts: Record<string, number>;
  snapshotData: {
    websiteContent?: WebsiteContentState;
    portfolio?: PortfolioDefinition[];
    services?: ServiceDefinition[];
    pricing?: PricingPackageDefinition[];
    adminSettings?: AdminSettingsState;
  };
  createdAtLabel: string;
  createdAtMs: number;
}

export interface ActivityLogRecord {
  id: string;
  action: string;
  section: string;
  summary: string;
  actorEmail: string;
  createdAtLabel: string;
}

export function formatCurrencyInr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function parseBudgetFloor(budgetLabel: string): number {
  if (budgetLabel.includes('50,000')) return 50000;
  if (budgetLabel.includes('25,000')) return 25000;
  if (budgetLabel.includes('15,000')) return 15000;
  return 10000;
}
