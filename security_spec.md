# Daymark Firestore Security Specification

## 1. Collections & Ownership Model

- **`/users/{userId}/habits/{habitId}`**: Private subcollection storing a user's daily habits.
  - Master Source of Truth: Path wildcard `userId` must match `request.auth.uid`, and `request.auth.token.email_verified == true`.
  - No PII (`email`, `phone`, `address`) is stored in Firestore.
  - No admin role is required for this personal habit tracker.
  - No `test` collection access is granted; default catch-all denies everything else.

## 2. Data Invariants

1. Every habit document has strictly the required keys: `ownerId`, `name`, `color`, `completedDates`, `createdAt`, `updatedAt`. No extra shadow keys allowed.
2. `ownerId` must equal both the path `userId` and `request.auth.uid`, and is immutable on update.
3. `userId` and `habitId` must match `^[a-zA-Z0-9_\-]+$` and be 1..128 characters.
4. `name` must be a non-empty string with length between 1 and 80 characters.
5. `color` must be one of: `'sage'`, `'terracotta'`, `'ochre'`, `'slate'`, `'plum'`, `'cedar'`.
6. `completedDates` must be a map with at most 3660 entries (10 years of daily logs).
7. `createdAt` must equal `request.time` on create and remain immutable on update.
8. `updatedAt` must equal `request.time` on both create and update.
9. Unverified accounts (`email_verified != true`) and unauthenticated callers are denied all reads and writes.
10. Cross-user reads, lists, creates, updates, and deletes are strictly denied.

## 3. The "Dirty Dozen" Adversarial Payloads

All 12 payloads below must return `PERMISSION_DENIED`:

1. **Unauthenticated read**: `GET /users/alice/habits/h1` with `auth: null`.
2. **Unverified email write**: `CREATE /users/alice/habits/h1` with `auth: { uid: 'alice', email_verified: false }`.
3. **Cross-user read**: `GET /users/alice/habits/h1` with `auth: { uid: 'bob', email_verified: true }`.
4. **Cross-user list**: `LIST /users/alice/habits` with `auth: { uid: 'bob', email_verified: true }`.
5. **Identity spoofing on create**: `CREATE /users/alice/habits/h1` with `ownerId: 'bob'`.
6. **Shadow / ghost field on create**: `CREATE /users/alice/habits/h1` with extra key `isAdmin: true`.
7. **ID poisoning (invalid characters / oversized ID)**: `CREATE /users/alice/habits/bad$id!...` or 200-char ID.
8. **Oversized habit name**: `CREATE /users/alice/habits/h1` with `name` of 81+ characters.
9. **Invalid color enum**: `CREATE /users/alice/habits/h1` with `color: 'neon-pink'`.
10. **Immutable `createdAt` or `ownerId` mutation on update**: `UPDATE /users/alice/habits/h1` changing `ownerId` or `createdAt`.
11. **Client-forged timestamp**: `CREATE /users/alice/habits/h1` with `createdAt: new Date(2020, 0, 1)` instead of `request.time`.
12. **Value poisoning on update**: `UPDATE /users/alice/habits/h1` setting `name: 12345` or `completedDates: 'not-a-map'`.
