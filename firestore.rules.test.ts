/**
 * Security Rules Specification & Verification Matrix for ANKIT WEB STUDIO
 * Verifies adversarial payloads against Firestore security invariants.
 */

export interface DirtyPayloadCase {
  id: string;
  collection: string;
  operation: 'create' | 'get' | 'list' | 'update' | 'delete';
  auth: { uid?: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED' | 'ALLOWED';
  rationale: string;
}

export const dirtyDozenCases: DirtyPayloadCase[] = [
  {
    id: 'shadow-field-enquiry',
    collection: 'enquiries',
    operation: 'create',
    auth: null,
    payload: {
      fullName: 'Attacker',
      businessName: 'Test Biz',
      email: 'a@b.com',
      phone: '+91 9999999999',
      websiteType: 'Business Website',
      requiredServices: ['Business Website'],
      budget: '₹10,000 – ₹15,000',
      projectDetails: 'Legitimate looking details with ghost field.',
      status: 'New',
      isAdmin: true,
    },
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'keys().hasOnly() rejects undeclared ghost fields.',
  },
  {
    id: 'status-spoof-enquiry',
    collection: 'enquiries',
    operation: 'create',
    auth: null,
    payload: {
      fullName: 'Spoofer',
      businessName: 'Test Biz',
      email: 'a@b.com',
      phone: '+91 9999999999',
      websiteType: 'Business Website',
      requiredServices: ['Business Website'],
      budget: '₹10,000 – ₹15,000',
      projectDetails: 'Trying to inject pre-converted status.',
      status: 'Converted',
    },
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'Create rule enforces incoming().status == "New".',
  },
  {
    id: 'forged-timestamp-enquiry',
    collection: 'enquiries',
    operation: 'create',
    auth: null,
    payload: {
      fullName: 'Time Spoofer',
      businessName: 'Test Biz',
      email: 'a@b.com',
      phone: '+91 9999999999',
      websiteType: 'Business Website',
      requiredServices: ['Business Website'],
      budget: '₹10,000 – ₹15,000',
      projectDetails: 'Forging past createdAt timestamp.',
      status: 'New',
      createdAt: '2020-01-01T00:00:00.000Z',
    },
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'Create rule enforces incoming().createdAt == request.time.',
  },
  {
    id: 'oversized-details-enquiry',
    collection: 'enquiries',
    operation: 'create',
    auth: null,
    payload: {
      fullName: 'Flood User',
      businessName: 'Test Biz',
      email: 'a@b.com',
      phone: '+91 9999999999',
      websiteType: 'Business Website',
      requiredServices: ['Business Website'],
      budget: '₹10,000 – ₹15,000',
      projectDetails: 'x'.repeat(2500),
      status: 'New',
    },
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'Mandatory size limit <= 2000 prevents payload exhaustion.',
  },
  {
    id: 'public-pii-list-enquiries',
    collection: 'enquiries',
    operation: 'list',
    auth: { uid: 'random-user', email: 'visitor@example.com', email_verified: true },
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'PII isolation restricts enquiry reads/lists strictly to isAdmin().',
  },
  {
    id: 'public-pii-list-clients',
    collection: 'clients',
    operation: 'list',
    auth: null,
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'Client CRM records are strictly restricted to isAdmin().',
  },
  {
    id: 'public-list-payments',
    collection: 'payments',
    operation: 'list',
    auth: { uid: 'random-user', email: 'visitor@example.com', email_verified: true },
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'Financial payment records are strictly restricted to isAdmin().',
  },
  {
    id: 'orphan-payment-rejected',
    collection: 'payments',
    operation: 'create',
    auth: { uid: 'admin-uid', email: 'ankitbhadhana6@gmail.com', email_verified: true },
    payload: {
      projectId: 'nonexistent-proj',
      clientId: 'nonexistent-client',
      projectTitle: 'Fake Project',
      clientName: 'Fake Client',
      amountInr: 15000,
      paymentMethod: 'UPI',
      paymentDate: '2026-01-01',
    },
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'exists() checks guarantee payments reference existing project and client docs.',
  },
  {
    id: 'zero-amount-payment-rejected',
    collection: 'payments',
    operation: 'create',
    auth: { uid: 'admin-uid', email: 'ankitbhadhana6@gmail.com', email_verified: true },
    payload: {
      projectId: 'proj_1',
      clientId: 'cli_1',
      projectTitle: 'Valid Project',
      clientName: 'Valid Client',
      amountInr: 0,
      paymentMethod: 'UPI',
      paymentDate: '2026-01-01',
    },
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'isValidPayment enforces amountInr >= 1.',
  },
  {
    id: 'unverified-email-admin-spoof',
    collection: 'enquiries',
    operation: 'list',
    auth: { uid: 'spoof-uid', email: 'ankitbhadhana6@gmail.com', email_verified: false },
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'isVerifiedUser() mandates email_verified == true.',
  },
  {
    id: 'admin-self-escalation',
    collection: 'admins',
    operation: 'create',
    auth: { uid: 'attacker-uid', email: 'attacker@example.com', email_verified: true },
    payload: { email: 'attacker@example.com', role: 'admin' },
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'Only existing verified admins can create entries in /admins.',
  },
  {
    id: 'pricing-floor-violation',
    collection: 'pricing',
    operation: 'update',
    auth: { uid: 'admin-uid', email: 'ankitbhadhana6@gmail.com', email_verified: true },
    payload: { priceInr: 4999 },
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'isValidPricingPackage enforces priceInr >= 10000.',
  },
];
