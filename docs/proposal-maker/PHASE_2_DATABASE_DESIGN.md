# ArthoVista CRM – Proposal Maker | Phase 2 Database Design

**Project Directory:** `/Users/lalit-m4/arthovista/arthoVista_Crm`  
**ORM / Database:** Prisma v5.22.0 on PostgreSQL (Neon)  
**Migration File:** `backend/prisma/migrations/202612190001_proposal_maker_phase2/migration.sql`  
**Rollback File:** `backend/prisma/migrations/202612190001_proposal_maker_phase2/rollback.sql`

---

## 1. Entity Overview & Monetary Precision

All financial amounts use PostgreSQL `DECIMAL(12, 2)` (quantities `DECIMAL(10, 2)`, tax rates `DECIMAL(5, 2)`) instead of floating-point types.

1. **`Proposal`** — Organization-scoped commercial proposal (`@@unique([organizationId, proposalNumber])`), soft-deletable via `deletedAt` while keeping historical references intact.
2. **`ProposalLineItem`** — Snapshot line items storing `name`, `category`, `description`, `quantity`, `unitPrice`, `discountType` (`percentage | fixed`), `discountValue`, `discountAmount`, `taxApplicable`, `taxRate`, `taxAmount`, `lineSubtotal`, `lineTotal`, and `sortOrder`. Updating or deleting a catalogue service sets `serviceId = NULL` without altering historical proposal rows.
3. **`ProposalServiceCatalog`** — Organization-scoped reusable service definitions with configurable pricing, tax applicability, and active status.
4. **`ProposalTemplate`** — Organization-scoped editable proposal blueprints storing structured narrative & default service links in `templateContent` (`JSONB`).
5. **`ProposalApproval`** — Immutable approval request history (`pending | approved | rejected`) linking `requestedById` and `reviewerId` with timestamps, `reviewerNotes`, and `rejectionReason`.
6. **`ProposalSettings`** — Exactly one active settings record per organization (`organizationId @unique`) holding company branding, GST defaults, validity days, numbering prefix/format, and default terms.
7. **`ProposalVersion`** — Immutable `JSONB` snapshots (`@@unique([proposalId, versionNumber])`) preserving exact content, line items, totals, client fields, and change reasons whenever a sent/post-sent proposal is revised.
8. **`ProposalSequence`** — Atomic per-organization, per-year sequence counter (`@@unique([organizationId, year])`) incremented inside `prisma.$transaction` via `INSERT ... ON CONFLICT DO UPDATE RETURNING "lastNumber"` to prevent duplicate proposal numbers under concurrent requests.

---

## 2. Relationships & Deletion Policies

- `Organization` → `Proposal`, `ProposalServiceCatalog`, `ProposalTemplate`, `ProposalSettings`, `ProposalSequence`: `onDelete: Cascade`
- `Lead` → `Proposal`: `onDelete: SetNull` (`leadId` nullable; deleting a proposal never affects `Lead`)
- `User` → `Proposal` (`createdById`): `onDelete: Restrict`; (`assignedSalespersonId`): `onDelete: SetNull`
- `Proposal` → `ProposalLineItem`, `ProposalApproval`, `ProposalVersion`: `onDelete: Cascade`
- `ProposalServiceCatalog` → `ProposalLineItem`: `onDelete: SetNull`
- `ProposalTemplate` → `Proposal`: `onDelete: SetNull`

---

## 3. Indexes

- `Proposal`:
  - `UNIQUE (organizationId, proposalNumber)`
  - `INDEX (organizationId, status, deletedAt)` — status filtering & KPI counts
  - `INDEX (organizationId, assignedSalespersonId, deletedAt)` — salesperson filters
  - `INDEX (organizationId, leadId)` — lead-linked proposal lookups
  - `INDEX (organizationId, proposalDate)` — date range filtering & sorting
- `ProposalLineItem`: `INDEX (proposalId, sortOrder)`
- `ProposalServiceCatalog`: `INDEX (organizationId, category, isActive)`
- `ProposalTemplate`: `INDEX (organizationId, isActive)`
- `ProposalApproval`: `INDEX (proposalId, status)`, `INDEX (reviewerId, status)`
- `ProposalVersion`: `UNIQUE (proposalId, versionNumber)`, `INDEX (proposalId, createdAt)`
- `ProposalSettings`: `UNIQUE (organizationId)`
- `ProposalSequence`: `UNIQUE (organizationId, year)`

---

## 4. Migration Safety, Drift & Rollback

- **Existing Migration History:** Inspected `backend/prisma/` — no prior `prisma/migrations/` folder exists (existing schema was synced via `prisma db push` and `initIssuesTable.ts`).
- **Additive Check:** All 8 tables are brand new (`CREATE TABLE IF NOT EXISTS`). Zero existing CRM columns or tables are altered, renamed, or dropped.
- **Downtime / Locking Risk:** Minimal/none. `CREATE TABLE` acquires no locks on existing rows; adding FK constraints briefly takes a metadata `SHARE ROW EXCLUSIVE` lock on `Organization`, `User`, and `Lead` (sub-second on cloud PostgreSQL).
- **Execution Status:** **NOT APPLIED.** Per Phase 2 migration safety rules, `migration.sql` is staged for review and requires explicit approval before running against any database.
- **Rollback Procedure:** Execute `backend/prisma/migrations/202612190001_proposal_maker_phase2/rollback.sql` to drop the 8 newly created tables cleanly in reverse dependency order.
