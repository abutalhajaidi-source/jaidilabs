import { useEffect, useState } from 'react';
import {
  Camera,
  Headphones,
  Image as ImageIcon,
  Layers,
  ShieldCheck,
  Sparkles,
  Terminal,
  Zap,
} from 'lucide-react';
import type { AppIconKey } from '../types';

interface AppIconTileProps {
  iconKey: AppIconKey;
  iconUrl?: string;
  alt?: string;
  size?: 'sm' | 'md' | 'lg' | 'full';
}

const ICONS = {
  gallery: ImageIcon,
  music: Headphones,
  shield: ShieldCheck,
  terminal: Terminal,
  camera: Camera,
  layers: Layers,
  sparkles: Sparkles,
  zap: Zap,
} as const;

export function AppIconTile({ iconKey, iconUrl, alt = 'App icon', size = 'md' }: AppIconTileProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [iconUrl]);

  const Icon = ICONS[iconKey] || Layers;
  const containerClass =
    size === 'sm'
      ? 'w-10 h-10 rounded-lg'
      : size === 'lg'
        ? 'w-16 h-16 rounded-2xl'
        : size === 'full'
          ? 'w-full aspect-square rounded-2xl'
          : 'w-12 h-12 rounded-xl';
  const iconClass =
    size === 'sm'
      ? 'w-4 h-4'
      : size === 'lg'
        ? 'w-7 h-7'
        : size === 'full'
          ? 'w-12 h-12 sm:w-14 sm:h-14'
          : 'w-5 h-5';

  if (iconUrl && !imgFailed) {
    return (
      <div
        className={`${containerClass} shrink-0 overflow-hidden bg-slate-100 dark:bg-[#060B14] border border-slate-200 dark:border-slate-800`}
      >
        <img
          src={iconUrl}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${containerClass} shrink-0 flex items-center justify-center bg-slate-100 dark:bg-cyan-950/45 border border-slate-200 dark:border-cyan-500/20 text-cyan-600 dark:text-cyan-400`}
    >
      <Icon className={iconClass} />
    </div>
  );
}
