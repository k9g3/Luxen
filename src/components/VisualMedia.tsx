import React, { useState } from 'react';
import { Award } from 'lucide-react';
import { PHOTO_FILTERS } from '../data/mockData';
import { EditorialPlateId, PhotoFilterId, UserProfile } from '../types/luxen';

interface CreatorAvatarProps {
  user: Pick<UserProfile, 'name' | 'avatarUrl' | 'initials' | 'monogramTone'>;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  ring?: 'none' | 'prism' | 'muted';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<CreatorAvatarProps['size']>, string> = {
  xs: 'w-7 h-7 text-[10px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl',
};

const TONE_CLASSES: Record<UserProfile['monogramTone'], string> = {
  electric: 'bg-gradient-to-br from-[#0F2747] via-[#0B1430] to-[#060919] text-[#7DD3FC]',
  violet: 'bg-gradient-to-br from-[#2E134B] via-[#171133] to-[#070A1C] text-[#D8B4FE]',
  indigo: 'bg-gradient-to-br from-[#1C1D54] via-[#101433] to-[#060919] text-[#A5B4FC]',
  cyan: 'bg-gradient-to-br from-[#0E2E47] via-[#0B1730] to-[#050816] text-[#67E8F9]',
  midnight: 'bg-gradient-to-br from-[#162044] via-[#0D132B] to-[#050816] text-[#93C5FD]',
};

export const CreatorAvatar: React.FC<CreatorAvatarProps> = ({
  user,
  size = 'md',
  ring = 'none',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const ringClass =
    ring === 'prism'
      ? 'p-[2px] bg-gradient-to-tr from-[#38BDF8] via-[#6366F1] to-[#A855F7] shadow-[0_0_14px_rgba(56,189,248,0.28)]'
      : ring === 'muted'
        ? 'p-[2px] bg-sky-200/15'
        : '';

  const inner =
    user.avatarUrl && !imgFailed ? (
      <img
        src={user.avatarUrl}
        alt={user.name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-full h-full rounded-full object-cover bg-[#0B1126]"
      />
    ) : (
      <div
        className={`w-full h-full rounded-full flex items-center justify-center font-display font-semibold tracking-wider select-none border border-sky-400/25 ${TONE_CLASSES[user.monogramTone]}`}
        aria-label={user.name}
      >
        {user.initials}
      </div>
    );

  return (
    <div className={`relative rounded-full shrink-0 ${SIZE_CLASSES[size]} ${ringClass} ${className}`}>
      <div className="w-full h-full rounded-full overflow-hidden bg-[#050816] p-[1.5px]">
        {inner}
      </div>
    </div>
  );
};

export const VerifiedMark: React.FC<{ className?: string }> = ({ className = '' }) => (
  <Award
    className={`w-3.5 h-3.5 text-[#38BDF8] shrink-0 inline-block ${className}`}
    aria-label="Verified curator"
  />
);

export const EditorialPlate: React.FC<{ plateId: EditorialPlateId; title?: string }> = ({
  plateId,
  title = 'Editorial Architectural Study',
}) => {
  if (plateId === 'arch_archway') {
    return (
      <div
        className="relative w-full h-full bg-[#070B1C] flex items-center justify-center overflow-hidden"
        role="img"
        aria-label={title}
      >
        <svg viewBox="0 0 600 450" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="prismArchGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.95" />
              <stop offset="50%" stopColor="#818CF8" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#A855F7" stopOpacity="0.3" />
            </linearGradient>
            <radialGradient id="archPrismGlow" cx="50%" cy="38%" r="55%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#050816" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="600" height="450" fill="#060A19" />
          <rect width="600" height="450" fill="url(#archPrismGlow)" />
          <line x1="60" y1="395" x2="540" y2="395" stroke="#38BDF8" strokeOpacity="0.35" strokeWidth="1" />
          <path
            d="M 165 395 L 165 205 A 135 135 0 0 1 435 205 L 435 395"
            fill="none"
            stroke="url(#prismArchGrad)"
            strokeWidth="2"
          />
          <path
            d="M 205 395 L 205 215 A 95 95 0 0 1 395 215 L 395 395"
            fill="#0B1126"
            stroke="#818CF8"
            strokeOpacity="0.4"
            strokeWidth="1"
          />
          <path
            d="M 245 395 L 245 228 A 55 55 0 0 1 355 228 L 355 395"
            fill="#050816"
            stroke="#A855F7"
            strokeOpacity="0.6"
            strokeWidth="1"
          />
          <line x1="300" y1="55" x2="300" y2="395" stroke="#38BDF8" strokeOpacity="0.16" strokeDasharray="4 6" />
          <circle cx="300" cy="218" r="14" fill="none" stroke="#38BDF8" strokeOpacity="0.8" strokeWidth="1.2" />
          <text
            x="300"
            y="426"
            textAnchor="middle"
            fill="#8B9BB8"
            fontSize="11"
            letterSpacing="4"
            fontFamily="Outfit, sans-serif"
          >
            STUDY NO. 14 · ZURICH GALLERY THRESHOLD
          </text>
        </svg>
      </div>
    );
  }

  if (plateId === 'horology_compass') {
    return (
      <div
        className="relative w-full h-full bg-[#060A19] flex items-center justify-center overflow-hidden"
        role="img"
        aria-label={title}
      >
        <svg viewBox="0 0 600 450" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="compassGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#A855F7" />
            </linearGradient>
          </defs>
          <rect width="600" height="450" fill="#060A19" />
          <circle cx="300" cy="215" r="130" fill="#0B1126" stroke="url(#compassGrad)" strokeOpacity="0.7" strokeWidth="1.6" />
          <circle cx="300" cy="215" r="102" fill="none" stroke="#38BDF8" strokeOpacity="0.3" strokeDasharray="3 7" />
          <circle cx="300" cy="215" r="64" fill="#050816" stroke="#A855F7" strokeOpacity="0.55" strokeWidth="1" />
          <line x1="300" y1="70" x2="300" y2="360" stroke="#38BDF8" strokeOpacity="0.22" />
          <line x1="155" y1="215" x2="445" y2="215" stroke="#38BDF8" strokeOpacity="0.22" />
          <line x1="300" y1="215" x2="365" y2="145" stroke="#38BDF8" strokeWidth="2.2" />
          <circle cx="300" cy="215" r="7" fill="#A855F7" />
          <text
            x="300"
            y="418"
            textAnchor="middle"
            fill="#8B9BB8"
            fontSize="11"
            letterSpacing="4"
            fontFamily="Outfit, sans-serif"
          >
            CALIBRE 11 · GENEVA ESCAPEMENT STUDY
          </text>
        </svg>
      </div>
    );
  }

  if (plateId === 'atelier_drape') {
    return (
      <div
        className="relative w-full h-full bg-[#060A19] flex items-center justify-center overflow-hidden"
        role="img"
        aria-label={title}
      >
        <svg viewBox="0 0 600 450" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
          <rect width="600" height="450" fill="#060A19" />
          <path d="M 140 60 Q 250 180 210 385" fill="none" stroke="#38BDF8" strokeOpacity="0.7" strokeWidth="1.6" />
          <path d="M 230 50 Q 320 190 285 385" fill="none" stroke="#818CF8" strokeOpacity="0.55" strokeWidth="1.3" />
          <path d="M 330 65 Q 400 200 370 385" fill="none" stroke="#A855F7" strokeOpacity="0.45" strokeWidth="1.1" />
          <path d="M 430 80 Q 470 210 445 385" fill="none" stroke="#6366F1" strokeOpacity="0.3" strokeWidth="1" />
          <text
            x="300"
            y="418"
            textAnchor="middle"
            fill="#8B9BB8"
            fontSize="11"
            letterSpacing="4"
            fontFamily="Outfit, sans-serif"
          >
            ATELIER DRAPE · SILK &amp; WOOL SILHOUETTE
          </text>
        </svg>
      </div>
    );
  }

  return (
    <div
      className="relative w-full h-full bg-[#060A19] flex items-center justify-center overflow-hidden"
      role="img"
      aria-label={title}
    >
      <svg viewBox="0 0 500 500" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="stairPrism" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#A855F7" stopOpacity="0.35" />
          </linearGradient>
        </defs>
        <rect width="500" height="500" fill="#060A19" />
        <rect x="44" y="44" width="412" height="412" fill="none" stroke="#38BDF8" strokeOpacity="0.2" strokeWidth="1" />
        {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
          <g key={idx}>
            <rect
              x={85 + idx * 34}
              y={355 - idx * 34}
              width={250 - idx * 24}
              height="26"
              fill={idx % 2 === 0 ? '#0D1530' : '#091026'}
              stroke="url(#stairPrism)"
              strokeWidth="1"
            />
            <line
              x1={85 + idx * 34}
              y1={355 - idx * 34}
              x2={85 + idx * 34 + (250 - idx * 24)}
              y2={355 - idx * 34}
              stroke="#38BDF8"
              strokeOpacity="0.75"
              strokeWidth="1.2"
            />
          </g>
        ))}
        <text
          x="250"
          y="428"
          textAnchor="middle"
          fill="#8B9BB8"
          fontSize="11"
          letterSpacing="3.5"
          fontFamily="Outfit, sans-serif"
        >
          NERO MARQUINA · LUMINOUS REVEAL
        </text>
      </svg>
    </div>
  );
};

interface PostVisualProps {
  mediaType?: 'image' | 'video';
  imageUrl?: string;
  videoUrl?: string;
  plateId?: EditorialPlateId;
  photoFilter?: PhotoFilterId;
  alt: string;
  aspectRatio?: '4/3' | '1/1' | '3/4' | '4/5' | '16/9';
  showVideoControls?: boolean;
  className?: string;
}

const ASPECT_CLASS: Record<NonNullable<PostVisualProps['aspectRatio']>, string> = {
  '4/3': 'aspect-[4/3]',
  '1/1': 'aspect-square',
  '3/4': 'aspect-[3/4]',
  '4/5': 'aspect-[4/5]',
  '16/9': 'aspect-video',
};

export const PostVisual: React.FC<PostVisualProps> = ({
  mediaType = 'image',
  imageUrl,
  videoUrl,
  plateId,
  photoFilter = 'original',
  alt,
  aspectRatio = '4/3',
  showVideoControls = true,
  className = '',
}) => {
  const [hasError, setHasError] = useState(false);
  const filterMeta =
    PHOTO_FILTERS.find((f) => f.id === photoFilter) || PHOTO_FILTERS[0];

  const isVideo = mediaType === 'video' && Boolean(videoUrl);

  return (
    <div
      className={`relative w-full overflow-hidden bg-[#0B1126] ${ASPECT_CLASS[aspectRatio]} ${className}`}
    >
      {isVideo && !hasError ? (
        <>
          <video
            src={videoUrl}
            playsInline
            muted={!showVideoControls}
            loop
            autoPlay={!showVideoControls}
            controls={showVideoControls}
            onError={() => setHasError(true)}
            className={`w-full h-full object-cover transition-all duration-300 ease-out ${filterMeta.className}`}
          />
          {filterMeta.hasVignette && (
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none luxen-vignette"
            />
          )}
        </>
      ) : imageUrl && !hasError ? (
        <>
          <img
            src={imageUrl}
            alt={alt}
            referrerPolicy="no-referrer"
            onError={() => setHasError(true)}
            className={`w-full h-full object-cover transition-all duration-300 ease-out ${filterMeta.className}`}
            loading="lazy"
          />
          {filterMeta.hasVignette && (
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none luxen-vignette"
            />
          )}
        </>
      ) : (
        <EditorialPlate plateId={plateId || 'arch_archway'} title={alt} />
      )}
    </div>
  );
};
