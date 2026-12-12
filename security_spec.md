# Nira AI — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict PII Isolation**: `/users/{userId}` stores private email and profile info; only `request.auth.uid == userId` may `get`, `create`, `update`, or `delete`. Listing `/users` is forbidden.
2. **Master Gate Parent Existence**: No document in `/users/{userId}/chats/{chatId}` or `/users/{userId}/apps/{appId}` may be created or updated unless the parent `/users/{userId}` profile document exists and `ownerId == userId == request.auth.uid`.
3. **Verified Identity & Immutable Ownership**: All writes require `request.auth != null && request.auth.token.email_verified == true`. `ownerId`, `uid`, `id`, and `createdAt` are immutable after creation.
4. **Temporal Integrity**: `createdAt` must equal `request.time` on creation; `updatedAt` must equal `request.time` on creation and update.
5. **Public Share Safety**: `/published_apps/{slug}` contains zero PII (no email/phone/address). Anyone with the exact valid `slug` may `get` it, while `list` is strictly scoped to `existing().ownerId == request.auth.uid` and writes/deletes are strictly owner-only.
6. **Bounded Resource Sizes**: Every string field enforces explicit `.size()` bounds; arrays enforce explicit max counts (`messages.size() <= 120`, `files.size() <= 25`) and element type guards.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Fail with PERMISSION_DENIED)
1. **Cross-User PII Read**: User B calls `get(/users/userA)` -> DENIED.
2. **User Directory Scraping**: User A calls `list(/users)` -> DENIED.
3. **Shadow Field Injection on Profile**: User A creates `/users/userA` with extra field `isAdmin: true` -> DENIED (`hasOnly` check).
4. **Unverified Email Write**: User with `email_verified: false` creates `/users/userA` -> DENIED.
5. **Orphaned Chat Creation**: User A creates `/users/userA/chats/chat_1` before `/users/userA` exists -> DENIED (Master Gate `exists()`).
6. **Identity Spoofing on Chat**: User A creates `/users/userA/chats/chat_1` with `ownerId: "userB"` -> DENIED.
7. **ID Poisoning**: User A creates `/users/userA/chats/../../../etc/passwd` or 200-char ID -> DENIED (`isValidId`).
8. **Backdated Timestamp Fraud**: User A creates chat with client timestamp `createdAt: 2020-01-01` -> DENIED (`request.time` check).
9. **Immutable Field Tampering**: User A updates chat attempting to alter `createdAt` or `ownerId` -> DENIED (`affectedKeys().hasOnly(...)`).
10. **Oversized Array / Type Poisoning**: User A writes `files: ["not-a-map"]` or `messages` with 150 entries -> DENIED (array guard).
11. **Hijacking Another User's Published App**: User B calls `update` or `delete` on `/published_apps/app_from_userA` -> DENIED.
12. **Unscoped Published App Scraping**: User B calls `list(/published_apps)` without `where('ownerId', '==', 'userB')` -> DENIED (`existing().ownerId == request.auth.uid`).
