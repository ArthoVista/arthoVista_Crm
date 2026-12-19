# ArthoVista CRM – Proposal Maker | Phase 2 Implementation Report

**Project Directory:** `/Users/lalit-m4/arthovista/arthoVista_Crm`  
**Phase:** Phase 2 – Database, Backend APIs & Frontend Integration  
**Date:** 2026-12-19

---

## 1. Summary

Phase 2 replaces the Phase 1 browser `localStorage` (`artha_proposal_maker_phase1_v1`) persistence in `frontend/src/features/proposal-maker/` with an organization-scoped PostgreSQL/Prisma + Express backend, server-side integer-scaled financial calculation engine, concurrency-safe transactional proposal numbering, controlled approval workflow, sent-proposal version snapshots, and `AuditLog` tracking—while keeping existing CRM `Quotations`, `Leads`, `Auth`, and `Billing` modules untouched.

---

## 2. Database Models, Relationships & Indexes

Added to `backend/prisma/schema.prisma` (alongside inverse relations on `Organization`, `User`, and `Lead`):

1. **`Proposal`**: Organization-scoped proposal (`@@unique([organizationId, proposalNumber])`), soft-delete (`deletedAt`), financial totals (`Decimal(12, 2)`), narrative sections, lifecycle timestamps (`sentAt`, `viewedAt`, `acceptedAt`, `rejectedAt`), indexes on `(organizationId, status, deletedAt)`, `(organizationId, assignedSalespersonId, deletedAt)`, `(organizationId, leadId)`, and `(organizationId, proposalDate)`.
2. **`ProposalLineItem`**: Historical snapshot line items (`Decimal(10, 2)` quantity, `Decimal(12, 2)` prices/totals, `Decimal(5, 2)` tax rate, `discountType` `'percentage' | 'fixed'`, `onDelete: SetNull` on `serviceId` so catalog edits never rewrite sent proposal prices). Index on `(proposalId, sortOrder)`.
3. **`ProposalServiceCatalog`**: Organization-scoped configurable services (`onDelete: Cascade` from `Organization`), indexed on `(organizationId, category, isActive)`.
4. **`ProposalTemplate`**: Organization-scoped reusable templates with `JSONB` `templateContent`, indexed on `(organizationId, isActive)`.
5. **`ProposalApproval`**: Immutable approval decisions (`pending | approved | rejected`), linking `requestedById` and `reviewerId`, indexed on `(proposalId, status)` and `(reviewerId, status)`.
6. **`ProposalSettings`**: Single active configuration per organization (`organizationId @unique`).
7. **`ProposalVersion`**: Immutable `JSONB` snapshots (`@@unique([proposalId, versionNumber])`) preserving exact sent proposal client info, pricing, line items, and `changeReason`.
8. **`ProposalSequence`**: Atomic per-organization, per-year sequence counter (`@@unique([organizationId, year])`) incremented inside `prisma.$transaction` via `INSERT ... ON CONFLICT DO UPDATE RETURNING "lastNumber"`.

---

## 3. Financial Calculation Engine

Implemented in `backend/src/services/proposalFinancial.service.ts` (mirrored on the client for live preview in `frontend/src/features/proposal-maker/utils/proposalCalculations.ts`):

- **Precision & Rounding:** Uses integer paise/cents scaling (`Math.round((val + Number.EPSILON) * 100)`) with half-up rounding to 2 decimal places (`paise` / `INR`), eliminating binary float drift on persistence.
- **Line Item Support:** Quantity (`> 0`), Unit Price (`>= 0`), Fixed or Percentage discount (percentage capped `<= 100%`, fixed rejected if exceeding line gross amount), GST toggle & rate (`0%–100%`).
- **Server Authority:** Client-submitted totals are never trusted; `POST /api/proposals` and `PUT /api/proposals/:id` always compute and persist authoritative `subtotal`, `totalDiscount`, `totalTax`, and `grandTotal` server-side.

---

## 4. Authentication, Authorization & Workflow Behavior

- **Tenant & Auth Middleware:** All routes run `authenticate` + `tenantIsolation`, resolving `organizationId` and `userId` strictly from the verified request context. Cross-organization `leadId`, `assignedSalespersonId`, `templateId`, `serviceId`, and `reviewerId` references are rejected with `400` (`INVALID_CROSS_ORG_REFERENCE`).
- **Approval State Machine (`backend/src/services/proposalWorkflow.service.ts`):**
  - Enforced transition map: `draft → [pending_approval, cancelled]`, `pending_approval → [approved, rejected, cancelled]`, `approved → [sent, cancelled]`, `sent → [viewed, accepted, rejected, expired, cancelled]`, `viewed → [accepted, rejected, expired, cancelled]`.
  - **Self-Approval Prevention:** `assertApprovalDecisionAllowed` throws `403 SELF_APPROVAL_FORBIDDEN` if `reviewerId === requestedById`.
  - **Reviewer Roles:** Restricted to `Admin`, `Super Admin`, `Manager`, `Team Leader`, and `Finance`.
  - **Rejection Reason:** Mandatory when rejecting an approval or transitioning a proposal to `rejected`.
- **Versioning:** Initial `sent` transition captures `ProposalVersion` #1; subsequent edits to `sent` or post-sent proposals increment `currentVersion` and record a fresh `ProposalVersion` snapshot (`changeReason`).
- **Audit Logging:** All CRUD, duplication, approval submission, approve/reject, status transitions, versioning, service/template modifications, and settings updates write records to `AuditLog`.

---

## 5. Files Created & Modified

### Modified Files
- `backend/package.json` (added `proposalMakerPhase2.test.ts` to `npm test`)
- `backend/prisma/schema.prisma` (added 8 Phase 2 models & inverse relations)
- `backend/src/routes/index.ts` (mounted `/proposals`, `/proposal-services`, `/proposal-templates`, `/proposal-approvals`, `/proposal-settings`)
- `frontend/package.json` (added `proposalMaker.test.ts` to `npm test`)
- `frontend/src/App.tsx` (Proposal Maker nested routes—verified intact)
- `frontend/src/layouts/DashboardLayout.tsx` (Proposal Maker sidebar item—verified intact)

### Created / Updated Phase 2 Files
- **Database Migration (Staged):**
  - `backend/prisma/migrations/202612190001_proposal_maker_phase2/migration.sql`
  - `backend/prisma/migrations/202612190001_proposal_maker_phase2/rollback.sql`
- **Backend:**
  - `backend/src/validators/proposalMaker.validator.ts`
  - `backend/src/services/proposalFinancial.service.ts`
  - `backend/src/services/proposalNumbering.service.ts`
  - `backend/src/services/proposalWorkflow.service.ts`
  - `backend/src/services/proposalMaker.service.ts`
  - `backend/src/controllers/proposalMaker.controller.ts`
  - `backend/src/routes/proposalMaker.routes.ts`
  - `backend/src/tests/proposalMakerPhase2.test.ts`
- **Frontend (`frontend/src/features/proposal-maker/`):**
  - Removed obsolete `store/proposalMakerStore.ts` (`localStorage` store removed)
  - `api/proposalMakerApi.ts`
  - `types/proposal.types.ts`
  - `utils/proposalCalculations.ts`
  - `data/mockProposalData.ts` (trimmed strictly to explicit-import starter templates & service catalog presets; zero fake demo proposals)
  - `components/ProposalStateFeedback.tsx`
  - `components/ProposalStatusBadge.tsx`
  - `components/ProposalPreviewModal.tsx` (added Version History tab)
  - `components/ProposalWorkspaceLayout.tsx`
  - `pages/ProposalOverviewPage.tsx`
  - `pages/AllProposalsPage.tsx`
  - `pages/CreateProposalPage.tsx`
  - `pages/TemplatesPage.tsx` (includes explicit user-triggered "Import 6 Starter Templates" action)
  - `pages/ServicesPricingPage.tsx` (includes explicit user-triggered "Import Starter Services" action)
  - `pages/ApprovalRequestsPage.tsx`
  - `pages/ProposalSettingsPage.tsx`
  - `frontend/src/tests/proposalMaker.test.ts`
- **Documentation (`docs/proposal-maker/`):**
  - `docs/proposal-maker/PHASE_2_ARCHITECTURE_AUDIT.md`
  - `docs/proposal-maker/PHASE_2_DATABASE_DESIGN.md`
  - `docs/proposal-maker/PHASE_2_API_DOCUMENTATION.md`
  - `docs/proposal-maker/PHASE_2_IMPLEMENTATION_REPORT.md`

---

## 6. Verification & Test Results

Executed after final edits:

1. **Prisma Schema & Client Generation (`backend/`):**
   - `../node_modules/.bin/prisma validate && ../node_modules/.bin/prisma generate` → Passed (Prisma Client v5.22.0 generated locally; database untouched).
2. **Backend TypeScript & Unit/Integration Tests (`backend/`):**
   - `../node_modules/.bin/tsc --noEmit` → 0 errors.
   - `npm test` → **41/41 tests passed across 6 suites** (`quotationsAndPipeline.test.ts`: 8/8, `adminManagerAndLeadFilter.test.ts`: 8/8, `leadFollowupCascade.test.ts`: 7/7, `dashboardOtPipelineAndAssignment.test.ts`: 7/7, `singleRowLeadStorage.test.ts`: 6/6, `proposalMakerPhase2.test.ts`: 5/5).
3. **Frontend TypeScript, Production Build & Unit Tests (`frontend/`):**
   - `../node_modules/.bin/tsc -b` → 0 errors.
   - `../node_modules/.bin/vite build` → Production bundle built cleanly (`dist/` in 2.43s).
   - `npm test` → **40/40 tests passed across 7 suites** (`watermark.test.ts`: 9/9, `leadActions.test.ts`: 10/10, `leadFollowupActions.test.ts`: 4/4, `otPipelineAndAssignment.test.ts`: 3/3, `salesCallingScript.test.ts`: 3/3, `financialCalculators.test.ts`: 7/7, `proposalMaker.test.ts`: 4/4).

---

## 7. Migration Status & Known Limitations

- **Migration Status:** **NOT APPLIED TO ANY DATABASE.** Both `backend/prisma/migrations/202612190001_proposal_maker_phase2/migration.sql` and `rollback.sql` are staged for review. Until approved and applied against the target PostgreSQL database, live runtime API calls against a database that lacks the 8 new tables will return PostgreSQL missing-relation errors (the frontend handles these via explicit error banners without falling back to `localStorage`).
- **Known Limitations:**
  - `proposalMakerPhase2.test.ts` exercises service, workflow, financial, numbering, isolation, and versioning logic using an in-memory mock `prisma` adapter rather than a live PostgreSQL instance (intentionally avoiding unapproved database writes prior to migration approval).
  - ESLint is not configured in this repository (`tsc` + `vite build` + `node:test` / `ts-node` are the active verification checks).
  - Company logo upload uses URL string entry (`companyLogo`) rather than multipart file upload; PDF export & public client-facing acceptance links are intentionally deferred to Phase 3.

---

## 8. Recommended Phase 3 Plan

1. **Branded PDF Generation:** Render print-ready, ArthoVista-branded PDF proposals directly from immutable `ProposalVersion` snapshots using `ProposalSettings` letterhead & GSTIN details.
2. **Client-Facing Share Links & Tracking:** Tokenized public proposal view endpoints recording client `viewedAt`, timestamped client `acceptedAt` / `rejectedAt` signatures, and client Q&A comments.
3. **CRM & Commercial Handoff:** Optional one-click conversion from an `accepted` proposal to an Invoice / OT Pipeline order, plus notification triggers for approval requests and client opens.
4. **Live Database Smoke Suite:** After migration approval, add optional PostgreSQL integration smoke tests against a disposable test schema.
