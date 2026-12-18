import { Badge } from '@/components/ui/primitives';

export type NomineeMetadata = {
  kind?: 'DUO' | 'EPISODE' | 'SCENE' | 'MUSIC' | 'VOICE' | 'PERSON' | 'STUDIO' | 'ANIME' | 'CHARACTER' | 'SEQUEL';
  animeTitle?: string;
  season?: string;
  releaseYear?: number;
  sourceRef?: string;
  // DUO
  character1?: { name: string; imageUrl?: string | null; source?: string };
  character2?: { name: string; imageUrl?: string | null; source?: string };
  showCode?: string;
  showTitle?: string;
  needsReview?: boolean;
  // EPISODE / SCENE
  episodeNumber?: number;
  episodeTitle?: string;
  airDate?: string;
  // VOICE
  performer?: string;
  characterName?: string;
  language?: string;
  // MUSIC
  songTitle?: string;
  artist?: string;
  composer?: string;
  trackType?: string;
  // PRODUCTION
  creditName?: string;
  creditRole?: string;
  studioName?: string;
};

function getInitials(name: string): string {
  const parts = name
    .replace(/\([^)]*\)/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'OA';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function NomineeArtwork({
  label,
  imageUrl,
  metadata,
  badgeText,
}: {
  label: string;
  imageUrl?: string | null;
  metadata?: NomineeMetadata | null;
  badgeText?: string | null;
}) {
  if (metadata?.kind === 'DUO' && metadata.character1 && metadata.character2) {
    const img1 = metadata.character1.imageUrl || imageUrl || null;
    const img2 = metadata.character2.imageUrl || imageUrl || null;
    return (
      <div className="relative aspect-[3/4] bg-[#16151c] overflow-hidden grid grid-cols-2 gap-0.5 bg-[#28262b]">
        <div className="relative h-full bg-[#18171e] overflow-hidden">
          {img1 ? (
            <img
              src={img1}
              alt={metadata.character1.name}
              className="w-full h-full object-cover"
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full grid place-items-center bg-gradient-to-br from-[#231f28] to-[#131218] text-[#d8b76a] font-serif text-xl font-semibold">
              {getInitials(metadata.character1.name)}
            </div>
          )}
          <span className="absolute bottom-1 left-1 right-1 bg-black/80 px-1 py-0.5 text-[8px] text-[#f4f0e8] truncate rounded-xs text-center">
            {metadata.character1.name}
          </span>
        </div>
        <div className="relative h-full bg-[#18171e] overflow-hidden">
          {img2 ? (
            <img
              src={img2}
              alt={metadata.character2.name}
              className="w-full h-full object-cover"
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full grid place-items-center bg-gradient-to-br from-[#1b1b24] to-[#131218] text-[#d8b76a] font-serif text-xl font-semibold">
              {getInitials(metadata.character2.name)}
            </div>
          )}
          <span className="absolute bottom-1 left-1 right-1 bg-black/80 px-1 py-0.5 text-[8px] text-[#f4f0e8] truncate rounded-xs text-center">
            {metadata.character2.name}
          </span>
        </div>
        <span
          aria-hidden="true"
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 w-6 h-6 rounded-full bg-[#09090d]/95 border border-[#d8b76a]/80 text-[#d8b76a] text-xs font-bold grid place-items-center shadow"
        >
          ×
        </span>
        {badgeText && (
          <span className="absolute top-2 left-2 bg-[#d8b76a] text-[#17130c] px-2 py-0.5 text-[10px] font-bold rounded-sm z-10">
            {badgeText}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="relative aspect-[3/4] bg-[#18171e] overflow-hidden">
      {imageUrl ? (
        <img src={imageUrl} alt={label} className="w-full h-full object-cover" loading="lazy" />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center bg-gradient-to-br from-[#1f1d27] to-[#101016]">
          <span className="text-[#d8b76a] font-serif text-xl font-semibold mb-1">{getInitials(label)}</span>
          <span className="text-[10px] text-[#a19da0] line-clamp-3 leading-tight">{label}</span>
        </div>
      )}
      {badgeText && (
        <span className="absolute top-2 left-2 bg-[#d8b76a] text-[#17130c] px-2 py-0.5 text-[10px] font-bold rounded-sm">
          {badgeText}
        </span>
      )}
      {metadata?.kind === 'EPISODE' && metadata.episodeNumber && (
        <span className="absolute bottom-2 left-2 bg-[#09090d]/90 border border-[#d8b76a]/50 text-[#d8b76a] px-2 py-0.5 text-[9px] font-semibold rounded-sm">
          EP {metadata.episodeNumber}
        </span>
      )}
      {metadata?.language && (
        <span className="absolute top-2 right-2 bg-[#09090d]/90 border border-white/20 text-[#f4f0e8] px-1.5 py-0.5 text-[9px] font-semibold rounded-sm">
          {metadata.language}
        </span>
      )}
    </div>
  );
}

export function NomineeMetaDetails({
  subtitle,
  description,
  sourceName,
  verificationStatus,
  showVerification = false,
  metadata,
}: {
  subtitle?: string | null;
  description?: string | null;
  sourceName?: string | null;
  verificationStatus?: string | null;
  showVerification?: boolean;
  metadata?: NomineeMetadata | null;
}) {
  return (
    <div className="space-y-1">
      {subtitle && <p className="text-[10px] text-[#a19da0] line-clamp-2">{subtitle}</p>}
      {metadata?.kind === 'EPISODE' && (
        <div className="text-[9px] text-[#d8b76a]">
          {metadata.season ? `${metadata.season} · ` : ''}
          {metadata.airDate || ''}
        </div>
      )}
      {description && <p className="text-[10px] text-[#8f8a8e] line-clamp-2 leading-snug">{description}</p>}
      <div className="flex flex-wrap gap-1 pt-0.5">
        {showVerification && verificationStatus === 'NEEDS_REVIEW' && <Badge tone="amber">Needs Review</Badge>}
        {sourceName && <span className="text-[8px] text-[#767178]">Source: {sourceName}</span>}
      </div>
    </div>
  );
}
