import { useMemo, useState } from 'react';
import {
  formatCurrencyInr,
  type EnquiryRecord,
  type PaymentRecord,
  type ProjectRecord,
  type ProjectStatus,
} from '../types/admin';

interface AdminChartsProps {
  enquiries: EnquiryRecord[];
  projects: ProjectRecord[];
  payments: PaymentRecord[];
}

interface MonthBucket {
  key: string;
  label: string;
  year: number;
  month: number;
}

function getRecentMonths(count = 6): MonthBucket[] {
  const now = new Date();
  const list: MonthBucket[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    const label = dt.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
    list.push({ key, label, year: dt.getFullYear(), month: dt.getMonth() });
  }
  return list;
}

function extractYearMonthFromDateStr(dateStr: string, fallbackMs: number): string | null {
  const isoMatch = /^(\d{4})-(\d{2})/.exec(dateStr.trim());
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}`;
  }
  if (fallbackMs > 0) {
    const dt = new Date(fallbackMs);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
  }
  return null;
}

export function AdminCharts({ enquiries, projects, payments }: AdminChartsProps) {
  const months = useMemo(() => getRecentMonths(6), []);
  const [hoveredEnquiryIdx, setHoveredEnquiryIdx] = useState<number | null>(null);
  const [hoveredProjectIdx, setHoveredProjectIdx] = useState<number | null>(null);
  const [hoveredRevenueIdx, setHoveredRevenueIdx] = useState<number | null>(null);
  const [hoveredStatus, setHoveredStatus] = useState<ProjectStatus | null>(null);

  const monthlyEnquiryCounts = useMemo(() => {
    const counts = new Map<string, number>(months.map((m) => [m.key, 0]));
    enquiries.forEach((enq) => {
      if (enq.createdAtMs <= 0) return;
      const dt = new Date(enq.createdAtMs);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      if (counts.has(key)) {
        counts.set(key, (counts.get(key) || 0) + 1);
      }
    });
    return months.map((m) => ({ ...m, value: counts.get(m.key) || 0 }));
  }, [enquiries, months]);

  const monthlyProjectCounts = useMemo(() => {
    const counts = new Map<string, number>(months.map((m) => [m.key, 0]));
    projects.forEach((proj) => {
      const key = extractYearMonthFromDateStr(proj.startDate, proj.createdAtMs);
      if (key && counts.has(key)) {
        counts.set(key, (counts.get(key) || 0) + 1);
      }
    });
    return months.map((m) => ({ ...m, value: counts.get(m.key) || 0 }));
  }, [months, projects]);

  const monthlyRevenueTotals = useMemo(() => {
    const totals = new Map<string, number>(months.map((m) => [m.key, 0]));
    payments.forEach((pay) => {
      const key = extractYearMonthFromDateStr(pay.paymentDate, pay.createdAtMs);
      if (key && totals.has(key)) {
        totals.set(key, (totals.get(key) || 0) + pay.amountInr);
      }
    });
    return months.map((m) => ({ ...m, value: totals.get(m.key) || 0 }));
  }, [months, payments]);

  const statusBreakdown = useMemo(() => {
    const statuses: { status: ProjectStatus; color: string }[] = [
      { status: 'Confirmed', color: '#60A5FA' },
      { status: 'Active', color: '#2563EB' },
      { status: 'Completed', color: '#10B981' },
      { status: 'Cancelled', color: '#EF4444' },
    ];
    const total = projects.length;
    return {
      total,
      items: statuses.map((s) => {
        const count = projects.filter((p) => p.status === s.status).length;
        const pct = total > 0 ? Math.round((count / total) * 100) : 0;
        return { ...s, count, pct };
      }),
    };
  }, [projects]);

  const maxEnquiry = Math.max(1, ...monthlyEnquiryCounts.map((d) => d.value));
  const maxProject = Math.max(1, ...monthlyProjectCounts.map((d) => d.value));
  const maxRevenue = Math.max(1000, ...monthlyRevenueTotals.map((d) => d.value));

  // SVG Revenue Line/Area Coordinates
  const revWidth = 340;
  const revHeight = 140;
  const revPoints = monthlyRevenueTotals.map((item, idx) => {
    const x = 24 + (idx * (revWidth - 48)) / Math.max(1, monthlyRevenueTotals.length - 1);
    const y = revHeight - 24 - ((item.value / maxRevenue) * (revHeight - 44));
    return { x, y, ...item };
  });
  const linePath = revPoints
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    revPoints.length > 0
      ? `${linePath} L ${revPoints[revPoints.length - 1].x.toFixed(1)} ${revHeight - 24} L ${revPoints[0].x.toFixed(1)} ${revHeight - 24} Z`
      : '';

  // Donut segments calculation
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  let cumulativeOffset = 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* 1. Monthly Enquiries Bar Chart */}
      <div className="bg-[#0C111D] border border-white/10 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-white">
              Monthly Enquiries
            </h3>
            <p className="text-xs text-[#94A3B8]">
              Real client enquiries across last 6 months
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-[#60A5FA]">
            {hoveredEnquiryIdx !== null
              ? `${monthlyEnquiryCounts[hoveredEnquiryIdx].label}: ${monthlyEnquiryCounts[hoveredEnquiryIdx].value}`
              : `Total: ${enquiries.length}`}
          </span>
        </div>

        <div className="h-44 flex items-end gap-3 pt-4 border-b border-white/10 pb-2">
          {monthlyEnquiryCounts.map((bucket, idx) => {
            const pct = Math.round((bucket.value / maxEnquiry) * 100);
            const active = hoveredEnquiryIdx === idx;
            return (
              <div
                key={bucket.key}
                onMouseEnter={() => setHoveredEnquiryIdx(idx)}
                onMouseLeave={() => setHoveredEnquiryIdx(null)}
                className="flex-1 flex flex-col items-center gap-2 h-full justify-end group cursor-pointer"
              >
                <span className="text-[11px] font-mono tabular-nums text-[#CBD5E1]">
                  {bucket.value}
                </span>
                <div className="w-full max-w-[38px] bg-[#05070C] rounded-t-md h-28 flex items-end overflow-hidden border border-white/5">
                  <div
                    style={{ height: `${bucket.value > 0 ? Math.max(8, pct) : 0}%` }}
                    className={`w-full rounded-t-md transition-all duration-200 ${
                      active ? 'bg-[#60A5FA]' : 'bg-[#2563EB]'
                    }`}
                  />
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-3 text-[11px] font-mono text-[#94A3B8]">
          {monthlyEnquiryCounts.map((b) => (
            <div key={b.key} className="flex-1 text-center truncate">
              {b.label}
            </div>
          ))}
        </div>
      </div>

      {/* 2. Monthly Projects Bar Chart */}
      <div className="bg-[#0C111D] border border-white/10 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-white">
              Monthly Projects
            </h3>
            <p className="text-xs text-[#94A3B8]">
              Confirmed &amp; launched client projects
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-[#60A5FA]">
            {hoveredProjectIdx !== null
              ? `${monthlyProjectCounts[hoveredProjectIdx].label}: ${monthlyProjectCounts[hoveredProjectIdx].value}`
              : `Total: ${projects.length}`}
          </span>
        </div>

        <div className="h-44 flex items-end gap-3 pt-4 border-b border-white/10 pb-2">
          {monthlyProjectCounts.map((bucket, idx) => {
            const pct = Math.round((bucket.value / maxProject) * 100);
            const active = hoveredProjectIdx === idx;
            return (
              <div
                key={bucket.key}
                onMouseEnter={() => setHoveredProjectIdx(idx)}
                onMouseLeave={() => setHoveredProjectIdx(null)}
                className="flex-1 flex flex-col items-center gap-2 h-full justify-end cursor-pointer"
              >
                <span className="text-[11px] font-mono tabular-nums text-[#CBD5E1]">
                  {bucket.value}
                </span>
                <div className="w-full max-w-[38px] bg-[#05070C] rounded-t-md h-28 flex items-end overflow-hidden border border-white/5">
                  <div
                    style={{ height: `${bucket.value > 0 ? Math.max(8, pct) : 0}%` }}
                    className={`w-full rounded-t-md transition-all duration-200 ${
                      active ? 'bg-emerald-400' : 'bg-emerald-500/80'
                    }`}
                  />
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-3 text-[11px] font-mono text-[#94A3B8]">
          {monthlyProjectCounts.map((b) => (
            <div key={b.key} className="flex-1 text-center truncate">
              {b.label}
            </div>
          ))}
        </div>
      </div>

      {/* 3. Revenue Growth SVG Chart */}
      <div className="bg-[#0C111D] border border-white/10 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-white">
              Revenue Growth (INR)
            </h3>
            <p className="text-xs text-[#94A3B8]">
              Recorded client payments over last 6 months
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-emerald-400">
            {hoveredRevenueIdx !== null
              ? `${monthlyRevenueTotals[hoveredRevenueIdx].label}: ${formatCurrencyInr(monthlyRevenueTotals[hoveredRevenueIdx].value)}`
              : formatCurrencyInr(
                  monthlyRevenueTotals.reduce((acc, m) => acc + m.value, 0)
                )}
          </span>
        </div>

        <div className="w-full">
          <svg
            viewBox={`0 0 ${revWidth} ${revHeight}`}
            className="w-full h-44 overflow-visible"
            role="img"
            aria-label="Revenue growth chart across the last 6 months"
          >
            <defs>
              <linearGradient id="awsRevenueFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.02" />
              </linearGradient>
            </defs>
            {/* Horizontal grid lines */}
            {[0.25, 0.5, 0.75, 1].map((ratio) => {
              const y = revHeight - 24 - ratio * (revHeight - 44);
              return (
                <line
                  key={ratio}
                  x1={16}
                  x2={revWidth - 16}
                  y1={y}
                  y2={y}
                  stroke="rgba(255,255,255,0.06)"
                  strokeDasharray="3 3"
                />
              );
            })}
            {areaPath && <path d={areaPath} fill="url(#awsRevenueFill)" />}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke="#60A5FA"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {revPoints.map((pt, idx) => {
              const active = hoveredRevenueIdx === idx;
              return (
                <g
                  key={pt.key}
                  onMouseEnter={() => setHoveredRevenueIdx(idx)}
                  onMouseLeave={() => setHoveredRevenueIdx(null)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={active ? 6 : 4}
                    fill={active ? '#FFFFFF' : '#2563EB'}
                    stroke="#60A5FA"
                    strokeWidth="2"
                  />
                  <text
                    x={pt.x}
                    y={revHeight - 6}
                    textAnchor="middle"
                    fill="#94A3B8"
                    fontSize="10"
                    fontFamily="monospace"
                  >
                    {pt.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* 4. Project Status Distribution Donut Chart */}
      <div className="bg-[#0C111D] border border-white/10 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-white">
              Project Status Distribution
            </h3>
            <p className="text-xs text-[#94A3B8]">
              Lifecycle breakdown across all recorded projects
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-[#94A3B8]">
            {statusBreakdown.total} total
          </span>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-6 pt-2">
          <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 130 130" className="w-36 h-36 -rotate-90">
              <circle
                cx="65"
                cy="65"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="16"
              />
              {statusBreakdown.total > 0 &&
                statusBreakdown.items.map((seg) => {
                  if (seg.count === 0) return null;
                  const segLength = (seg.count / statusBreakdown.total) * circumference;
                  const dashOffset = -cumulativeOffset;
                  cumulativeOffset += segLength;
                  const active = hoveredStatus === seg.status;
                  return (
                    <circle
                      key={seg.status}
                      cx="65"
                      cy="65"
                      r={radius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth={active ? 19 : 16}
                      strokeDasharray={`${segLength} ${circumference}`}
                      strokeDashoffset={dashOffset}
                      className="transition-all duration-200 cursor-pointer"
                      onMouseEnter={() => setHoveredStatus(seg.status)}
                      onMouseLeave={() => setHoveredStatus(null)}
                    />
                  );
                })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
              <span className="font-display text-2xl font-bold tabular-nums text-white">
                {hoveredStatus
                  ? statusBreakdown.items.find((i) => i.status === hoveredStatus)?.count ?? 0
                  : statusBreakdown.total}
              </span>
              <span className="text-[10px] font-mono text-[#94A3B8]">
                {hoveredStatus || 'Projects'}
              </span>
            </div>
          </div>

          <div className="flex-1 w-full space-y-2.5">
            {statusBreakdown.items.map((seg) => (
              <div
                key={seg.status}
                onMouseEnter={() => setHoveredStatus(seg.status)}
                onMouseLeave={() => setHoveredStatus(null)}
                className="flex items-center justify-between gap-3 text-xs py-1.5 px-2.5 rounded-lg hover:bg-white/5 cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="text-white font-medium">{seg.status}</span>
                </div>
                <div className="font-mono tabular-nums text-[#94A3B8]">
                  <span className="text-white font-semibold">{seg.count}</span>
                  <span> · {seg.pct}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
