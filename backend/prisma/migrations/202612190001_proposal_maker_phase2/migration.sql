-- Proposal Maker Phase 2 Additive Migration
-- Target: PostgreSQL (Neon)
-- Safety: 100% additive. Zero modifications, drops, or locks on existing CRM tables
--         other than FK creation referencing Organization(id), User(id), and Lead(id).
-- DO NOT APPLY WITHOUT EXPLICIT APPROVAL.

-- 1. ProposalServiceCatalog
CREATE TABLE IF NOT EXISTS "ProposalServiceCatalog" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT,
    "defaultPrice" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "taxApplicable" BOOLEAN NOT NULL DEFAULT true,
    "defaultTaxRate" DECIMAL(5,2) NOT NULL DEFAULT 18,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProposalServiceCatalog_pkey" PRIMARY KEY ("id")
);

-- 2. ProposalTemplate
CREATE TABLE IF NOT EXISTS "ProposalTemplate" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT,
    "templateContent" JSONB NOT NULL DEFAULT '{}',
    "defaultPaymentTerms" TEXT,
    "defaultValidityDays" INTEGER NOT NULL DEFAULT 15,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProposalTemplate_pkey" PRIMARY KEY ("id")
);

-- 3. Proposal
CREATE TABLE IF NOT EXISTS "Proposal" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "proposalNumber" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "clientName" TEXT NOT NULL,
    "contactPerson" TEXT,
    "clientEmail" TEXT,
    "clientPhone" TEXT,
    "clientAddress" TEXT,
    "leadId" TEXT,
    "assignedSalespersonId" TEXT,
    "createdById" TEXT NOT NULL,
    "templateId" TEXT,
    "proposalDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "validUntil" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "subtotal" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "totalDiscount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "totalTax" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "grandTotal" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "executiveSummary" TEXT,
    "clientRequirements" TEXT,
    "scopeOfWork" TEXT,
    "deliverables" TEXT,
    "timeline" TEXT,
    "paymentTerms" TEXT,
    "termsAndConditions" TEXT,
    "internalNotes" TEXT,
    "currentVersion" INTEGER NOT NULL DEFAULT 1,
    "sentAt" TIMESTAMP(3),
    "viewedAt" TIMESTAMP(3),
    "acceptedAt" TIMESTAMP(3),
    "rejectedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Proposal_pkey" PRIMARY KEY ("id")
);

-- 4. ProposalLineItem
CREATE TABLE IF NOT EXISTS "ProposalLineItem" (
    "id" TEXT NOT NULL,
    "proposalId" TEXT NOT NULL,
    "serviceId" TEXT,
    "name" TEXT NOT NULL,
    "category" TEXT,
    "description" TEXT,
    "quantity" DECIMAL(10,2) NOT NULL DEFAULT 1,
    "unitPrice" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "discountType" TEXT NOT NULL DEFAULT 'percentage',
    "discountValue" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "discountAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "taxApplicable" BOOLEAN NOT NULL DEFAULT true,
    "taxRate" DECIMAL(5,2) NOT NULL DEFAULT 18,
    "taxAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "lineSubtotal" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "lineTotal" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProposalLineItem_pkey" PRIMARY KEY ("id")
);

-- 5. ProposalApproval
CREATE TABLE IF NOT EXISTS "ProposalApproval" (
    "id" TEXT NOT NULL,
    "proposalId" TEXT NOT NULL,
    "requestedById" TEXT NOT NULL,
    "reviewerId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "reviewerNotes" TEXT,
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProposalApproval_pkey" PRIMARY KEY ("id")
);

-- 6. ProposalSettings
CREATE TABLE IF NOT EXISTS "ProposalSettings" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "companyLogo" TEXT,
    "companyAddress" TEXT,
    "companyEmail" TEXT,
    "companyPhone" TEXT,
    "companyWebsite" TEXT,
    "gstin" TEXT,
    "defaultValidityDays" INTEGER NOT NULL DEFAULT 15,
    "defaultPaymentTerms" TEXT,
    "defaultTaxEnabled" BOOLEAN NOT NULL DEFAULT true,
    "defaultTaxRate" DECIMAL(5,2) NOT NULL DEFAULT 18,
    "numberingPrefix" TEXT NOT NULL DEFAULT 'AV-PROP',
    "numberingFormat" TEXT NOT NULL DEFAULT '{PREFIX}-{YYYY}-{SEQ}',
    "defaultTerms" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProposalSettings_pkey" PRIMARY KEY ("id")
);

-- 7. ProposalVersion
CREATE TABLE IF NOT EXISTS "ProposalVersion" (
    "id" TEXT NOT NULL,
    "proposalId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "snapshotData" JSONB NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "changeReason" TEXT,

    CONSTRAINT "ProposalVersion_pkey" PRIMARY KEY ("id")
);

-- 8. ProposalSequence
CREATE TABLE IF NOT EXISTS "ProposalSequence" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "lastNumber" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProposalSequence_pkey" PRIMARY KEY ("id")
);

-- Indexes & Unique Constraints
CREATE INDEX IF NOT EXISTS "ProposalServiceCatalog_organizationId_category_isActive_idx" ON "ProposalServiceCatalog"("organizationId", "category", "isActive");
CREATE INDEX IF NOT EXISTS "ProposalTemplate_organizationId_isActive_idx" ON "ProposalTemplate"("organizationId", "isActive");
CREATE UNIQUE INDEX IF NOT EXISTS "Proposal_organizationId_proposalNumber_key" ON "Proposal"("organizationId", "proposalNumber");
CREATE INDEX IF NOT EXISTS "Proposal_organizationId_status_deletedAt_idx" ON "Proposal"("organizationId", "status", "deletedAt");
CREATE INDEX IF NOT EXISTS "Proposal_organizationId_assignedSalespersonId_deletedAt_idx" ON "Proposal"("organizationId", "assignedSalespersonId", "deletedAt");
CREATE INDEX IF NOT EXISTS "Proposal_organizationId_leadId_idx" ON "Proposal"("organizationId", "leadId");
CREATE INDEX IF NOT EXISTS "Proposal_organizationId_proposalDate_idx" ON "Proposal"("organizationId", "proposalDate");
CREATE INDEX IF NOT EXISTS "ProposalLineItem_proposalId_sortOrder_idx" ON "ProposalLineItem"("proposalId", "sortOrder");
CREATE INDEX IF NOT EXISTS "ProposalApproval_proposalId_status_idx" ON "ProposalApproval"("proposalId", "status");
CREATE INDEX IF NOT EXISTS "ProposalApproval_reviewerId_status_idx" ON "ProposalApproval"("reviewerId", "status");
CREATE UNIQUE INDEX IF NOT EXISTS "ProposalSettings_organizationId_key" ON "ProposalSettings"("organizationId");
CREATE UNIQUE INDEX IF NOT EXISTS "ProposalVersion_proposalId_versionNumber_key" ON "ProposalVersion"("proposalId", "versionNumber");
CREATE INDEX IF NOT EXISTS "ProposalVersion_proposalId_createdAt_idx" ON "ProposalVersion"("proposalId", "createdAt");
CREATE UNIQUE INDEX IF NOT EXISTS "ProposalSequence_organizationId_year_key" ON "ProposalSequence"("organizationId", "year");

-- Foreign Keys
ALTER TABLE "ProposalServiceCatalog" ADD CONSTRAINT "ProposalServiceCatalog_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProposalServiceCatalog" ADD CONSTRAINT "ProposalServiceCatalog_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ProposalTemplate" ADD CONSTRAINT "ProposalTemplate_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProposalTemplate" ADD CONSTRAINT "ProposalTemplate_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Proposal" ADD CONSTRAINT "Proposal_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Proposal" ADD CONSTRAINT "Proposal_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Proposal" ADD CONSTRAINT "Proposal_assignedSalespersonId_fkey" FOREIGN KEY ("assignedSalespersonId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Proposal" ADD CONSTRAINT "Proposal_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Proposal" ADD CONSTRAINT "Proposal_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "ProposalTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ProposalLineItem" ADD CONSTRAINT "ProposalLineItem_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "Proposal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProposalLineItem" ADD CONSTRAINT "ProposalLineItem_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "ProposalServiceCatalog"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ProposalApproval" ADD CONSTRAINT "ProposalApproval_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "Proposal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProposalApproval" ADD CONSTRAINT "ProposalApproval_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ProposalApproval" ADD CONSTRAINT "ProposalApproval_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ProposalSettings" ADD CONSTRAINT "ProposalSettings_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProposalSettings" ADD CONSTRAINT "ProposalSettings_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ProposalVersion" ADD CONSTRAINT "ProposalVersion_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "Proposal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProposalVersion" ADD CONSTRAINT "ProposalVersion_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ProposalSequence" ADD CONSTRAINT "ProposalSequence_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
