/**
 * Illustrative SKULORA interface previews, drawn in HTML/CSS with fictional sample data.
 *
 * These are NOT screenshots of the SKULORA application: the application is not part of
 * this repository, so real screens could not be captured. Every preview is labelled as
 * an illustration. When KJT TECHNOLOGIES supplies real, anonymised screenshots, replace
 * the preview for that tab with an <img> and remove the "Illustration" label.
 *
 * All names, schools and figures below are invented sample data.
 */
import React, { useId, useRef, useState } from 'react';
import {
  Bell, CalendarDays, Check, ClipboardCheck, Home, LayoutDashboard, Search, Users, Wallet, type LucideIcon,
} from 'lucide-react';

/** Browser-style frame around a preview. */
const Frame: React.FC<{ title: string; children: React.ReactNode; compact?: boolean }> = ({ title, children, compact }) => (
  <figure className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_24px_60px_-24px_rgba(13,30,54,0.45)]">
    <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
      <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
      <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
      <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
      <span className="ml-3 truncate rounded-md bg-white px-3 py-0.5 text-[11px] text-slate-500 ring-1 ring-slate-200">
        {title}
      </span>
    </div>
    <div className={compact ? 'p-3 sm:p-4' : 'p-4 sm:p-5'} aria-hidden="true">
      {children}
    </div>
    <figcaption className="border-t border-slate-100 bg-slate-50/70 px-4 py-2 text-[11px] text-slate-500">
      Illustration with fictional sample data — not a screenshot of a live school.
    </figcaption>
  </figure>
);

const SideNav: React.FC<{ active: number }> = ({ active }) => {
  const items: [LucideIcon, string][] = [
    [LayoutDashboard, 'Dashboard'], [Users, 'Learners'], [ClipboardCheck, 'Assessment'], [Wallet, 'Finance'], [CalendarDays, 'Calendar'],
  ];
  return (
    <div className="hidden w-36 flex-shrink-0 flex-col gap-1 rounded-xl bg-skulora-navy p-2.5 sm:flex">
      <div className="mb-2 flex items-center gap-2 px-1.5 py-1">
        <img src="/images/products/skulora/skulora-symbol.png" alt="" className="h-5 w-5 rounded bg-white p-0.5" />
        <span className="text-[11px] font-bold tracking-wide text-white">SKULORA</span>
      </div>
      {items.map(([Icon, label], i) => (
        <span
          key={label}
          className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-[11px] ${
            i === active ? 'bg-skulora-teal text-skulora-ink font-semibold' : 'text-slate-300'
          }`}
        >
          <Icon className="h-3.5 w-3.5" /> {label}
        </span>
      ))}
    </div>
  );
};

const TopBar: React.FC<{ title: string }> = ({ title }) => (
  <div className="mb-3 flex items-center justify-between gap-2">
    <div className="min-w-0">
      <p className="truncate text-[13px] font-bold text-skulora-navy">{title}</p>
      <p className="text-[10px] text-slate-500">Sample Hill School · Term 2</p>
    </div>
    <div className="flex items-center gap-2 text-slate-400">
      <Search className="h-3.5 w-3.5" />
      <Bell className="h-3.5 w-3.5" />
      <span className="h-6 w-6 rounded-full bg-skulora-teal-100" />
    </div>
  </div>
);

const Stat: React.FC<{ label: string; value: string; note?: string }> = ({ label, value, note }) => (
  <div className="rounded-lg border border-slate-200 p-2.5">
    <p className="text-[10px] text-slate-500">{label}</p>
    <p className="text-[15px] font-bold text-skulora-navy">{value}</p>
    {note && <p className="text-[10px] text-skulora-teal-700">{note}</p>}
  </div>
);

/** School administrator dashboard. Also used in the page hero. */
export const DashboardPreview: React.FC = () => (
  <Frame title="app.skulora — School dashboard">
    <div className="flex gap-3">
      <SideNav active={0} />
      <div className="min-w-0 flex-1">
        <TopBar title="School overview" />
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          <Stat label="Learners enrolled" value="642" note="18 classes" />
          <Stat label="Attendance today" value="94%" note="Learners present" />
          <Stat label="Fees collected" value="71%" note="Of this term’s billing" />
          <Stat label="Assessments due" value="12" note="Across 5 subjects" />
        </div>
        <div className="mt-3 grid gap-2 lg:grid-cols-5">
          <div className="rounded-lg border border-slate-200 p-2.5 lg:col-span-3">
            <p className="mb-2 text-[10px] font-semibold text-slate-600">Fee collection by week</p>
            <div className="flex h-20 items-end gap-1.5">
              {[32, 44, 38, 56, 61, 52, 68, 74].map((h, i) => (
                <span key={i} className="flex-1 rounded-t bg-skulora-teal/80" style={{ height: `${h}%` }} />
              ))}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 p-2.5 lg:col-span-2">
            <p className="mb-2 text-[10px] font-semibold text-slate-600">Announcements</p>
            <ul className="space-y-1.5 text-[10px] text-slate-600">
              <li className="flex gap-1.5"><span className="mt-1 h-1.5 w-1.5 rounded-full bg-skulora-teal" />Mid-term examinations begin Monday</li>
              <li className="flex gap-1.5"><span className="mt-1 h-1.5 w-1.5 rounded-full bg-skulora-teal" />Parents’ meeting, Friday 10:00</li>
              <li className="flex gap-1.5"><span className="mt-1 h-1.5 w-1.5 rounded-full bg-slate-300" />S.2 project materials list published</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  </Frame>
);

const LearnersPreview: React.FC = () => {
  const rows: [string, string, string, string][] = [
    ['ADM/2025/0412', 'Learner A.', 'S.1 East', 'Active'],
    ['ADM/2025/0413', 'Learner B.', 'S.1 West', 'Active'],
    ['ADM/2024/0388', 'Learner C.', 'S.2 East', 'Promoted'],
    ['ADM/2025/0420', 'Learner D.', 'S.1 East', 'Documents pending'],
  ];
  return (
    <Frame title="app.skulora — Learner records">
      <div className="flex gap-3">
        <SideNav active={1} />
        <div className="min-w-0 flex-1">
          <TopBar title="Learners · 642 enrolled" />
          <div className="mb-2 flex flex-wrap gap-2 text-[10px]">
            <span className="rounded-md bg-skulora-navy px-2 py-1 text-white">+ New admission</span>
            <span className="rounded-md border border-slate-200 px-2 py-1 text-slate-600">Class: all</span>
            <span className="rounded-md border border-slate-200 px-2 py-1 text-slate-600">Status: all</span>
          </div>
          <div className="overflow-hidden rounded-lg border border-slate-200">
            <table className="w-full text-left text-[10px]">
              <thead className="bg-slate-50 text-slate-500">
                <tr><th className="p-2 font-semibold">Admission no.</th><th className="p-2 font-semibold">Learner</th><th className="p-2 font-semibold">Class</th><th className="hidden p-2 font-semibold sm:table-cell">Status</th></tr>
              </thead>
              <tbody>
                {rows.map(([no, n, c, st]) => (
                  <tr key={no} className="border-t border-slate-100">
                    <td className="p-2 font-mono text-slate-600">{no}</td>
                    <td className="p-2 font-medium text-skulora-navy">{n}</td>
                    <td className="p-2 text-slate-600">{c}</td>
                    <td className="hidden p-2 sm:table-cell">
                      <span className={`rounded-full px-2 py-0.5 ${st === 'Documents pending' ? 'bg-amber-50 text-amber-800' : 'bg-skulora-teal-50 text-skulora-teal-700'}`}>{st}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Frame>
  );
};

const AssessmentPreview: React.FC = () => {
  const rows: [string, number[], string][] = [
    ['Learner A. (S.2 East)', [3, 2, 3], 'Outstanding'],
    ['Learner B. (S.2 East)', [2, 2, 2], 'Moderate'],
    ['Learner C. (S.2 East)', [2, 1, 2], 'Moderate'],
    ['Learner D. (S.2 East)', [1, 1, 2], 'Basic'],
  ];
  return (
    <Frame title="app.skulora — Activity of Integration scoring">
      <div className="flex gap-3">
        <SideNav active={2} />
        <div className="min-w-0 flex-1">
          <TopBar title="AoI 2 · Geography · Water conservation" />
          <div className="overflow-hidden rounded-lg border border-slate-200">
            <table className="w-full text-left text-[10px]">
              <thead className="bg-slate-50 text-slate-500">
                <tr><th className="p-2 font-semibold">Learner</th><th className="p-2 font-semibold">Criterion 1</th><th className="p-2 font-semibold">Criterion 2</th><th className="p-2 font-semibold">Criterion 3</th><th className="hidden p-2 font-semibold sm:table-cell">Descriptor</th></tr>
              </thead>
              <tbody>
                {rows.map(([n, s, d]) => (
                  <tr key={n} className="border-t border-slate-100">
                    <td className="p-2 font-medium text-skulora-navy">{n}</td>
                    {s.map((v, i) => (
                      <td key={i} className="p-2">
                        <span className="inline-flex gap-0.5">
                          {[1, 2, 3].map((k) => (
                            <span key={k} className={`h-2 w-3 rounded-sm ${k <= v ? 'bg-skulora-teal' : 'bg-slate-200'}`} />
                          ))}
                        </span>
                      </td>
                    ))}
                    <td className="hidden p-2 text-slate-600 sm:table-cell">{d}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-2 flex flex-wrap gap-2 text-[10px]">
            <span className="rounded-full bg-skulora-teal-50 px-2 py-0.5 text-skulora-teal-700">Evidence attached · 3 of 4</span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">Awaiting DOS moderation</span>
          </div>
        </div>
      </div>
    </Frame>
  );
};

const FinancePreview: React.FC = () => (
  <Frame title="app.skulora — Learner fee statement">
    <div className="flex gap-3">
      <SideNav active={3} />
      <div className="min-w-0 flex-1">
        <TopBar title="Fee statement · Learner B. (P.5 Blue)" />
        <div className="mb-2 rounded-lg border border-skulora-teal/40 bg-skulora-teal-50 p-2 text-[10px] text-skulora-teal-700">
          Individual fee arrangement applied — the class fee structure is unchanged.
        </div>
        <table className="w-full text-[10px]">
          <tbody className="text-slate-600">
            {[
              ['Standard class fee (Term 2)', '850,000'],
              ['Agreed arrangement: sibling discount', '− 85,000'],
              ['Payment received — receipt R-0412', '− 400,000'],
              ['Payment received — receipt R-0468', '− 200,000'],
            ].map(([a, b]) => (
              <tr key={a} className="border-b border-slate-100">
                <td className="py-1.5">{a}</td>
                <td className="py-1.5 text-right font-medium text-skulora-navy">{b}</td>
              </tr>
            ))}
            <tr>
              <td className="py-2 font-semibold text-skulora-navy">Outstanding balance (UGX)</td>
              <td className="py-2 text-right text-[13px] font-bold text-skulora-navy">165,000</td>
            </tr>
          </tbody>
        </table>
        <div className="mt-1 flex gap-2 text-[10px]">
          <span className="rounded-md bg-skulora-navy px-2 py-1 text-white">Download statement</span>
          <span className="rounded-md border border-slate-200 px-2 py-1 text-slate-600">Instalment plan</span>
        </div>
      </div>
    </div>
  </Frame>
);

const ParentPreview: React.FC = () => (
  <Frame title="app.skulora — Parent portal" compact>
    <div className="mx-auto max-w-sm">
      <TopBar title="Family overview" />
      <div className="mb-2 rounded-xl bg-skulora-navy p-3 text-white">
        <p className="text-[10px] text-slate-300">Family fees statement · Term 2</p>
        <p className="text-[17px] font-bold">UGX 165,000 <span className="text-[10px] font-normal text-slate-300">outstanding</span></p>
        <p className="text-[10px] text-skulora-teal">2 children linked · each with an individual account</p>
      </div>
      {[
        ['Child 1 · P.5 Blue', 'Report card published', 'Attendance 97%'],
        ['Child 2 · P.2 Green', 'Teacher feedback added', 'Attendance 95%'],
      ].map(([n, a, b]) => (
        <div key={n} className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-2.5">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-skulora-navy">{n}</p>
            <p className="text-[10px] text-slate-500">{a} · {b}</p>
          </div>
          <span className="text-[10px] font-semibold text-skulora-teal-700">View</span>
        </div>
      ))}
      <div className="flex justify-around rounded-lg bg-slate-50 py-2 text-[10px] text-slate-500">
        <span className="flex flex-col items-center gap-0.5 text-skulora-teal-700"><Home className="h-3.5 w-3.5" />Home</span>
        <span className="flex flex-col items-center gap-0.5"><Wallet className="h-3.5 w-3.5" />Fees</span>
        <span className="flex flex-col items-center gap-0.5"><Bell className="h-3.5 w-3.5" />Notices</span>
      </div>
    </div>
  </Frame>
);

const TimetablePreview: React.FC = () => {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  const grid = [
    ['Maths', 'English', 'Science', 'Maths', 'SST'],
    ['English', 'Maths', 'R.E', 'Science', 'English'],
    ['Science', 'SST', 'Maths', 'English', 'P.E'],
  ];
  return (
    <Frame title="app.skulora — Class timetable">
      <div className="flex gap-3">
        <SideNav active={4} />
        <div className="min-w-0 flex-1">
          <TopBar title="P.5 Blue · Weekly timetable" />
          <div className="grid grid-cols-6 gap-1 text-[10px]">
            <span />
            {days.map((d) => <span key={d} className="text-center font-semibold text-slate-500">{d}</span>)}
            {grid.map((row, r) => (
              <React.Fragment key={r}>
                <span className="py-2 text-slate-500">{['8:00', '9:00', '10:30'][r]}</span>
                {row.map((s, c) => (
                  <span
                    key={c}
                    className={`truncate rounded-md px-1 py-2 text-center ${
                      r === 1 && c === 2 ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-300' : 'bg-skulora-teal-50 text-skulora-teal-700'
                    }`}
                  >
                    {s}
                  </span>
                ))}
              </React.Fragment>
            ))}
          </div>
          <p className="mt-2 flex items-center gap-1.5 text-[10px] text-amber-800">
            <Check className="h-3 w-3" /> Conflict check: teacher double-booked on Wednesday, 9:00
          </p>
        </div>
      </div>
    </Frame>
  );
};

const TABS = [
  { id: 'admin', label: 'School administration', text: 'Manage learners, teachers, classes and important school operations from one connected environment.', View: LearnersPreview },
  { id: 'assessment', label: 'Academic intelligence', text: 'Score Activities of Integration against rubrics, attach evidence and route work for DOS moderation.', View: AssessmentPreview },
  { id: 'finance', label: 'School finance', text: 'Manage learner fees, individual arrangements, payment records and financial statements.', View: FinancePreview },
  { id: 'parents', label: 'Parent engagement', text: 'Connect parents to their children’s academic and financial information, with a family overview.', View: ParentPreview },
  { id: 'timetable', label: 'Timetables', text: 'Plan class and teacher timetables with clashes flagged before they reach the classroom.', View: TimetablePreview },
];

/** Accessible tabbed showcase (arrow keys move between tabs). */
export const PreviewShowcase: React.FC = () => {
  const [active, setActive] = useState(0);
  const base = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: React.KeyboardEvent) => {
    const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const next = (active + dir + TABS.length) % TABS.length;
    setActive(next);
    refs.current[next]?.focus();
  };
  const tab = TABS[active];
  return (
    <div>
      <div role="tablist" aria-label="SKULORA interface previews" onKeyDown={onKey} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:px-0">
        {TABS.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => { refs.current[i] = el; }}
            role="tab"
            type="button"
            id={`${base}-tab-${t.id}`}
            aria-selected={i === active}
            aria-controls={`${base}-panel`}
            tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)}
            className={`min-h-11 flex-shrink-0 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors ${
              i === active ? 'bg-skulora-navy text-white' : 'bg-white text-ink ring-1 ring-line hover:ring-skulora-teal'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${base}-panel`} aria-labelledby={`${base}-tab-${tab.id}`} className="mt-6 grid items-start gap-8 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <h3 className="text-2xl font-bold text-navy-900">{tab.label}</h3>
          <p className="mt-3 text-[1.0625rem] leading-relaxed text-ink-muted">{tab.text}</p>
        </div>
        <div className="min-w-0 lg:col-span-8">
          <tab.View />
        </div>
      </div>
    </div>
  );
};
