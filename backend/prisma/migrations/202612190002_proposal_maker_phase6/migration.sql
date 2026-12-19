-- Proposal Maker Phase 6 Additive Migration (STAGED - NOT APPLIED)
-- Target: PostgreSQL (Neon)
-- Requires: 202612190001_proposal_maker_phase2 applied first.
-- Safety: 100% additive. Zero modifications or drops on existing CRM or Phase 2 tables.
-- DO NOT APPLY WITHOUT EXPLICIT APPROVAL.

CREATE TABLE IF NOT EXISTS "ProposalShareLink" (
    "id" TEXT NOT NULL,
    "proposalId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "viewCount" INTEGER NOT NULL DEFAULT 0,
    "downloadCount" INTEGER NOT NULL DEFAULT 0,
    "lastAccessedAt" TIMESTAMP(3),
    "accessLog" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProposalShareLink_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ProposalFollowUp" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "proposalId" TEXT NOT NULL,
    "assignedToId" TEXT NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "priority" TEXT NOT NULL DEFAULT 'medium',
    "status" TEXT NOT NULL DEFAULT 'pending',
    "notes" TEXT NOT NULL,
    "completedAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProposalFollowUp_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ProposalNegotiation" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "proposalId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "originalAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "clientRequestedAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "proposedDiscountPercent" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "revisedAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "reason" TEXT,
    "notes" TEXT,
    "history" JSONB NOT NULL DEFAULT '[]',
    "lastInteractionAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProposalNegotiation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ProposalNotification" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT,
    "proposalId" TEXT,
    "category" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProposalNotification_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ProposalDispatchLog" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "proposalId" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "recipient" TEXT NOT NULL,
    "subject" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'queued_dry_run',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProposalDispatchLog_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ProposalShareLink_tokenHash_key" ON "ProposalShareLink"("tokenHash");
CREATE INDEX IF NOT EXISTS "ProposalShareLink_organizationId_proposalId_status_idx" ON "ProposalShareLink"("organizationId", "proposalId", "status");
CREATE INDEX IF NOT EXISTS "ProposalShareLink_expiresAt_status_idx" ON "ProposalShareLink"("expiresAt", "status");

CREATE INDEX IF NOT EXISTS "ProposalFollowUp_organizationId_status_dueDate_idx" ON "ProposalFollowUp"("organizationId", "status", "dueDate");
CREATE INDEX IF NOT EXISTS "ProposalFollowUp_organizationId_assignedToId_status_idx" ON "ProposalFollowUp"("organizationId", "assignedToId", "status");
CREATE INDEX IF NOT EXISTS "ProposalFollowUp_proposalId_idx" ON "ProposalFollowUp"("proposalId");

CREATE UNIQUE INDEX IF NOT EXISTS "ProposalNegotiation_proposalId_key" ON "ProposalNegotiation"("proposalId");
CREATE INDEX IF NOT EXISTS "ProposalNegotiation_organizationId_status_idx" ON "ProposalNegotiation"("organizationId", "status");

CREATE INDEX IF NOT EXISTS "ProposalNotification_organizationId_isRead_createdAt_idx" ON "ProposalNotification"("organizationId", "isRead", "createdAt");
CREATE INDEX IF NOT EXISTS "ProposalNotification_organizationId_userId_isRead_idx" ON "ProposalNotification"("organizationId", "userId", "isRead");

CREATE UNIQUE INDEX IF NOT EXISTS "ProposalDispatchLog_idempotencyKey_key" ON "ProposalDispatchLog"("idempotencyKey");
CREATE INDEX IF NOT EXISTS "ProposalDispatchLog_organizationId_proposalId_channel_idx" ON "ProposalDispatchLog"("organizationId", "proposalId", "channel");

ALTER TABLE "ProposalShareLink" ADD CONSTRAINT "ProposalShareLink_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "Proposal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProposalFollowUp" ADD CONSTRAINT "ProposalFollowUp_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "Proposal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProposalNegotiation" ADD CONSTRAINT "ProposalNegotiation_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "Proposal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProposalNotification" ADD CONSTRAINT "ProposalNotification_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "Proposal"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ProposalDispatchLog" ADD CONSTRAINT "ProposalDispatchLog_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "Proposal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
