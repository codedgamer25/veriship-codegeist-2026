import { useState } from 'react';
import type { ReviewerProfile } from '../core/types';
import priyaAvatar from '../assets/images/avatar_priya_nair_1795790662421.jpg';
import marcusAvatar from '../assets/images/avatar_marcus_vance_1795790662170.jpg';
import elenaAvatar from '../assets/images/avatar_elena_rostova_1795790663860.jpg';

const AVATAR_BY_REVIEWER_ID: Record<string, string> = {
  'rev-priya': priyaAvatar,
  'rev-marcus': marcusAvatar,
  'rev-elena': elenaAvatar,
};

interface ReviewerAvatarProps {
  reviewer?: ReviewerProfile;
  size?: 'sm' | 'md';
}

export function ReviewerAvatar({ reviewer, size = 'sm' }: ReviewerAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const dim = size === 'sm' ? 'h-7 w-7 text-[11px]' : 'h-9 w-9 text-xs';

  if (!reviewer) {
    return (
      <span
        className={`${dim} inline-flex shrink-0 items-center justify-center rounded-full bg-slate-200 font-medium text-slate-600`}
        aria-hidden="true"
      >
        —
      </span>
    );
  }

  const resolvedSrc = AVATAR_BY_REVIEWER_ID[reviewer.id] ?? reviewer.avatarUrl;

  if (imgFailed || !resolvedSrc) {
    return (
      <span
        className={`${dim} inline-flex shrink-0 items-center justify-center rounded-full bg-slate-800 font-medium text-white`}
        title={reviewer.name}
      >
        {reviewer.initials}
      </span>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={reviewer.name}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={`${dim} shrink-0 rounded-full object-cover ring-1 ring-slate-200`}
    />
  );
}
