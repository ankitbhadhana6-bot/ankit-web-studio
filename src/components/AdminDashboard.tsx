import {
  AlertCircle,
  ArrowLeft,
  ArrowRightLeft,
  Briefcase,
  CheckCircle2,
  CreditCard,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  FolderKanban,
  History,
  Inbox,
  IndianRupee,
  KeyRound,
  LayoutDashboard,
  Loader2,
  LogOut,
  Mail,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Trash2,
  Upload,
  UserCheck,
  Users,
  Wrench,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  AGENCY_CONFIG,
  buildWhatsAppUrl,
  DEFAULT_ADMIN_SETTINGS,
  DEFAULT_PORTFOLIO,
  DEFAULT_PRICING,
  DEFAULT_SERVICES,
  formatInr,
  VALIDATION_LIMITS,
  type AdminSettingsState,
  type FAQItem,
  type PortfolioDefinition,
  type PricingPackageDefinition,
  type ServiceDefinition,
  type TestimonialItem,
  type WebsiteContentState,
} from '../config/agencyConfig';
import { db, storage } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreError';
import {
  formatCurrencyInr,
  parseBudgetFloor,
  type ActivityLogRecord,
  type AutoSaveStatus,
  type BackupRecord,
  type ClientRecord,
  type EnquiryRecord,
  type EnquiryStatus,
  type PaymentMethod,
  type PaymentRecord,
  type ProjectRecord,
  type ProjectStage,
  type ProjectStatus,
  type SidebarSection,
} from '../types/admin';
import { AdminCharts } from './AdminCharts';
import { AdminClientsSection } from './AdminClientsSection';
import { AdminPaymentsSection } from './AdminPaymentsSection';
import { AdminProjectsSection } from './AdminProjectsSection';

interface AdminDashboardProps {
  adminEmail: string;
  hasFirebaseSession: boolean;
  serverSessionToken: string | null;
  onConnectFirebaseGoogle: () => Promise<{ ok: boolean; error?: string }>;
  services: ServiceDefinition[];
  portfolio: PortfolioDefinition[];
  pricing: PricingPackageDefinition[];
  websiteContent: WebsiteContentState;
  onRefreshPublicCatalog: () => Promise<void>;
  onBackToSite: () => void;
  onLogout: () => Promise<void>;
}

function sanitizeId(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function normalizeStatus(raw: string): EnquiryStatus {
  const lower = raw.toLowerCase();
  if (lower === 'contacted') return 'Contacted';
  if (lower === 'in discussion' || lower === 'quoted') return 'In Discussion';
  if (lower === 'completed') return 'Completed';
  if (lower === 'converted') return 'Converted';
  if (lower === 'rejected' || lower === 'archived') return 'Rejected';
  return 'New';
}

function normalizeProjectStatus(raw: string): ProjectStatus {
  if (raw === 'Active' || raw === 'Completed' || raw === 'Cancelled') return raw;
  return 'Confirmed';
}

function normalizeProjectStage(raw: string): ProjectStage {
  if (
    raw === 'Planning' ||
    raw === 'Design' ||
    raw === 'Development' ||
    raw === 'Testing' ||
    raw === 'Launched'
  ) {
    return raw;
  }
  return 'Discovery';
}

function normalizePaymentMethod(raw: string): PaymentMethod {
  if (
    raw === 'Bank Transfer' ||
    raw === 'Card' ||
    raw === 'Cash' ||
    raw === 'Razorpay' ||
    raw === 'Other'
  ) {
    return raw;
  }
  return 'UPI';
}

function extractDateFromFirestoreValue(
  rawValue: unknown,
  hasPendingWrites = false
): Date | null {
  if (rawValue && typeof rawValue === 'object') {
    const maybeTs = rawValue as { toDate?: () => Date; seconds?: number };
    if (typeof maybeTs.toDate === 'function') {
      const dt = maybeTs.toDate();
      return Number.isNaN(dt.getTime()) ? null : dt;
    }
    if (typeof maybeTs.seconds === 'number') {
      const dt = new Date(maybeTs.seconds * 1000);
      return Number.isNaN(dt.getTime()) ? null : dt;
    }
  }
  if (typeof rawValue === 'number' || typeof rawValue === 'string') {
    const dt = new Date(rawValue);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  if (hasPendingWrites) {
    return new Date();
  }
  return null;
}

function mapEnquiryDocs(
  docs: QueryDocumentSnapshot<DocumentData>[],
  collectionName: 'enquiries' | 'inquiries'
): EnquiryRecord[] {
  return docs.map((docSnap) => {
    const data = docSnap.data();
    const dt =
      extractDateFromFirestoreValue(
        data.createdAt ?? data.timestamp ?? data.submittedAt,
        docSnap.metadata.hasPendingWrites
      ) ?? null;

    let createdAtMs = 0;
    let createdDateLabel = '—';
    let createdTimeLabel = '—';
    let createdAtLabel = 'Pending timestamp';

    if (dt) {
      createdAtMs = dt.getTime();
      createdDateLabel = dt.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      createdTimeLabel = dt.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      });
      createdAtLabel = `${createdDateLabel} · ${createdTimeLabel}`;
    }

    const websiteType = String(data.websiteType || '');
    const requiredServices = Array.isArray(data.requiredServices)
      ? data.requiredServices.map(String).filter(Boolean)
      : websiteType
        ? [websiteType]
        : [];

    return {
      id: docSnap.id,
      collectionName,
      fullName: String(data.fullName || ''),
      businessName: String(data.businessName || ''),
      email: String(data.email || ''),
      phone: String(data.phone || ''),
      websiteType,
      requiredServices,
      budget: String(data.budget || ''),
      projectDetails: String(data.projectDetails || data.message || ''),
      status: normalizeStatus(String(data.status || 'New')),
      adminNotes: String(data.adminNotes || ''),
      convertedClientId: data.convertedClientId
        ? String(data.convertedClientId)
        : undefined,
      convertedProjectId: data.convertedProjectId
        ? String(data.convertedProjectId)
        : undefined,
      createdAtMs,
      createdDateLabel,
      createdTimeLabel,
      createdAtLabel,
    };
  });
}

export function AdminDashboard({
  adminEmail,
  hasFirebaseSession,
  serverSessionToken,
  onConnectFirebaseGoogle,
  services,
  portfolio,
  pricing,
  websiteContent,
  onRefreshPublicCatalog,
  onBackToSite,
  onLogout,
}: AdminDashboardProps) {
  const [activeSection, setActiveSection] = useState<SidebarSection>('dashboard');
  const [autoSaveState, setAutoSaveState] = useState<AutoSaveStatus>('idle');
  const [saveErrorDetail, setSaveErrorDetail] = useState<string | null>(null);
  const [linkingGoogle, setLinkingGoogle] = useState(false);

  // Enquiries state
  const [enquiries, setEnquiries] = useState<EnquiryRecord[]>([]);
  const [enquiriesLoading, setEnquiriesLoading] = useState(false);
  const [enquiriesError, setEnquiriesError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [serviceFilter, setServiceFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | '7d' | '30d'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | EnquiryStatus>('all');
  const [selectedEnquiry, setSelectedEnquiry] = useState<EnquiryRecord | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [statusDraft, setStatusDraft] = useState<EnquiryStatus>('New');
  const [confirmDeleteEnquiry, setConfirmDeleteEnquiry] =
    useState<EnquiryRecord | null>(null);

  const isMountedRef = useRef(true);
  const isEnquirySyncInFlightRef = useRef(false);
  const isCrmSyncInFlightRef = useRef(false);
  const primaryEnquiriesRef = useRef<EnquiryRecord[]>([]);
  const legacyEnquiriesRef = useRef<EnquiryRecord[]>([]);
  const selectedEnquiryIdRef = useRef<string | null>(null);
  const enquiryDraftDirtyRef = useRef(false);

  // Convert Enquiry -> Client & Project Modal state
  const [convertModalEnquiry, setConvertModalEnquiry] =
    useState<EnquiryRecord | null>(null);
  const [convertProjectTitle, setConvertProjectTitle] = useState('');
  const [convertAgreedAmount, setConvertAgreedAmount] = useState(15000);
  const [convertStartDate, setConvertStartDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [convertingEnquiry, setConvertingEnquiry] = useState(false);

  // Business CRM collections (Clients, Projects, Payments)
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [crmLoading, setCrmLoading] = useState(false);

  // CMS Content & Settings drafts (auto-saved)
  const [contentDraft, setContentDraft] =
    useState<WebsiteContentState>(websiteContent);
  const [settingsDraft, setSettingsDraft] =
    useState<AdminSettingsState>(DEFAULT_ADMIN_SETTINGS);
  const settingsInitializedRef = useRef(false);

  // Testimonials & FAQs builder drafts
  const [newTestimonialName, setNewTestimonialName] = useState('');
  const [newTestimonialRole, setNewTestimonialRole] = useState('');
  const [newTestimonialQuote, setNewTestimonialQuote] = useState('');
  const [newFaqQuestion, setNewFaqQuestion] = useState('');
  const [newFaqAnswer, setNewFaqAnswer] = useState('');

  // Portfolio add/edit form
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [projName, setProjName] = useState('');
  const [projCategory, setProjCategory] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projImage, setProjImage] = useState(
    '/src/assets/images/portfolio_ecommerce_concept_1797159586993.jpg'
  );
  const [projLiveUrl, setProjLiveUrl] = useState('');
  const [projIsConcept, setProjIsConcept] = useState(false);
  const [projFeatured, setProjFeatured] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadFeedback, setUploadFeedback] = useState<string | null>(null);

  // Services edit
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [serviceTitleDraft, setServiceTitleDraft] = useState('');
  const [serviceDescDraft, setServiceDescDraft] = useState('');
  const [serviceIncludedDraft, setServiceIncludedDraft] = useState('');
  const [serviceAddonsDraft, setServiceAddonsDraft] = useState('');

  // Pricing edit
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [priceNameDraft, setPriceNameDraft] = useState('');
  const [priceAmountDraft, setPriceAmountDraft] = useState(10000);
  const [priceAudienceDraft, setPriceAudienceDraft] = useState('');
  const [priceFeaturesDraft, setPriceFeaturesDraft] = useState('');

  // Backups & Logs
  const [backups, setBackups] = useState<BackupRecord[]>([]);
  const [backupsLoading, setBackupsLoading] = useState(false);
  const [confirmRestoreBackup, setConfirmRestoreBackup] =
    useState<BackupRecord | null>(null);
  const [activityLogs, setActivityLogs] = useState<ActivityLogRecord[]>([]);
  const [capabilities, setCapabilities] = useState<{
    emailProviderConfigured: boolean;
    smsProviderConfigured: boolean;
  } | null>(null);

  // Change Password form in Admin Profile
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [showPwdFields, setShowPwdFields] = useState(false);
  const [pwdFeedback, setPwdFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    setContentDraft(websiteContent);
  }, [websiteContent]);

  useEffect(() => {
    fetch('/api/admin/capabilities')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setCapabilities(d);
      })
      .catch(() => undefined);
  }, []);

  const handleAutoSaveChange = useCallback(
    (status: AutoSaveStatus, error?: string | null) => {
      setAutoSaveState(status);
      if (error !== undefined) {
        setSaveErrorDetail(error);
      }
    },
    []
  );

  const logActivity = useCallback(
    async (action: string, section: string, summary: string) => {
      if (!hasFirebaseSession) return;
      const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      try {
        await setDoc(doc(db, 'admin_activity_logs', logId), {
          action: action.slice(0, 80),
          section: section.slice(0, 60),
          summary: summary.slice(0, 300),
          actorEmail: adminEmail,
          createdAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking audit log write
      }
    },
    [adminEmail, hasFirebaseSession]
  );

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const applyMergedEnquiries = useCallback(
    (primaryDocs: EnquiryRecord[], legacyDocs: EnquiryRecord[]) => {
      if (!isMountedRef.current) return;
      primaryEnquiriesRef.current = primaryDocs;
      legacyEnquiriesRef.current = legacyDocs;

      const merged = [...primaryDocs, ...legacyDocs].sort(
        (a, b) => b.createdAtMs - a.createdAtMs
      );
      setEnquiries(merged);
      setEnquiriesError(null);

      const currentId = selectedEnquiryIdRef.current;
      if (!currentId && merged.length > 0) {
        selectedEnquiryIdRef.current = merged[0].id;
        enquiryDraftDirtyRef.current = false;
        setSelectedEnquiry(merged[0]);
        setNotesDraft(merged[0].adminNotes);
        setStatusDraft(merged[0].status);
        return;
      }

      if (currentId) {
        const updated = merged.find((m) => m.id === currentId);
        if (updated) {
          setSelectedEnquiry(updated);
          if (!enquiryDraftDirtyRef.current) {
            setNotesDraft(updated.adminNotes);
            setStatusDraft(updated.status);
          }
        }
      }
    },
    []
  );

  const loadEnquiries = useCallback(
    async (options?: { background?: boolean }) => {
      if (!hasFirebaseSession || isEnquirySyncInFlightRef.current) return;
      isEnquirySyncInFlightRef.current = true;
      const isBackground = Boolean(options?.background);
      if (!isBackground) {
        setEnquiriesLoading(true);
      }

      try {
        let primarySnap;
        try {
          primarySnap = await getDocs(
            query(
              collection(db, 'enquiries'),
              orderBy('createdAt', 'desc'),
              limit(200)
            )
          );
        } catch (err) {
          const code =
            typeof err === 'object' && err !== null && 'code' in err
              ? String((err as { code: string }).code)
              : '';
          if (code === 'failed-precondition') {
            primarySnap = await getDocs(
              query(collection(db, 'enquiries'), limit(200))
            );
          } else {
            throw err;
          }
        }

        const legacySnap = await getDocs(
          query(collection(db, 'inquiries'), orderBy('createdAt', 'desc'), limit(100))
        ).catch(() => null);

        const primaryDocs = mapEnquiryDocs(primarySnap.docs, 'enquiries');
        const legacyDocs = legacySnap
          ? mapEnquiryDocs(legacySnap.docs, 'inquiries')
          : legacyEnquiriesRef.current;

        applyMergedEnquiries(primaryDocs, legacyDocs);
      } catch (err) {
        let loggedError = 'Unable to load enquiries from Firestore.';
        try {
          handleFirestoreError(err, OperationType.LIST, 'enquiries');
        } catch (wrapped) {
          loggedError =
            err instanceof Error &&
            err.message.toLowerCase().includes('permission')
              ? 'Permission denied reading enquiries. Confirm your Google account is an authorized admin.'
              : wrapped instanceof Error
                ? 'Could not sync enquiries from Firestore. Retrying automatically...'
                : loggedError;
        }
        if (isMountedRef.current && !isBackground) {
          setEnquiriesError(loggedError);
        }
      } finally {
        isEnquirySyncInFlightRef.current = false;
        if (isMountedRef.current && !isBackground) {
          setEnquiriesLoading(false);
        }
      }
    },
    [applyMergedEnquiries, hasFirebaseSession]
  );

  const loadCrmData = useCallback(
    async (options?: { background?: boolean }) => {
      if (!hasFirebaseSession || isCrmSyncInFlightRef.current) return;
      isCrmSyncInFlightRef.current = true;
      const isBackground = Boolean(options?.background);
      if (!isBackground) {
        setCrmLoading(true);
      }
      try {
        const [clientsSnap, projectsSnap, paymentsSnap] = await Promise.all([
          getDocs(
            query(collection(db, 'clients'), orderBy('createdAt', 'desc'), limit(200))
          ).catch((err) => handleFirestoreError(err, OperationType.LIST, 'clients')),
          getDocs(
            query(collection(db, 'projects'), orderBy('createdAt', 'desc'), limit(200))
          ).catch((err) => handleFirestoreError(err, OperationType.LIST, 'projects')),
          getDocs(
            query(collection(db, 'payments'), orderBy('createdAt', 'desc'), limit(300))
          ).catch((err) => handleFirestoreError(err, OperationType.LIST, 'payments')),
        ]);

        if (!isMountedRef.current) return;

        setClients(
          clientsSnap.docs.map((docSnap) => {
            const d = docSnap.data();
            const dt = extractDateFromFirestoreValue(
              d.createdAt,
              docSnap.metadata.hasPendingWrites
            );
            return {
              id: docSnap.id,
              fullName: String(d.fullName || ''),
              businessName: String(d.businessName || ''),
              email: String(d.email || ''),
              phone: String(d.phone || ''),
              city: String(d.city || ''),
              notes: String(d.notes || ''),
              sourceEnquiryId: d.sourceEnquiryId
                ? String(d.sourceEnquiryId)
                : undefined,
              createdAtMs: dt ? dt.getTime() : 0,
              createdDateLabel: dt
                ? dt.toLocaleDateString('en-IN', { dateStyle: 'medium' })
                : '—',
            };
          })
        );

        setProjects(
          projectsSnap.docs.map((docSnap) => {
            const d = docSnap.data();
            const dt = extractDateFromFirestoreValue(
              d.createdAt,
              docSnap.metadata.hasPendingWrites
            );
            return {
              id: docSnap.id,
              clientId: String(d.clientId || ''),
              clientName: String(d.clientName || ''),
              businessName: String(d.businessName || ''),
              title: String(d.title || ''),
              websiteType: String(d.websiteType || ''),
              status: normalizeProjectStatus(String(d.status || 'Confirmed')),
              stage: normalizeProjectStage(String(d.stage || 'Discovery')),
              agreedAmountInr: Number(d.agreedAmountInr || 0),
              startDate: String(d.startDate || ''),
              deadlineDate: String(d.deadlineDate || ''),
              liveUrl: String(d.liveUrl || ''),
              notes: String(d.notes || ''),
              sourceEnquiryId: d.sourceEnquiryId
                ? String(d.sourceEnquiryId)
                : undefined,
              createdAtMs: dt ? dt.getTime() : 0,
            };
          })
        );

        setPayments(
          paymentsSnap.docs.map((docSnap) => {
            const d = docSnap.data();
            const dt = extractDateFromFirestoreValue(
              d.createdAt,
              docSnap.metadata.hasPendingWrites
            );
            return {
              id: docSnap.id,
              projectId: String(d.projectId || ''),
              clientId: String(d.clientId || ''),
              projectTitle: String(d.projectTitle || ''),
              clientName: String(d.clientName || ''),
              amountInr: Number(d.amountInr || 0),
              paymentMethod: normalizePaymentMethod(String(d.paymentMethod || 'UPI')),
              paymentDate: String(d.paymentDate || ''),
              referenceId: String(d.referenceId || ''),
              notes: String(d.notes || ''),
              createdAtMs: dt ? dt.getTime() : 0,
            };
          })
        );
      } catch (err) {
        if (isMountedRef.current && !isBackground) {
          setSaveErrorDetail(
            err instanceof Error ? err.message : 'Failed loading CRM data.'
          );
        }
      } finally {
        isCrmSyncInFlightRef.current = false;
        if (isMountedRef.current && !isBackground) {
          setCrmLoading(false);
        }
      }
    },
    [hasFirebaseSession]
  );

  const loadAdminMetadata = useCallback(async () => {
    if (!hasFirebaseSession) return;
    setBackupsLoading(true);
    try {
      const [settingsSnap, backupsSnap, logsSnap] = await Promise.all([
        getDoc(doc(db, 'admin_settings', 'main')).catch(() => null),
        getDocs(
          query(collection(db, 'backups'), orderBy('createdAt', 'desc'), limit(25))
        ).catch(() => null),
        getDocs(
          query(
            collection(db, 'admin_activity_logs'),
            orderBy('createdAt', 'desc'),
            limit(20)
          )
        ).catch(() => null),
      ]);

      if (!isMountedRef.current) return;

      if (settingsSnap && settingsSnap.exists()) {
        const d = settingsSnap.data();
        setSettingsDraft({
          autoSaveEnabled: Boolean(d.autoSaveEnabled ?? true),
          autoBackupFrequency:
            (d.autoBackupFrequency as AdminSettingsState['autoBackupFrequency']) ||
            'daily',
          emailNotificationsEnabled: Boolean(d.emailNotificationsEnabled ?? true),
          lastAutoBackupAt: d.lastAutoBackupAt ? String(d.lastAutoBackupAt) : undefined,
        });
      }
      settingsInitializedRef.current = true;

      if (backupsSnap) {
        setBackups(
          backupsSnap.docs.map((docSnap) => {
            const d = docSnap.data();
            const dt = extractDateFromFirestoreValue(
              d.createdAt,
              docSnap.metadata.hasPendingWrites
            );
            const createdAtMs = dt ? dt.getTime() : 0;
            const createdAtLabel = dt
              ? dt.toLocaleString('en-IN', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })
              : 'Just now';
            return {
              id: docSnap.id,
              label: String(d.label || docSnap.id),
              trigger: d.trigger === 'auto' ? 'auto' : 'manual',
              actorEmail: String(d.actorEmail || adminEmail),
              itemCounts: (d.itemCounts as Record<string, number>) || {},
              snapshotData: (d.snapshotData as BackupRecord['snapshotData']) || {},
              createdAtLabel,
              createdAtMs,
            };
          })
        );
      }

      if (logsSnap) {
        setActivityLogs(
          logsSnap.docs.map((docSnap) => {
            const d = docSnap.data();
            const dt = extractDateFromFirestoreValue(
              d.createdAt,
              docSnap.metadata.hasPendingWrites
            );
            const createdAtLabel = dt
              ? dt.toLocaleString('en-IN', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })
              : 'Just now';
            return {
              id: docSnap.id,
              action: String(d.action || ''),
              section: String(d.section || ''),
              summary: String(d.summary || ''),
              actorEmail: String(d.actorEmail || ''),
              createdAtLabel,
            };
          })
        );
      }
    } finally {
      if (isMountedRef.current) {
        setBackupsLoading(false);
      }
    }
  }, [adminEmail, hasFirebaseSession]);

  // Real-time Firestore onSnapshot listener + non-overlapping 5-second automatic dashboard sync
  useEffect(() => {
    if (!hasFirebaseSession) return;

    void loadEnquiries();
    void loadCrmData();
    void loadAdminMetadata();

    let unsubscribeFallback: (() => void) | null = null;
    let isDisposed = false;

    const attachPrimaryListener = (useOrderedQuery: boolean) => {
      const enquiriesQuery = useOrderedQuery
        ? query(
            collection(db, 'enquiries'),
            orderBy('createdAt', 'desc'),
            limit(200)
          )
        : query(collection(db, 'enquiries'), limit(200));

      return onSnapshot(
        enquiriesQuery,
        (snapshot) => {
          if (isDisposed || !isMountedRef.current) return;
          const primaryDocs = mapEnquiryDocs(snapshot.docs, 'enquiries');
          applyMergedEnquiries(primaryDocs, legacyEnquiriesRef.current);
          setEnquiriesLoading(false);
        },
        (error) => {
          if (isDisposed || !isMountedRef.current) return;
          const code =
            typeof error === 'object' && error !== null && 'code' in error
              ? String((error as { code: string }).code)
              : '';
          if (useOrderedQuery && code === 'failed-precondition') {
            unsubscribeFallback = attachPrimaryListener(false);
            return;
          }
          try {
            handleFirestoreError(error, OperationType.LIST, 'enquiries');
          } catch {
            setEnquiriesError(
              error.message.toLowerCase().includes('permission')
                ? 'Permission denied reading enquiries. Ensure you are signed in with an authorized Google admin account.'
                : 'Real-time enquiry sync interrupted. Automatic 5-second refresh will retry.'
            );
          }
          setEnquiriesLoading(false);
        }
      );
    };

    const unsubscribePrimary = attachPrimaryListener(true);

    const unsubscribeLegacy = onSnapshot(
      query(collection(db, 'inquiries'), orderBy('createdAt', 'desc'), limit(100)),
      (snapshot) => {
        if (isDisposed || !isMountedRef.current) return;
        const legacyDocs = mapEnquiryDocs(snapshot.docs, 'inquiries');
        applyMergedEnquiries(primaryEnquiriesRef.current, legacyDocs);
      },
      () => {
        // Legacy collection optional; ignore if absent or restricted
      }
    );

    const refreshInterval = window.setInterval(() => {
      if (!isMountedRef.current || document.visibilityState === 'hidden') return;
      void loadEnquiries({ background: true });
      void loadCrmData({ background: true });
    }, 5000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && isMountedRef.current) {
        void loadEnquiries({ background: true });
        void loadCrmData({ background: true });
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isDisposed = true;
      unsubscribePrimary();
      if (unsubscribeFallback) {
        unsubscribeFallback();
      }
      unsubscribeLegacy();
      window.clearInterval(refreshInterval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [
    applyMergedEnquiries,
    hasFirebaseSession,
    loadAdminMetadata,
    loadCrmData,
    loadEnquiries,
  ]);

  // Create Backup Snapshot
  const createBackupSnapshot = useCallback(
    async (label: string, trigger: 'auto' | 'manual') => {
      if (!hasFirebaseSession) return;
      const backupId = `bkp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setAutoSaveState('saving');
      try {
        const nowIso = new Date().toISOString();
        await setDoc(doc(db, 'backups', backupId), {
          label: label.slice(0, 120),
          trigger,
          actorEmail: adminEmail,
          itemCounts: {
            portfolio: portfolio.length,
            services: services.length,
            pricing: pricing.length,
            clients: clients.length,
            projects: projects.length,
            payments: payments.length,
            testimonials: contentDraft.testimonials.length,
            faqs: contentDraft.faqs.length,
          },
          snapshotData: {
            websiteContent: contentDraft,
            portfolio,
            services,
            pricing,
            adminSettings: settingsDraft,
          },
          createdAt: serverTimestamp(),
        });

        await setDoc(doc(db, 'admin_settings', 'main'), {
          ...settingsDraft,
          lastAutoBackupAt: nowIso,
          updatedAt: serverTimestamp(),
        });
        setSettingsDraft((prev) => ({ ...prev, lastAutoBackupAt: nowIso }));
        await logActivity(
          trigger === 'auto' ? 'Auto Backup' : 'Manual Backup',
          'Backup & Restore',
          `Created snapshot "${label}"`
        );
        await loadAdminMetadata();
        setAutoSaveState('saved');
      } catch (error) {
        setAutoSaveState('failed');
        setSaveErrorDetail(
          error instanceof Error ? error.message : 'Backup write failed'
        );
      }
    },
    [
      adminEmail,
      clients.length,
      contentDraft,
      hasFirebaseSession,
      loadAdminMetadata,
      logActivity,
      payments.length,
      portfolio,
      pricing,
      projects.length,
      services,
      settingsDraft,
    ]
  );

  // Scheduled automatic backup check (daily / weekly)
  useEffect(() => {
    if (!hasFirebaseSession || !settingsInitializedRef.current) return;
    if (settingsDraft.autoBackupFrequency === 'manual') return;
    const intervalMs =
      settingsDraft.autoBackupFrequency === 'weekly'
        ? 7 * 24 * 60 * 60 * 1000
        : 24 * 60 * 60 * 1000;
    const lastMs = settingsDraft.lastAutoBackupAt
      ? Date.parse(settingsDraft.lastAutoBackupAt)
      : 0;
    if (!lastMs || Date.now() - lastMs >= intervalMs) {
      void createBackupSnapshot(
        `Scheduled ${settingsDraft.autoBackupFrequency} backup`,
        'auto'
      );
    }
  }, [
    createBackupSnapshot,
    hasFirebaseSession,
    settingsDraft.autoBackupFrequency,
    settingsDraft.lastAutoBackupAt,
  ]);

  // Persist Website Content
  const saveWebsiteContentToFirestore = useCallback(
    async (nextContent: WebsiteContentState, summary = 'Updated website content') => {
      if (!hasFirebaseSession) return;
      setAutoSaveState('saving');
      setSaveErrorDetail(null);
      try {
        await setDoc(doc(db, 'website_content', 'site'), {
          ...nextContent,
          updatedAt: serverTimestamp(),
        });
        await onRefreshPublicCatalog();
        await logActivity('Auto-Save', 'Website Content', summary);
        setAutoSaveState('saved');
      } catch (error) {
        setAutoSaveState('failed');
        setSaveErrorDetail(
          error instanceof Error ? error.message : 'Failed to save website content.'
        );
      }
    },
    [hasFirebaseSession, logActivity, onRefreshPublicCatalog]
  );

  const persistAdminSettings = useCallback(
    async (nextSettings: AdminSettingsState) => {
      if (!hasFirebaseSession) return;
      setAutoSaveState('saving');
      setSaveErrorDetail(null);
      try {
        await setDoc(doc(db, 'admin_settings', 'main'), {
          ...nextSettings,
          updatedAt: serverTimestamp(),
        });
        await logActivity(
          'Settings Updated',
          'Website Settings',
          'Updated operational settings'
        );
        setAutoSaveState('saved');
      } catch (error) {
        setAutoSaveState('failed');
        setSaveErrorDetail(
          error instanceof Error ? error.message : 'Failed to save settings.'
        );
      }
    },
    [hasFirebaseSession, logActivity]
  );

  const contentSaveTimerRef = useRef<number | null>(null);
  const updateContentField = <K extends keyof WebsiteContentState>(
    key: K,
    value: WebsiteContentState[K],
    immediate = false
  ) => {
    const next = { ...contentDraft, [key]: value };
    setContentDraft(next);
    if (!settingsDraft.autoSaveEnabled && !immediate) return;
    if (contentSaveTimerRef.current) {
      window.clearTimeout(contentSaveTimerRef.current);
    }
    if (immediate) {
      void saveWebsiteContentToFirestore(next, `Updated ${String(key)}`);
    } else {
      setAutoSaveState('saving');
      contentSaveTimerRef.current = window.setTimeout(() => {
        void saveWebsiteContentToFirestore(next, `Auto-saved ${String(key)}`);
      }, 900);
    }
  };

  // Seed defaults
  const handleSyncDefaults = async () => {
    if (!hasFirebaseSession) return;
    setAutoSaveState('saving');
    try {
      await Promise.all([
        ...DEFAULT_PORTFOLIO.map((proj) =>
          setDoc(doc(db, 'portfolio', proj.id), {
            name: proj.name,
            category: proj.category,
            description: proj.description,
            imageUrl: proj.imageUrl,
            ...(proj.liveUrl ? { liveUrl: proj.liveUrl } : {}),
            ...(proj.deliverables ? { deliverables: proj.deliverables } : {}),
            isConcept: proj.isConcept,
            featured: proj.featured,
            sortOrder: proj.sortOrder,
            updatedAt: serverTimestamp(),
          })
        ),
        ...DEFAULT_SERVICES.map((srv) =>
          setDoc(doc(db, 'services', srv.id), {
            title: srv.title,
            category: srv.category,
            description: srv.description,
            includedFeatures: srv.includedFeatures.slice(0, 8),
            optionalAddons: srv.optionalAddons.slice(0, 6),
            iconKey: srv.iconKey,
            sortOrder: srv.sortOrder,
            updatedAt: serverTimestamp(),
          })
        ),
        ...DEFAULT_PRICING.map((pkg) =>
          setDoc(doc(db, 'pricing', pkg.id), {
            name: pkg.name,
            priceInr: Math.max(10000, pkg.priceInr),
            startingAt: pkg.startingAt,
            isCustomPrice: Boolean(pkg.isCustomPrice),
            audience: pkg.audience,
            features: pkg.features.slice(0, 15),
            highlighted: pkg.highlighted,
            sortOrder: pkg.sortOrder,
            updatedAt: serverTimestamp(),
          })
        ),
      ]);
      await onRefreshPublicCatalog();
      await logActivity(
        'Sync Defaults',
        'Catalog',
        'Synchronized baseline catalog to Firestore'
      );
      setAutoSaveState('saved');
    } catch (error) {
      setAutoSaveState('failed');
      setSaveErrorDetail(error instanceof Error ? error.message : 'Sync failed');
    }
  };

  // Enquiry Actions
  const handleUpdateEnquiry = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedEnquiry || !hasFirebaseSession) return;
    setAutoSaveState('saving');
    setSaveErrorDetail(null);
    const col = selectedEnquiry.collectionName;
    try {
      const mappedStatus =
        col === 'enquiries'
          ? statusDraft
          : statusDraft === 'New'
            ? 'new'
            : statusDraft === 'Contacted'
              ? 'contacted'
              : statusDraft === 'Rejected'
                ? 'archived'
                : 'quoted';

      await updateDoc(doc(db, col, selectedEnquiry.id), {
        status: mappedStatus,
        adminNotes: notesDraft.trim().slice(0, VALIDATION_LIMITS.adminNotes.max),
        updatedAt: serverTimestamp(),
      });
      await logActivity(
        'Enquiry Updated',
        'Enquiries',
        `${selectedEnquiry.fullName} set to ${statusDraft}`
      );
      enquiryDraftDirtyRef.current = false;
      await loadEnquiries({ background: true });
      setSelectedEnquiry((prev) =>
        prev ? { ...prev, status: statusDraft, adminNotes: notesDraft.trim() } : null
      );
      setAutoSaveState('saved');
    } catch (error) {
      setAutoSaveState('failed');
      setSaveErrorDetail(
        error instanceof Error ? error.message : 'Failed updating enquiry'
      );
    }
  };

  const openConvertEnquiryModal = (enq: EnquiryRecord) => {
    setConvertModalEnquiry(enq);
    setConvertProjectTitle(`${enq.businessName} — ${enq.websiteType}`.slice(0, 120));
    setConvertAgreedAmount(parseBudgetFloor(enq.budget));
    setConvertStartDate(new Date().toISOString().slice(0, 10));
  };

  const handleConfirmConvertEnquiry = async (e: FormEvent) => {
    e.preventDefault();
    if (!convertModalEnquiry || !hasFirebaseSession) return;
    setConvertingEnquiry(true);
    setAutoSaveState('saving');
    setSaveErrorDetail(null);
    try {
      const tsSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const clientId = `cli_${tsSuffix}`;
      const projectId = `prj_${tsSuffix}`;

      await setDoc(doc(db, 'clients', clientId), {
        fullName: convertModalEnquiry.fullName.slice(0, 100),
        businessName: convertModalEnquiry.businessName.slice(0, 120),
        email: convertModalEnquiry.email.slice(0, 160),
        phone: convertModalEnquiry.phone.slice(0, 25),
        notes: `Converted from ${convertModalEnquiry.websiteType} enquiry (${convertModalEnquiry.budget}).`,
        sourceEnquiryId: convertModalEnquiry.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await setDoc(doc(db, 'projects', projectId), {
        clientId,
        clientName: convertModalEnquiry.fullName.slice(0, 120),
        businessName: convertModalEnquiry.businessName.slice(0, 120),
        title: convertProjectTitle.trim().slice(0, 120),
        websiteType: convertModalEnquiry.websiteType.slice(0, 80),
        status: 'Confirmed',
        stage: 'Discovery',
        agreedAmountInr: Math.max(0, Math.round(convertAgreedAmount)),
        startDate: convertStartDate.trim().slice(0, 30),
        notes: convertModalEnquiry.projectDetails.slice(0, 1500),
        sourceEnquiryId: convertModalEnquiry.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await updateDoc(
        doc(db, convertModalEnquiry.collectionName, convertModalEnquiry.id),
        {
          status:
            convertModalEnquiry.collectionName === 'enquiries'
              ? 'Converted'
              : 'quoted',
          convertedClientId: clientId,
          convertedProjectId: projectId,
          updatedAt: serverTimestamp(),
        }
      );

      await logActivity(
        'Enquiry Converted',
        'Enquiries',
        `Converted ${convertModalEnquiry.fullName} into Client & Project "${convertProjectTitle.trim()}"`
      );

      setConvertModalEnquiry(null);
      await Promise.all([loadEnquiries(), loadCrmData(), loadAdminMetadata()]);
      setStatusDraft(
        convertModalEnquiry.collectionName === 'enquiries'
          ? 'Converted'
          : 'In Discussion'
      );
      setAutoSaveState('saved');
    } catch (error) {
      setAutoSaveState('failed');
      setSaveErrorDetail(
        error instanceof Error ? error.message : 'Unable to convert enquiry.'
      );
    } finally {
      setConvertingEnquiry(false);
    }
  };

  const handleConfirmDeleteEnquiry = async () => {
    if (!confirmDeleteEnquiry || !hasFirebaseSession) return;
    setAutoSaveState('saving');
    try {
      await deleteDoc(
        doc(db, confirmDeleteEnquiry.collectionName, confirmDeleteEnquiry.id)
      );
      await logActivity(
        'Enquiry Deleted',
        'Enquiries',
        `Deleted enquiry from ${confirmDeleteEnquiry.fullName}`
      );
      if (selectedEnquiry?.id === confirmDeleteEnquiry.id) {
        selectedEnquiryIdRef.current = null;
        enquiryDraftDirtyRef.current = false;
        setSelectedEnquiry(null);
      }
      setConfirmDeleteEnquiry(null);
      await loadEnquiries({ background: true });
      setAutoSaveState('saved');
    } catch {
      setAutoSaveState('failed');
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'ID',
      'Client Name',
      'Business Name',
      'Email',
      'Phone',
      'Website Type',
      'Required Services',
      'Budget',
      'Status',
      'Enquiry Date',
      'Enquiry Time',
      'Project Details',
      'Admin Notes',
    ];
    const escapeCsv = (val: string) =>
      `"${val.replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;
    const rows = filteredEnquiries.map((e) =>
      [
        e.id,
        e.fullName,
        e.businessName,
        e.email,
        e.phone,
        e.websiteType,
        e.requiredServices.join(' | '),
        e.budget,
        e.status,
        e.createdDateLabel,
        e.createdTimeLabel,
        e.projectDetails,
        e.adminNotes,
      ]
        .map(escapeCsv)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ankit-web-studio-enquiries-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Portfolio Image Upload
  const handleProjectImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadFeedback(null);

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setUploadFeedback('Only JPG, PNG, or WebP images are permitted.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadFeedback('Image file size must be 5MB or less.');
      return;
    }

    setUploadingImage(true);
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const storageRef = ref(storage, `portfolio/${Date.now()}_${safeName}`);
      await uploadBytes(storageRef, file, { contentType: file.type });
      const downloadUrl = await getDownloadURL(storageRef);
      setProjImage(downloadUrl);
      setUploadFeedback('Image uploaded permanently to Firebase Storage.');
    } catch (error) {
      setUploadFeedback(
        error instanceof Error
          ? `Storage upload requires Firebase Storage enabled (${error.message}). You can still paste any image URL.`
          : 'Unable to upload to Firebase Storage.'
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSavePortfolioProject = async (e: FormEvent) => {
    e.preventDefault();
    if (!hasFirebaseSession) return;
    setAutoSaveState('saving');
    const id = editingProjectId || sanitizeId(projName) || `proj_${Date.now()}`;
    try {
      await setDoc(doc(db, 'portfolio', id), {
        name: projName.trim().slice(0, 100),
        category: projCategory.trim().slice(0, 60),
        description: projDesc.trim().slice(0, 500),
        imageUrl: projImage.trim().slice(0, 1000),
        ...(projLiveUrl.trim() ? { liveUrl: projLiveUrl.trim().slice(0, 500) } : {}),
        isConcept: projIsConcept,
        featured: projFeatured,
        sortOrder: editingProjectId
          ? portfolio.find((p) => p.id === editingProjectId)?.sortOrder ?? 1
          : portfolio.length + 1,
        updatedAt: serverTimestamp(),
      });
      await logActivity(
        editingProjectId ? 'Project Updated' : 'Project Added',
        'Portfolio Management',
        `Saved "${projName.trim()}"`
      );
      setEditingProjectId(null);
      setProjName('');
      setProjCategory('');
      setProjDesc('');
      setProjLiveUrl('');
      setProjIsConcept(false);
      setProjFeatured(false);
      await onRefreshPublicCatalog();
      setAutoSaveState('saved');
    } catch (error) {
      setAutoSaveState('failed');
      setSaveErrorDetail(
        error instanceof Error ? error.message : 'Failed saving project'
      );
    }
  };

  const handleDeletePortfolio = async (id: string, name: string) => {
    if (!hasFirebaseSession) return;
    setAutoSaveState('saving');
    try {
      await deleteDoc(doc(db, 'portfolio', id));
      await logActivity('Project Deleted', 'Portfolio Management', `Deleted "${name}"`);
      await onRefreshPublicCatalog();
      setAutoSaveState('saved');
    } catch {
      setAutoSaveState('failed');
    }
  };

  const handleSaveService = async (srv: ServiceDefinition) => {
    if (!hasFirebaseSession) return;
    setAutoSaveState('saving');
    try {
      const includedList = serviceIncludedDraft
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 8);
      const addonsList = serviceAddonsDraft
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 6);

      await setDoc(doc(db, 'services', srv.id), {
        title: (serviceTitleDraft || srv.title).trim().slice(0, 100),
        category: srv.category,
        description: (serviceDescDraft || srv.description).trim().slice(0, 400),
        includedFeatures:
          includedList.length > 0 ? includedList : srv.includedFeatures.slice(0, 8),
        optionalAddons: addonsList,
        iconKey: srv.iconKey,
        sortOrder: srv.sortOrder,
        updatedAt: serverTimestamp(),
      });
      await logActivity(
        'Service Updated',
        'Services Management',
        `Updated "${serviceTitleDraft || srv.title}"`
      );
      setEditingServiceId(null);
      await onRefreshPublicCatalog();
      setAutoSaveState('saved');
    } catch (error) {
      setAutoSaveState('failed');
      setSaveErrorDetail(
        error instanceof Error ? error.message : 'Failed saving service'
      );
    }
  };

  const handleSavePricing = async (pkg: PricingPackageDefinition) => {
    if (!hasFirebaseSession) return;
    const safePrice = Math.max(
      VALIDATION_LIMITS.minPackagePriceInr,
      Math.round(priceAmountDraft)
    );
    setAutoSaveState('saving');
    try {
      const featuresList = priceFeaturesDraft
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 15);

      await setDoc(doc(db, 'pricing', pkg.id), {
        name: (priceNameDraft || pkg.name).trim().slice(0, 80),
        priceInr: safePrice,
        startingAt: pkg.startingAt,
        isCustomPrice: Boolean(pkg.isCustomPrice),
        audience: (priceAudienceDraft || pkg.audience).trim().slice(0, 120),
        features: featuresList.length > 0 ? featuresList : pkg.features.slice(0, 15),
        highlighted: pkg.highlighted,
        sortOrder: pkg.sortOrder,
        updatedAt: serverTimestamp(),
      });
      await logActivity(
        'Pricing Updated',
        'Pricing Management',
        `Updated "${priceNameDraft || pkg.name}" (${formatInr(safePrice)})`
      );
      setEditingPriceId(null);
      await onRefreshPublicCatalog();
      setAutoSaveState('saved');
    } catch (error) {
      setAutoSaveState('failed');
      setSaveErrorDetail(
        error instanceof Error ? error.message : 'Failed saving pricing'
      );
    }
  };

  const handleRestoreBackup = async () => {
    if (!confirmRestoreBackup || !hasFirebaseSession) return;
    setAutoSaveState('saving');
    try {
      await createBackupSnapshot(`Pre-restore safety snapshot`, 'auto');

      const snap = confirmRestoreBackup.snapshotData;
      if (snap.websiteContent) {
        await setDoc(doc(db, 'website_content', 'site'), {
          ...snap.websiteContent,
          updatedAt: serverTimestamp(),
        });
        setContentDraft(snap.websiteContent);
      }
      if (Array.isArray(snap.services)) {
        await Promise.all(
          snap.services.map((srv) =>
            setDoc(doc(db, 'services', srv.id), {
              title: srv.title,
              category: srv.category,
              description: srv.description,
              includedFeatures: (srv.includedFeatures || []).slice(0, 8),
              optionalAddons: (srv.optionalAddons || []).slice(0, 6),
              iconKey: srv.iconKey,
              sortOrder: srv.sortOrder,
              updatedAt: serverTimestamp(),
            })
          )
        );
      }
      if (Array.isArray(snap.portfolio)) {
        await Promise.all(
          snap.portfolio.map((proj) =>
            setDoc(doc(db, 'portfolio', proj.id), {
              name: proj.name,
              category: proj.category,
              description: proj.description,
              imageUrl: proj.imageUrl,
              ...(proj.liveUrl ? { liveUrl: proj.liveUrl } : {}),
              ...(proj.deliverables ? { deliverables: proj.deliverables.slice(0, 8) } : {}),
              isConcept: Boolean(proj.isConcept),
              featured: Boolean(proj.featured),
              sortOrder: proj.sortOrder,
              updatedAt: serverTimestamp(),
            })
          )
        );
      }
      if (Array.isArray(snap.pricing)) {
        await Promise.all(
          snap.pricing.map((pkg) =>
            setDoc(doc(db, 'pricing', pkg.id), {
              name: pkg.name,
              priceInr: Math.max(10000, Math.round(pkg.priceInr)),
              startingAt: Boolean(pkg.startingAt),
              isCustomPrice: Boolean(pkg.isCustomPrice),
              audience: pkg.audience,
              features: (pkg.features || []).slice(0, 15),
              highlighted: Boolean(pkg.highlighted),
              sortOrder: pkg.sortOrder,
              updatedAt: serverTimestamp(),
            })
          )
        );
      }
      await logActivity(
        'Backup Restored',
        'Backup & Restore',
        `Restored backup "${confirmRestoreBackup.label}"`
      );
      setConfirmRestoreBackup(null);
      await onRefreshPublicCatalog();
      await loadAdminMetadata();
      setAutoSaveState('saved');
    } catch (error) {
      setAutoSaveState('failed');
      setSaveErrorDetail(error instanceof Error ? error.message : 'Restore failed');
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwdFeedback(null);
    if (!serverSessionToken) {
      setPwdFeedback({
        type: 'error',
        text: 'Use Forgot Password / OTP on the login page or Google Account security settings to change your password.',
      });
      return;
    }
    if (newPwd.length < 8) {
      setPwdFeedback({ type: 'error', text: 'New password must be at least 8 characters.' });
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdFeedback({ type: 'error', text: 'New password and confirmation do not match.' });
      return;
    }
    try {
      const resp = await fetch('/api/admin/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${serverSessionToken}`,
        },
        body: JSON.stringify({
          currentPassword: currentPwd,
          newPassword: newPwd,
          confirmPassword: confirmPwd,
        }),
      });
      const data = (await resp.json()) as {
        updated?: boolean;
        message?: string;
        error?: string;
      };
      if (!resp.ok || !data.updated) {
        setPwdFeedback({
          type: 'error',
          text: data.error || 'Could not update password.',
        });
        return;
      }
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
      setPwdFeedback({
        type: 'success',
        text: data.message || 'Admin password updated successfully.',
      });
    } catch {
      setPwdFeedback({ type: 'error', text: 'Network error updating password.' });
    }
  };

  // Filtered Enquiries & Dynamic Service Options
  const availableServiceFilterOptions = Array.from(
    new Set([
      ...services.map((s) => s.title),
      ...enquiries.map((e) => e.websiteType).filter(Boolean),
    ])
  );

  const nowMs = Date.now();
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const startOfTodayMs = startOfToday.getTime();

  const filteredEnquiries = enquiries.filter((item) => {
    if (statusFilter !== 'all' && item.status !== statusFilter) return false;
    if (
      serviceFilter !== 'all' &&
      item.websiteType !== serviceFilter &&
      !item.requiredServices.includes(serviceFilter)
    ) {
      return false;
    }
    if (dateFilter === 'today' && item.createdAtMs < startOfTodayMs) {
      return false;
    }
    if (dateFilter === '7d' && item.createdAtMs < nowMs - 7 * 86400_000) {
      return false;
    }
    if (dateFilter === '30d' && item.createdAtMs < nowMs - 30 * 86400_000) {
      return false;
    }
    const term = searchTerm.trim().toLowerCase();
    if (term) {
      const hit =
        item.fullName.toLowerCase().includes(term) ||
        item.businessName.toLowerCase().includes(term) ||
        item.email.toLowerCase().includes(term) ||
        item.phone.toLowerCase().includes(term) ||
        item.websiteType.toLowerCase().includes(term) ||
        item.requiredServices.some((s) => s.toLowerCase().includes(term)) ||
        item.budget.toLowerCase().includes(term) ||
        item.projectDetails.toLowerCase().includes(term);
      if (!hit) return false;
    }
    return true;
  });

  // All 11 Real Business Dashboard KPI Metrics (zero simulated values)
  const totalEnquiries = enquiries.length;
  const newEnquiriesCount = enquiries.filter((e) => e.status === 'New').length;
  const pendingEnquiriesCount = enquiries.filter(
    (e) =>
      e.status === 'New' ||
      e.status === 'Contacted' ||
      e.status === 'In Discussion'
  ).length;
  const totalClientsCount = clients.length;
  const confirmedProjectsCount = projects.filter(
    (p) => p.status === 'Confirmed'
  ).length;
  const activeProjectsCount = projects.filter((p) => p.status === 'Active').length;
  const completedProjectsCount = projects.filter(
    (p) => p.status === 'Completed'
  ).length;
  const cancelledProjectsCount = projects.filter(
    (p) => p.status === 'Cancelled'
  ).length;
  const totalRevenueReceived = payments.reduce((sum, p) => sum + p.amountInr, 0);
  const pendingPaymentsTotal = projects
    .filter((p) => p.status !== 'Cancelled')
    .reduce((sum, proj) => {
      const paidForProj = payments
        .filter((pay) => pay.projectId === proj.id)
        .reduce((s, pay) => s + pay.amountInr, 0);
      return sum + Math.max(0, proj.agreedAmountInr - paidForProj);
    }, 0);
  const nowDate = new Date();
  const currentMonthPrefix = `${nowDate.getFullYear()}-${String(
    nowDate.getMonth() + 1
  ).padStart(2, '0')}`;
  const thisMonthRevenue = payments
    .filter((p) => p.paymentDate.startsWith(currentMonthPrefix))
    .reduce((sum, p) => sum + p.amountInr, 0);

  const sidebarItems: {
    key: SidebarSection;
    label: string;
    icon: typeof LayoutDashboard;
  }[] = [
    { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'enquiries', label: 'Enquiries', icon: Inbox },
    { key: 'clients', label: 'Clients', icon: Users },
    { key: 'projects', label: 'Projects', icon: Briefcase },
    { key: 'payments', label: 'Payments & Revenue', icon: IndianRupee },
    { key: 'portfolio', label: 'Portfolio', icon: FolderKanban },
    { key: 'services', label: 'Services', icon: Wrench },
    { key: 'pricing', label: 'Pricing', icon: CreditCard },
    { key: 'content', label: 'Website Content', icon: FileText },
    { key: 'settings', label: 'Settings & SEO', icon: Settings },
    { key: 'backup', label: 'Backup & Restore', icon: History },
    { key: 'profile', label: 'Admin Profile', icon: UserCheck },
  ];

  return (
    <div className="min-h-screen bg-[#05070C] text-[#F8FAFC] flex flex-col lg:flex-row">
      {/* Left Sidebar Navigation */}
      <aside className="w-full lg:w-64 shrink-0 bg-[#0C111D] border-b lg:border-b-0 lg:border-r border-white/10 flex flex-col justify-between print:hidden">
        <div>
          <div className="h-16 px-5 border-b border-white/10 flex items-center justify-between">
            <span className="font-display text-base font-bold tracking-tight text-white">
              {AGENCY_CONFIG.brandName}
            </span>
          </div>

          <nav
            aria-label="Admin Dashboard Navigation"
            className="p-3 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-x-visible"
          >
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveSection(item.key)}
                  className={`flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#94A3B8] hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-3 border-t border-white/10 hidden lg:flex flex-col gap-2">
          <button
            type="button"
            onClick={onBackToSite}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-white/10 text-[#94A3B8] hover:text-white hover:border-white/25 cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>View Live Website</span>
          </button>
          <button
            type="button"
            onClick={() => void onLogout()}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium rounded-lg text-red-300 hover:bg-red-950/30 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar with Auto-Save Status Indicator */}
        <header className="h-16 px-4 sm:px-8 border-b border-white/10 bg-[#05070C] flex items-center justify-between gap-4 print:hidden">
          <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
            <span className="text-[#94A3B8] hidden sm:inline">Admin</span>
            <span className="text-white/25 hidden sm:inline">/</span>
            <span className="font-semibold text-white truncate">
              {sidebarItems.find((i) => i.key === activeSection)?.label}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-2 text-xs font-mono"
            >
              {autoSaveState === 'saving' && (
                <span className="inline-flex items-center gap-1.5 text-[#60A5FA]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving...</span>
                </span>
              )}
              {autoSaveState === 'saved' && (
                <span className="inline-flex items-center gap-1.5 text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Saved</span>
                </span>
              )}
              {autoSaveState === 'failed' && (
                <span className="inline-flex items-center gap-1.5 text-red-400">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>Save Failed</span>
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={onBackToSite}
              className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-white/15 text-[#94A3B8]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Site</span>
            </button>
            <button
              type="button"
              onClick={() => void onLogout()}
              className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-red-500/30 text-red-300"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 space-y-6 max-w-6xl w-full print:p-0">
          {!hasFirebaseSession && (
            <div className="rounded-xl bg-amber-950/30 border border-amber-500/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-amber-200 leading-relaxed print:hidden">
              <div>
                <strong>Firebase Session Required for Live Database Operations:</strong>{' '}
                You authenticated via the server password session. Connect your authorized Google account to load enquiries, clients, projects, payments, and save updates to Firestore.
              </div>
              <button
                type="button"
                disabled={linkingGoogle}
                onClick={async () => {
                  setLinkingGoogle(true);
                  const res = await onConnectFirebaseGoogle();
                  setLinkingGoogle(false);
                  if (!res.ok && res.error) {
                    setSaveErrorDetail(res.error);
                  }
                }}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white shrink-0 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {linkingGoogle ? 'Connecting...' : 'Connect Google (Firebase Auth)'}
                </span>
              </button>
            </div>
          )}

          {saveErrorDetail && (
            <div className="rounded-xl bg-red-950/40 border border-red-500/40 p-4 text-xs text-red-200 print:hidden">
              {saveErrorDetail}
            </div>
          )}

          {/* 1. BUSINESS OVERVIEW & ANALYTICS DASHBOARD */}
          {activeSection === 'dashboard' && (
            <div className="space-y-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-white">
                    Business Management Overview
                  </h1>
                  <p className="text-sm text-[#94A3B8] mt-1">
                    Signed in as <span className="text-white">{adminEmail}</span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={!hasFirebaseSession}
                    onClick={() => {
                      void loadEnquiries();
                      void loadCrmData();
                      void loadAdminMetadata();
                    }}
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-white/15 bg-[#0C111D] hover:border-[#60A5FA] disabled:opacity-50 text-white cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Refresh Metrics</span>
                  </button>
                  <button
                    type="button"
                    disabled={!hasFirebaseSession}
                    onClick={() => void handleSyncDefaults()}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-white/15 bg-[#0C111D] hover:border-[#60A5FA] disabled:opacity-50 text-white cursor-pointer"
                  >
                    <Database className="w-4 h-4 text-[#60A5FA]" />
                    <span>Sync Catalog Defaults</span>
                  </button>
                </div>
              </div>

              {/* 11 Real KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    label: 'Total Enquiries',
                    value: String(totalEnquiries),
                    tone: 'text-white',
                  },
                  {
                    label: 'New Enquiries',
                    value: String(newEnquiriesCount),
                    tone: 'text-[#60A5FA]',
                  },
                  {
                    label: 'Pending Enquiries',
                    value: String(pendingEnquiriesCount),
                    tone: 'text-amber-300',
                  },
                  {
                    label: 'Total Clients',
                    value: String(totalClientsCount),
                    tone: 'text-white',
                  },
                  {
                    label: 'Confirmed Projects',
                    value: String(confirmedProjectsCount),
                    tone: 'text-[#60A5FA]',
                  },
                  {
                    label: 'Active Projects',
                    value: String(activeProjectsCount),
                    tone: 'text-white',
                  },
                  {
                    label: 'Completed Projects',
                    value: String(completedProjectsCount),
                    tone: 'text-emerald-400',
                  },
                  {
                    label: 'Cancelled Projects',
                    value: String(cancelledProjectsCount),
                    tone: 'text-red-400',
                  },
                  {
                    label: 'Total Revenue Received',
                    value: formatCurrencyInr(totalRevenueReceived),
                    tone: 'text-emerald-400',
                  },
                  {
                    label: 'Pending Payments',
                    value: formatCurrencyInr(pendingPaymentsTotal),
                    tone: 'text-amber-300',
                  },
                  {
                    label: "This Month's Revenue",
                    value: formatCurrencyInr(thisMonthRevenue),
                    tone: 'text-[#60A5FA]',
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="bg-[#0C111D] border border-white/10 rounded-xl p-5"
                  >
                    <p className="text-xs font-mono text-[#94A3B8]">{stat.label}</p>
                    <p
                      className={`font-display text-2xl sm:text-3xl font-bold tabular-nums mt-2 ${stat.tone}`}
                    >
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* 4 Interactive Charts */}
              <AdminCharts
                enquiries={enquiries}
                projects={projects}
                payments={payments}
              />

              {/* Latest Enquiries Preview on Overview */}
              <div className="bg-[#0C111D] border border-white/10 rounded-2xl p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="font-display text-lg font-bold text-white">
                      Latest Customer Enquiries
                    </h2>
                    <p className="text-xs text-[#94A3B8] mt-0.5">
                      Live incoming project leads sorted newest first ({totalEnquiries} total)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveSection('enquiries')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer"
                  >
                    <Inbox className="w-3.5 h-3.5" />
                    <span>Manage All Enquiries</span>
                  </button>
                </div>

                {enquiries.length === 0 ? (
                  <p className="text-sm text-[#94A3B8]">
                    {hasFirebaseSession
                      ? 'No enquiries received yet. New enquiries from the public website appear here automatically.'
                      : 'Connect your authorized Google account above to view live Firestore enquiries.'}
                  </p>
                ) : (
                  <div className="divide-y divide-white/10">
                    {enquiries.slice(0, 5).map((enq) => (
                      <button
                        key={enq.id}
                        type="button"
                        onClick={() => {
                          selectedEnquiryIdRef.current = enq.id;
                          enquiryDraftDirtyRef.current = false;
                          setSelectedEnquiry(enq);
                          setNotesDraft(enq.adminNotes);
                          setStatusDraft(enq.status);
                          setActiveSection('enquiries');
                        }}
                        className="w-full py-3.5 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-white/[0.03] px-2 -mx-2 rounded-lg transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-sm text-white">
                              {enq.fullName}
                            </span>
                            <span className="text-xs text-[#94A3B8]">
                              · {enq.businessName}
                            </span>
                            <span className="text-xs font-mono text-[#60A5FA]">
                              {enq.status}
                            </span>
                          </div>
                          <p className="text-xs text-[#94A3B8] mt-0.5 truncate">
                            {enq.websiteType} · {enq.budget} · {enq.phone} · {enq.email}
                          </p>
                        </div>
                        <span className="text-xs font-mono tabular-nums text-[#64748B] shrink-0">
                          {enq.createdAtLabel}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent Activity Feed */}
              <div className="bg-[#0C111D] border border-white/10 rounded-2xl p-6">
                <h2 className="font-display text-lg font-bold text-white mb-4">
                  Recent Admin Activity Logs
                </h2>
                {activityLogs.length === 0 ? (
                  <p className="text-sm text-[#94A3B8]">
                    Activity logs appear here automatically as you manage enquiries,
                    clients, projects, payments, content, and backups.
                  </p>
                ) : (
                  <div className="divide-y divide-white/10">
                    {activityLogs.slice(0, 8).map((log) => (
                      <div
                        key={log.id}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                      >
                        <div>
                          <span className="font-semibold text-white">
                            {log.action}
                          </span>
                          <span className="text-[#94A3B8]">
                            {' '}
                            · {log.section} — {log.summary}
                          </span>
                        </div>
                        <span className="text-xs font-mono tabular-nums text-[#64748B] shrink-0">
                          {log.createdAtLabel}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 2. ENQUIRIES MANAGEMENT + 1-CLICK CONVERT TO CLIENT & PROJECT */}
          {activeSection === 'enquiries' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-white">
                    Enquiry Management
                  </h1>
                  <p className="text-xs text-[#94A3B8] mt-1">
                    Live Firestore sync &amp; 5-second auto-refresh enabled · Showing{' '}
                    <span className="text-white tabular-nums">
                      {filteredEnquiries.length}
                    </span>{' '}
                    of{' '}
                    <span className="text-white tabular-nums">
                      {enquiries.length}
                    </span>{' '}
                    enquiries
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    disabled={!hasFirebaseSession}
                    onClick={() => void loadEnquiries()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-white/15 bg-[#0C111D] text-white hover:border-[#60A5FA] disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Refresh</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    disabled={filteredEnquiries.length === 0}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV</span>
                  </button>
                </div>
              </div>

              {enquiriesError && (
                <div
                  role="alert"
                  className="rounded-xl bg-red-950/40 border border-red-500/40 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-red-200"
                >
                  <span>{enquiriesError}</span>
                  <button
                    type="button"
                    onClick={() => void loadEnquiries()}
                    className="px-3 py-1.5 rounded-lg bg-red-900/60 hover:bg-red-800/80 text-white font-semibold cursor-pointer"
                  >
                    Retry Sync
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 bg-[#0C111D] border border-white/10 rounded-2xl overflow-hidden">
                  <div className="p-4 border-b border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="relative sm:col-span-2">
                      <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Search by client name, business, email, phone, service, or message..."
                        className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white focus:outline-none focus:border-[#60A5FA]"
                      />
                    </div>
                    <select
                      value={statusFilter}
                      onChange={(e) =>
                        setStatusFilter(e.target.value as 'all' | EnquiryStatus)
                      }
                      className="px-3 py-2 text-xs rounded-lg bg-[#05070C] border border-white/15 text-white"
                    >
                      <option value="all">All Statuses</option>
                      <option value="New">New</option>
                      <option value="Contacted">Contacted</option>
                      <option value="In Discussion">In Discussion</option>
                      <option value="Converted">Converted</option>
                      <option value="Completed">Completed</option>
                      <option value="Rejected">Rejected</option>
                    </select>
                    <select
                      value={dateFilter}
                      onChange={(e) =>
                        setDateFilter(
                          e.target.value as 'all' | 'today' | '7d' | '30d'
                        )
                      }
                      className="px-3 py-2 text-xs rounded-lg bg-[#05070C] border border-white/15 text-white"
                    >
                      <option value="all">All Dates</option>
                      <option value="today">Today</option>
                      <option value="7d">Last 7 Days</option>
                      <option value="30d">Last 30 Days</option>
                    </select>
                    <select
                      value={serviceFilter}
                      onChange={(e) => setServiceFilter(e.target.value)}
                      className="sm:col-span-2 px-3 py-2 text-xs rounded-lg bg-[#05070C] border border-white/15 text-white"
                    >
                      <option value="all">All Services</option>
                      {availableServiceFilterOptions.map((title) => (
                        <option key={title} value={title}>
                          {title}
                        </option>
                      ))}
                    </select>
                  </div>

                  {!hasFirebaseSession ? (
                    <div className="p-8 text-center space-y-3">
                      <p className="text-sm text-amber-200">
                        Connect your authorized Google account to load live Firestore enquiries.
                      </p>
                      <button
                        type="button"
                        disabled={linkingGoogle}
                        onClick={async () => {
                          setLinkingGoogle(true);
                          const res = await onConnectFirebaseGoogle();
                          setLinkingGoogle(false);
                          if (!res.ok && res.error) {
                            setSaveErrorDetail(res.error);
                          }
                        }}
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>
                          {linkingGoogle
                            ? 'Connecting...'
                            : 'Connect Google (Firebase Auth)'}
                        </span>
                      </button>
                    </div>
                  ) : enquiriesLoading && enquiries.length === 0 ? (
                    <div className="p-8 text-center text-sm text-[#94A3B8]">
                      Loading enquiries...
                    </div>
                  ) : filteredEnquiries.length === 0 ? (
                    <div className="p-8 text-center text-sm text-[#94A3B8]">
                      {enquiries.length === 0
                        ? 'No enquiries received yet. New website enquiries appear automatically.'
                        : 'No enquiries match your current search or filter criteria.'}
                    </div>
                  ) : (
                    <div className="divide-y divide-white/10 max-h-[620px] overflow-y-auto">
                      {filteredEnquiries.map((enq) => {
                        const selected = selectedEnquiry?.id === enq.id;
                        return (
                          <button
                            key={enq.id}
                            type="button"
                            onClick={() => {
                              selectedEnquiryIdRef.current = enq.id;
                              enquiryDraftDirtyRef.current = false;
                              setSelectedEnquiry(enq);
                              setNotesDraft(enq.adminNotes);
                              setStatusDraft(enq.status);
                            }}
                            className={`w-full text-left p-4 transition-colors cursor-pointer space-y-1.5 ${
                              selected ? 'bg-[#2563EB]/15' : 'hover:bg-white/5'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <span className="font-semibold text-sm text-white truncate">
                                {enq.fullName} · {enq.businessName}
                              </span>
                              <span className="text-xs font-mono text-[#60A5FA] shrink-0">
                                {enq.status}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#CBD5E1]">
                              <span>{enq.websiteType}</span>
                              <span aria-hidden="true" className="text-white/30">
                                ·
                              </span>
                              <span className="tabular-nums text-[#60A5FA]">
                                {enq.budget}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#94A3B8]">
                              <span className="tabular-nums">{enq.phone}</span>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{enq.email}</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                {enq.createdDateLabel} {enq.createdTimeLabel}
                              </span>
                            </div>
                            {enq.projectDetails && (
                              <p className="text-xs text-[#94A3B8] line-clamp-1">
                                {enq.projectDetails}
                              </p>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Enquiry Details & Conversion */}
                <div className="lg:col-span-5 bg-[#0C111D] border border-white/10 rounded-2xl p-6">
                  {selectedEnquiry ? (
                    <form onSubmit={handleUpdateEnquiry} className="space-y-4">
                      <div className="flex items-start justify-between gap-3 pb-4 border-b border-white/10">
                        <div>
                          <h2 className="font-display text-lg font-bold text-white">
                            {selectedEnquiry.fullName}
                          </h2>
                          <p className="text-sm text-[#94A3B8]">
                            {selectedEnquiry.businessName}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteEnquiry(selectedEnquiry)}
                          aria-label="Delete enquiry"
                          className="p-2 rounded-lg text-[#94A3B8] hover:text-red-400 hover:bg-red-950/30 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <dl className="space-y-3 text-sm">
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <dt className="text-xs font-mono text-[#94A3B8]">
                              ENQUIRY DATE
                            </dt>
                            <dd className="text-white mt-0.5 tabular-nums">
                              {selectedEnquiry.createdDateLabel}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs font-mono text-[#94A3B8]">
                              ENQUIRY TIME
                            </dt>
                            <dd className="text-white mt-0.5 tabular-nums">
                              {selectedEnquiry.createdTimeLabel}
                            </dd>
                          </div>
                        </div>

                        <div>
                          <dt className="text-xs font-mono text-[#94A3B8]">
                            WEBSITE TYPE &amp; BUDGET
                          </dt>
                          <dd className="text-white mt-0.5 tabular-nums">
                            {selectedEnquiry.websiteType} · {selectedEnquiry.budget}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs font-mono text-[#94A3B8]">
                            REQUIRED SERVICES
                          </dt>
                          <dd className="text-[#CBD5E1] text-xs mt-0.5">
                            {selectedEnquiry.requiredServices.join(' · ')}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs font-mono text-[#94A3B8]">
                            CONTACT DETAILS
                          </dt>
                          <dd className="text-white mt-0.5 space-y-0.5">
                            <div>
                              <a
                                href={`mailto:${selectedEnquiry.email}`}
                                className="hover:text-[#60A5FA] break-all"
                              >
                                {selectedEnquiry.email}
                              </a>
                            </div>
                            <div className="tabular-nums">
                              <a
                                href={`tel:${selectedEnquiry.phone.replace(/\s+/g, '')}`}
                                className="hover:text-[#60A5FA]"
                              >
                                {selectedEnquiry.phone}
                              </a>
                            </div>
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs font-mono text-[#94A3B8]">
                            PROJECT DESCRIPTION
                          </dt>
                          <dd className="text-[#CBD5E1] mt-1 leading-relaxed bg-[#05070C] border border-white/10 rounded-lg p-3 text-xs">
                            {selectedEnquiry.projectDetails}
                          </dd>
                        </div>
                      </dl>

                      <div>
                        <label className="block text-xs font-mono text-[#94A3B8] mb-1.5">
                          ENQUIRY STATUS
                        </label>
                        <select
                          value={statusDraft}
                          onChange={(e) => {
                            enquiryDraftDirtyRef.current = true;
                            setStatusDraft(e.target.value as EnquiryStatus);
                          }}
                          className="w-full px-3 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                        >
                          <option value="New">New</option>
                          <option value="Contacted">Contacted</option>
                          <option value="In Discussion">In Discussion</option>
                          <option value="Converted">Converted</option>
                          <option value="Completed">Completed</option>
                          <option value="Rejected">Rejected</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-mono text-[#94A3B8] mb-1.5">
                          ADMIN NOTES
                        </label>
                        <textarea
                          rows={3}
                          maxLength={VALIDATION_LIMITS.adminNotes.max}
                          value={notesDraft}
                          onChange={(e) => {
                            enquiryDraftDirtyRef.current = true;
                            setNotesDraft(e.target.value);
                          }}
                          placeholder="Add follow-up notes or quotation details..."
                          className="w-full px-3 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 pt-2">
                        <button
                          type="submit"
                          className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer"
                        >
                          Save Update
                        </button>
                        {!selectedEnquiry.convertedProjectId && (
                          <button
                            type="button"
                            onClick={() => openConvertEnquiryModal(selectedEnquiry)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                          >
                            <ArrowRightLeft className="w-3.5 h-3.5" />
                            <span>Convert to Client &amp; Project</span>
                          </button>
                        )}
                        <a
                          href={buildWhatsAppUrl(
                            `Hello ${selectedEnquiry.fullName}, thank you for contacting ANKIT WEB STUDIO regarding ${selectedEnquiry.websiteType} for ${selectedEnquiry.businessName}.`,
                            selectedEnquiry.phone
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-white/15 hover:border-[#60A5FA] text-white"
                        >
                          <MessageCircle className="w-3.5 h-3.5 text-[#60A5FA]" />
                          <span>WhatsApp</span>
                        </a>
                        <a
                          href={`mailto:${selectedEnquiry.email}?subject=${encodeURIComponent(
                            `Re: Your Website Enquiry — ANKIT WEB STUDIO`
                          )}`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-white/15 text-[#94A3B8] hover:text-white"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>Email</span>
                        </a>
                      </div>

                      {selectedEnquiry.convertedProjectId && (
                        <p className="text-xs text-emerald-400 pt-1">
                          Converted to Client &amp; Project ({selectedEnquiry.convertedProjectId}).
                        </p>
                      )}
                    </form>
                  ) : (
                    <p className="text-sm text-[#94A3B8]">
                      Select an enquiry from the list to inspect full details, update
                      status, or convert it to a Client &amp; Project.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 3. CLIENTS MANAGEMENT */}
          {activeSection === 'clients' && (
            <AdminClientsSection
              hasFirebaseSession={hasFirebaseSession}
              clients={clients}
              projects={projects}
              payments={payments}
              loading={crmLoading}
              onRefreshCrm={loadCrmData}
              onLogActivity={logActivity}
              onAutoSaveChange={handleAutoSaveChange}
            />
          )}

          {/* 4. PROJECTS MANAGEMENT */}
          {activeSection === 'projects' && (
            <AdminProjectsSection
              hasFirebaseSession={hasFirebaseSession}
              clients={clients}
              projects={projects}
              payments={payments}
              loading={crmLoading}
              onRefreshCrm={loadCrmData}
              onLogActivity={logActivity}
              onAutoSaveChange={handleAutoSaveChange}
            />
          )}

          {/* 5. PAYMENTS & REVENUE */}
          {activeSection === 'payments' && (
            <AdminPaymentsSection
              hasFirebaseSession={hasFirebaseSession}
              clients={clients}
              projects={projects}
              payments={payments}
              loading={crmLoading}
              onRefreshCrm={loadCrmData}
              onLogActivity={logActivity}
              onAutoSaveChange={handleAutoSaveChange}
            />
          )}

          {/* 6. PORTFOLIO MANAGEMENT */}
          {activeSection === 'portfolio' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 space-y-4">
                <h1 className="font-display text-2xl font-bold text-white">
                  Portfolio Projects
                </h1>
                {portfolio.map((item) => (
                  <div
                    key={item.id}
                    className="bg-[#0C111D] border border-white/10 rounded-2xl p-5 flex items-start justify-between gap-4"
                  >
                    <div className="flex items-start gap-4">
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-20 h-16 rounded-lg object-cover border border-white/10 shrink-0"
                      />
                      <div>
                        <div className="text-xs font-mono text-[#60A5FA] mb-1">
                          {item.isConcept ? 'Concept Design' : 'Live Project'} ·{' '}
                          {item.category}
                        </div>
                        <h3 className="font-display text-base font-bold text-white">
                          {item.name}
                        </h3>
                        <p className="text-xs text-[#94A3B8] mt-1">
                          {item.description}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProjectId(item.id);
                          setProjName(item.name);
                          setProjCategory(item.category);
                          setProjDesc(item.description);
                          setProjImage(item.imageUrl);
                          setProjLiveUrl(item.liveUrl || '');
                          setProjIsConcept(item.isConcept);
                          setProjFeatured(item.featured);
                        }}
                        aria-label={`Edit ${item.name}`}
                        className="p-2 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/5 cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeletePortfolio(item.id, item.name)}
                        aria-label={`Delete ${item.name}`}
                        className="p-2 rounded-lg text-[#94A3B8] hover:text-red-400 hover:bg-red-950/30 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleSavePortfolioProject}
                className="lg:col-span-5 bg-[#0C111D] border border-white/10 rounded-2xl p-6 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold text-white">
                    {editingProjectId ? 'Edit Project' : 'Add Portfolio Project'}
                  </h2>
                  {editingProjectId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingProjectId(null);
                        setProjName('');
                        setProjCategory('');
                        setProjDesc('');
                        setProjLiveUrl('');
                      }}
                      className="text-xs text-[#94A3B8] hover:text-white cursor-pointer"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={projName}
                  onChange={(e) => setProjName(e.target.value)}
                  placeholder="Project Name"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                />
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={projCategory}
                  onChange={(e) => setProjCategory(e.target.value)}
                  placeholder="Category (e.g. Restaurant Website)"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                />
                <textarea
                  rows={3}
                  required
                  minLength={10}
                  maxLength={500}
                  value={projDesc}
                  onChange={(e) => setProjDesc(e.target.value)}
                  placeholder="Short project description..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                />

                <div className="space-y-2">
                  <label className="block text-xs font-mono text-[#94A3B8]">
                    PROJECT IMAGE (UPLOAD TO FIREBASE STORAGE OR URL)
                  </label>
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-white/15 bg-[#05070C] hover:border-[#60A5FA] text-white cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#60A5FA]" />
                    <span>
                      {uploadingImage ? 'Uploading...' : 'Upload Image (JPG/PNG/WebP)'}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleProjectImageUpload}
                      className="hidden"
                    />
                  </label>
                  {uploadFeedback && (
                    <p className="text-xs text-[#60A5FA]">{uploadFeedback}</p>
                  )}
                  <input
                    type="text"
                    required
                    value={projImage}
                    onChange={(e) => setProjImage(e.target.value)}
                    placeholder="Image URL"
                    className="w-full px-3.5 py-2 text-xs rounded-lg bg-[#05070C] border border-white/15 text-white"
                  />
                </div>

                <input
                  type="url"
                  value={projLiveUrl}
                  onChange={(e) => setProjLiveUrl(e.target.value)}
                  placeholder="Live URL (optional)"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                />

                <div className="flex flex-wrap gap-4 text-xs text-[#94A3B8]">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={projIsConcept}
                      onChange={(e) => setProjIsConcept(e.target.checked)}
                    />
                    <span>Concept Design</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={projFeatured}
                      onChange={(e) => setProjFeatured(e.target.checked)}
                    />
                    <span>Featured Project</span>
                  </label>
                </div>

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>
                    {editingProjectId ? 'Save Project Changes' : 'Add Project'}
                  </span>
                </button>
              </form>
            </div>
          )}

          {/* 7. SERVICES MANAGEMENT */}
          {activeSection === 'services' && (
            <div className="space-y-4">
              <h1 className="font-display text-2xl font-bold text-white">
                Services Management
              </h1>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {services.map((srv) => {
                  const isEditing = editingServiceId === srv.id;
                  return (
                    <div
                      key={srv.id}
                      className="bg-[#0C111D] border border-white/10 rounded-2xl p-5 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="font-display text-base font-bold text-white">
                          {srv.title}
                        </h3>
                        {!isEditing && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingServiceId(srv.id);
                              setServiceTitleDraft(srv.title);
                              setServiceDescDraft(srv.description);
                              setServiceIncludedDraft(srv.includedFeatures.join('\n'));
                              setServiceAddonsDraft(srv.optionalAddons.join('\n'));
                            }}
                            className="text-xs font-medium text-[#60A5FA] hover:underline cursor-pointer"
                          >
                            Edit Service
                          </button>
                        )}
                      </div>

                      {isEditing ? (
                        <div className="space-y-3">
                          <input
                            type="text"
                            value={serviceTitleDraft}
                            onChange={(e) => setServiceTitleDraft(e.target.value)}
                            className="w-full px-3 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                          />
                          <textarea
                            rows={2}
                            value={serviceDescDraft}
                            onChange={(e) => setServiceDescDraft(e.target.value)}
                            className="w-full px-3 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                          />
                          <div>
                            <label className="block text-[11px] font-mono text-[#94A3B8] mb-1">
                              INCLUDED FEATURES (1 PER LINE, MAX 8)
                            </label>
                            <textarea
                              rows={3}
                              value={serviceIncludedDraft}
                              onChange={(e) => setServiceIncludedDraft(e.target.value)}
                              className="w-full px-3 py-2 text-xs rounded-lg bg-[#05070C] border border-white/15 text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-mono text-[#94A3B8] mb-1">
                              OPTIONAL ADD-ONS (1 PER LINE, MAX 6)
                            </label>
                            <textarea
                              rows={2}
                              value={serviceAddonsDraft}
                              onChange={(e) => setServiceAddonsDraft(e.target.value)}
                              className="w-full px-3 py-2 text-xs rounded-lg bg-[#05070C] border border-white/15 text-white"
                            />
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleSaveService(srv)}
                              className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-[#2563EB] text-white cursor-pointer"
                            >
                              Save Service
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingServiceId(null)}
                              className="px-3 py-1.5 text-xs text-[#94A3B8] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-sm text-[#94A3B8]">{srv.description}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 8. PRICING MANAGEMENT */}
          {activeSection === 'pricing' && (
            <div className="space-y-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-white">
                  Pricing Management
                </h1>
                <p className="text-xs text-[#94A3B8] mt-1">
                  Minimum package price rule: ₹10,000 (enforced in both UI and
                  Firestore security rules).
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {pricing.map((pkg) => {
                  const isEditing = editingPriceId === pkg.id;
                  return (
                    <div
                      key={pkg.id}
                      className="bg-[#0C111D] border border-white/10 rounded-2xl p-6 space-y-4"
                    >
                      <div>
                        <h3 className="font-display text-lg font-bold text-white">
                          {pkg.name}
                        </h3>
                        <p className="text-xs text-[#94A3B8] mt-1">{pkg.audience}</p>
                      </div>

                      {isEditing ? (
                        <div className="space-y-3">
                          <input
                            type="text"
                            value={priceNameDraft}
                            onChange={(e) => setPriceNameDraft(e.target.value)}
                            className="w-full px-3 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                          />
                          <div>
                            <label className="block text-[11px] font-mono text-[#94A3B8] mb-1">
                              STARTING PRICE INR (MIN ₹10,000)
                            </label>
                            <input
                              type="number"
                              min={10000}
                              step={500}
                              value={priceAmountDraft}
                              onChange={(e) =>
                                setPriceAmountDraft(Number(e.target.value))
                              }
                              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-[#05070C] border border-white/15 text-white"
                            />
                          </div>
                          <input
                            type="text"
                            value={priceAudienceDraft}
                            onChange={(e) => setPriceAudienceDraft(e.target.value)}
                            placeholder="Target audience"
                            className="w-full px-3 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                          />
                          <div>
                            <label className="block text-[11px] font-mono text-[#94A3B8] mb-1">
                              INCLUDED FEATURES (1 PER LINE)
                            </label>
                            <textarea
                              rows={4}
                              value={priceFeaturesDraft}
                              onChange={(e) => setPriceFeaturesDraft(e.target.value)}
                              className="w-full px-3 py-2 text-xs rounded-lg bg-[#05070C] border border-white/15 text-white"
                            />
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleSavePricing(pkg)}
                              className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#2563EB] text-white cursor-pointer"
                            >
                              Save Package
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPriceId(null)}
                              className="px-3 py-1.5 text-xs text-[#94A3B8] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between pt-2 border-t border-white/10">
                          <span className="font-display text-2xl font-bold tabular-nums text-white">
                            {formatInr(pkg.priceInr)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPriceId(pkg.id);
                              setPriceNameDraft(pkg.name);
                              setPriceAmountDraft(pkg.priceInr);
                              setPriceAudienceDraft(pkg.audience);
                              setPriceFeaturesDraft(pkg.features.join('\n'));
                            }}
                            className="text-xs font-medium text-[#60A5FA] hover:underline cursor-pointer"
                          >
                            Edit Package
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 9. WEBSITE CONTENT */}
          {activeSection === 'content' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-white">
                    Website Content Management
                  </h1>
                  <p className="text-xs text-[#94A3B8] mt-1">
                    Changes automatically save permanently to Firestore and update
                    the live site.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void saveWebsiteContentToFirestore(
                      contentDraft,
                      'Manual content save'
                    )
                  }
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer"
                >
                  Save Now
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-[#0C111D] border border-white/10 rounded-2xl p-6 space-y-4">
                  <h2 className="font-display text-lg font-bold text-white">
                    Hero Section Copy
                  </h2>
                  <div>
                    <label className="block text-xs text-[#94A3B8] mb-1">
                      Greeting Line
                    </label>
                    <input
                      type="text"
                      value={contentDraft.heroGreeting}
                      onChange={(e) =>
                        updateContentField('heroGreeting', e.target.value)
                      }
                      className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#94A3B8] mb-1">
                      Hero Main Title
                    </label>
                    <input
                      type="text"
                      value={contentDraft.heroTitle}
                      onChange={(e) =>
                        updateContentField('heroTitle', e.target.value)
                      }
                      className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#94A3B8] mb-1">
                      Role Title
                    </label>
                    <input
                      type="text"
                      value={contentDraft.heroRole}
                      onChange={(e) =>
                        updateContentField('heroRole', e.target.value)
                      }
                      className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#94A3B8] mb-1">
                      Hero Description
                    </label>
                    <textarea
                      rows={3}
                      value={contentDraft.heroSubtitle}
                      onChange={(e) =>
                        updateContentField('heroSubtitle', e.target.value)
                      }
                      className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                    />
                  </div>
                </div>

                <div className="bg-[#0C111D] border border-white/10 rounded-2xl p-6 space-y-4">
                  <h2 className="font-display text-lg font-bold text-white">
                    About Section Copy
                  </h2>
                  <div>
                    <label className="block text-xs text-[#94A3B8] mb-1">
                      About Heading
                    </label>
                    <input
                      type="text"
                      value={contentDraft.aboutHeading}
                      onChange={(e) =>
                        updateContentField('aboutHeading', e.target.value)
                      }
                      className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#94A3B8] mb-1">
                      Primary Paragraph
                    </label>
                    <textarea
                      rows={3}
                      value={contentDraft.aboutParagraph1}
                      onChange={(e) =>
                        updateContentField('aboutParagraph1', e.target.value)
                      }
                      className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#94A3B8] mb-1">
                      Secondary Paragraph
                    </label>
                    <textarea
                      rows={3}
                      value={contentDraft.aboutParagraph2}
                      onChange={(e) =>
                        updateContentField('aboutParagraph2', e.target.value)
                      }
                      className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                    />
                  </div>
                </div>

                {/* Verified Testimonials Manager */}
                <div className="bg-[#0C111D] border border-white/10 rounded-2xl p-6 space-y-4">
                  <h2 className="font-display text-lg font-bold text-white">
                    Client Testimonials ({contentDraft.testimonials.length})
                  </h2>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {contentDraft.testimonials.map((t) => (
                      <div
                        key={t.id}
                        className="p-3 rounded-lg bg-[#05070C] border border-white/10 flex items-start justify-between gap-2 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-white">
                            {t.clientName} · {t.businessRole}
                          </p>
                          <p className="text-[#94A3B8] mt-1">{t.quote}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            updateContentField(
                              'testimonials',
                              contentDraft.testimonials.filter((x) => x.id !== t.id),
                              true
                            )
                          }
                          className="text-[#94A3B8] hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-2 pt-2 border-t border-white/10">
                    <input
                      type="text"
                      value={newTestimonialName}
                      onChange={(e) => setNewTestimonialName(e.target.value)}
                      placeholder="Client Name"
                      className="w-full px-3 py-2 text-xs rounded-lg bg-[#05070C] border border-white/15 text-white"
                    />
                    <input
                      type="text"
                      value={newTestimonialRole}
                      onChange={(e) => setNewTestimonialRole(e.target.value)}
                      placeholder="Business / Role"
                      className="w-full px-3 py-2 text-xs rounded-lg bg-[#05070C] border border-white/15 text-white"
                    />
                    <textarea
                      rows={2}
                      value={newTestimonialQuote}
                      onChange={(e) => setNewTestimonialQuote(e.target.value)}
                      placeholder="Verified client quote..."
                      className="w-full px-3 py-2 text-xs rounded-lg bg-[#05070C] border border-white/15 text-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          !newTestimonialName.trim() ||
                          !newTestimonialQuote.trim()
                        ) {
                          return;
                        }
                        const nextItem: TestimonialItem = {
                          id: `tst_${Date.now()}`,
                          clientName: newTestimonialName.trim(),
                          businessRole: newTestimonialRole.trim() || 'Client',
                          quote: newTestimonialQuote.trim(),
                        };
                        updateContentField(
                          'testimonials',
                          [...contentDraft.testimonials, nextItem],
                          true
                        );
                        setNewTestimonialName('');
                        setNewTestimonialRole('');
                        setNewTestimonialQuote('');
                      }}
                      className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#2563EB] text-white cursor-pointer"
                    >
                      Add Verified Testimonial
                    </button>
                  </div>
                </div>

                {/* FAQ Manager */}
                <div className="bg-[#0C111D] border border-white/10 rounded-2xl p-6 space-y-4">
                  <h2 className="font-display text-lg font-bold text-white">
                    Frequently Asked Questions ({contentDraft.faqs.length})
                  </h2>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {contentDraft.faqs.map((f) => (
                      <div
                        key={f.id}
                        className="p-3 rounded-lg bg-[#05070C] border border-white/10 flex items-start justify-between gap-2 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-white">{f.question}</p>
                          <p className="text-[#94A3B8] mt-1">{f.answer}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            updateContentField(
                              'faqs',
                              contentDraft.faqs.filter((x) => x.id !== f.id),
                              true
                            )
                          }
                          className="text-[#94A3B8] hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-2 pt-2 border-t border-white/10">
                    <input
                      type="text"
                      value={newFaqQuestion}
                      onChange={(e) => setNewFaqQuestion(e.target.value)}
                      placeholder="FAQ Question"
                      className="w-full px-3 py-2 text-xs rounded-lg bg-[#05070C] border border-white/15 text-white"
                    />
                    <textarea
                      rows={2}
                      value={newFaqAnswer}
                      onChange={(e) => setNewFaqAnswer(e.target.value)}
                      placeholder="FAQ Answer"
                      className="w-full px-3 py-2 text-xs rounded-lg bg-[#05070C] border border-white/15 text-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newFaqQuestion.trim() || !newFaqAnswer.trim()) return;
                        const nextFaq: FAQItem = {
                          id: `faq_${Date.now()}`,
                          question: newFaqQuestion.trim(),
                          answer: newFaqAnswer.trim(),
                        };
                        updateContentField(
                          'faqs',
                          [...contentDraft.faqs, nextFaq],
                          true
                        );
                        setNewFaqQuestion('');
                        setNewFaqAnswer('');
                      }}
                      className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#2563EB] text-white cursor-pointer"
                    >
                      Add FAQ Item
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 10. WEBSITE SETTINGS */}
          {activeSection === 'settings' && (
            <div className="space-y-6">
              <h1 className="font-display text-2xl font-bold text-white">
                Website Settings &amp; SEO
              </h1>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-[#0C111D] border border-white/10 rounded-2xl p-6 space-y-4">
                  <h2 className="font-display text-lg font-bold text-white">
                    Contact, Social &amp; Branding
                  </h2>
                  <input
                    type="text"
                    value={contentDraft.brandName}
                    onChange={(e) => updateContentField('brandName', e.target.value)}
                    placeholder="Brand Name"
                    className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                  />
                  <input
                    type="text"
                    value={contentDraft.tagline}
                    onChange={(e) => updateContentField('tagline', e.target.value)}
                    placeholder="Tagline"
                    className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                  />
                  <input
                    type="email"
                    value={contentDraft.contactEmail}
                    onChange={(e) =>
                      updateContentField('contactEmail', e.target.value)
                    }
                    placeholder="Contact Email"
                    className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                  />
                  <input
                    type="text"
                    value={contentDraft.contactPhone}
                    onChange={(e) =>
                      updateContentField('contactPhone', e.target.value)
                    }
                    placeholder="Phone Display"
                    className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                  />
                  <input
                    type="text"
                    value={contentDraft.whatsappNumber}
                    onChange={(e) =>
                      updateContentField('whatsappNumber', e.target.value)
                    }
                    placeholder="WhatsApp Number (digits with country code)"
                    className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                  />
                  <input
                    type="text"
                    value={contentDraft.contactAddress}
                    onChange={(e) =>
                      updateContentField('contactAddress', e.target.value)
                    }
                    placeholder="Studio Address"
                    className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                  />
                  <input
                    type="url"
                    value={contentDraft.instagramUrl}
                    onChange={(e) =>
                      updateContentField('instagramUrl', e.target.value)
                    }
                    placeholder="Instagram Profile URL"
                    className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                  />
                </div>

                <div className="space-y-6">
                  <div className="bg-[#0C111D] border border-white/10 rounded-2xl p-6 space-y-4">
                    <h2 className="font-display text-lg font-bold text-white">
                      SEO Metadata
                    </h2>
                    <div>
                      <label className="block text-xs text-[#94A3B8] mb-1">
                        SEO Page Title
                      </label>
                      <input
                        type="text"
                        value={contentDraft.seoTitle}
                        onChange={(e) =>
                          updateContentField('seoTitle', e.target.value)
                        }
                        className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#94A3B8] mb-1">
                        SEO Meta Description
                      </label>
                      <textarea
                        rows={3}
                        value={contentDraft.seoDescription}
                        onChange={(e) =>
                          updateContentField('seoDescription', e.target.value)
                        }
                        className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                      />
                    </div>
                  </div>

                  <div className="bg-[#0C111D] border border-white/10 rounded-2xl p-6 space-y-4">
                    <div className="flex items-center gap-2">
                      <Sliders className="w-4 h-4 text-[#60A5FA]" />
                      <h2 className="font-display text-lg font-bold text-white">
                        Automation Preferences
                      </h2>
                    </div>

                    <label className="flex items-center justify-between gap-3 text-sm cursor-pointer">
                      <span>Permanent Auto-Save in Dashboard</span>
                      <input
                        type="checkbox"
                        checked={settingsDraft.autoSaveEnabled}
                        onChange={(e) => {
                          const next = {
                            ...settingsDraft,
                            autoSaveEnabled: e.target.checked,
                          };
                          setSettingsDraft(next);
                          void persistAdminSettings(next);
                        }}
                      />
                    </label>

                    <label className="flex items-center justify-between gap-3 text-sm cursor-pointer">
                      <span>Email Enquiry Notifications</span>
                      <input
                        type="checkbox"
                        checked={settingsDraft.emailNotificationsEnabled}
                        onChange={(e) => {
                          const next = {
                            ...settingsDraft,
                            emailNotificationsEnabled: e.target.checked,
                          };
                          setSettingsDraft(next);
                          void persistAdminSettings(next);
                        }}
                      />
                    </label>

                    <div>
                      <label className="block text-xs text-[#94A3B8] mb-1">
                        Automatic Firestore Backup Schedule
                      </label>
                      <select
                        value={settingsDraft.autoBackupFrequency}
                        onChange={(e) => {
                          const next = {
                            ...settingsDraft,
                            autoBackupFrequency: e.target
                              .value as AdminSettingsState['autoBackupFrequency'],
                          };
                          setSettingsDraft(next);
                          void persistAdminSettings(next);
                        }}
                        className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                      >
                        <option value="daily">Daily Automatic Backup</option>
                        <option value="weekly">Weekly Automatic Backup</option>
                        <option value="manual">Manual Backups Only</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 11. BACKUP & RESTORE */}
          {activeSection === 'backup' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-white">
                    Backup &amp; Restore
                  </h1>
                  <p className="text-xs text-[#94A3B8] mt-1">
                    Snapshots preserve Website Content, Portfolio, Services,
                    Pricing, and Settings permanently in Firestore.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void createBackupSnapshot(
                      `Manual Backup (${new Date().toLocaleDateString('en-IN')})`,
                      'manual'
                    )
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer"
                >
                  <Database className="w-4 h-4" />
                  <span>Create Backup Now</span>
                </button>
              </div>

              {backupsLoading ? (
                <p className="text-sm text-[#94A3B8]">Loading backups...</p>
              ) : backups.length === 0 ? (
                <div className="bg-[#0C111D] border border-white/10 rounded-2xl p-8 text-center text-sm text-[#94A3B8]">
                  No backup snapshots recorded yet. Click &ldquo;Create Backup
                  Now&rdquo; to store your first recovery checkpoint.
                </div>
              ) : (
                <div className="space-y-3">
                  {backups.map((bkp) => (
                    <div
                      key={bkp.id}
                      className="bg-[#0C111D] border border-white/10 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center gap-2 text-xs font-mono text-[#60A5FA] mb-1">
                          <span className="uppercase">{bkp.trigger}</span>
                          <span>·</span>
                          <span className="tabular-nums">{bkp.createdAtLabel}</span>
                        </div>
                        <h3 className="font-display text-base font-semibold text-white">
                          {bkp.label}
                        </h3>
                        <p className="text-xs text-[#94A3B8] mt-1 tabular-nums">
                          Services: {bkp.itemCounts.services ?? 0} · Portfolio:{' '}
                          {bkp.itemCounts.portfolio ?? 0} · Pricing:{' '}
                          {bkp.itemCounts.pricing ?? 0} · FAQs:{' '}
                          {bkp.itemCounts.faqs ?? 0}
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const blob = new Blob(
                              [JSON.stringify(bkp.snapshotData, null, 2)],
                              { type: 'application/json' }
                            );
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = `${bkp.id}.json`;
                            a.click();
                            URL.revokeObjectURL(url);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-white/15 text-white hover:border-[#60A5FA] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download JSON</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRestoreBackup(bkp)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Restore</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 12. ADMIN PROFILE & SECURITY */}
          {activeSection === 'profile' && (
            <div className="space-y-6 max-w-3xl">
              <h1 className="font-display text-2xl font-bold text-white">
                Admin Profile &amp; Security Configuration
              </h1>

              <div className="bg-[#0C111D] border border-white/10 rounded-2xl p-6 space-y-4">
                <div className="flex items-center gap-3">
                  <ShieldCheck className="w-6 h-6 text-[#60A5FA]" />
                  <div>
                    <p className="font-display text-lg font-bold text-white">
                      {AGENCY_CONFIG.founder}
                    </p>
                    <p className="text-xs font-mono text-[#94A3B8]">
                      Signed in as {adminEmail}
                    </p>
                  </div>
                </div>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-white/10 text-sm">
                  <div>
                    <dt className="text-xs font-mono text-[#94A3B8]">
                      REGISTERED RECOVERY EMAIL
                    </dt>
                    <dd className="text-white mt-1">{AGENCY_CONFIG.email}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-mono text-[#94A3B8]">
                      REGISTERED RECOVERY PHONE
                    </dt>
                    <dd className="text-white mt-1 tabular-nums">
                      {AGENCY_CONFIG.phoneDisplay}
                    </dd>
                  </div>
                </dl>
              </div>

              {serverSessionToken && (
                <form
                  onSubmit={handleChangePassword}
                  className="bg-[#0C111D] border border-white/10 rounded-2xl p-6 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-[#60A5FA]" />
                      <h2 className="font-display text-base font-bold text-white">
                        Change Admin Password
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowPwdFields((p) => !p)}
                      className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8] hover:text-white cursor-pointer"
                    >
                      {showPwdFields ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>Hide</span>
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          <span>Show</span>
                        </>
                      )}
                    </button>
                  </div>

                  {pwdFeedback && (
                    <p
                      className={`text-xs ${
                        pwdFeedback.type === 'success'
                          ? 'text-emerald-400'
                          : 'text-red-400'
                      }`}
                    >
                      {pwdFeedback.text}
                    </p>
                  )}

                  <input
                    type={showPwdFields ? 'text' : 'password'}
                    required
                    value={currentPwd}
                    onChange={(e) => setCurrentPwd(e.target.value)}
                    placeholder="Current password"
                    className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                  />
                  <input
                    type={showPwdFields ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={newPwd}
                    onChange={(e) => setNewPwd(e.target.value)}
                    placeholder="New password (min 8 characters)"
                    className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                  />
                  <input
                    type={showPwdFields ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={confirmPwd}
                    onChange={(e) => setConfirmPwd(e.target.value)}
                    placeholder="Confirm new password"
                    className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer"
                  >
                    Update Admin Password
                  </button>
                </form>
              )}

              <div className="bg-[#0C111D] border border-white/10 rounded-2xl p-6 space-y-3 text-sm text-[#94A3B8] leading-relaxed">
                <h2 className="font-display text-base font-bold text-white">
                  Live Provider Status &amp; Production Checklist
                </h2>
                <p>
                  Email Notifications &amp; Email OTP:{' '}
                  <strong
                    className={
                      capabilities?.emailProviderConfigured
                        ? 'text-emerald-400'
                        : 'text-amber-300'
                    }
                  >
                    {capabilities?.emailProviderConfigured
                      ? 'Active (Resend / SMTP Configured)'
                      : 'Needs RESEND_API_KEY or SMTP secrets in environment'}
                  </strong>
                </p>
                <p>
                  Mobile SMS OTP:{' '}
                  <strong
                    className={
                      capabilities?.smsProviderConfigured
                        ? 'text-emerald-400'
                        : 'text-amber-300'
                    }
                  >
                    {capabilities?.smsProviderConfigured
                      ? 'Active (Twilio SMS Configured)'
                      : 'Needs TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN & TWILIO_FROM_NUMBER'}
                  </strong>
                </p>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Convert Enquiry -> Client & Project Modal */}
      {convertModalEnquiry && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleConfirmConvertEnquiry}
            className="max-w-md w-full bg-[#0C111D] border border-white/15 rounded-2xl p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-bold text-white">
              Convert Enquiry to Client &amp; Project
            </h2>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Creates a verified CRM record for{' '}
              <strong className="text-white">{convertModalEnquiry.fullName}</strong> (
              {convertModalEnquiry.businessName}), registers a Confirmed project, and marks this enquiry as Converted.
            </p>

            <div>
              <label className="block text-[11px] font-mono text-[#94A3B8] mb-1">
                PROJECT TITLE
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={convertProjectTitle}
                onChange={(e) => setConvertProjectTitle(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-mono text-[#94A3B8] mb-1">
                  AGREED AMOUNT (INR)
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  step={500}
                  value={convertAgreedAmount}
                  onChange={(e) => setConvertAgreedAmount(Number(e.target.value))}
                  className="w-full px-3.5 py-2 text-sm font-mono tabular-nums rounded-lg bg-[#05070C] border border-white/15 text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono text-[#94A3B8] mb-1">
                  START DATE
                </label>
                <input
                  type="date"
                  required
                  value={convertStartDate}
                  onChange={(e) => setConvertStartDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#05070C] border border-white/15 text-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConvertModalEnquiry(null)}
                className="px-4 py-2 text-xs font-medium text-[#94A3B8] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={convertingEnquiry}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white cursor-pointer"
              >
                {convertingEnquiry && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {convertingEnquiry ? 'Converting...' : 'Create Client & Project'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Enquiry Modal */}
      {confirmDeleteEnquiry && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="max-w-md w-full bg-[#0C111D] border border-white/15 rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-white">
              Confirm Enquiry Deletion
            </h2>
            <p className="text-sm text-[#94A3B8]">
              Are you sure you want to permanently delete the enquiry from{' '}
              <strong className="text-white">
                {confirmDeleteEnquiry.fullName}
              </strong>
              ? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteEnquiry(null)}
                className="px-4 py-2 text-xs font-medium text-[#94A3B8] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeleteEnquiry()}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-500 text-white cursor-pointer"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Restore Backup Modal */}
      {confirmRestoreBackup && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="max-w-md w-full bg-[#0C111D] border border-white/15 rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-white">
              Confirm Backup Restoration
            </h2>
            <p className="text-sm text-[#94A3B8]">
              Restoring{' '}
              <strong className="text-white">
                {confirmRestoreBackup.label}
              </strong>{' '}
              will replace current website content, portfolio, services, and pricing
              with that snapshot. A safety snapshot of your current state will be
              saved first.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmRestoreBackup(null)}
                className="px-4 py-2 text-xs font-medium text-[#94A3B8] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleRestoreBackup()}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer"
              >
                Restore Snapshot
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
