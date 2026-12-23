import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { AppEntry, AppRelease, DeveloperProfile } from '../types';

export const HERO_BANNER_IMG = '/src/assets/images/jaidi_labs_banner_1797886396290.jpg';
export const GALLERY_PREVIEW_IMG = '/src/assets/images/jaidi_gallery_preview_1797886397994.jpg';
export const MUSIC_PREVIEW_IMG = '/src/assets/images/jaidi_music_preview_1797886396633.jpg';
export const DEVELOPER_AVATAR_IMG = '/src/assets/images/developer_avatar_1797886397531.jpg';

export const DEFAULT_DEVELOPER_PROFILE: Omit<DeveloperProfile, 'updatedAt'> = {
  studioName: 'JAIDI LABS',
  founderName: 'ABU TALHA JAIDI',
  tagline: 'Crafting Clean, Modern Android Experiences',
  bio: 'Independent Android studio focused on ultra-fast, lightweight, privacy-first applications designed with calm dark aesthetics, fluid 120Hz motion, and zero clutter.',
  contactEmail: 'abutalhajaidi@gmail.com',
  githubUrl: '',
  websiteUrl: '',
  location: 'Bangladesh',
};

/**
 * Official showcase catalog rendered immediately for visitors when Firestore
 * does not yet contain published app entries. Once an admin syncs or uploads
 * apps into Firestore, the live database becomes the sole source of truth.
 */
export const SHOWCASE_APPS: (AppEntry & { isShowcase?: boolean })[] = [
  {
    id: 'jaidi-gallery',
    isShowcase: true,
    name: 'JAIDI GALLERY',
    slug: 'jaidi-gallery',
    packageName: 'com.jaidilabs.gallery',
    tagline: 'High-speed media viewer for Android',
    description:
      'Engineered for instant thumbnail decoding, fluid gesture navigation, and crisp high-DPI viewing across large photo libraries. Features distraction-free fullscreen mode, smart folder grouping, OLED true-black viewing, and lightweight EXIF inspection with zero background tracking or ads.',
    category: 'Media',
    iconKey: 'gallery',
    previewImage: GALLERY_PREVIEW_IMG,
    latestVersion: '1.4.2',
    latestVersionCode: 142,
    minAndroid: 'Android 9.0+',
    apkSizeBytes: 0,
    sha256: '',
    downloadUrl: '',
    apkFileName: 'JAIDI-GALLERY-v1.4.2.apk',
    sourceType: 'pending',
    downloadCount: 0,
    status: 'published',
    featured: true,
    ownerId: 'showcase',
    createdAt: null,
    updatedAt: null,
  },
  {
    id: 'jaidi-music',
    isShowcase: true,
    name: 'JAIDI MUSIC',
    slug: 'jaidi-music',
    packageName: 'com.jaidilabs.music',
    tagline: 'Lightweight audio player with smooth animations',
    description:
      'A refined offline audio player built around gapless playback, tactile waveform scrubbing, and fluid 120Hz screen transitions. Supports FLAC, MP3, AAC, and OGG out of the box with minimal battery drain, adaptive album color styling, and a calm dark-first interface.',
    category: 'Audio',
    iconKey: 'music',
    previewImage: MUSIC_PREVIEW_IMG,
    latestVersion: '2.1.0',
    latestVersionCode: 210,
    minAndroid: 'Android 8.1+',
    apkSizeBytes: 0,
    sha256: '',
    downloadUrl: '',
    apkFileName: 'JAIDI-MUSIC-v2.1.0.apk',
    sourceType: 'pending',
    downloadCount: 0,
    status: 'published',
    featured: true,
    ownerId: 'showcase',
    createdAt: null,
    updatedAt: null,
  },
];

export const SHOWCASE_RELEASES: Record<string, AppRelease[]> = {
  'jaidi-gallery': [
    {
      id: 'v1-4-2',
      appId: 'jaidi-gallery',
      version: '1.4.2',
      versionCode: 142,
      channel: 'stable',
      releaseDate: '2026-12-18',
      notes:
        'Major rendering pipeline upgrade delivering faster cold-start gallery loads, improved pinch-to-zoom damping, and refined OLED dark theme contrast.',
      highlights: [
        'Faster hardware-accelerated thumbnail grid scrolling',
        'Improved gesture dismissal transitions on high-refresh displays',
        'Refined EXIF metadata sheet with cleaner tabular alignment',
        'Reduced idle memory footprint on 10,000+ photo libraries',
      ],
      apkSizeBytes: 0,
      sha256: '',
      downloadUrl: '',
      apkFileName: 'JAIDI-GALLERY-v1.4.2.apk',
      minAndroid: 'Android 9.0+',
      downloadCount: 0,
      ownerId: 'showcase',
      createdAt: null,
    },
    {
      id: 'v1-4-0',
      appId: 'jaidi-gallery',
      version: '1.4.0',
      versionCode: 140,
      channel: 'stable',
      releaseDate: '2026-11-29',
      notes:
        'Introduced smart folder grouping, quick favorites pinning, and smoother shared-element transitions when opening images.',
      highlights: [
        'Shared-element hero zoom between grid and fullscreen viewer',
        'Pinned albums view with customizable column density',
        'Improved HEIC and WebP decoding performance',
      ],
      apkSizeBytes: 0,
      sha256: '',
      downloadUrl: '',
      apkFileName: 'JAIDI-GALLERY-v1.4.0.apk',
      minAndroid: 'Android 9.0+',
      downloadCount: 0,
      ownerId: 'showcase',
      createdAt: null,
    },
  ],
  'jaidi-music': [
    {
      id: 'v2-1-0',
      appId: 'jaidi-music',
      version: '2.1.0',
      versionCode: 210,
      channel: 'stable',
      releaseDate: '2026-12-20',
      notes:
        'Introduces smooth waveform seek animations, adaptive album art color extraction, and refined lock-screen media controls for Android 14+.',
      highlights: [
        'Interactive waveform scrubbing with subtle haptic feedback',
        'Gapless playback engine for FLAC and lossless albums',
        'Updated mini-player transition curves tuned for 120Hz panels',
        'Sleep timer and drag-to-reorder playback queue',
      ],
      apkSizeBytes: 0,
      sha256: '',
      downloadUrl: '',
      apkFileName: 'JAIDI-MUSIC-v2.1.0.apk',
      minAndroid: 'Android 8.1+',
      downloadCount: 0,
      ownerId: 'showcase',
      createdAt: null,
    },
    {
      id: 'v2-0-3',
      appId: 'jaidi-music',
      version: '2.0.3',
      versionCode: 203,
      channel: 'stable',
      releaseDate: '2026-11-16',
      notes:
        'Stability update improving Bluetooth headset resume behavior, folder-based library scanning speed, and lyrics scrolling smoothness.',
      highlights: [
        'Faster initial media scan for large local audio folders',
        'Smoother synchronized lyrics auto-scroll',
        'Lower background battery usage during screen-off playback',
      ],
      apkSizeBytes: 0,
      sha256: '',
      downloadUrl: '',
      apkFileName: 'JAIDI-MUSIC-v2.0.3.apk',
      minAndroid: 'Android 8.1+',
      downloadCount: 0,
      ownerId: 'showcase',
      createdAt: null,
    },
  ],
};

/**
 * Seeds the official JAIDI LABS starter catalog explicitly when triggered by a signed-in admin.
 * Never invoked automatically on mount to respect Firestore write quotas and user agency.
 */
export async function seedInitialCatalog(ownerUid: string): Promise<void> {
  const batch = writeBatch(db);

  const profileRef = doc(db, 'developerProfile', 'main');
  batch.set(profileRef, {
    ...DEFAULT_DEVELOPER_PROFILE,
    updatedAt: serverTimestamp(),
  });

  for (const item of SHOWCASE_APPS) {
    const { isShowcase: _ignored, createdAt: _c, updatedAt: _u, ...appData } = item;
    batch.set(doc(db, 'apps', item.id), {
      ...appData,
      ownerId: ownerUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const rels = SHOWCASE_RELEASES[item.id] || [];
    for (const rel of rels) {
      const { createdAt: _rc, ...relData } = rel;
      batch.set(doc(db, 'apps', item.id, 'releases', rel.id), {
        ...relData,
        ownerId: ownerUid,
        createdAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'apps');
  }
}
