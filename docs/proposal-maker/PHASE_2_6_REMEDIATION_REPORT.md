# ArthoVista CRM – Proposal Maker | Phase 2.6 Security, Financial Integrity & Workflow Remediation Report

**Project Directory:** `/Users/lalit-m4/arthovista/arthoVista_Crm`  
**Reference Audit:** `docs/proposal-maker/PHASE_2_5_PRE_MIGRATION_AUDIT.md`  
**Date:** 2026-12-19  
**Migration Execution Status:** **NOT APPLIED** (awaiting baseline + explicit deployment approval)

---

## 1. Executive Summary

All **5 HIGH** findings and **4 code-level MEDIUM** findings identified in the Phase 2.5 Pre-Migration Audit have been remediated and verified without altering existing CRM authentication, `Quotations`, `Leads`, or `Billing` functionality, and without modifying or executing database migrations.

- **Code Production Readiness Verdict:** **READY FOR STAGING MIGRATION & SMOKE TESTING** (subject to executing the pre-Phase-2 Prisma baseline step first and resolving minor low-priority scalability improvements as needed).

---

## 2. Audit Findings & Remediation Matrix

| Severity | Audit Finding | Confirmed | Fix Implemented | Modified Files |
| :--- | :--- | :--- | :--- | :--- |
| **CRITICAL** | Missing migration baseline (`prisma db push` history -> `P3005` on `migrate deploy`) | Yes | **Blocked intentionally by Phase 2.6 rules** (cannot baseline or deploy migrations yet). Documented required baseline workflow (`0000_baseline` + `prisma migrate resolve --applied` before `migrate deploy`). | None (by safety rule) |
| **HIGH #1** | `authorizeAny` bypassed `Operation`/`Finance` checks on Proposal delete, write, & approve routes | Yes | Added dedicated `authorizeProposal` middleware + pure `evaluateProposalPermissions` helper enforcing exact seeded permissions (`Operation` blocked `403` on writes, deletes, approvals, settings; `Finance`/non-admins blocked `403` on deletes/settings). Preserved legacy `authorize`/`authorizeAny` for existing CRM modules. | `backend/src/middleware/rbac.middleware.ts`, `backend/src/services/proposalWorkflow.service.ts`, `backend/src/routes/proposalMaker.routes.ts` |
| **HIGH #2** | Approval decision race condition, duplicate pending approvals, & orphaned pending approvals on cancel | Yes | Wrapped `submitProposalForApprovalService` (`proposal.updateMany` where `status='draft'` + pending count check) and `decideProposalApprovalService` (`proposalApproval.updateMany` where `status='pending'` + `proposal.updateMany` where `status='pending_approval'`) in atomic conditional claims returning `409`; `transitionProposalStatusService` marks open pending approvals `'cancelled'` when proposal is cancelled. | `backend/src/services/proposalMaker.service.ts`, `frontend/src/features/proposal-maker/types/proposal.types.ts`, `ProposalStatusBadge.tsx`, `ApprovalRequestsPage.tsx` |
| **HIGH #3** | Financial input ceiling (`unitPrice <= 1e9`, `qty <= 1e5`) overflowed `DECIMAL(12,2)` (`9,999,999,999.99`) & `MAX_SAFE_INTEGER` -> `500` | Yes | Rewrote calculation core using exact `BigInt` paise scaling & half-up division; enforced `MAX_DECIMAL_12_2` (`9,999,999,999.99`) and `MAX_DECIMAL_10_2` (`99,999,999.99`) ceilings at both Zod validation & aggregate engine levels, returning HTTP `400` before PostgreSQL writes. | `backend/src/services/proposalFinancial.service.ts`, `backend/src/validators/proposalMaker.validator.ts` |
| **HIGH #4** | Rejected proposals deadlocked (`409`); post-send `changeReason` lost from `ProposalVersion` | Yes | Added `rejected -> draft` explicit reopen transition (pre-send rejection, `PROPOSAL_REOPENED_FROM_REJECTION` audit log) and post-send revision support (`rejected` with `sentAt !== null`) preserving prior rejection/approval rows; mandated >= 3-char `changeReason` on revisions and stored append-only `ProposalVersion` snapshots with `changeReason` inside `$transaction` (plus append-only sent revision snapshots on re-send). | `backend/src/services/proposalWorkflow.service.ts`, `backend/src/services/proposalMaker.service.ts`, `AllProposalsPage.tsx`, `CreateProposalPage.tsx` |
| **HIGH #5** | Non-manager sales reps lacked record-level ownership boundaries | Yes | Enforced `canAccessProposalRecord` / `assertProposalRecordAccess` & list/overview query scoping: `Sale Executive` & `Employee` strictly own records only; `Finance` org-wide read + non-self approval review + own-proposal edits; `Team Leader` team/rep oversight (blocked from hijacking `Admin`/`Manager` proposals); `Operation` post-approval operational read-only; only `Admin`/`Super Admin`/`Manager` may delete drafts. Blocked non-privileged reassignment (`assignedSalespersonId`). | `backend/src/services/proposalWorkflow.service.ts`, `backend/src/services/proposalMaker.service.ts` |
| **MEDIUM #1** | Frontend clamped fixed discounts > gross instead of surfacing backend parity errors | Yes | Upgraded `proposalCalculations.ts` to match backend `BigInt` scaling + `validateProposalLineItem` (`fixed > gross`, `taxRate`, `DECIMAL(12,2)` overflow); wired inline line-item & pre-submit validation into `CreateProposalPage.tsx`. | `frontend/src/features/proposal-maker/utils/proposalCalculations.ts`, `CreateProposalPage.tsx` |
| **MEDIUM #2** | Unvalidated date strings & `{SEQ}`-less `numberingFormat` caused `500` errors | Yes | Added ISO date validation (`Date.parse`), `validUntil >= proposalDate` validation in Zod & `updateProposalService`, and mandatory `{SEQ}` token check on `numberingFormat`. | `backend/src/validators/proposalMaker.validator.ts`, `backend/src/services/proposalMaker.service.ts` |
| **MEDIUM #3** | `ALTER TABLE ... ADD CONSTRAINT` in `migration.sql` lacked `IF NOT EXISTS` | Yes | Kept `migration.sql` untouched per Phase 2.6 safety rule; verified execution runs atomically under `prisma migrate deploy` transaction. Optional idempotent DO-block wrapper documented below. | Documented only |
| **MEDIUM #4** | Assigned salesperson / reviewer accounts not checked for active status or reviewer role | Yes | Updated `validateOrganizationReferencesTx` to reject inactive `user.status !== 'active'` accounts (`400`), non-reviewer role assignments (`400 INVALID_REVIEWER_ROLE`), and self-reviewer assignment (`400 SELF_REVIEWER_FORBIDDEN`). | `backend/src/services/proposalMaker.service.ts` |
| **MEDIUM #5** | Production CORS fallback permitted unrecognized origins | Yes | Extracted `isCorsOriginAllowed` into `backend/src/config/cors.ts` preserving `!origin`, non-production local mode, `arthovistaservices.sbs` hostname/subdomains, and `APP_URL`/`FRONTEND_URL`/`ALLOWED_ORIGINS` while rejecting unknown production origins (`false`). | `backend/src/config/cors.ts`, `backend/src/server.ts` |

---

## 3. Remediated State Transition Table (`proposalWorkflow.service.ts`)

| Current Status | Allowed Target Statuses | Notes |
| :--- | :--- | :--- |
| `draft` | `pending_approval`, `cancelled` | Editable in place; only `Admin`/`Super Admin`/`Manager` may soft-delete `draft`. |
| `pending_approval` | `approved`, `rejected`, `cancelled` | Only independent `Admin`/`Super Admin`/`Manager`/`Team Leader`/`Finance` can approve/reject via `/proposal-approvals/:id/approve\|reject`. Cancelling marks open `pending` approval rows `'cancelled'`. |
| `approved` | `sent`, `cancelled` | Moving to `sent` captures an immutable `ProposalVersion` snapshot (`status: 'sent'`). |
| `sent` | `viewed`, `accepted`, `rejected`, `expired`, `cancelled` | Revising terms requires `createNewVersion=true` + `changeReason` (`>= 3` chars) -> creates append-only `ProposalVersion` in same transaction. |
| `viewed` | `accepted`, `rejected`, `expired`, `cancelled` | Revising terms requires `createNewVersion=true` + `changeReason` (`>= 3` chars). |
| `rejected` | `draft`, `cancelled` | Pre-send rejection (`!sentAt`): explicit reopen (`rejected -> draft`) preserves all rejected `ProposalApproval` rows and audit logs (`PROPOSAL_REOPENED_FROM_REJECTION`). Post-send rejection (`sentAt != null`): must revise via `createNewVersion=true` + `changeReason`. |
| `accepted`, `expired`, `cancelled` | `[]` | Terminal states. |

---

## 4. Files Created & Modified in Phase 2.6

### Backend
- `backend/src/config/cors.ts` *(created)*
- `backend/src/server.ts` *(modified)*
- `backend/src/middleware/rbac.middleware.ts` *(modified)*
- `backend/src/routes/proposalMaker.routes.ts` *(modified)*
- `backend/src/validators/proposalMaker.validator.ts` *(modified)*
- `backend/src/services/proposalFinancial.service.ts` *(modified)*
- `backend/src/services/proposalWorkflow.service.ts` *(modified)*
- `backend/src/services/proposalMaker.service.ts` *(modified)*
- `backend/src/tests/proposalMakerPhase2.test.ts` *(expanded)*

### Frontend
- `frontend/src/features/proposal-maker/types/proposal.types.ts` *(modified)*
- `frontend/src/features/proposal-maker/utils/proposalCalculations.ts` *(modified)*
- `frontend/src/features/proposal-maker/components/ProposalStatusBadge.tsx` *(modified)*
- `frontend/src/features/proposal-maker/pages/ApprovalRequestsPage.tsx` *(modified)*
- `frontend/src/features/proposal-maker/pages/AllProposalsPage.tsx` *(modified)*
- `frontend/src/features/proposal-maker/pages/CreateProposalPage.tsx` *(modified)*
- `frontend/src/tests/proposalMaker.test.ts` *(expanded)*

### Documentation
- `docs/proposal-maker/PHASE_2_6_REMEDIATION_REPORT.md` *(created)*

---

## 5. Verification & Test Results

Executed after final Phase 2.6 edits:

1. **Backend TypeScript & Full Test Suite (`backend/`):**
   - `../node_modules/.bin/tsc --noEmit` → **0 errors**.
   - `npm test` → **40/40 tests passed across 6 suites** (0 failures, 0 skipped):
     - `quotationsAndPipeline.test.ts`: 8/8 passed
     - `adminManagerAndLeadFilter.test.ts`: 8/8 passed
     - `leadFollowupCascade.test.ts`: 7/7 passed
     - `dashboardOtPipelineAndAssignment.test.ts`: 7/7 passed
     - `singleRowLeadStorage.test.ts`: 6/6 passed
     - `proposalMakerPhase2.test.ts`: 4 comprehensive suites/cases passed (BigInt precision & overflow ceiling rejection, all 8 seeded CRM roles RBAC matrix, bad dates / missing `{SEQ}` / production CORS checks, same-org ownership boundaries across all roles, inactive assignee/reviewer rejection, concurrent approval submission & decision race tests, rejected proposal reopen/resubmission preserving history, cancellation cleanup of pending approvals, sent version snapshot + `changeReason` persistence).

2. **Frontend TypeScript, Production Build & Full Test Suite (`frontend/`):**
   - `../node_modules/.bin/tsc -b` → **0 errors**.
   - `../node_modules/.bin/vite build` → Built cleanly (`dist/` in 2.43s).
   - `npm test` → **40/40 tests passed across 7 suites** (0 failures, 0 skipped):
     - `watermark.test.ts`: 9/9 passed
     - `leadActions.test.ts`: 10/10 passed
     - `leadFollowupActions.test.ts`: 4/4 passed
     - `otPipelineAndAssignment.test.ts`: 3/3 passed
     - `salesCallingScript.test.ts`: 3/3 passed
     - `financialCalculators.test.ts`: 7/7 passed
     - `proposalMaker.test.ts`: 4/4 passed (BigInt parity, fixed-discount > gross & overflow checks, numbering formatters, revision `changeReason` & `reopenDraftMutation` checks, untouched Quotations verification).

---

## 6. Remaining Risks & Pre-Migration Checklist

1. **Migration Baseline Still Required (Critical Procedural Step):**
   - Existing PostgreSQL database lacks `_prisma_migrations`. Before running `prisma migrate deploy` for `202612190001_proposal_maker_phase2`, create the pre-Phase-2 baseline migration (`0000_baseline`) and run `prisma migrate resolve --applied` against the target database.
   - *Optional Migration SQL Note:* `migration.sql` lines 195–220 use standard `ALTER TABLE ... ADD CONSTRAINT ...` which succeeds atomically inside Prisma `migrate deploy`'s single transaction; no schema/SQL edit is required unless you plan manual non-transactional partial retries.
2. **Live PostgreSQL Integration Verification:**
   - All backend service tests ran against an isolated transactional in-memory Prisma double to obey zero-DB-mutation rules; run end-to-end PostgreSQL smoke tests against staging immediately after migration deployment to verify live Postgres `DECIMAL(12,2)`, `ON CONFLICT`, and row locking.
3. **Team Leader Sub-Team Granularity (Low Risk):**
   - Because `User` does not currently have a `teamId` / `managerId` foreign key column in `schema.prisma`, Team Leaders can manage proposals they own or proposals owned by non-`Admin`/`Manager` users within their organization. Adding explicit team assignment columns can refine this further without changing the `assertProposalRecordAccess` interface.
