import type { Timestamp } from 'firebase/firestore';

export type AppCategory = 'Media' | 'Audio' | 'Utility' | 'Productivity' | 'Tools';

export type AppIconKey =
  | 'gallery'
  | 'music'
  | 'shield'
  | 'terminal'
  | 'camera'
  | 'layers'
  | 'sparkles'
  | 'zap';

export type AppStatus = 'published' | 'beta' | 'draft';

export type ReleaseChannel = 'stable' | 'beta' | 'alpha';

export type SourceType = 'uploaded' | 'external' | 'pending';

export interface AppEntry {
  id: string;
  name: string;
  slug: string;
  packageName: string;
  tagline: string;
  description: string;
  category: AppCategory;
  iconKey: AppIconKey;
  previewImage: string;
  latestVersion: string;
  latestVersionCode: number;
  minAndroid: string;
  apkSizeBytes: number;
  sha256: string;
  downloadUrl: string;
  apkFileName: string;
  sourceType: SourceType;
  downloadCount: number;
  status: AppStatus;
  featured: boolean;
  ownerId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface AppRelease {
  id: string;
  appId: string;
  version: string;
  versionCode: number;
  channel: ReleaseChannel;
  releaseDate: string; // YYYY-MM-DD
  notes: string;
  highlights: string[];
  apkSizeBytes: number;
  sha256: string;
  downloadUrl: string;
  apkFileName: string;
  minAndroid: string;
  downloadCount: number;
  ownerId: string;
  createdAt?: Timestamp | null;
}

export interface DownloadEvent {
  id: string;
  appId: string;
  appName: string;
  version: string;
  dayKey: string; // YYYY-MM-DD
  createdAt?: Timestamp | null;
}

export interface FeedbackMessage {
  id: string;
  senderName: string;
  senderEmail: string;
  appName: string;
  message: string;
  status: 'new' | 'reviewed';
  createdAt?: Timestamp | null;
}

export interface DeveloperProfile {
  studioName: string;
  founderName: string;
  tagline: string;
  bio: string;
  contactEmail: string;
  githubUrl: string;
  websiteUrl: string;
  location: string;
  updatedAt?: Timestamp | null;
}

export const BOOTSTRAPPED_ADMIN_EMAILS = [
  'midaifi971@gmail.com',
  'abutalhajaidi@gmail.com',
];

// Blueprint validation constants (mirrored strictly from firebase-blueprint.json)
export const CONSTRAINTS = {
  NAME_MIN: 2,
  NAME_MAX: 60,
  SLUG_PATTERN: /^[a-z0-9-]+$/,
  PACKAGE_PATTERN: /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/,
  TAGLINE_MIN: 4,
  TAGLINE_MAX: 120,
  DESC_MIN: 10,
  DESC_MAX: 1500,
  VERSION_MAX: 30,
  MIN_ANDROID_MAX: 30,
  SHA256_PATTERN: /^([a-fA-F0-9]{64})?$/,
  DATE_PATTERN: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  NOTES_MIN: 4,
  NOTES_MAX: 2000,
  HIGHLIGHTS_MAX: 8,
  FEEDBACK_MSG_MIN: 10,
  FEEDBACK_MSG_MAX: 1500,
};

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return 'Pending APK';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val.toFixed(val >= 10 || idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(Math.max(0, Math.floor(value || 0)));
}

export function todayDayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function slugify(input: string): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return (cleaned || 'jaidi-app').slice(0, 60);
}

export function formatSafeDate(dateStr?: string, ts?: Timestamp | null): string {
  if (dateStr && CONSTRAINTS.DATE_PATTERN.test(dateStr)) {
    const parsed = new Date(`${dateStr}T00:00:00Z`);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      });
    }
  }
  if (ts && typeof ts.toDate === 'function') {
    return ts.toDate().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }
  return 'Recent';
}
