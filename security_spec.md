# Security Specification — ANKIT WEB STUDIO

## 1. Data Invariants
1. **Enquiries (`/enquiries/{enquiryId}` & legacy `/inquiries/{inquiryId}`)**:
   - Contain prospective client PII (`email`, `phone`, `fullName`). Public users may ONLY `create` new `/enquiries/{enquiryId}` documents with `status == 'New'`, `createdAt == request.time`, no pre-populated `adminNotes`, `convertedClientId`, `convertedProjectId`, or `updatedAt`, and strict type/length constraints.
   - Public users and non-admin authenticated users may NEVER `get`, `list`, `update`, or `delete` enquiries (preventing PII leakage and lead scraping).
   - Only verified admins (`isAdmin()`) may `get`, `list`, `update` (`status`, `adminNotes`, `emailNotified`, `convertedClientId`, `convertedProjectId`, `updatedAt == request.time`), or `delete` enquiries.
2. **CRM Collections (`/clients/{clientId}`, `/projects/{projectId}`, `/payments/{paymentId}`)**:
   - Contain private client PII, commercial contracts, and financial payment records.
   - Strictly `isAdmin()` for ALL reads (`get`, `list`) and writes (`create`, `update`, `delete`). Public or ordinary signed-in visitors are unconditionally denied.
   - Referential integrity: `/projects/{projectId}` requires an existing parent `/clients/{clientId}` (`exists(...)`) and `agreedAmountInr >= 0`. `/payments/{paymentId}` requires existing `/projects/{projectId}` and `/clients/{clientId}` (`exists(...)`) and `amountInr >= 1`.
   - Immutable `createdAt` (`== request.time` on create; `== existing().createdAt` on update) and `updatedAt == request.time`.
3. **Public Catalog Collections (`/portfolio`, `/services`, `/pricing`, `/website_content`)**:
   - Contain non-PII agency showcase data (`get`, `list` open to all visitors).
   - Writes (`create`, `update`, `delete`) strictly require `isAdmin()`, schema validation (`isValidPortfolioProject`, `isValidServiceItem`, `isValidPricingPackage`, `isValidWebsiteContent`), and `updatedAt == request.time`.
   - Pricing packages enforce `priceInr >= 10000` (no package below ₹10,000).
4. **Admin Registry (`/admins/{adminId}`)**:
   - Bootstrapped admins (`ankitdhabhai052@gmail.com`, `ankitbhadhana6@gmail.com`) require `request.auth.token.email_verified == true`.
   - Self-promotion is blocked: non-admin users cannot create or modify `/admins/{adminId}`.

## 2. Adversarial Payloads & Red Team Matrix
1. **Shadow Field Injection on Enquiry Create**: `{ ..., isAdmin: true }` -> Rejected by `keys().hasOnly(...)`.
2. **Pre-triaged Status Spoofing on Enquiry Create**: `{ ..., status: 'Converted' }` -> Rejected (`incoming().status == 'New'`).
3. **Client-Forged Timestamp on Enquiry Create**: `{ ..., createdAt: '2020-01-01T00:00:00Z' }` -> Rejected (`incoming().createdAt == request.time`).
4. **1MB Payload Exhaustion in `projectDetails`**: `{ ..., projectDetails: 'A'.repeat(100000) }` -> Rejected (`size() <= 2000`).
5. **Path ID Poisoning**: Document ID `'bad$id/../../../admin'` or 500-char ID -> Rejected by `isValidId(...)`.
6. **Public PII Read / List Scraping on `/enquiries`, `/clients`, `/projects`, `/payments`**: Unauthenticated or non-admin `getDocs` -> Rejected (`isAdmin()` required).
7. **Unverified Email Admin Spoof**: Token with `email: 'ankitbhadhana6@gmail.com', email_verified: false` -> Rejected (`email_verified == true` required).
8. **Privilege Escalation on `/admins/{uid}`**: Non-admin user attempts `setDoc(doc(db, 'admins', uid), { role: 'admin' })` -> Rejected (`isAdmin()` required).
9. **Pricing Floor Bypass**: Admin or attacker attempts `priceInr: 4999` in `/pricing/{id}` -> Rejected (`priceInr >= 10000`).
10. **Immutable `createdAt` Tampering on Update**: Update on `/enquiries`, `/clients`, `/projects`, `/payments` attempts to overwrite `createdAt` -> Rejected (`incoming().createdAt == existing().createdAt`).
11. **Orphan Payment / Orphan Project Injection**: Creating a `/payments` record pointing to a nonexistent `projectId` or `/projects` record pointing to nonexistent `clientId` -> Rejected by `exists(...)`.
12. **Negative or Zero Payment Spoof**: Creating a `/payments` record with `amountInr <= 0` -> Rejected (`amountInr >= 1`).
