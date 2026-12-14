# FinSmart Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Ownership**: Every document in `products`, `batches`, `movements`, `sales`, `wastage`, and `notifications` belongs to a single verified `ownerId` matching `request.auth.uid`, and `users/{userId}` belongs solely to `request.auth.uid`.
2. **Email Verification Gate**: All authenticated read/write operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Immutable Audit Logs**: `movements`, `sales`, and `wastage` are append-only operational ledgers (`update` is denied).
4. **Relational Integrity**: On `batches` creation, the referenced `productId` must exist in `/products/{productId}` and belong to the same `request.auth.uid`.
5. **Temporal Integrity**: `createdAt` (and `updatedAt` where applicable) must equal `request.time`, and `createdAt`/`ownerId` are immutable on update.
6. **Bounded Fields**: Every string, number, and key set is strictly bounded via `hasAll`, `hasOnly`, `affectedKeys().hasOnly()`, and `.size()` checks.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated read/list on `/products` -> `PERMISSION_DENIED`
2. Unverified email (`email_verified: false`) create on `/products` -> `PERMISSION_DENIED`
3. Cross-tenant `get` or `list` without `ownerId == request.auth.uid` -> `PERMISSION_DENIED`
4. Identity spoofing (`ownerId != request.auth.uid`) on `create` -> `PERMISSION_DENIED`
5. Shadow field injection (`{ isAdmin: true }` or `{ role: 'superadmin' }`) on `/users/{userId}` or `/products/{id}` -> `PERMISSION_DENIED`
6. Invalid document ID path traversal or >128 char junk ID (`isValidId`) -> `PERMISSION_DENIED`
7. Client-forged `createdAt` timestamp (`createdAt != request.time`) -> `PERMISSION_DENIED`
8. Mutating immutable `ownerId` or `createdAt` during `update` -> `PERMISSION_DENIED`
9. Creating a `/batches/{batchId}` referencing a non-existent or foreign `productId` -> `PERMISSION_DENIED`
10. Negative stock/price injection (`remainingQuantity: -5`, `unitPrice: -10`) -> `PERMISSION_DENIED`
11. Oversized string payload (e.g., 10KB `name` or `notes`) -> `PERMISSION_DENIED`
12. Mutating an append-only ledger entry in `/movements`, `/sales`, or `/wastage` -> `PERMISSION_DENIED`
