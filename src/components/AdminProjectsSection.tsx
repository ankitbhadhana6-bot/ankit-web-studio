import { Briefcase, Download, ExternalLink, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { useState, type FormEvent } from 'react';
import { db } from '../lib/firebase';
import {
  formatCurrencyInr,
  type AutoSaveStatus,
  type ClientRecord,
  type PaymentRecord,
  type ProjectRecord,
  type ProjectStage,
  type ProjectStatus,
} from '../types/admin';

interface AdminProjectsSectionProps {
  hasFirebaseSession: boolean;
  clients: ClientRecord[];
  projects: ProjectRecord[];
  payments: PaymentRecord[];
  loading: boolean;
  onRefreshCrm: () => Promise<void>;
  onLogActivity: (action: string, section: string, summary: string) => Promise<void>;
  onAutoSaveChange: (status: AutoSaveStatus, error?: string | null) => void;
}

const PROJECT_STATUSES: ProjectStatus[] = [
  'Confirmed',
  'Active',
  'Completed',
  'Cancelled',
];

const PROJECT_STAGES: ProjectStage[] = [
  'Discovery',
  'Planning',
  'Design',
  'Development',
  'Testing',
  'Launched',
];

export function AdminProjectsSection({
  hasFirebaseSession,
  clients,
  projects,
  payments,
  loading,
  onRefreshCrm,
  onLogActivity,
  onAutoSaveChange,
}: AdminProjectsSectionProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');

  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [clientId, setClientId] = useState('');
  const [title, setTitle] = useState('');
  const [websiteType, setWebsiteType] = useState('Business Website Development');
  const [status, setStatus] = useState<ProjectStatus>('Confirmed');
  const [stage, setStage] = useState<ProjectStage>('Discovery');
  const [agreedAmountInr, setAgreedAmountInr] = useState(15000);
  const [startDate, setStartDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [deadlineDate, setDeadlineDate] = useState('');
  const [liveUrl, setLiveUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [confirmDeleteProject, setConfirmDeleteProject] = useState<ProjectRecord | null>(null);

  const resetForm = () => {
    setEditingProjectId(null);
    setClientId('');
    setTitle('');
    setWebsiteType('Business Website Development');
    setStatus('Confirmed');
    setStage('Discovery');
    setAgreedAmountInr(15000);
    setStartDate(new Date().toISOString().slice(0, 10));
    setDeadlineDate('');
    setLiveUrl('');
    setNotes('');
  };

  const handleSaveProject = async (e: FormEvent) => {
    e.preventDefault();
    if (!hasFirebaseSession) return;
    const selectedClient = clients.find((c) => c.id === clientId);
    if (!selectedClient) {
      onAutoSaveChange('failed', 'Please select a valid client before saving a project.');
      return;
    }

    onAutoSaveChange('saving', null);
    try {
      const cleanTitle = title.trim().slice(0, 120);
      const cleanType = websiteType.trim().slice(0, 80);
      const cleanAmount = Math.max(0, Math.round(agreedAmountInr));
      const cleanStart = startDate.trim().slice(0, 30) || new Date().toISOString().slice(0, 10);
      const cleanDeadline = deadlineDate.trim().slice(0, 30);
      const cleanUrl = liveUrl.trim().slice(0, 500);
      const cleanNotes = notes.trim().slice(0, 1500);

      if (editingProjectId) {
        await updateDoc(doc(db, 'projects', editingProjectId), {
          clientId: selectedClient.id,
          clientName: selectedClient.fullName.slice(0, 120),
          businessName: selectedClient.businessName.slice(0, 120),
          title: cleanTitle,
          websiteType: cleanType,
          status,
          stage,
          agreedAmountInr: cleanAmount,
          startDate: cleanStart,
          deadlineDate: cleanDeadline,
          liveUrl: cleanUrl,
          notes: cleanNotes,
          updatedAt: serverTimestamp(),
        });
        await onLogActivity(
          'Project Updated',
          'Projects',
          `Updated "${cleanTitle}" (${status})`
        );
      } else {
        const projectId = `prj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        await setDoc(doc(db, 'projects', projectId), {
          clientId: selectedClient.id,
          clientName: selectedClient.fullName.slice(0, 120),
          businessName: selectedClient.businessName.slice(0, 120),
          title: cleanTitle,
          websiteType: cleanType,
          status,
          stage,
          agreedAmountInr: cleanAmount,
          startDate: cleanStart,
          ...(cleanDeadline ? { deadlineDate: cleanDeadline } : {}),
          ...(cleanUrl ? { liveUrl: cleanUrl } : {}),
          ...(cleanNotes ? { notes: cleanNotes } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await onLogActivity(
          'Project Created',
          'Projects',
          `Created "${cleanTitle}" for ${selectedClient.businessName}`
        );
      }

      resetForm();
      await onRefreshCrm();
      onAutoSaveChange('saved', null);
    } catch (error) {
      onAutoSaveChange(
        'failed',
        error instanceof Error ? error.message : 'Unable to save project.'
      );
    }
  };

  const handleDeleteProject = async () => {
    if (!confirmDeleteProject || !hasFirebaseSession) return;
    onAutoSaveChange('saving', null);
    try {
      await deleteDoc(doc(db, 'projects', confirmDeleteProject.id));
      await onLogActivity(
        'Project Deleted',
        'Projects',
        `Deleted project "${confirmDeleteProject.title}"`
      );
      if (editingProjectId === confirmDeleteProject.id) {
        resetForm();
      }
      setConfirmDeleteProject(null);
      await onRefreshCrm();
      onAutoSaveChange('saved', null);
    } catch (error) {
      onAutoSaveChange(
        'failed',
        error instanceof Error ? error.message : 'Unable to delete project.'
      );
    }
  };

  const filteredProjects = projects.filter((p) => {
    if (statusFilter !== 'all' && p.status !== statusFilter) return false;
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      p.title.toLowerCase().includes(q) ||
      p.clientName.toLowerCase().includes(q) ||
      p.businessName.toLowerCase().includes(q) ||
      p.websiteType.toLowerCase().includes(q)
    );
  });

  const handleExportCsv = () => {
    const headers = [
      'Project ID',
      'Project Title',
      'Client',
      'Business',
      'Website Type',
      'Status',
      'Stage',
      'Agreed INR',
      'Paid INR',
      'Balance INR',
      'Start Date',
      'Deadline',
      'Live URL',
    ];
    const esc = (v: string) => `"${v.replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;
    const rows = filteredProjects.map((p) => {
      const paid = payments
        .filter((pay) => pay.projectId === p.id)
        .reduce((s, pay) => s + pay.amountInr, 0);
      const balance = Math.max(0, p.agreedAmountInr - paid);
      return [
        p.id,
        p.title,
        p.clientName,
        p.businessName,
        p.websiteType,
        p.status,
        p.stage,
        String(p.agreedAmountInr),
        String(paid),
        String(balance),
        p.startDate,
        p.deadlineDate,
        p.liveUrl,
      ]
        .map(esc)
        .join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ankit-web-studio-projects-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Projects Management
          </h1>
          <p className="text-xs text-[#94A3B8] mt-1">
            Track Confirmed, Active, Completed, and Cancelled client builds alongside payment progress.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filteredProjects.length === 0}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Projects CSV</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-[#0C111D] border border-white/10 rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="relative sm:col-span-2">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search project, client, or business..."
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white focus:outline-none focus:border-[#60A5FA]"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | ProjectStatus)
              }
              className="px-3 py-2 text-xs rounded-lg bg-[#05070C] border border-white/15 text-white"
            >
              <option value="all">All Statuses</option>
              {PROJECT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-[#94A3B8]">
              Loading projects...
            </div>
          ) : filteredProjects.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <Briefcase className="w-8 h-8 text-[#64748B] mx-auto" />
              <p className="text-sm text-[#94A3B8]">
                No client projects match the current filter.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/10 max-h-[620px] overflow-y-auto">
              {filteredProjects.map((proj) => {
                const paid = payments
                  .filter((pay) => pay.projectId === proj.id)
                  .reduce((s, pay) => s + pay.amountInr, 0);
                const balance = Math.max(0, proj.agreedAmountInr - paid);
                const statusColor =
                  proj.status === 'Completed'
                    ? 'text-emerald-400'
                    : proj.status === 'Cancelled'
                      ? 'text-red-400'
                      : proj.status === 'Active'
                        ? 'text-[#60A5FA]'
                        : 'text-amber-300';

                return (
                  <div
                    key={proj.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-white/[0.02]"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                        <span className={statusColor}>{proj.status}</span>
                        <span className="text-white/25">·</span>
                        <span className="text-[#94A3B8]">{proj.stage}</span>
                        <span className="text-white/25">·</span>
                        <span className="text-[#94A3B8] tabular-nums">
                          Start {proj.startDate}
                        </span>
                      </div>
                      <h3 className="font-display text-base font-bold text-white">
                        {proj.title}
                      </h3>
                      <p className="text-xs text-[#94A3B8]">
                        {proj.clientName} · {proj.businessName} · {proj.websiteType}
                      </p>
                      <p className="text-xs font-mono tabular-nums text-[#CBD5E1]">
                        Agreed: {formatCurrencyInr(proj.agreedAmountInr)} · Paid:{' '}
                        <span className="text-emerald-400">
                          {formatCurrencyInr(paid)}
                        </span>{' '}
                        · Due:{' '}
                        <span className={balance > 0 ? 'text-amber-300' : 'text-emerald-400'}>
                          {formatCurrencyInr(balance)}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {proj.liveUrl && (
                        <a
                          href={proj.liveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open live URL for ${proj.title}`}
                          className="p-2 rounded-lg text-[#94A3B8] hover:text-[#60A5FA] hover:bg-white/5"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProjectId(proj.id);
                          setClientId(proj.clientId);
                          setTitle(proj.title);
                          setWebsiteType(proj.websiteType);
                          setStatus(proj.status);
                          setStage(proj.stage);
                          setAgreedAmountInr(proj.agreedAmountInr);
                          setStartDate(proj.startDate);
                          setDeadlineDate(proj.deadlineDate);
                          setLiveUrl(proj.liveUrl);
                          setNotes(proj.notes);
                        }}
                        aria-label={`Edit ${proj.title}`}
                        className="p-2 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/5 cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteProject(proj)}
                        aria-label={`Delete ${proj.title}`}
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
          onSubmit={handleSaveProject}
          className="lg:col-span-5 bg-[#0C111D] border border-white/10 rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-white">
              {editingProjectId ? 'Edit Project' : 'Create Client Project'}
            </h2>
            {editingProjectId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-[#94A3B8] hover:text-white cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>

          {clients.length === 0 ? (
            <p className="text-xs text-amber-300 bg-amber-950/30 border border-amber-500/30 rounded-lg p-3">
              Add at least one client in the Clients tab (or convert an enquiry) before creating a project.
            </p>
          ) : (
            <div>
              <label className="block text-[11px] font-mono text-[#94A3B8] mb-1">
                CLIENT
              </label>
              <select
                required
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="w-full px-3 py-2.5 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
              >
                <option value="">Select client...</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName} — {c.businessName}
                  </option>
                ))}
              </select>
            </div>
          )}

          <input
            type="text"
            required
            minLength={2}
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Project Title (e.g. Khasiyat Official Website)"
            className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
          />

          <input
            type="text"
            required
            minLength={2}
            maxLength={80}
            value={websiteType}
            onChange={(e) => setWebsiteType(e.target.value)}
            placeholder="Website Type (e.g. Restaurant Website)"
            className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
          />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-mono text-[#94A3B8] mb-1">
                STATUS
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#05070C] border border-white/15 text-white"
              >
                {PROJECT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-mono text-[#94A3B8] mb-1">
                BUILD STAGE
              </label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as ProjectStage)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#05070C] border border-white/15 text-white"
              >
                {PROJECT_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-mono text-[#94A3B8] mb-1">
              AGREED PROJECT VALUE (INR)
            </label>
            <input
              type="number"
              required
              min={0}
              step={500}
              value={agreedAmountInr}
              onChange={(e) => setAgreedAmountInr(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg bg-[#05070C] border border-white/15 text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-mono text-[#94A3B8] mb-1">
                START DATE
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#05070C] border border-white/15 text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-mono text-[#94A3B8] mb-1">
                TARGET LAUNCH
              </label>
              <input
                type="date"
                value={deadlineDate}
                onChange={(e) => setDeadlineDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#05070C] border border-white/15 text-white"
              />
            </div>
          </div>

          <input
            type="url"
            value={liveUrl}
            onChange={(e) => setLiveUrl(e.target.value)}
            placeholder="Live / Staging URL (optional)"
            className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
          />

          <textarea
            rows={2}
            maxLength={1500}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Scope or delivery notes (optional)"
            className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#05070C] border border-white/15 text-white"
          />

          <button
            type="submit"
            disabled={!hasFirebaseSession || clients.length === 0}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{editingProjectId ? 'Update Project' : 'Save Project'}</span>
          </button>
        </form>
      </div>

      {confirmDeleteProject && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="max-w-md w-full bg-[#0C111D] border border-white/15 rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-white">
              Confirm Project Deletion
            </h2>
            <p className="text-sm text-[#94A3B8]">
              Are you sure you want to delete project{' '}
              <strong className="text-white">{confirmDeleteProject.title}</strong>?
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteProject(null)}
                className="px-4 py-2 text-xs font-medium text-[#94A3B8] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteProject()}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-500 text-white cursor-pointer"
              >
                Delete Project
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
