'use client';

import type { Activity } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { statusStyles } from '@/lib/format';
import { cn } from '@/lib/utils';

export function StatusPill({ label }: { label: string }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        'h-6 rounded-full px-2.5 text-[10px] font-semibold',
        statusStyles[label] ?? 'border-[#d8dfe0] bg-[#f1f4f4] text-[#687878]',
      )}
    >
      <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {label}
    </Badge>
  );
}

export function ProgressBar({
  value,
  tone = 'green',
}: {
  value: number | null;
  tone?: string;
}) {
  const toneClass =
    {
      green: 'bg-[#277860]',
      blue: 'bg-[#4a78a5]',
      gold: 'bg-[#c58b3f]',
      teal: 'bg-[#4b9c96]',
      slate: 'bg-[#7c8e99]',
      gray: 'bg-[#c3cbcc]',
    }[tone] ?? 'bg-[#277860]';
  return (
    <div className="h-2 overflow-hidden rounded-full bg-[#e8eded]">
      {value === null ? (
        <div className="h-full w-1/3 rounded-full bg-[#d9a44b] opacity-80" />
      ) : (
        <div
          className={cn('h-full rounded-full transition-all', toneClass)}
          style={{ width: `${value}%` }}
        />
      )}
    </div>
  );
}

export function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  detail: string;
  icon: typeof Activity;
  tone: 'green' | 'gold' | 'blue' | 'slate';
}) {
  const toneClasses = {
    green: 'bg-[#e6f4ee] text-[#2a775f]',
    gold: 'bg-[#fff3dd] text-[#a36f23]',
    blue: 'bg-[#eaf1f8] text-[#4c7197]',
    slate: 'bg-[#eef1f1] text-[#657878]',
  };
  return (
    <Card className="metric-card">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#73817f]">
            {label}
          </span>
          <span
            aria-hidden="true"
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-xl',
              toneClasses[tone],
            )}
          >
            <Icon className="h-4 w-4" />
          </span>
        </div>
        <div className="mt-4 text-[22px] font-semibold tracking-[-0.03em] text-[#1d302e]">
          {value}
        </div>
        <div className="mt-1 text-[11px] text-[#81908e]">{detail}</div>
      </CardContent>
    </Card>
  );
}

export function SectionTitle({
  eyebrow,
  title,
  detail,
}: {
  eyebrow: string;
  title: string;
  detail?: string;
}) {
  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#9a6b2b]">
        {eyebrow}
      </p>
      <h2 className="mt-1 text-[17px] font-semibold tracking-[-0.02em] text-[#203230]">
        {title}
      </h2>
      {detail ? <p className="mt-1 text-xs text-[#7b8987]">{detail}</p> : null}
    </div>
  );
}
