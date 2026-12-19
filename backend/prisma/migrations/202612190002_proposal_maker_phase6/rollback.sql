-- Rollback SQL for Proposal Maker Phase 6 Migration
-- Drops only the 5 additive tables created in 202612190002_proposal_maker_phase6.

DROP TABLE IF EXISTS "ProposalDispatchLog";
DROP TABLE IF EXISTS "ProposalNotification";
DROP TABLE IF EXISTS "ProposalNegotiation";
DROP TABLE IF EXISTS "ProposalFollowUp";
DROP TABLE IF EXISTS "ProposalShareLink";
