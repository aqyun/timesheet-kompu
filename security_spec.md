# Security Specification — LogKerja PKP (Biro Komunikasi Publik Kementerian PKP)

## 1. Data Invariants

1. **Ownership Integrity**: Every document in `/timeLogs/{logId}` MUST have `ownerId == request.auth.uid` on creation, and `ownerId` MUST be strictly immutable on update.
2. **Division–Team Structural Consistency**: Every `TimeLog` and `UserProfile` MUST pair `divisionId` with a valid `teamId` belonging to that exact unit:
   - `bagian-1` -> `tim-strategi-komunikasi`, `tim-media-massa`, `tim-media-sosial`, `tim-audiovisual`
   - `bagian-2` -> `tim-ppid`, `tim-pengaduan`, `tim-kelembagaan`, `tim-analisis-media`
   - `subbag-tu` -> `subbag-tata-usaha`
3. **Temporal Integrity**: `createdAt` on create and `updatedAt` on create/update MUST strictly equal `request.time`. `createdAt` is immutable after creation.
4. **Role Escalation Prevention**: Users creating their own `/users/{userId}` document MUST set `role == 'pegawai'` unless already an admin. Users CANNOT modify their own `role` field on update.
5. **Terminal State Locking**: Once a `/timeLogs/{logId}` document has `status == 'disetujui'`, regular employees (`!isAdmin()`) CANNOT modify or delete it. Only verified administrators can correct or override an approved log.
6. **Verified Identity**: All write operations require `request.auth != null && request.auth.token.email_verified == true`.
7. **PII & Collection Isolation**: `/users/{userId}` can only be read by its owner or a verified admin. `/timeLogs` list queries MUST evaluate `resource.data.ownerId == request.auth.uid || isAdmin()`.
8. **Strict Key Allowlisting & Payload Sizing**: Shadow fields are rejected via `hasAll` + `hasOnly` on create and `affectedKeys().hasOnly(...)` on update. Every string has explicit `.size()` bounds.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Target Path | Malicious Payload / Condition | Expected Result |
|---|---------------|-------------|-------------------------------|-----------------|
| 1 | Shadow Field Injection | `/timeLogs/log_1` (create) | Valid TimeLog + `{ "isVerifiedByMinister": true }` | PERMISSION_DENIED |
| 2 | Identity Spoofing | `/timeLogs/log_2` (create) | `{ "ownerId": "other_user_uid", ... }` | PERMISSION_DENIED |
| 3 | Unverified Email Admin Spoof | `/timeLogs/log_1` (update) | `email: "aqyunmaulidin@gmail.com"`, `email_verified: false` | PERMISSION_DENIED |
| 4 | Self-Assigned Admin Role | `/users/user_a` (create) | `{ "uid": "user_a", "role": "admin", ... }` | PERMISSION_DENIED |
| 5 | Role Escalation on Update | `/users/user_a` (update) | Update `role` from `"pegawai"` to `"admin"` | PERMISSION_DENIED |
| 6 | Cross-Division Team Mismatch | `/timeLogs/log_3` (create) | `{ "divisionId": "bagian-1", "teamId": "subbag-tata-usaha", ... }` | PERMISSION_DENIED |
| 7 | Terminal State Tampering | `/timeLogs/approved_1` (update) | Owner tries to edit `durationHours` when `existing().status == "disetujui"` | PERMISSION_DENIED |
| 8 | Self-Approval Shortcutting | `/timeLogs/log_4` (create) | Regular employee creates log with `{ "status": "disetujui" }` | PERMISSION_DENIED |
| 9 | Resource / ID Poisoning | `/timeLogs/invalid$$id_1500chars` (create) | Document ID fails `^[a-zA-Z0-9_\-]+$` or > 128 chars | PERMISSION_DENIED |
| 10 | Value Poisoning (Oversized String) | `/timeLogs/log_5` (update) | `activityDescription` with 10,000-character string | PERMISSION_DENIED |
| 11 | Client Timestamp Forgery | `/timeLogs/log_6` (create) | `createdAt` set to backdated client timestamp != `request.time` | PERMISSION_DENIED |
| 12 | Cross-User Profile PII Read | `/users/user_b` (get) | Authenticated `user_a` (non-admin) reads `/users/user_b` | PERMISSION_DENIED |
