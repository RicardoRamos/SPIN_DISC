# Security Specification — DISC × SPIN Access Control & Data Invariants

## 1. Master Source of Truth & Data Invariants
1. **Access Control (`authorized_users/{emailKey}`)**:
   - Every user (except the verified bootstrap administrator `ricardoramos021@gmail.com`) MUST have an `active` document in `authorized_users/{emailKey}` where `emailKey == lower(email).replace(/[^a-z0-9]/, '_')` AND `data.email == lower(request.auth.token.email)` AND `request.auth.token.email_verified == true`.
   - Only verified administrators can list, create, update, or delete `authorized_users`.
   - Non-admin verified users may ONLY `get` their own `authorized_users/{myEmailKey}` document to verify their own authorization status (PII isolation: cannot read any other user's email or role).
   - Revoking (`status: 'revoked'`) or deleting a user's `authorized_users` document instantaneously revokes all read/write access to `users/{uid}/playbooks` and `users/{uid}/diagnostics`.
2. **Access Requests (`access_requests/{requestId}`)**:
   - Verified signed-in users can ONLY create/get a request where `requestId == userEmailKey()`, `uid == request.auth.uid`, `email == lower(request.auth.token.email)`, `status == 'pending'`, and `reviewedBy == ''`.
   - Users CANNOT self-approve (`status` cannot be created or updated to `approved` by non-admins) and CANNOT list or read other users' access requests.
   - Once an access request reaches a terminal status (`approved` or `rejected`), non-admins cannot modify it; admins may override or delete it.
3. **Private Playbooks (`users/{userId}/playbooks/{playbookId}`)**:
   - Access strictly requires `isAuthorizedUser() && request.auth.uid == userId && ownerId == request.auth.uid`.
   - `ownerId` and `createdAt` are immutable after creation; `createdAt` and `updatedAt` MUST equal `request.time`.
   - `stages` MUST contain exactly `['S', 'P', 'I', 'N']`, with bounded array sizes (`selectedQuestions <= 20`, `customEntries <= 30`) and bounded strings.
4. **Private Diagnostic State (`users/{userId}/diagnostics/{diagId}`)**:
   - Access strictly requires `isAuthorizedUser() && request.auth.uid == userId && diagId == 'current' && ownerId == request.auth.uid`.
   - `answers` map is bounded (`<= 10` entries), `preferredTieProfile` is restricted to `['', 'D', 'I', 'S', 'C']`, and `updatedAt == request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Self-Authorization Escalation**: Non-admin attempts `create` on `authorized_users/{myEmailKey}` with `{ role: "admin", status: "active" }`.
2. **Email Spoofing (Unverified Token)**: User with `email: "ricardoramos021@gmail.com"` and `email_verified: false` attempts `list` on `authorized_users`.
3. **PII Leak on Allowlist**: Regular user attempts `get` on `authorized_users/other_user_gmail_com` or `list` on `authorized_users`.
4. **Self-Approved Access Request**: Non-admin attempts `create` on `access_requests/{myEmailKey}` with `{ status: "approved" }`.
5. **Shadow / Ghost Field Injection**: Authorized user attempts `create` or `update` on `users/{uid}/playbooks/{id}` including extra ghost field `isAdmin: true` or `tier: "enterprise"`.
6. **Cross-Tenant Playbook Read/Write**: Authorized user A attempts `get`, `list`, or `create` on `users/{uidB}/playbooks/{id}` or sets `ownerId: uidB`.
7. **Revoked User Persistence Attack**: User whose `authorized_users/{emailKey}` has `status: "revoked"` attempts `get` or `update` on their own `users/{uid}/playbooks/{id}`.
8. **ID Poisoning Attack**: Authorized user attempts `create` on `users/{uid}/playbooks/invalid$id!with*spaces` or a 200-char ID.
9. **Client Timestamp Forgery**: Authorized user attempts `create` on `users/{uid}/playbooks/{id}` with client-supplied `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()`.
10. **Immutable Field Tampering**: Authorized user attempts `update` on `users/{uid}/playbooks/{id}` changing `ownerId` or `createdAt`.
11. **Value & Array Poisoning (Denial of Wallet)**: Authorized user attempts `update` on `users/{uid}/playbooks/{id}` with `clientName` > 160 chars, `notes` > 4000 chars, or `selectedQuestions` containing > 20 items.
12. **Terminal State / Foreign Request Tampering**: Non-admin attempts `update` on an `access_requests/{id}` after it was marked `rejected` or attempts to read another user's access request.
