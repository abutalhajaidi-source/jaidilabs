# JAIDI LABS — Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Catalog Integrity**: Only verified admins (`isAdmin()`) may create, edit, or delete records in `/apps/{appId}`, `/apps/{appId}/releases/{releaseId}`, and `/developerProfile/{profileId}`.
2. **Public Reads Only on Non-PII**: Public users may read/list `/apps` only when `resource.data.status in ['published', 'beta']` (admins can read drafts). Public users can read `/apps/{appId}/releases` only if the parent app is `published` or `beta` (or caller is admin).
3. **PII Isolation**: `/feedback/{feedbackId}` contains `senderEmail` and is strictly admin-only for `get`, `list`, `update`, and `delete`. Anyone can submit feedback with strict schema validation, length caps, `status == 'new'`, and `createdAt == request.time`.
4. **Atomic Download Counter Integrity**: Anyone may increment `downloadCount` on a published/beta app strictly by `+1` with zero changes to any other field (`affectedKeys().hasOnly(['downloadCount'])`). Likewise, `downloadEvents` creation requires an existing parent app (`exists(...)`), strict allowed keys, exact `dayKey` format, and `createdAt == request.time`.
5. **Immutable Ownership & Timestamps**: `ownerId` must match `request.auth.uid` on admin create and cannot change on update. `createdAt` must equal `request.time` on create and remain unchanged on update. `updatedAt` must equal `request.time`.
6. **Verified Admin Email Guard**: Bootstrapped admin email checks strictly require `request.auth.token.email_verified == true`.
7. **ID Poisoning Guard**: Every document path variable (`appId`, `releaseId`, `eventId`, `feedbackId`, `profileId`, `userId`) is validated with `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `size <= 128`).
8. **Total Array Guarding**: `highlights` array on `AppRelease` is strictly bounded to `<= 8` items, checking element type (`[0] is string`) when non-empty.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated App Create**: Anonymous caller tries `create /apps/evil-app`. Expected: `PERMISSION_DENIED`.
2. **Unverified Admin Email Spoof**: Caller with `email: "midaifi971@gmail.com"`, `email_verified: false` tries `create /apps/spoof`. Expected: `PERMISSION_DENIED`.
3. **Shadow Field Injection**: Admin tries creating `/apps/test` with extra field `isOfficial: true`. Expected: `PERMISSION_DENIED`.
4. **Counter Manipulation**: Anonymous user tries updating `downloadCount` from `10` to `99999`. Expected: `PERMISSION_DENIED`.
5. **Metadata Tampering During Increment**: Anonymous user tries updating `downloadCount: existing + 1` AND `downloadUrl: "https://evil.test/malware.apk"`. Expected: `PERMISSION_DENIED`.
6. **Value Poisoning on App Name**: Admin tries updating `name` to a 5,000-character string. Expected: `PERMISSION_DENIED`.
7. **ID Poisoning**: Admin tries creating `/apps/bad..id$with!junk`. Expected: `PERMISSION_DENIED`.
8. **Orphaned Release Create**: Admin tries creating `/apps/nonexistent/releases/v1` where parent app does not exist. Expected: `PERMISSION_DENIED`.
9. **Feedback PII Leak (Get)**: Signed-in non-admin user tries `get /feedback/msg-1`. Expected: `PERMISSION_DENIED`.
10. **Feedback PII Leak (List)**: Anonymous user tries `list /feedback`. Expected: `PERMISSION_DENIED`.
11. **Feedback Status Bypass**: Public user submits feedback with `status: "reviewed"`. Expected: `PERMISSION_DENIED`.
12. **Client Timestamp Forgery**: Caller submits `downloadEvents` with backdated `createdAt` instead of `serverTimestamp()`. Expected: `PERMISSION_DENIED`.

## 3. Verification Strategy
See `firestore.rules.test.ts` for declarative verification cases covering all 12 attack payloads.
