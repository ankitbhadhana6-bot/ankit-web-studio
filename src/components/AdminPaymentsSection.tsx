import { Download, IndianRupee, Pencil, Plus, Printer, Receipt, Search, Trash2, X } from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { useState, type FormEvent } from 'react';
import { AGENCY_CONFIG } from '../config/agencyConfig';
import { db } from '../lib/firebase';
import {
  formatCurrencyInr,
  type AutoSaveStatus,
  type ClientRecord,
  type PaymentMethod,
  type PaymentRecord,
  type ProjectRecord,
} from '../types/admin';

interface AdminPaymentsSectionProps {
  hasFirebaseSession: boolean;
  clients: ClientRecord[];
  projects: ProjectRecord[];
  payments: PaymentRecord[];
  loading: boolean;
  onRefreshCrm: () => Promise<void>;
  onLogActivity: (action: string, section: string, summary: string) => Promise<void>;
  onAutoSaveChange: (status: AutoSaveStatus, error?: string | null) => void;
}

const PAYMENT_METHODS: PaymentMethod[] = [
  'UPI',
  'Bank Transfer',
  'Card',
  'Cash',
  'Razorpay',
  'Other',
];

export function AdminPaymentsSection({
  hasFirebaseSession,
  clients,
  projects,
  payments,
  loading,
  onRefreshCrm,
  onLogActivity,
  onAutoSaveChange,
}: AdminPaymentsSectionProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [methodFilter, setMethodFilter] = useState<'all' | PaymentMethod>('all');

  const [editingPaymentId, setEditingPaymentId] = useState<string | null>(null);
  const [projectId, setProjectId] = useState('');
  const [amountInr, setAmountInr] = useState(10000);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [paymentDate, setPaymentDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [referenceId, setReferenceId] = useState('');
  const [notes, setNotes] = useState('');

  const [receiptPayment, setReceiptPayment] = useState<PaymentRecord | null>(null);
  const [confirmDeletePayment, setConfirmDeletePayment] = useState<PaymentRecord | null>(null);

  const resetForm = () => {
    setEditingPaymentId(null);
    setProjectId('');
    setAmountInr(10000);
    setPaymentMethod('UPI');
    setPaymentDate(new Date().toISOString().slice(0, 10));
    setReferenceId('');
    setNotes('');
  };

  const handleSavePayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!hasFirebaseSession) return;
    const selectedProject = projects.find((p) => p.id === projectId);
    if (!selectedProject) {
      onAutoSaveChange('failed', 'Please select a valid project.');
      return;
    }

    onAutoSaveChange('saving', null);
    try {
      const cleanAmount = Math.max(1, Math.round(amountInr));
      const cleanDate = paymentDate.trim().slice(0, 30) || new Date().toISOString().slice(0, 10);
      const cleanRef = referenceId.trim().slice(0, 100);
      const cleanNotes = notes.trim().slice(0, 500);

      if (editingPaymentId) {
        await updateDoc(doc(db, 'payments', editingPaymentId), {
          projectId: selectedProject.id,
          clientId: selectedProject.clientId,
          projectTitle: selectedProject.title.slice(0, 120),
          clientName: selectedProject.clientName.slice(0, 120),
          amountInr: cleanAmount,
          paymentMethod,
          paymentDate: cleanDate,
          referenceId: cleanRef,
          notes: cleanNotes,
          updatedAt: serverTimestamp(),
        });
        await onLogActivity(
          'Payment Updated',
          'Payments & Revenue',
          `Updated payment of ${formatCurrencyInr(cleanAmount)} for ${selectedProject.title}`
        );
      } else {
        const payId = `pay_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        await setDoc(doc(db, 'payments', payId), {
          projectId: selectedProject.id,
          clientId: selectedProject.clientId,
          projectTitle: selectedProject.title.slice(0, 120),
          clientName: selectedProject.clientName.slice(0, 120),
          amountInr: cleanAmount,
          paymentMethod,
          paymentDate: cleanDate,
          ...(cleanRef ? { referenceId: cleanRef } : {}),
          ...(cleanNotes ? { notes: cleanNotes } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await onLogActivity(
          'Payment Recorded',
          'Payments & Revenue',
          `Recorded ${formatCurrencyInr(cleanAmount)} (${paymentMethod}) for ${selectedProject.title}`
        );
      }

      resetForm();
      await onRefreshCrm();
      onAutoSaveChange('saved', null);
    } catch (error) {
      onAutoSaveChange(
        'failed',
        error instanceof Error ? error.message : 'Unable to save payment.'
      );
    }
  };

  const handleDeletePayment = async () => {
    if (!confirmDeletePayment || !hasFirebaseSession) return;
    onAutoSaveChange('saving', null);
    try {
      await deleteDoc(doc(db, 'payments', confirmDeletePayment.id));
      await onLogActivity(
        'Payment Deleted',
        'Payments & Revenue',
        `Deleted ${formatCurrencyInr(confirmDeletePayment.amountInr)} payment for ${confirmDeletePayment.projectTitle}`
      );
      if (editingPaymentId === confirmDeletePayment.id) {
        resetForm();
      }
      setConfirmDeletePayment(null);
      await onRefreshCrm();
      onAutoSaveChange('saved', null);
    } catch (error) {
      onAutoSaveChange(
        'failed',
        error instanceof Error ? error.message : 'Unable to delete payment.'
      );
    }
  };

  const filteredPayments = payments.filter((p) => {
    if (methodFilter !== 'all' && p.paymentMethod !== methodFilter) return false;
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      p.projectTitle.toLowerCase().includes(q) ||
      p.clientName.toLowerCase().includes(q) ||
      p.referenceId.toLowerCase().includes(q)
    );
  });

  const totalReceived = payments.reduce((sum, p) => sum + p.amountInr, 0);
  const totalPending = projects
    .filter((proj) => proj.status !== 'Cancelled')
    .reduce((sum, proj) => {
      const paid = payments
        .filter((pay) => pay.projectId === proj.id)
        .reduce((s, pay) => s + pay.amountInr, 0);
      return sum + Math.max(0, proj.agreedAmountInr - paid);
    }, 0);

  const now = new Date();
  const currentMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const thisMonthRevenue = payments
    .filter((p) => p.paymentDate.startsWith(currentMonthPrefix))
    .reduce((sum, p) => sum + p.amountInr, 0);

  const handleExportCsv = () => {
    const headers = [
      'Payment ID',
      'Payment Date',
      'Project',
      'Client',
      'Amount INR',
      'Method',
      'Reference ID',
      'Notes',
    ];
    const esc = (v: string) => `"${v.replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;
    const rows = filteredPayments.map((p) =>
      [
        p.id,
        p.paymentDate,
        p.projectTitle,
        p.clientName,
        String(p.amountInr),
        p.paymentMethod,
        p.referenceId,
        p.notes,
      ]
        .map(esc)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ankit-web-studio-payments-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Payments &amp; Revenue
          </h1>
          <p className="text-xs text-[#94A3B8] mt-1">
            Record real client transactions, track pending balances, and print payment receipts.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filteredPayments.length === 0}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Payments CSV</span>
        </button>
      </div>

      {/* Revenue Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 print:hidden">
        <div className="bg-[#0C111D] border border-white/10 rounded-xl p-5">
          <p className="text-xs font-mono text-[#94A3B8]">Total Revenue Received</p>
          <p className="font-display text-2xl font-bold tabular-nums text-emerald-400 mt-1.5">
            {formatCurrencyInr(totalReceived)}
          </p>
        </div>
        <div className="bg-[#0C111D] border border-white/10 rounded-xl p-5">
          <p className="text-xs font-mono text-[#94A3B8]">Pending Payments</p>
          <p className="font-display text-2xl font-bold tabular-nums text-amber-300 mt-1.5">
            {formatCurrencyInr(totalPending)}
          </p>
        </div>
        <div className="bg-[#0C111D] border border-white/10 rounded-xl p-5">
          <p className="text-xs font-mono text-[#94A3B8]">This Month&apos;s Revenue</p>
          <p className="font-display text-2xl font-bold tabular-nums text-[#60A5FA] mt-1.5">
            {formatCurrencyInr(thisMonthRevenue)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start print:hidden">
        <div className="lg:col-span-7 bg-[#0C111D] border border-white/10 rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="relative sm:col-span-2">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by project, client, or UTR/reference..."
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white focus:outline-none focus:border-[#60A5FA]"
              />
            </div>
            <select
              value={methodFilter}
              onChange={(e) =>
                setMethodFilter(e.target.value as 'all' | PaymentMethod)
              }
              className="px-3 py-2 text-xs rounded-lg bg-[#05070C] border border-white/15 text-white"
            >
              <option value="all">All Methods</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-[#94A3B8]">
              Loading payments...
            </div>
          ) : filteredPayments.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <IndianRupee className="w-8 h-8 text-[#64748B] mx-auto" />
              <p className="text-sm text-[#94A3B8]">
                No payments recorded yet.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/10 max-h-[580px] overflow-y-auto">
              {filteredPayments.map((pay) => (
                <div
                  key={pay.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-white/[0.02]"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                      <span className="text-emerald-400 font-semibold tabular-nums">
                        {formatCurrencyInr(pay.amountInr)}
                      </span>
                      <span className="text-white/25">·</span>
                      <span className="text-[#60A5FA]">{pay.paymentMethod}</span>
                      <span className="text-white/25">·</span>
                      <span className="text-[#94A3B8] tabular-nums">
                        {pay.paymentDate}
                      </span>
                    </div>
                    <p className="font-semibold text-sm text-white">
                      {pay.projectTitle}
                    </p>
                    <p className="text-xs text-[#94A3B8]">
                      {pay.clientName}
                      {pay.referenceId ? ` · Ref: ${pay.referenceId}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setReceiptPayment(pay)}
                      aria-label={`View receipt for ${pay.projectTitle}`}
                      className="p-2 rounded-lg text-[#94A3B8] hover:text-[#60A5FA] hover:bg-white/5 cursor-pointer"
                    >
                      <Receipt className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPaymentId(pay.id);
                        setProjectId(pay.projectId);
                        setAmountInr(pay.amountInr);
                        setPaymentMethod(pay.paymentMethod);
                        setPaymentDate(pay.paymentDate);
                        setReferenceId(pay.referenceId);
                        setNotes(pay.notes);
                      }}
                      aria-label={`Edit payment ${pay.id}`}
                      className="p-2 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/5 cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeletePayment(pay)}
                      aria-label={`Delete payment ${pay.id}`}
                      className="p-2 rounded-lg text-[#94A3B8] hover:text-red-400 hover:bg-red-950/30 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <form
          onSubmit={handleSavePayment}
          className="lg:col-span-5 bg-[#0C111D] border border-white/10 rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-white">
              {editingPaymentId ? 'Edit Payment' : 'Record Client Payment'}
            </h2>
            {editingPaymentId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-[#94A3B8] hover:text-white cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>

          {projects.length === 0 ? (
            <p className="text-xs text-amber-300 bg-amber-950/30 border border-amber-500/30 rounded-lg p-3">
              Create a project in the Projects tab first before recording payments.
            </p>
          ) : (
            <div>
              <label className="block text-[11px] font-mono text-[#94A3B8] mb-1">
                PROJECT
              </label>
              <select
                required
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full px-3 py-2.5 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
              >
                <option value="">Select project...</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({p.clientName})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-mono text-[#94A3B8] mb-1">
              AMOUNT RECEIVED (INR)
            </label>
            <input
              type="number"
              required
              min={1}
              step={100}
              value={amountInr}
              onChange={(e) => setAmountInr(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg bg-[#05070C] border border-white/15 text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-mono text-[#94A3B8] mb-1">
                METHOD
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#05070C] border border-white/15 text-white"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-mono text-[#94A3B8] mb-1">
                PAYMENT DATE
              </label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#05070C] border border-white/15 text-white"
              />
            </div>
          </div>

          <input
            type="text"
            maxLength={100}
            value={referenceId}
            onChange={(e) => setReferenceId(e.target.value)}
            placeholder="UPI Ref / UTR / Transaction ID (optional)"
            className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg bg-[#05070C] border border-white/15 text-white"
          />

          <textarea
            rows={2}
            maxLength={500}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Milestone note (e.g. 50% Advance / Final Handover)"
            className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
          />

          <button
            type="submit"
            disabled={!hasFirebaseSession || projects.length === 0}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{editingPaymentId ? 'Update Payment' : 'Record Payment'}</span>
          </button>
        </form>
      </div>

      {/* Printable Invoice / Payment Receipt Modal */}
      {receiptPayment && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 print:static print:bg-white print:p-0"
        >
          <div className="max-w-lg w-full bg-[#0C111D] text-white border border-white/15 rounded-2xl p-7 space-y-6 print:border-0 print:bg-white print:text-black print:rounded-none print:shadow-none">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 print:border-black/20 pb-4">
              <div>
                <p className="text-xs font-mono tracking-[0.15em] text-[#60A5FA] print:text-blue-700">
                  {AGENCY_CONFIG.brandName}
                </p>
                <h2 className="font-display text-xl font-bold mt-1">
                  Payment Receipt
                </h2>
                <p className="text-xs text-[#94A3B8] print:text-gray-600 mt-0.5">
                  {AGENCY_CONFIG.address}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReceiptPayment(null)}
                aria-label="Close receipt"
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white print:hidden cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-[#94A3B8] print:text-gray-600">Receipt ID</dt>
                <dd className="font-mono text-xs tabular-nums">{receiptPayment.id}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#94A3B8] print:text-gray-600">Payment Date</dt>
                <dd className="font-mono tabular-nums">{receiptPayment.paymentDate}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#94A3B8] print:text-gray-600">Client Name</dt>
                <dd className="font-semibold">
                  {receiptPayment.clientName}
                  {(() => {
                    const cli = clients.find((c) => c.id === receiptPayment.clientId);
                    return cli ? ` (${cli.businessName})` : '';
                  })()}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#94A3B8] print:text-gray-600">Project</dt>
                <dd>{receiptPayment.projectTitle}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#94A3B8] print:text-gray-600">Payment Method</dt>
                <dd>{receiptPayment.paymentMethod}</dd>
              </div>
              {receiptPayment.referenceId && (
                <div className="flex justify-between gap-4">
                  <dt className="text-[#94A3B8] print:text-gray-600">Reference / UTR</dt>
                  <dd className="font-mono text-xs">{receiptPayment.referenceId}</dd>
                </div>
              )}
              <div className="flex justify-between gap-4 pt-3 border-t border-white/10 print:border-black/20 text-base">
                <dt className="font-semibold">Amount Paid</dt>
                <dd className="font-display font-bold tabular-nums text-emerald-400 print:text-black">
                  {formatCurrencyInr(receiptPayment.amountInr)}
                </dd>
              </div>
            </dl>

            {receiptPayment.notes && (
              <p className="text-xs text-[#94A3B8] print:text-gray-600 border-t border-white/10 print:border-black/20 pt-3">
                Note: {receiptPayment.notes}
              </p>
            )}

            <div className="text-[11px] text-[#64748B] print:text-gray-500 border-t border-white/10 print:border-black/20 pt-3 flex justify-between">
              <span>{AGENCY_CONFIG.email}</span>
              <span>{AGENCY_CONFIG.phoneDisplay}</span>
            </div>

            <div className="flex justify-end gap-3 print:hidden">
              <button
                type="button"
                onClick={() => setReceiptPayment(null)}
                className="px-4 py-2 text-xs text-[#94A3B8] hover:text-white cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print / Save PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmDeletePayment && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="max-w-md w-full bg-[#0C111D] border border-white/15 rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-white">
              Confirm Payment Deletion
            </h2>
            <p className="text-sm text-[#94A3B8]">
              Delete payment of{' '}
              <strong className="text-white tabular-nums">
                {formatCurrencyInr(confirmDeletePayment.amountInr)}
              </strong>{' '}
              for {confirmDeletePayment.projectTitle}?
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeletePayment(null)}
                className="px-4 py-2 text-xs font-medium text-[#94A3B8] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleDeletePayment()}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-500 text-white cursor-pointer"
              >
                Delete Payment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
