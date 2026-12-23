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
  size?: 'sm' | 'md' | 'lg';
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

export function AppIconTile({ iconKey, size = 'md' }: AppIconTileProps) {
  const Icon = ICONS[iconKey] || ImageIcon;
  const containerClass =
    size === 'sm'
      ? 'w-9 h-9 rounded-lg'
      : size === 'lg'
        ? 'w-14 h-14 rounded-xl'
        : 'w-11 h-11 rounded-xl';
  const iconClass = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-6 h-6' : 'w-5 h-5';

  return (
    <div
      className={`${containerClass} shrink-0 flex items-center justify-center bg-cyan-950/50 border border-cyan-500/20 text-cyan-400`}
    >
      <Icon className={iconClass} />
    </div>
  );
}
