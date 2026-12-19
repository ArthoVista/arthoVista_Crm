# ArthoVista CRM – Proposal Maker | Phase 2.5 Pre-Migration Security, Database & Production Readiness Audit

**Project Directory:** `/Users/lalit-m4/arthovista/arthoVista_Crm`  
**Audit Date:** 2026-12-19  
**Audit Scope:** Read-only pre-migration audit of schema, SQL migration, rollback, RBAC & tenant isolation, financial engine, versioning, approval workflow, transactions/concurrency, and API security.  
**Live Database Verification:** **Not verified against live PostgreSQL** (per read-only pre-migration rules; no migration, `db push`, or database write was executed).

---

## 1. Executive Summary

The Proposal Maker Phase 2 implementation cleanly isolates its 8 new tables from existing CRM modules (`Quotations`, `Leads`, `Invoices`, `AuditLog`) and uses server-side transactions, parameterized Prisma queries, Zod validation, and integer-scaled arithmetic for standard commercial amounts.

However, the audit identified **1 CRITICAL deployment/baseline blocker** and **5 HIGH-severity security/workflow/data-integrity findings** that **must be addressed before production rollout** (and the baseline strategy must be settled before running any Prisma migration):

- **Migration Safety Verdict:** **SAFE TO PREPARE / STAGE ONLY WITH BASELINE PROCEDURE** — `migration.sql` is purely additive (does not alter or drop any existing CRM table or column) and `rollback.sql` drops only the 8 new tables. However, because the live database was previously managed via `prisma db push` without `_prisma_migrations`, executing `prisma migrate deploy` without baselining will fail (`P3005`).
- **Production Readiness Verdict:** **CONDITIONAL HOLD (NOT YET PRODUCTION-READY)** — Fix the HIGH findings below (RBAC `authorizeAny` bypass for `Operation`, approval concurrency race conditions, `DECIMAL(12,2)` input ceiling mismatch, rejected-proposal edit deadlock + revision `changeReason` persistence, and non-manager record ownership checks) prior to enabling the module for production users.

---

## 2. Migration Audit (`schema.prisma`, `migration.sql`, `rollback.sql`)

Inspected:
- `backend/prisma/schema.prisma` (`lines 54-61, 109-113, 243, 1115-1312`)
- `backend/prisma/migrations/202612190001_proposal_maker_phase2/migration.sql` (`lines 1-220`)
- `backend/prisma/migrations/202612190001_proposal_maker_phase2/rollback.sql` (`lines 1-12`)

### Verification Checklist
- **Models vs Tables (8/8 Match):** `ProposalServiceCatalog`, `ProposalTemplate`, `Proposal`, `ProposalLineItem`, `ProposalApproval`, `ProposalSettings`, `ProposalVersion`, `ProposalSequence` match `migration.sql` 1:1.
- **Columns, Types, Defaults, Nullability & Precision:** Exact parity between Prisma annotations (`@db.Decimal(12, 2)`, `@db.Decimal(10, 2)`, `@db.Decimal(5, 2)`, `Json`, `DateTime`, `@default(...)`) and SQL definitions (`DECIMAL(12,2)`, `DECIMAL(10,2)`, `DECIMAL(5,2)`, `JSONB`, `TIMESTAMP(3)`). `ProposalSequence` raw `INSERT` (`backend/src/services/proposalNumbering.service.ts:33-34`) explicitly sets `"updatedAt" = NOW()`, avoiding `NOT NULL` violations on raw inserts.
- **Enums:** No PostgreSQL `ENUM` types are introduced; `status` (`'draft'`), `discountType` (`'percentage'`), and approval `status` (`'pending'`) are `TEXT` columns validated at application/Zod layer, matching `String` fields in `schema.prisma`.
- **Foreign Keys & Deletion Policies:**
  - `Organization` cascades to tenant-owned Proposal Maker tables (`ON DELETE CASCADE`).
  - `Lead`, `ProposalTemplate`, `ProposalServiceCatalog`, `assignedSalespersonId`, `reviewerId`, and `updatedById` use `ON DELETE SET NULL`, preserving CRM leads and historical proposal records/line items (`name`, `unitPrice`, `taxRate` snapshot columns).
  - `createdById` and `requestedById` use `ON DELETE RESTRICT`, preventing accidental user deletion while proposals/versions/approvals exist.
- **Unique Constraints & Indexes:** Composite uniques `(organizationId, proposalNumber)`, `(organizationId, year)` on `ProposalSequence`, `(organizationId)` on `ProposalSettings`, `(proposalId, versionNumber)` on `ProposalVersion`, plus query indexes on `(organizationId, status, deletedAt)`, `(organizationId, assignedSalespersonId, deletedAt)`, `(organizationId, leadId)`, `(organizationId, proposalDate)`, `(proposalId, sortOrder)`, `(proposalId, status)`, and `(reviewerId, status)` all match.
- **Dependency Order & Rollback:** Tables are created in parent-before-child order, and FKs are appended after table/index creation (`lines 195-220`). `rollback.sql` (`lines 5-12`) uses `DROP TABLE IF EXISTS` in strict reverse dependency order covering only the 8 new tables. Existing tables (`Organization`, `User`, `Lead`, `Quotation`, `AuditLog`) have zero column changes.
- **Gap Found (MEDIUM):** `ALTER TABLE ... ADD CONSTRAINT` (`migration.sql:195-220`) is not idempotent if executed manually outside a transaction after partial failure.

### Recommended Migration Baseline Strategy (`db push` → `prisma migrate`)
1. Inspect `backend/prisma/` — no prior migration history exists (`migrations/` contains only `202612190001_proposal_maker_phase2`).
2. Before applying Phase 2, generate an initial baseline migration matching the **pre-Phase-2** database state into `backend/prisma/migrations/000000000000_baseline/migration.sql` (via `prisma migrate diff --from-empty --to-url "$DATABASE_URL" --script` against a non-Phase-2 schema).
3. Mark the baseline as applied on staging/production: `npx prisma migrate resolve --applied 000000000000_baseline`.
4. Verify status (`npx prisma migrate status`) reports only `202612190001_proposal_maker_phase2` as pending, then apply `npx prisma migrate deploy` (which wraps `migration.sql` inside a PostgreSQL transaction) after explicit approval.

---

## 3. Tenant Isolation & RBAC Audit

Inspected:
- `backend/src/middleware/auth.middleware.ts` (`lines 19-107`)
- `backend/src/middleware/tenant.middleware.ts` (`lines 13-89`)
- `backend/src/middleware/rbac.middleware.ts` (`lines 12-145`)
- `backend/src/seed.ts` (`lines 36-219`)
- `backend/src/routes/proposalMaker.routes.ts` (`lines 33-176`)
- `backend/src/controllers/proposalMaker.controller.ts` (`lines 47-55`)
- `backend/src/services/proposalMaker.service.ts` (`lines 26-34, 166-261`)

### Findings Summary
- **Tenant Context & Payload Tampering:** `buildActorContext` (`proposalMaker.controller.ts:47-55`) sources `userId`, `organizationId`, and `userRole` strictly from `req.user`, `req.organizationId`, and `req.userRole`. Client bodies cannot override `organizationId` or `createdById`. `tenantIsolation` (`tenant.middleware.ts:42-61`) prevents cross-tenant `x-organization-id` spoofing for standard users by falling back only to memberships belonging to `req.user.id`.
- **Cross-Organization Reference Isolation:** `validateOrganizationReferencesTx` (`proposalMaker.service.ts:166-261`) rejects cross-organization `leadId` (`404 LEAD_NOT_FOUND`), `assignedSalespersonId` (`403 SALESPERSON_OUTSIDE_ORG`), `reviewerId` (`403 REVIEWER_OUTSIDE_ORG`), `templateId` (`404 TEMPLATE_NOT_FOUND`), and `serviceIds` (`404 SERVICE_NOT_FOUND`). All `get/update/delete/approve/version` queries filter by `organizationId: ctx.organizationId`.
- **CRITICAL RBAC Mismatch Found (HIGH):**
  - `authorizeAny` in `rbac.middleware.ts:116-123` unconditionally bypasses permission checks for `Operation`, `Operations`, and `Finance` roles (`['Admin', 'Super Admin', 'Manager', 'Operation', 'Operations', 'Finance'].includes(cached.name)`).
  - In `seed.ts:206-218`, `Operation` only holds `accounting:read`, `leads:read`, `leads:write` (no `accounting:write`, no `delete` permissions, no `settings:write`), and `Finance` holds no `delete` or `settings:write` permissions.
  - Because `proposalMaker.routes.ts` uses `authorizeAny` on `DELETE /api/proposals/:id` (`line 68`), `DELETE /api/proposal-services/:id` (`line 112`), `DELETE /api/proposal-templates/:id` (`line 136`), and `POST /api/proposal-approvals/:id/approve|reject` (`lines 155, 160`), `Operation` bypasses middleware permission checks to delete draft proposals, services, and templates, and `Operation`/`Finance` pass route middleware on approval endpoints (though `Operation` is still stopped by `REVIEWER_ROLES` inside `proposalWorkflow.service.ts:39-45`).
- **Missing Record Ownership Checks for Sales Reps (HIGH):** `Sale Executive` and `Employee` have `accounting:write` and `leads:write` (`seed.ts:165-191`), so any rep can modify, transition status (`sent`, `accepted`, `cancelled`), or delete any colleague's proposal in the same organization (`proposalMaker.service.ts:625-991, 1057-1147`).

---

## 4. Financial Integrity Audit

Inspected & Probed (read-only):
- `backend/src/services/proposalFinancial.service.ts` (`lines 1-233`)
- `frontend/src/features/proposal-maker/utils/proposalCalculations.ts` (`lines 1-191`)
- `backend/src/validators/proposalMaker.validator.ts` (`lines 15-27`)
- `backend/src/services/proposalMaker.service.ts` (`lines 36-38, 530, 714-716`)

### Observed & Verified Behavior
- **Decimal & Discount Rules:** Read-only execution confirmed exact outputs for percentage discounts, fixed discounts, GST-exclusive tax calculation, decimal quantities (`1.5 * 100.50` -> gross `150.75`, 5% disc `7.54`, net `143.21`, 18% GST `25.78`, total `168.99`), multi-line aggregation (`33.33` x 2 lines -> subtotal `66.66`, discount `6.66`, taxable `60`, GST `10.80`, grand total `70.80`), half-up rounding (`round2(1.005) = 1.01`, `round2(1000.005) = 1000.01`, `round2(267.005) = 267.01`), zero unit price, and rejection of `quantity <= 0`, `unitPrice < 0`, `discount > 100%`, and fixed `discount > gross`.
- **Server Authority & Decimal Serialization:** Client-submitted totals are ignored; `createProposalService` and `updateProposalService` always persist values returned by `calculateProposalFinancials`. `Prisma.Decimal` fields are explicitly serialized via `Number(val ?? 0)` (`proposalMaker.service.ts:36-38`).
- **Discrepancy 1 – Large Value & `DECIMAL(12, 2)` Overflow (HIGH):** Read-only probe confirmed that `quantity = 1000, unitPrice = 9999999` produces `lineTotal = 11799998820` (`> 9,999,999,999.99`, PostgreSQL `DECIMAL(12,2)` limit), and Zod's upper limit (`quantity = 100000, unitPrice = 1000000000` in `proposalMaker.validator.ts:20-21`) produces `lineTotal = 106200000000000` while multiplying `qtyMilli * unitCents = 1e18 > Number.MAX_SAFE_INTEGER`. Persisting such inputs raises PostgreSQL numeric overflow -> unhandled `500 PROPOSAL_INTERNAL_ERROR`.
- **Discrepancy 2 – Frontend vs Backend Validation Parity (MEDIUM):** Frontend `calculateServiceLineItem` (`proposalCalculations.ts:51-78`) silently clamps fixed discounts exceeding gross (`Math.min(grossCents, ...)`) and invalid rates (`taxRate > 100`), whereas backend throws `400 ProposalFinancialValidationError`.
- **Discrepancy 3 – 3-Decimal Quantities & Float Representation (LOW):** Quantities with >2 decimals (e.g., `1.125`) are silently rounded to `1.13` (`proposalFinancial.service.ts:147, 180`), and `Number.EPSILON` (`2.22e-16`) added before `* 100` loses effect above magnitude `1.0`.

---

## 5. Proposal Versioning Audit

Inspected:
- `backend/src/services/proposalMaker.service.ts` (`lines 671-837, 1095-1119, 1343-1394`)
- `backend/src/services/proposalWorkflow.service.ts` (`lines 125-234`)
- `backend/src/routes/proposalMaker.routes.ts` (`lines 81-90`)

### Findings
- **Immutability & Historical Price Protection:** Only `GET` endpoints exist for `/versions` and `/versions/:versionId` (`proposalMaker.routes.ts:81-90`); ordinary API calls cannot update or delete `ProposalVersion` records. Initial `sent` transition (`proposalMaker.service.ts:1095-1119`) freezes complete client details, terms, and line item prices inside `snapshotData`, and `ProposalLineItem` preserves historical prices independently of `ProposalServiceCatalog` updates/deletes (`onDelete: SetNull`).
- **Revision `changeReason` Loss & Missing Validation (HIGH):** In `proposalMaker.service.ts:690-712`, when `v1` already had a snapshot created during `transitionProposalStatusService(..., 'sent')` (with hardcoded `changeReason: 'Initial sent snapshot'` on line `1115`), a subsequent post-send revision (`createNewVersion: true`) detects `existingSnapshot` at `v1`, skips creating any `ProposalVersion` row, increments `currentVersion` to `2`, and writes `input.changeReason` only to `AuditLog` (`line 832`) rather than storing it on `ProposalVersion`. Moreover, `changeReason` is optional in `updateProposalSchema` (`proposalMaker.validator.ts:61`).

---

## 6. Approval Workflow Audit

Inspected:
- `backend/src/services/proposalWorkflow.service.ts` (`lines 24-131`)
- `backend/src/services/proposalMaker.service.ts` (`lines 993-1337`)

### Findings
- **Lifecycle & Guards:** Transitions enforce `draft -> pending_approval -> approved -> sent -> viewed -> accepted` (+ `rejected`, `expired`, `cancelled`). Rejection mandates a >= 3-char `rejectionReason`, self-approval is blocked (`403 SELF_APPROVAL_FORBIDDEN`), and `REVIEWER_ROLES` blocks non-reviewers (`Sale Executive`, `Employee`, `Operation`).
- **Approval Decision Race Condition (HIGH):** Under `READ COMMITTED`, `decideProposalApprovalService` (`proposalMaker.service.ts:1260-1336`) reads `existing.status === 'pending'` without a row lock (`FOR UPDATE`) or conditional `WHERE status = 'pending'`. Two concurrent reviewers can both pass validation and overwrite each other's decision on `ProposalApproval` and `Proposal`.
- **Concurrent Submission / Cancellation Orphan Approvals (HIGH):** Concurrent `POST /submit-approval` calls (`lines 1001-1038`) can insert duplicate `pending` `ProposalApproval` rows for one proposal; cancelling a `pending_approval` proposal via `PATCH /status` (`lines 1057-1131`) leaves its open `ProposalApproval` row stuck as `'pending'`.
- **Rejected Proposal Deadlock (HIGH):** `ALLOWED_TRANSITIONS.rejected` (`proposalWorkflow.service.ts:34`) is empty `[]`, and `updateProposalService` blocks editing `rejected` proposals (`409 PROPOSAL_LOCKED`), preventing salespeople from revising an internally rejected proposal without creating a brand-new duplicate.

---

## 7. Transaction & Concurrency Audit

- **Proposal Creation & Numbering (`createProposalService` / `allocateProposalNumberTx`):** Atomic inside `db.$transaction` using PostgreSQL `INSERT ... ON CONFLICT ("organizationId", "year") DO UPDATE ... RETURNING "lastNumber"` plus `UNIQUE (organizationId, proposalNumber)`. Prevents duplicate proposal numbers under concurrent requests without partial line-item or audit creation.
- **Proposal Duplication (`duplicateProposalService`):** Runs inside a single `$transaction` alongside numbering allocation and `AuditLog`; partial records cannot occur.
- **Approval & Version Atomicity:** Each approval decision and version creation executes inside `$transaction` with `AuditLog` persistence, except for the unguarded concurrent `ProposalApproval` update/submission races noted in Section 6.

---

## 8. API Security Audit

- **Strengths:** Strict Zod body/query parsing on mutating endpoints, parameterized Prisma queries (no raw string-interpolated user input; `allocateProposalNumberTx` uses Prisma tagged template parameters), strict sort allowlist (`ALLOWED_PROPOSAL_SORT_FIELDS`), bounded pagination (`page` 1–1000, `limit` 1–100), clean `handleProposalError` sanitization (`proposalMaker.controller.ts:57-74`), no PII/secret dumps in proposal logs, zero public Proposal Maker endpoints (all mounted behind `rateLimiter` + `authenticate` + `tenantIsolation`).
- **Date & Format Input Gaps Returning `500` (MEDIUM):** `proposalDate`, `validUntil`, `dateFrom`, `dateTo`, and `settings.numberingFormat` (`proposalMaker.validator.ts:45-46, 145, 162-163`) lack strict date validity checks (`new Date('invalid')` -> Prisma throws -> HTTP `500`), `validUntil >= proposalDate` validation, and `{SEQ}` token enforcement on `numberingFormat` (omitting `{SEQ}` causes `P2002` duplicate number `500`).
- **Shared CORS Fallback (MEDIUM):** Platform-wide `backend/src/server.ts:77` falls back to `callback(null, true)` even when origin matching fails in production.

---

## 9. Prioritized Findings & Recommended Fixes

| Severity | Finding | Exact File & Lines | Recommended Fix |
| :--- | :--- | :--- | :--- |
| **CRITICAL** | Missing migration baseline before `prisma migrate deploy` (`db push` history causes `P3005`) | `backend/prisma/` (no `0000_baseline`), `backend/prisma/migrations/202612190001_proposal_maker_phase2/migration.sql` | Create pre-Phase-2 baseline migration, run `prisma migrate resolve --applied`, then deploy `202612190001_proposal_maker_phase2`. |
| **HIGH** | `authorizeAny` lets `Operation`/`Finance` bypass `DELETE` & `write` checks on proposals/services/templates | `backend/src/middleware/rbac.middleware.ts:116-123`; `backend/src/routes/proposalMaker.routes.ts:51-80,110-114,134-138,153-162`; `backend/src/seed.ts:206-218` | Replace `authorizeAny` with explicit `authorize` or dedicated Proposal RBAC middleware that does not whitelist `Operation`/`Finance` on delete/write/approve. |
| **HIGH** | Concurrent approval decision overwrite & duplicate/orphaned `pending` approvals | `backend/src/services/proposalMaker.service.ts:993-1055, 1057-1131, 1251-1337` | Use conditional atomic updates (`updateMany` where `status: 'pending'` / `status: 'draft'` checking `count === 1`) or row locking; close open pending approvals on cancel. |
| **HIGH** | Large Zod line inputs overflow `DECIMAL(12,2)` (`max 9,999,999,999.99`) and `Number.MAX_SAFE_INTEGER` -> `500` | `backend/src/validators/proposalMaker.validator.ts:20-21`; `backend/src/services/proposalFinancial.service.ts:147-150`; `backend/prisma/schema.prisma:1132-1135` | Tighten Zod quantity/unitPrice caps and reject totals exceeding `9,999,999,999.99` with HTTP `400` in `calculateProposalFinancials`; widen DB precision only if needed. |
| **HIGH** | Rejected proposals deadlocked (`409`); post-send `changeReason` lost from `ProposalVersion` | `backend/src/services/proposalWorkflow.service.ts:24-37,125-131`; `backend/src/services/proposalMaker.service.ts:671-712,1115` | Allow `rejected -> draft` (or revision from `rejected`); require `changeReason` when `createNewVersion=true` and record it cleanly on the version history / next snapshot. |
| **HIGH** | Non-manager sales reps can mutate/delete/status-transition colleagues' proposals | `backend/src/services/proposalMaker.service.ts:625-991, 1057-1147` | Restrict mutation/deletion/sending on other reps' proposals to `Admin`, `Super Admin`, `Manager`, or `Team Leader`, or the proposal's `createdById`/`assignedSalespersonId`. |
| **MEDIUM** | Frontend clamps invalid fixed discounts instead of flagging `400` parity error | `frontend/src/features/proposal-maker/utils/proposalCalculations.ts:51-78` vs `backend/src/services/proposalFinancial.service.ts:153-160` | Show inline validation warning in `CreateProposalPage` when fixed discount > gross or taxRate > 100 before submit. |
| **MEDIUM** | Invalid date strings or `{SEQ}`-less `numberingFormat` cause `500` instead of `400` | `backend/src/validators/proposalMaker.validator.ts:45-46, 145, 162-163`; `backend/src/services/proposalMaker.service.ts:297-304, 540-568` | Validate ISO dates (`!Number.isNaN(Date.parse(v))`), `validUntil >= proposalDate`, and require `{SEQ}` in `numberingFormat`. |
| **MEDIUM** | `ALTER TABLE ... ADD CONSTRAINT` in `migration.sql` lacks `IF NOT EXISTS` guard | `backend/prisma/migrations/202612190001_proposal_maker_phase2/migration.sql:195-220` | Always run inside a single PostgreSQL transaction (Prisma `migrate deploy` default) or wrap FKs if run manually. |
| **MEDIUM** | Inactive users or non-reviewer roles can be assigned as `assignedSalespersonId` / `reviewerId` | `backend/src/services/proposalMaker.service.ts:195-227` | Check `user.status === 'active'` and validate `isAuthorizedApprovalReviewer(reviewerRole)` when `reviewerId` is specified at submission. |
| **MEDIUM** | Shared `cors` fallback permits unwhitelisted origins in production | `backend/src/server.ts:77` | Harden platform CORS callback to reject disallowed origins in production (`NODE_ENV === 'production'`). |
| **LOW** | `Number.EPSILON` before `* 100` & >2 decimal quantity rounding; unpaginated secondary lists & missing `:id` UUID pre-check; unit tests ran against in-memory mock DB | `backend/src/services/proposalFinancial.service.ts:83,147`; `backend/src/services/proposalMaker.service.ts:349,1159`; `backend/src/tests/proposalMakerPhase2.test.ts:40` | Consider string-based decimal parser if >2 decimal quantities are needed, add pagination caps on `/approvals` and `/overview`, pre-validate UUID route params, and run a staging Postgres smoke suite after migration. |

---

## 10. Final Pre-Migration Verdict

- **Database Migration Risk:** **LOW** (purely additive, non-destructive tables, reversible via `rollback.sql`), **provided the `0000_baseline` + `prisma migrate resolve --applied` sequence is executed first**.
- **Code Production Readiness:** **HOLD FOR TARGETED HARDENING** — Resolve the **5 HIGH** findings before exposing Proposal Maker to production CRM roles (`Operation`, `Sale Executive`, multi-reviewer concurrency, rejected proposal recovery, and `DECIMAL(12,2)` ceiling guards).
