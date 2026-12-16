import { Award, ShieldCheck } from 'lucide-react';
import type { TierId } from '@/lib/types';

const TIER_STYLES: Record<
  TierId,
  {
    container: string;
    iconBg: string;
    title: string;
    threshold: string;
  }
> = {
  bronze: {
    container: 'bg-amber-50/70 border-amber-300/80 text-amber-950',
    iconBg: 'bg-amber-800 text-amber-50',
    title: 'Bronze Verified Tier',
    threshold: '>= $1,000 USD',
  },
  silver: {
    container: 'bg-slate-100 border-slate-300 text-slate-900',
    iconBg: 'bg-slate-700 text-white',
    title: 'Silver Verified Tier',
    threshold: '>= $10,000 USD',
  },
  gold: {
    container: 'bg-yellow-50/80 border-yellow-400/80 text-yellow-950',
    iconBg: 'bg-amber-600 text-white',
    title: 'Gold Verified Tier',
    threshold: '>= $100,000 USD',
  },
};

export function TierBadge({
  tierId,
  compact = false,
}: {
  tierId: TierId;
  compact?: boolean;
}) {
  const style = TIER_STYLES[tierId];

  if (compact) {
    return (
      <div
        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold ${style.container}`}
      >
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className="whitespace-nowrap">{style.title}</span>
        <span aria-hidden="true" className="opacity-40">·</span>
        <span className="font-mono tabular-nums whitespace-nowrap">{style.threshold}</span>
      </div>
    );
  }

  return (
    <div
      className={`flex items-center gap-3.5 px-4 py-3 rounded-xl border ${style.container}`}
    >
      <div
        className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${style.iconBg}`}
      >
        <Award className="w-5 h-5" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <div className="font-display text-sm font-bold tracking-tight">
          {style.title}
        </div>
        <div className="text-xs opacity-80 font-mono tabular-nums mt-0.5">
          Attested Threshold: {style.threshold}
        </div>
      </div>
    </div>
  );
}
