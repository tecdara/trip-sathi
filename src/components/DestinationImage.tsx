import { useState } from 'react';
import { Compass } from 'lucide-react';

interface DestinationImageProps {
  src: string;
  alt: string;
  title: string;
  category?: string;
  className?: string;
}

export function DestinationImage({
  src,
  alt,
  title,
  category,
  className = 'w-full h-full object-cover',
}: DestinationImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#0B1B32] via-[#122B4D] to-[#0D9488] text-white p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Compass className="w-8 h-8 text-teal-300 mb-2" aria-hidden="true" />
        <p className="font-display text-lg font-semibold leading-snug">{title}</p>
        {category && <p className="text-xs text-slate-200 mt-1">{category}</p>}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
