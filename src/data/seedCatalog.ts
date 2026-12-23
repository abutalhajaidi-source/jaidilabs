import type { DeveloperProfile } from '../types';

export const HERO_BANNER_IMG = '/src/assets/images/jaidi_labs_banner_1797886396290.jpg';

export const DEFAULT_DEVELOPER_PROFILE: Omit<DeveloperProfile, 'updatedAt'> = {
  studioName: 'JAIDI LABS',
  founderName: 'JAIDI LABS',
  tagline: 'Clean, fast, and reliable Android applications built directly for you.',
  bio: 'Official Android app storefront for JAIDI LABS.',
  contactEmail: 'abutalhajaidi@gmail.com',
  githubUrl: '',
  websiteUrl: '',
  location: '',
};
