# ArthoVista CRM – Proposal Maker | Phase 2 Architecture Audit

**Project Directory:** `/Users/lalit-m4/arthovista/arthoVista_Crm`  
**Phase:** Phase 2 – Batch 0 Architecture Audit  
**Date:** 2026-12-19

---

## 1. Current Backend Architecture

- **Framework & Entry Point:** Express.js (`express@^4.19.2`) with TypeScript (`typescript@^5.9.3`), launched from `backend/src/server.ts`. API routes are mounted at `/api` in `backend/src/routes/index.ts` behind `rateLimiter`.
- **Database Technology:** PostgreSQL (hosted on Neon serverless) connected via `pg` (`Pool`) and `@prisma/adapter-pg` in `backend/src/config/prisma.ts` and `backend/src/config/db.ts`.
- **ORM & Data Access:** Prisma v5.22.0 (`prisma@^5.22.0`, `@prisma/client@^5.22.0`) defined in `backend/prisma/schema.prisma`.
  - Legacy modules (`Quotation`, `Lead`, `Invoice`, `AuditLog`) wrap Prisma through a Mongoose-like shim (`backend/src/models/prismaAdapter.ts`).
  - Newer modules (`issues.controller.ts`, `prisma` direct imports) interact directly with `prisma` from `backend/src/config/prisma.ts`.
  - Proposal Maker will use **direct Prisma Client** (`prisma` + `$transaction`) rather than `prismaAdapter.ts` so monetary fields can use `Decimal(12, 2)`, queries remain strongly typed, and proposal numbering runs inside PostgreSQL transactions.
- **Migration System:** No `backend/prisma/migrations/` directory currently exists in the repository; the project has historically used `prisma db push` (`npm run prisma:push`) and startup DDL guards (`initIssuesTable.ts`). For Phase 2, we will prepare additive Prisma schema definitions and a reviewable SQL migration file (`migration.sql` + rollback SQL) without applying any migration until explicitly approved.
- **Validation & Logging:**
  - `zod@^3.22.4` + `validateBody(schema)` middleware (`backend/src/middleware/validate.middleware.ts`) returning `{ success: false, message, errors, errorCode: 'VALIDATION_FAILED' }`.
  - `winston@^3.13.0` logger (`backend/src/utils/logger.ts`).
- **File Uploads / Storage:** Local disk / provider abstraction in `backend/src/services/storage.service.ts` (`multer` + `/uploads`).
- **Test Runner:** `ts-node` running `node:test` suites in `backend/src/tests/*.test.ts`.

---

## 2. Relevant Existing Models

Inspected in `backend/prisma/schema.prisma`:

- **`Organization`** (`id` UUID, `name`, `logoUrl`, `address` Json?, `phone`, `email`, `website`, `gstin`, `currency` default `"INR"`, `isSuspended`). Multi-tenant root entity; almost all domain models carry `organizationId String` with `onDelete: Cascade`.
- **`User`** (`id` UUID, `email`, `firstName`, `lastName`, `status` `"active" | "inactive"`). Linked to organizations via `UserOrganizationRole`.
- **`Role` / `Permission` / `RolePermission` / `UserOrganizationRole`**:
  - Composite unique `[userId, organizationId]` on `UserOrganizationRole`.
  - Seeded system roles in `backend/src/seed.ts`: `Admin`, `Super Admin`, `Manager`, `Team Leader`, `Sale Executive`, `Employee`, `Finance`, `Operation`.
  - Existing permission keys include: `platform:admin`, `leads:read/write/delete`, `customers:read/write/delete`, `contacts:read/write/delete`, `deals:read/write/delete`, `service_cases:read/write`, `accounting:read/write/delete`, `settings:read/write`, `support:read/write/delete`.
- **`Lead`** (`id` UUID, `organizationId`, `leadId` e.g. `LD-10001`, `name`, `company`, `email`, `phone`, `assignedTo`, `status`, `isDeleted`).
- **`Quotation` & `QuotationItem`** (existing Quotations module): Uses `Float` values and `prismaAdapter.ts`. Kept completely untouched per Phase 1 & Phase 2 scope restrictions.
- **`AuditLog`**: (`id`, `userId`, `organizationId`, `action`, `entity`, `entityId`, `oldValue` Json?, `newValue` Json?, `ipAddress`, `userAgent`, `createdAt`). Indexed on `[organizationId, createdAt]`.

---

## 3. Relevant Existing API Patterns

- **Response Envelope:**
  - Success: `{ success: true, message?: string, data: ..., pagination?: ... }`
  - Error: `{ success: false, message: string, errorCode: string, errors?: ... }`
- **Error Forwarding:** Controllers catch errors and return explicit `400/403/404/409` JSON or forward unexpected failures to the global Express error handler (`backend/src/server.ts:157`) via `next(error)`.
- **Quotations Pattern (`backend/src/routes/quotations.routes.ts`):**
  - `router.use(authenticate, tenantIsolation);`
  - Permission checks via `authorize([...])` or `authorizeAny([...])`.

---

## 4. Authentication & Authorization Flow

1. **`authenticate` (`backend/src/middleware/auth.middleware.ts`):**
   - Extracts JWT from `Authorization: Bearer <token>` or `req.cookies.access_token`.
   - Verifies signature with `process.env.JWT_SECRET`, loads active user (cached 30s), rejects inactive accounts with `403 ACCOUNT_DEACTIVATED`.
   - Sets `req.user = { id, email }`.
2. **`tenantIsolation` (`backend/src/middleware/tenant.middleware.ts`):**
   - Loads user's `UserOrganizationRole` memberships (cached 60s).
   - Resolves `req.organizationId`, `req.userRoleId`, and `req.userRole` from verified membership matching `x-organization-id` header (falling back to the user's primary membership). Never trusts arbitrary client `organizationId` without membership verification.
   - Note: For master admin fallback where `orgId` could be empty if no header is passed, Proposal Maker services will explicitly require a non-empty `req.organizationId` and reject empty tenant contexts with `403`.
3. **`authorize` / `authorizeAny` (`backend/src/middleware/rbac.middleware.ts`):**
   - Resolves `Role.permissions`.
   - `Admin`, `Super Admin`, and `Manager` (plus `platform:admin` and configured admin emails) hold full command access (`authorize`).
   - `authorizeAny` also includes `Operation`, `Operations`, and `Finance`.
   - Standard roles (`Sale Executive`, `Employee`, `Team Leader`) hold `accounting:read`, `accounting:write`, `leads:read`, `leads:write` (and `Team Leader` has `settings:read`).

### Proposal Maker RBAC Mapping (Reusing Existing Permissions — No New Roles)
- **View Proposals / Services / Templates / Settings / Versions:** `authorizeAny(['accounting:read', 'leads:read'])`
- **Create / Edit / Duplicate Proposals & Submit for Approval:** `authorizeAny(['accounting:write', 'leads:write'])`
- **Delete Draft Proposals:** `Admin`, `Super Admin`, `Manager`, or `accounting:delete` / `leads:delete` (or draft creator with write access? Wait: following existing `quotations.routes.ts`, use `authorizeAny(['accounting:delete', 'leads:delete', 'accounting:write'])` OR restrict delete of non-drafts and allow authorized delete with `accounting:delete` / `leads:delete` + creator deleting own draft? Let's check: Section 8 says *"Proposal deletion permissions"*; requiring `authorizeAny(['accounting:delete', 'leads:delete'])` OR allowing `Admin`/`Manager` + creator of draft? Better yet: enforce `authorizeAny(['accounting:delete', 'leads:delete'])` on `DELETE /api/proposals/:id`, OR check `Admin`/`Manager`/`accounting:delete`/`leads:delete` — wait: in `seed.ts`, `Sale Executive` does NOT have `accounting:delete` or `leads:delete`! Let's check `quotations.routes.ts:29`: `authorizeAny(['accounting:delete', 'leads:delete', 'ot:write'])`. Using `authorizeAny(['accounting:delete', 'leads:delete'])` matches `quotations.routes.ts` and prevents unauthorized employees from deleting records, while `Admin`/`Super Admin`/`Manager` automatically pass `authorizeAny`! For `Templates` & `Services` write/delete and `Settings` write: `Admin`, `Super Admin`, `Manager`, or `settings:write` / `accounting:write`? Even cleaner: require `settings:write` for `PUT /api/proposal-settings`, `authorize(['accounting:write'])` or `Admin`/`Manager`/`Team Leader` for Templates/Services management, and explicit role check (`Admin`, `Super Admin`, `Manager`, `Team Leader`, `Finance`) + **non-self-approval rule** (`requestedById !== reviewerId`) for `POST /api/proposal-approvals/:id/approve` & `reject`!)

---

## 5. Organization Isolation Strategy

- Every Proposal Maker table scoped to a tenant carries `organizationId String` with foreign key to `Organization(id)` (`onDelete: Cascade`).
- Child tables (`ProposalLineItem`, `ProposalApproval`, `ProposalVersion`) are linked via `proposalId` to `Proposal(id)` (`onDelete: Cascade` for line items/approvals/versions, and all queries join/filter through `proposal.organizationId === orgId`).
- Cross-entity checks before persisting:
  - `leadId` (if provided) MUST belong to `organizationId` and have `isDeleted: false`.
  - `assignedSalespersonId` MUST belong to `organizationId` via `UserOrganizationRole`.
  - `serviceId` on line items (if provided) MUST belong to `organizationId`.
  - Any cross-organization record lookup returns `404` without leaking existence.

---

## 6. Proposed Database Model Relationships

- `Organization` 1 → N `Proposal`, `ProposalServiceCatalog`, `ProposalTemplate`, `ProposalSettings` (1:1 via `@unique organizationId`), `ProposalSequence` (for concurrency-safe atomic numbering).
- `Lead` 1 → N `Proposal` (`onDelete: SetNull`, nullable `leadId`).
- `User` 1 → N `Proposal` (as `createdById` `onDelete: Restrict`, and `assignedSalespersonId` `onDelete: SetNull`).
- `Proposal` 1 → N `ProposalLineItem` (`onDelete: Cascade`).
- `Proposal` 1 → N `ProposalApproval` (`onDelete: Cascade`).
- `Proposal` 1 → N `ProposalVersion` (`onDelete: Cascade`).
- `ProposalServiceCatalog` 1 → N `ProposalLineItem` (`onDelete: SetNull`, nullable `serviceId`).

---

## 7. API Endpoint Specifications (Summary)

All endpoints mounted under `/api` (matching Section 7 of specification):
- Proposals: `GET /api/proposals`, `GET /api/proposals/:id`, `POST /api/proposals`, `PUT /api/proposals/:id`, `POST /api/proposals/:id/duplicate`, `DELETE /api/proposals/:id`, `POST /api/proposals/:id/submit-approval`, plus `GET /api/proposals/overview` (or computed analytics/overview endpoint for dashboard KPIs & trends) and `PATCH /api/proposals/:id/status` (controlled lifecycle transitions such as approved → sent → viewed → accepted/rejected/expired/cancelled).
- Services: `GET /api/proposal-services`, `POST /api/proposal-services`, `PUT /api/proposal-services/:id`, `DELETE /api/proposal-services/:id`.
- Templates: `GET /api/proposal-templates`, `POST /api/proposal-templates`, `PUT /api/proposal-templates/:id`, `DELETE /api/proposal-templates/:id`.
- Approvals: `GET /api/proposal-approvals`, `GET /api/proposal-approvals/:id`, `POST /api/proposal-approvals/:id/approve`, `POST /api/proposal-approvals/:id/reject`.
- Settings: `GET /api/proposal-settings`, `PUT /api/proposal-settings`.
- Versions: `GET /api/proposals/:id/versions`, `GET /api/proposals/:id/versions/:versionId`.

---

## 8. Migration Risks & Safety Plan

- **No existing `prisma/migrations` folder:** Running `prisma migrate dev` blindly against the live Neon database could detect drift against tables created via `db push` / `initIssuesTable.ts` (`IssueReport`, `IssueComment`).
- **Mitigation:** All Proposal Maker tables (`Proposal`, `ProposalLineItem`, `ProposalServiceCatalog`, `ProposalTemplate`, `ProposalApproval`, `ProposalSettings`, `ProposalVersion`, `ProposalSequence`) are **100% additive**. Adding relation fields on `Organization`, `User`, and `Lead` in `schema.prisma` does **not** alter existing columns on `Organization`, `User`, or `Lead` in PostgreSQL.
- Migration SQL and rollback SQL will be generated and reviewed first; **no migration will be executed against the database without explicit user approval.**

---

## 9. Implementation Plan

1. **Batch 1:** Add additive Prisma models & relations in `backend/prisma/schema.prisma`, generate Prisma Client locally (`npx prisma generate`), and create `backend/prisma/migrations/202612190001_proposal_maker_phase2/migration.sql` + `rollback.sql` + `docs/proposal-maker/PHASE_2_DATABASE_DESIGN.md`.
2. **Batch 2:** Implement Zod schemas, repositories/services, concurrency-safe transactional proposal numbering, and CRUD endpoints for Proposals, Services, Templates, and Settings.
3. **Batch 3:** Implement decimal-safe financial calculation engine (`backend/src/services/proposalFinancial.service.ts`) + comprehensive financial unit tests.
4. **Batch 4:** Implement Approval state machine, self-approval restriction, ProposalVersion snapshot engine, and `AuditLog` recording + backend tests (CRUD, org isolation, numbering concurrency, approvals, versioning, audit).
5. **Batch 5:** Replace frontend `localStorage` store with real API client hooks/services in `frontend/src/features/proposal-maker/` across all 7 pages, adding loading skeletons, error banners, confirmation modals, and toast feedback.
6. **Batch 6:** Run backend tests, frontend tests, TypeScript checks, and production builds, and produce `PHASE_2_API_DOCUMENTATION.md` & `PHASE_2_IMPLEMENTATION_REPORT.md`. Stop before executing any DB migration.
