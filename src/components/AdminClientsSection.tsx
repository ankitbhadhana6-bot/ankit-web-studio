import { Download, Mail, MessageCircle, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { useState, type FormEvent } from 'react';
import { buildWhatsAppUrl } from '../config/agencyConfig';
import { db } from '../lib/firebase';
import {
  formatCurrencyInr,
  type AutoSaveStatus,
  type ClientRecord,
  type PaymentRecord,
  type ProjectRecord,
} from '../types/admin';

interface AdminClientsSectionProps {
  hasFirebaseSession: boolean;
  clients: ClientRecord[];
  projects: ProjectRecord[];
  payments: PaymentRecord[];
  loading: boolean;
  onRefreshCrm: () => Promise<void>;
  onLogActivity: (action: string, section: string, summary: string) => Promise<void>;
  onAutoSaveChange: (status: AutoSaveStatus, error?: string | null) => void;
}

export function AdminClientsSection({
  hasFirebaseSession,
  clients,
  projects,
  payments,
  loading,
  onRefreshCrm,
  onLogActivity,
  onAutoSaveChange,
}: AdminClientsSectionProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [editingClientId, setEditingClientId] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [notes, setNotes] = useState('');
  const [confirmDeleteClient, setConfirmDeleteClient] = useState<ClientRecord | null>(null);

  const resetForm = () => {
    setEditingClientId(null);
    setFullName('');
    setBusinessName('');
    setEmail('');
    setPhone('');
    setCity('');
    setNotes('');
  };

  const handleSaveClient = async (e: FormEvent) => {
    e.preventDefault();
    if (!hasFirebaseSession) return;
    onAutoSaveChange('saving', null);
    try {
      const cleanName = fullName.trim().slice(0, 100);
      const cleanBiz = businessName.trim().slice(0, 120);
      const cleanEmail = email.trim().slice(0, 160);
      const cleanPhone = phone.trim().slice(0, 25);
      const cleanCity = city.trim().slice(0, 100);
      const cleanNotes = notes.trim().slice(0, 1000);

      if (editingClientId) {
        await updateDoc(doc(db, 'clients', editingClientId), {
          fullName: cleanName,
          businessName: cleanBiz,
          email: cleanEmail,
          phone: cleanPhone,
          ...(cleanCity ? { city: cleanCity } : { city: '' }),
          ...(cleanNotes ? { notes: cleanNotes } : { notes: '' }),
          updatedAt: serverTimestamp(),
        });
        await onLogActivity('Client Updated', 'Clients', `Updated client "${cleanName}"`);
      } else {
        const clientId = `cli_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        await setDoc(doc(db, 'clients', clientId), {
          fullName: cleanName,
          businessName: cleanBiz,
          email: cleanEmail,
          phone: cleanPhone,
          ...(cleanCity ? { city: cleanCity } : {}),
          ...(cleanNotes ? { notes: cleanNotes } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await onLogActivity('Client Added', 'Clients', `Created client "${cleanName}"`);
      }

      resetForm();
      await onRefreshCrm();
      onAutoSaveChange('saved', null);
    } catch (error) {
      onAutoSaveChange(
        'failed',
        error instanceof Error ? error.message : 'Unable to save client record.'
      );
    }
  };

  const handleDeleteClient = async () => {
    if (!confirmDeleteClient || !hasFirebaseSession) return;
    onAutoSaveChange('saving', null);
    try {
      await deleteDoc(doc(db, 'clients', confirmDeleteClient.id));
      await onLogActivity(
        'Client Deleted',
        'Clients',
        `Deleted client "${confirmDeleteClient.fullName}"`
      );
      if (editingClientId === confirmDeleteClient.id) {
        resetForm();
      }
      setConfirmDeleteClient(null);
      await onRefreshCrm();
      onAutoSaveChange('saved', null);
    } catch (error) {
      onAutoSaveChange(
        'failed',
        error instanceof Error ? error.message : 'Unable to delete client.'
      );
    }
  };

  const filteredClients = clients.filter((c) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      c.fullName.toLowerCase().includes(q) ||
      c.businessName.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.city.toLowerCase().includes(q)
    );
  });

  const handleExportCsv = () => {
    const headers = ['Client ID', 'Full Name', 'Business', 'Email', 'Phone', 'City', 'Created Date', 'Projects', 'Total Paid INR'];
    const esc = (v: string) => `"${v.replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;
    const rows = filteredClients.map((c) => {
      const clientProjects = projects.filter((p) => p.clientId === c.id);
      const clientPaid = payments
        .filter((pay) => pay.clientId === c.id)
        .reduce((sum, pay) => sum + pay.amountInr, 0);
      return [
        c.id,
        c.fullName,
        c.businessName,
        c.email,
        c.phone,
        c.city,
        c.createdDateLabel,
        String(clientProjects.length),
        String(clientPaid),
      ]
        .map(esc)
        .join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ankit-web-studio-clients-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Clients Management
          </h1>
          <p className="text-xs text-[#94A3B8] mt-1">
            Manage verified clients, linked projects, and payment totals.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filteredClients.length === 0}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Clients CSV</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-[#0C111D] border border-white/10 rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-white/10">
            <div className="relative">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by client name, business, email, phone, or city..."
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white focus:outline-none focus:border-[#60A5FA]"
              />
            </div>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-[#94A3B8]">
              Loading clients...
            </div>
          ) : filteredClients.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <Users className="w-8 h-8 text-[#64748B] mx-auto" />
              <p className="text-sm text-[#94A3B8]">
                No clients recorded yet. Add a client or convert an enquiry to get started.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/10 max-h-[580px] overflow-y-auto">
              {filteredClients.map((client) => {
                const linkedProjects = projects.filter((p) => p.clientId === client.id);
                const totalAgreed = linkedProjects
                  .filter((p) => p.status !== 'Cancelled')
                  .reduce((s, p) => s + p.agreedAmountInr, 0);
                const totalPaid = payments
                  .filter((pay) => pay.clientId === client.id)
                  .reduce((s, pay) => s + pay.amountInr, 0);

                return (
                  <div
                    key={client.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-white/[0.02]"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm text-white">
                          {client.fullName}
                        </span>
                        <span className="text-xs text-[#60A5FA]">
                          · {client.businessName}
                        </span>
                      </div>
                      <p className="text-xs text-[#94A3B8] tabular-nums">
                        {client.email} · {client.phone}
                        {client.city ? ` · ${client.city}` : ''}
                      </p>
                      <p className="text-xs font-mono tabular-nums text-[#CBD5E1] pt-1">
                        Projects: {linkedProjects.length} · Agreed:{' '}
                        {formatCurrencyInr(totalAgreed)} · Paid:{' '}
                        <span className="text-emerald-400">
                          {formatCurrencyInr(totalPaid)}
                        </span>
                      </p>
                      {client.notes && (
                        <p className="text-xs text-[#64748B] pt-1">{client.notes}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <a
                        href={buildWhatsAppUrl(
                          `Hello ${client.fullName}, reaching out from ANKIT WEB STUDIO regarding ${client.businessName}.`,
                          client.phone
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`WhatsApp ${client.fullName}`}
                        className="p-2 rounded-lg text-[#94A3B8] hover:text-[#60A5FA] hover:bg-white/5"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </a>
                      <a
                        href={`mailto:${client.email}`}
                        aria-label={`Email ${client.fullName}`}
                        className="p-2 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/5"
                      >
                        <Mail className="w-4 h-4" />
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingClientId(client.id);
                          setFullName(client.fullName);
                          setBusinessName(client.businessName);
                          setEmail(client.email);
                          setPhone(client.phone);
                          setCity(client.city);
                          setNotes(client.notes);
                        }}
                        aria-label={`Edit ${client.fullName}`}
                        className="p-2 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/5 cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteClient(client)}
                        aria-label={`Delete ${client.fullName}`}
                        className="p-2 rounded-lg text-[#94A3B8] hover:text-red-400 hover:bg-red-950/30 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <form
          onSubmit={handleSaveClient}
          className="lg:col-span-5 bg-[#0C111D] border border-white/10 rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-white">
              {editingClientId ? 'Edit Client' : 'Add New Client'}
            </h2>
            {editingClientId && (
              <button
                type="button"
                onClick={resetForm}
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
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Client Full Name"
            className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
          />
          <input
            type="text"
            required
            minLength={1}
            maxLength={120}
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            placeholder="Business / Company Name"
            className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
          />
          <input
            type="email"
            required
            maxLength={160}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Client Email Address"
            className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
          />
          <input
            type="tel"
            required
            minLength={7}
            maxLength={25}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone / WhatsApp Number"
            className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
          />
          <input
            type="text"
            maxLength={100}
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="City / Location (optional)"
            className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
          />
          <textarea
            rows={3}
            maxLength={1000}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Client notes or preferences (optional)"
            className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
          />

          <button
            type="submit"
            disabled={!hasFirebaseSession}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{editingClientId ? 'Update Client' : 'Save Client'}</span>
          </button>
        </form>
      </div>

      {confirmDeleteClient && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="max-w-md w-full bg-[#0C111D] border border-white/15 rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-white">
              Confirm Client Deletion
            </h2>
            <p className="text-sm text-[#94A3B8]">
              Delete client{' '}
              <strong className="text-white">{confirmDeleteClient.fullName}</strong> (
              {confirmDeleteClient.businessName})? Linked projects and payment records will remain unless deleted separately.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteClient(null)}
                className="px-4 py-2 text-xs font-medium text-[#94A3B8] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteClient()}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-500 text-white cursor-pointer"
              >
                Delete Client
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
