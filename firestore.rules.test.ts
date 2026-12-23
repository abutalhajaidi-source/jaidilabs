/**
 * Declarative Firestore Security Rules test specification for JAIDI LABS.
 * Documents and verifies expected ALLOW / PERMISSION_DENIED outcomes
 * for the "Dirty Dozen" attack payloads in security_spec.md.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'ALLOW' | 'PERMISSION_DENIED';
}

export const JAIDI_SECURITY_CASES: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated App Create',
    operation: 'create',
    path: '/apps/evil-app',
    auth: null,
    payload: { name: 'Fake App', status: 'published' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified Admin Email Spoof',
    operation: 'create',
    path: '/apps/spoof-app',
    auth: { uid: 'attacker-1', email: 'midaifi971@gmail.com', email_verified: false },
    payload: { name: 'Spoof App', status: 'published' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow Field Injection on App Create',
    operation: 'create',
    path: '/apps/jaidi-notes',
    auth: { uid: 'admin-1', email: 'midaifi971@gmail.com', email_verified: true },
    payload: { name: 'JAIDI Notes', isOfficial: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Bulk Download Counter Inflation',
    operation: 'update',
    path: '/apps/jaidi-gallery',
    auth: null,
    payload: { downloadCount: 99999 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Metadata Tampering During Counter Increment',
    operation: 'update',
    path: '/apps/jaidi-gallery',
    auth: null,
    payload: { downloadCount: 11, downloadUrl: 'https://evil.example/app.apk' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Oversized Value Poisoning on App Name',
    operation: 'update',
    path: '/apps/jaidi-gallery',
    auth: { uid: 'admin-1', email: 'midaifi971@gmail.com', email_verified: true },
    payload: { name: 'A'.repeat(5000) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Invalid Document ID Poisoning',
    operation: 'create',
    path: '/apps/bad..id$junk',
    auth: { uid: 'admin-1', email: 'midaifi971@gmail.com', email_verified: true },
    payload: { name: 'Bad ID App' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Orphaned Release Record Creation',
    operation: 'create',
    path: '/apps/nonexistent-app/releases/v1-0-0',
    auth: { uid: 'admin-1', email: 'midaifi971@gmail.com', email_verified: true },
    payload: { appId: 'nonexistent-app', version: '1.0.0' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Feedback PII Leak via Get',
    operation: 'get',
    path: '/feedback/msg-1',
    auth: { uid: 'user-2', email: 'other@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Feedback PII Leak via List',
    operation: 'list',
    path: '/feedback',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Feedback Status Bypass on Create',
    operation: 'create',
    path: '/feedback/msg-2',
    auth: null,
    payload: {
      senderName: 'Visitor',
      senderEmail: 'visitor@example.com',
      appName: 'JAIDI GALLERY',
      message: 'Great app, looking forward to RAW photo support.',
      status: 'reviewed',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Client Timestamp Forgery on Download Event',
    operation: 'create',
    path: '/downloadEvents/evt-1',
    auth: null,
    payload: {
      appId: 'jaidi-gallery',
      appName: 'JAIDI GALLERY',
      version: '2.4.1',
      dayKey: '2026-12-21',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
];
