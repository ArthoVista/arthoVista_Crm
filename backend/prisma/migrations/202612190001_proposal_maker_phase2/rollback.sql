-- Rollback SQL for Proposal Maker Phase 2 Migration
-- Drops only the 8 Proposal Maker tables added in 202612190001_proposal_maker_phase2.
-- Existing CRM tables (Organization, User, Lead, Quotation, Invoice, etc.) remain untouched.

DROP TABLE IF EXISTS "ProposalVersion";
DROP TABLE IF EXISTS "ProposalApproval";
DROP TABLE IF EXISTS "ProposalLineItem";
DROP TABLE IF EXISTS "Proposal";
DROP TABLE IF EXISTS "ProposalTemplate";
DROP TABLE IF EXISTS "ProposalServiceCatalog";
DROP TABLE IF EXISTS "ProposalSettings";
DROP TABLE IF EXISTS "ProposalSequence";
