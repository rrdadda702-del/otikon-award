'use client';

import { useState } from 'react';

export default function NomineeImage({
  src,
  alt,
  className = '',
  fallbackLabel = 'O',
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`w-full h-full grid place-items-center bg-[#1c1813] text-[#d8b76a] font-serif text-2xl select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        {fallbackLabel}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={`w-full h-full object-cover ${className}`}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}
