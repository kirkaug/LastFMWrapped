import { useState } from 'react';
import { Disc3 } from 'lucide-react';

interface ArtworkProps {
  src?: string;
  alt: string;
  className?: string;
  rounded?: string;
  accent?: string;
}

const GRADIENTS = [
  'from-fuchsia-600 via-purple-600 to-indigo-700',
  'from-lime-400 via-emerald-500 to-teal-700',
  'from-rose-500 via-orange-500 to-amber-500',
  'from-cyan-400 via-blue-600 to-violet-700',
  'from-pink-500 via-red-500 to-yellow-500',
];

function hashIndex(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) % 997;
  }
  return Math.abs(h) % GRADIENTS.length;
}

export function Artwork({ src, alt, className = '', rounded = 'rounded-2xl' }: ArtworkProps) {
  const [errored, setErrored] = useState(false);

  if (src && !errored) {
    return (
      <img
        src={src}
        alt={alt}
        loading="eager"
        onError={() => setErrored(true)}
        className={`object-cover ${rounded} ${className}`}
      />
    );
  }

  const grad = GRADIENTS[hashIndex(alt)];
  const initials = alt
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div
      className={`bg-gradient-to-br ${grad} flex flex-col items-center justify-center text-white select-none ${rounded} ${className}`}
    >
      <Disc3 className="w-1/3 h-1/3 opacity-35 mb-1" />
      <span className="font-display font-extrabold text-lg tracking-tight opacity-90">
        {initials || '♪'}
      </span>
    </div>
  );
}
