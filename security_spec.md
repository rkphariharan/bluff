# BLUFF Firestore Security Specification

## 1. Data Invariants
- Every document in `/users/{userId}` belongs strictly to the authenticated user whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
- PII fields (`email`, `mobile`, `lat`, `lon`, `pincode`) are never readable by other users (`allow get: if isOwner(userId)`, `allow list: if false`).
- `uid` and `createdAt` are immutable after document creation.
- `createdAt` and `updatedAt` must equal `request.time`.
- All strings have explicit `.size()` bounds and regex guards where applicable (`pincode` must be `^([0-9]{6})?$`, `mobile` must be `^[0-9]{0,15}$`, `userId` must be `^[a-zA-Z0-9_\\-]+$`).

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated `get` on `/users/user123` -> Denied (`isSignedIn()` fails).
2. Cross-user `get` on `/users/otherUser` by `user123` -> Denied (`isOwner()` fails).
3. Collection `list` query on `/users` by any signed-in user -> Denied (`allow list: if false`).
4. Create with unverified email (`email_verified: false`) -> Denied (`isVerifiedEmail()` fails).
5. Create with mismatched `uid` (`data.uid != userId`) -> Denied (`uid` integrity check fails).
6. Create with extra shadow field (`{ ..., isAdmin: true }`) -> Denied (`keys().hasOnly(...)` fails).
7. Create with missing required field (`mobile` omitted) -> Denied (`keys().hasAll(...)` fails).
8. Create with forged client `createdAt` timestamp != `request.time` -> Denied.
9. Create with oversized `name` (> 80 chars) or non-string `name` -> Denied.
10. Create with invalid `pincode` (`"ABC123"` or `"12345"`) -> Denied.
11. Update attempting to mutate `uid` or `createdAt` -> Denied (`incoming().uid == existing().uid` and `incoming().createdAt == existing().createdAt`).
12. Update attempting to modify an unlisted field or inject a shadow key -> Denied (`affectedKeys().hasOnly(...)` fails).
