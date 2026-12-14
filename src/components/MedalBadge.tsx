import { useState } from 'react';
import { Award } from 'lucide-react';
import type { MedalTier } from '../types';
import { MEDAL_INFO } from '../utils/mathEngine';

interface MedalBadgeProps {
  tier: MedalTier;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
}

export function MedalBadge({ tier, size = 'md', showLabel = true }: MedalBadgeProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const meta = MEDAL_INFO[tier];

  const dimClass =
    size === 'lg' ? 'w-24 h-24' : size === 'sm' ? 'w-9 h-9' : 'w-14 h-14';

  return (
    <div className="inline-flex items-center gap-3">
      <div
        className={`${dimClass} rounded-2xl border ${meta.accentBorder} ${meta.accentBg} flex items-center justify-center overflow-hidden shrink-0`}
      >
        {meta.image && !imgFailed ? (
          <img
            src={meta.image}
            alt={meta.label}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <Award className={`w-1/2 h-1/2 ${meta.accentText}`} />
        )}
      </div>
      {showLabel && (
        <div className="min-w-0">
          <div className={`font-semibold text-sm ${meta.accentText}`}>{meta.label}</div>
          <div className="text-xs text-slate-500">{meta.requirementText}</div>
        </div>
      )}
    </div>
  );
}
