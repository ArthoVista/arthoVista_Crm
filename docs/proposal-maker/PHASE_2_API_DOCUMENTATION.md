# ArthoVista CRM – Proposal Maker | Phase 2 API Documentation

**Project Directory:** `/Users/lalit-m4/arthovista/arthoVista_Crm`  
**Mount Base Path:** `/api` (`backend/src/routes/index.ts`)  
**Middleware Chain:** `authenticate` → `tenantIsolation` → RBAC (`authorize` / `authorizeAny`)  
**Router Module:** `backend/src/routes/proposalMaker.routes.ts`

---

## 1. Authentication & Organization Isolation

- Every Proposal Maker endpoint requires:
  - `Authorization: Bearer <access_token>` (validated by `authenticate`)
  - Organization resolution via `tenantIsolation` (`req.organizationId` resolved from authenticated user membership; cross-org `x-organization-id` spoofing is rejected unless `platform:admin`).
- **Rule:** Client payloads may never override `organizationId` or `createdById`. All queries, updates, soft-deletes, linked `leadId`, `assignedSalespersonId`, `templateId`, `serviceId`, and `reviewerId` lookups filter by `req.organizationId`.
- **RBAC Enforcement:** Reuses existing permissions (`accounting:read`, `accounting:write`, `accounting:delete`, `leads:read`, `leads:write`, `leads:delete`, `settings:read`, `settings:write`).

---

## 2. Standard Response & Error Format

- **Success:** `{ "success": true, "message"?: string, "data": ..., "pagination"?: { "total": number, "page": number, "limit": number, "totalPages": number } }`
- **Error:** `{ "success": false, "message": string, "errorCode": string, "errors"?: array }`
  - `400 VALIDATION_FAILED` / `INVALID_STATUS_TRANSITION` / `REJECTION_REASON_REQUIRED` / `PROPOSAL_FINANCIAL_ERROR` / `INVALID_CROSS_ORG_REFERENCE`
  - `403 INSUFFICIENT_REVIEW_ROLE` / `SELF_APPROVAL_FORBIDDEN` / RBAC `403`
  - `404 PROPOSAL_NOT_FOUND` / `SERVICE_NOT_FOUND` / `TEMPLATE_NOT_FOUND` / `APPROVAL_NOT_FOUND` / `VERSION_NOT_FOUND`
  - `409 APPROVAL_NOT_PENDING`

---

## 3. Endpoints Reference

### A. Proposals (`/api/proposals`)

| Method | Path | Permissions | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/proposals/overview` | `accounting:read` or `leads:read` | Organization-scoped KPI counts (`total`, `draft`, `pending_approval`, `approved`, `sent`, `viewed`, `accepted`, `rejected`, `expired`, `cancelled`), conversion rate, monthly values, and recent proposals/approvals. |
| `GET` | `/api/proposals` | `accounting:read` or `leads:read` | Paginated proposal list. Query params: `search`, `status`, `salespersonId`, `dateFrom`, `dateTo`, `sortBy` (`proposalDate`, `validUntil`, `grandTotal`, `title`, `proposalNumber`, `createdAt`), `sortOrder` (`asc` \| `desc`), `page` (1–1000), `limit` (1–100). |
| `GET` | `/api/proposals/:id` | `accounting:read` or `leads:read` | Full proposal details with `lineItems`, `approvals`, `lead`, `assignedSalesperson`, `createdBy`. |
| `POST` | `/api/proposals` | `accounting:write` or `leads:write` | Creates a `draft` proposal inside a transaction, allocates an organization-unique `proposalNumber`, recalculates all financial totals server-side, and logs an `AuditLog` event. |
| `PUT` | `/api/proposals/:id` | `accounting:write` or `leads:write` | Updates proposal fields/line items with server-side financial recalculation. If status is `sent` or post-sent, creates a `ProposalVersion` snapshot instead of silently overwriting sent terms (`changeReason` supported). |
| `POST` | `/api/proposals/:id/duplicate` | `accounting:write` or `leads:write` | Clones an existing proposal as a fresh `draft` with a newly allocated `proposalNumber` and recalculated line items. |
| `DELETE` | `/api/proposals/:id` | `accounting:delete` or `leads:delete` | Soft-deletes a proposal (`deletedAt`) with `AuditLog` tracking without removing related CRM Leads or Users. |
| `POST` | `/api/proposals/:id/submit-approval` | `accounting:write` or `leads:write` | Transitions `draft` → `pending_approval`, validates optional same-org `reviewerId`, creates a `ProposalApproval` row, and logs audit history. |
| `PATCH` | `/api/proposals/:id/status` | `accounting:write` or `leads:write` | Controlled lifecycle transitions (e.g., `approved → sent`, `sent → viewed/accepted/rejected/expired`, `cancelled`). Captures a `ProposalVersion` snapshot upon initial `sent` transition. |
| `GET` | `/api/proposals/:id/versions` | `accounting:read` or `leads:read` | Lists historical `ProposalVersion` snapshots ordered descending by `versionNumber`. |
| `GET` | `/api/proposals/:id/versions/:versionId` | `accounting:read` or `leads:read` | Retrieves a specific `ProposalVersion` snapshot payload. |

### B. Services Catalogue (`/api/proposal-services`)

| Method | Path | Permissions | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/proposal-services` | `accounting:read` or `leads:read` | Lists organization services (`search`, `category`, `activeOnly` filters). |
| `POST` | `/api/proposal-services` | `accounting:write` | Creates a configurable service item and records an `AuditLog` entry. |
| `PUT` | `/api/proposal-services/:id` | `accounting:write` | Updates service definition without mutating historical `ProposalLineItem` prices. |
| `DELETE` | `/api/proposal-services/:id` | `accounting:delete` or `settings:write` | Deletes service catalogue entry (`ProposalLineItem.serviceId` falls back to `NULL` via `onDelete: SetNull`). |

### C. Templates (`/api/proposal-templates`)

| Method | Path | Permissions | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/proposal-templates` | `accounting:read` or `leads:read` | Lists organization templates (`search` filter). |
| `POST` | `/api/proposal-templates` | `accounting:write` | Creates a structured `ProposalTemplate` with `templateContent` JSON sections. |
| `PUT` | `/api/proposal-templates/:id` | `accounting:write` | Updates template fields and `templateContent`. |
| `DELETE` | `/api/proposal-templates/:id` | `accounting:delete` or `settings:write` | Deletes template (`Proposal.templateId` falls back to `NULL`). |

### D. Approvals (`/api/proposal-approvals`)

| Method | Path | Permissions | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/proposal-approvals` | `accounting:read` or `leads:read` | Lists organization approval history (`status` filter) with proposal financial & salesperson summaries. |
| `GET` | `/api/proposal-approvals/:id` | `accounting:read` or `leads:read` | Retrieves single approval request details. |
| `POST` | `/api/proposal-approvals/:id/approve` | `accounting:write` | Approves a pending request (`pending_approval → approved`). Enforces reviewer role (`Admin`, `Super Admin`, `Manager`, `Team Leader`, `Finance`) and blocks self-approval (`requestedById === reviewerId`). |
| `POST` | `/api/proposal-approvals/:id/reject` | `accounting:write` | Rejects a pending request (`pending_approval → rejected`). Enforces reviewer role, blocks self-approval, and requires non-empty `rejectionReason`. |

### E. Settings (`/api/proposal-settings`)

| Method | Path | Permissions | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/proposal-settings` | `accounting:read` or `settings:read` | Returns the organization's `ProposalSettings` record (or defaults derived from `Organization` branding if none stored yet). |
| `PUT` | `/api/proposal-settings` | `settings:write` | Upserts the single active `ProposalSettings` record for `req.organizationId` and records an `AuditLog` entry. |
