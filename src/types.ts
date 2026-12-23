import type { Timestamp } from 'firebase/firestore';

export type AppCategory =
  | 'Media'
  | 'Audio'
  | 'Utility'
  | 'Productivity'
  | 'Tools'
  | 'Games';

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

export type SubmissionStatus = 'pending' | 'approved' | 'rejected';

export interface AppEntry {
  id: string;
  name: string;
  slug: string;
  packageName: string;
  tagline: string;
  description: string;
  category: AppCategory;
  iconKey: AppIconKey;
  iconUrl?: string;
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

export interface AppSubmission {
  id: string;
  name: string;
  packageName: string;
  version: string;
  minAndroid: string;
  category: AppCategory;
  description: string;
  iconUrl: string;
  downloadUrl: string;
  status: SubmissionStatus;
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

export const APP_CATEGORIES: AppCategory[] = [
  'Media',
  'Audio',
  'Utility',
  'Productivity',
  'Tools',
  'Games',
];

// Blueprint validation constants (mirrored verbatim from firebase-blueprint.json)
export const CONSTRAINTS = {
  NAME_MIN: 2,
  NAME_MAX: 60,
  SLUG_PATTERN: /^[a-z0-9-]+$/,
  PACKAGE_MAX: 100,
  PACKAGE_PATTERN: /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/,
  TAGLINE_MIN: 4,
  TAGLINE_MAX: 120,
  DESC_MIN: 10,
  DESC_MAX: 1500,
  URL_MAX: 500,
  VERSION_MAX: 30,
  MIN_ANDROID_MAX: 30,
  SHA256_PATTERN: /^([a-fA-F0-9]{64})?$/,
  DATE_PATTERN: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  NOTES_MIN: 4,
  NOTES_MAX: 2000,
  HIGHLIGHTS_MAX: 8,
  STUDIO_NAME_MIN: 2,
  STUDIO_NAME_MAX: 60,
  SITE_TAGLINE_MIN: 4,
  SITE_TAGLINE_MAX: 160,
  EMAIL_MAX: 120,
};

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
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

export function isValidHttpsUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.length > CONSTRAINTS.URL_MAX) return false;
  return trimmed.startsWith('https://');
}

export function isValidOptionalAssetUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.length > CONSTRAINTS.URL_MAX) return false;
  return (
    trimmed.startsWith('https://') ||
    /^\/api\/apks\/[a-zA-Z0-9_.\-]+$/.test(trimmed) ||
    /^\/src\/assets\/images\/[a-zA-Z0-9_\-]+\.(jpg|jpeg|png|webp)$/.test(trimmed)
  );
}

export function deriveTagline(description: string, fallbackName: string): string {
  const clean = description.replace(/\s+/g, ' ').trim();
  if (!clean) return `${fallbackName} for Android`.slice(0, CONSTRAINTS.TAGLINE_MAX);
  const firstSentence = clean.split(/[.!?\n]/)[0]?.trim() || clean;
  if (firstSentence.length <= CONSTRAINTS.TAGLINE_MAX) {
    return firstSentence.length >= CONSTRAINTS.TAGLINE_MIN
      ? firstSentence
      : `${fallbackName} Android app`.slice(0, CONSTRAINTS.TAGLINE_MAX);
  }
  return `${firstSentence.slice(0, CONSTRAINTS.TAGLINE_MAX - 1).trim()}…`;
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
