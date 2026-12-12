import React from 'react';
import { Aperture, BrainCircuit, Code2, Zap } from 'lucide-react';
import { getModelCapabilityBadge } from '../config/models';
import { AIModelPreset } from '../types/chat';

interface CapabilityBadgeProps {
  model: AIModelPreset;
  size?: 'xs' | 'sm';
  overrideLabel?: string;
}

export const CapabilityBadge: React.FC<CapabilityBadgeProps> = ({
  model,
  size = 'xs',
  overrideLabel,
}) => {
  const badge = getModelCapabilityBadge(model);
  const label = overrideLabel ?? badge.label;

  const toneClasses: Record<typeof badge.tone, string> = {
    reasoning:
      'border-[#3B82F6]/25 bg-[#3B82F6]/10 text-[#1D4ED8] dark:border-[#3B82F6]/35 dark:bg-[#3B82F6]/15 dark:text-[#93C5FD]',
    coding:
      'border-[#06B6D4]/30 bg-[#06B6D4]/10 text-[#0E7490] dark:border-[#06B6D4]/35 dark:bg-[#06B6D4]/15 dark:text-[#67E8F9]',
    vision:
      'border-sky-500/30 bg-gradient-to-r from-[#3B82F6]/12 to-[#06B6D4]/12 text-[#0369A1] dark:border-cyan-400/30 dark:from-[#3B82F6]/20 dark:to-[#06B6D4]/20 dark:text-[#7DD3FC]',
    flagship:
      'border-slate-300/80 bg-slate-100/90 text-slate-700 dark:border-white/[0.12] dark:bg-white/[0.06] dark:text-slate-200',
  };

  const Icon =
    badge.tone === 'reasoning'
      ? BrainCircuit
      : badge.tone === 'coding'
      ? Code2
      : badge.tone === 'vision'
      ? Aperture
      : Zap;

  const sizeClasses =
    size === 'sm'
      ? 'gap-1.5 px-2.5 py-0.5 text-[11.5px]'
      : 'gap-1 px-2 py-0.5 text-[10.5px]';

  const iconClasses = size === 'sm' ? 'h-3 w-3' : 'h-2.5 w-2.5';

  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border font-medium tracking-tight whitespace-nowrap ${sizeClasses} ${toneClasses[badge.tone]}`}
    >
      <Icon className={`${iconClasses} shrink-0`} />
      <span>{label}</span>
    </span>
  );
};
