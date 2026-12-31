/**
 * SKULORA brand helpers: the official logo (never recoloured or stretched) and the
 * icon set used across the product page.
 *
 * The supplied logo has a navy wordmark, so on dark backgrounds it is placed on a white
 * tile rather than altered.
 */
import React from 'react';
import {
  Activity, BarChart3, Briefcase, BookOpenCheck, Building2, Calculator, CalendarDays, ClipboardCheck,
  Eye, GraduationCap, HeartHandshake, Layers, LayoutDashboard, Library, LineChart, MessagesSquare,
  Network, Presentation, ShieldCheck, TrendingUp, UserRound, Users, Wallet, Warehouse, WifiOff, Clock,
  type LucideIcon,
} from 'lucide-react';
import { skulora, type IconName } from '../../data/skulora';

const ICONS: Record<IconName, LucideIcon> = {
  admin: Building2,
  learners: Users,
  academic: GraduationCap,
  curriculum: Layers,
  assessment: ClipboardCheck,
  teacher: Presentation,
  finance: Wallet,
  parent: HeartHandshake,
  student: UserRound,
  dos: LineChart,
  calendar: CalendarDays,
  communication: MessagesSquare,
  operations: Warehouse,
  analytics: BarChart3,
  offline: WifiOff,
  resources: Library,
  fragmented: Network,
  monitoring: Activity,
  workload: Clock,
  visibility: Eye,
  security: ShieldCheck,
  portal: LayoutDashboard,
  scale: TrendingUp,
  growth: BookOpenCheck,
  owner: Briefcase,
  bursar: Calculator,
};

export const SkuloraIcon: React.FC<{ name: IconName; className?: string }> = ({ name, className = 'h-5 w-5' }) => {
  const Icon = ICONS[name];
  return <Icon className={className} aria-hidden="true" />;
};

/** Icon in a soft teal square, used on cards. */
export const IconBadge: React.FC<{ name: IconName; dark?: boolean }> = ({ name, dark }) => (
  <span
    className={`inline-flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl ${
      dark ? 'bg-white/10 text-skulora-teal' : 'bg-skulora-teal-50 text-skulora-teal-700'
    }`}
  >
    <SkuloraIcon name={name} />
  </span>
);

/** The official SKULORA logo. `tile` puts it on a white panel for dark backgrounds. */
export const SkuloraLogo: React.FC<{ className?: string; tile?: boolean; eager?: boolean }> = ({
  className = 'h-10 w-auto',
  tile,
  eager,
}) => {
  const img = (
    <img
      src={skulora.logo}
      width={skulora.logoWidth}
      height={skulora.logoHeight}
      alt="SKULORA"
      className={className}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
    />
  );
  if (!tile) return img;
  return <span className="inline-flex rounded-xl bg-white px-4 py-3 shadow-sm">{img}</span>;
};

/** "A product of KJT TECHNOLOGIES" lockup, linking the two brands. */
export const ByKjt: React.FC<{ dark?: boolean; className?: string }> = ({ dark, className = '' }) => (
  <span className={`inline-flex items-center gap-2 text-sm ${dark ? 'text-slate-300' : 'text-ink-muted'} ${className}`}>
    <img
      src={dark ? '/images/branding/kjt-symbol-on-dark.svg' : '/images/branding/kjt-symbol.svg'}
      alt=""
      width={20}
      height={20}
      className="h-5 w-5"
    />
    A product of <strong className={dark ? 'font-semibold text-white' : 'font-semibold text-navy-900'}>KJT TECHNOLOGIES</strong>
  </span>
);
