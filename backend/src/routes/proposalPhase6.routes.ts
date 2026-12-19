import { Router } from 'express';
import {
  createFollowUp,
  createShareLink,
  dispatchMessage,
  downloadVersionPdf,
  getProposalAnalytics,
  getPublicProposalByToken,
  listFollowUps,
  listNotifications,
  markNotificationRead,
  revokeShareLink,
  updateFollowUp,
  upsertNegotiation,
} from '../controllers/proposalPhase6.controller';
import { authenticate } from '../middleware/auth.middleware';
import { authorizeProposal } from '../middleware/rbac.middleware';
import { tenantIsolation } from '../middleware/tenant.middleware';

// Public Token-Gated Router (NO auth, strictly allowlisted fields, rate-limited at /api)
export const publicProposalRouter = Router();
publicProposalRouter.get('/:token', getPublicProposalByToken);

// Authenticated Extended Proposal Endpoints (mounted under /api/proposals)
export const proposalExtendedActionsRouter = Router();
proposalExtendedActionsRouter.use(authenticate, tenantIsolation);

proposalExtendedActionsRouter.get(
  '/analytics',
  authorizeProposal(['accounting:read', 'leads:read'], 'any'),
  getProposalAnalytics
);
proposalExtendedActionsRouter.post(
  '/:id/share-links',
  authorizeProposal(['accounting:write'], 'all'),
  createShareLink
);
proposalExtendedActionsRouter.delete(
  '/share-links/:linkId',
  authorizeProposal(['accounting:write'], 'all'),
  revokeShareLink
);
proposalExtendedActionsRouter.get(
  '/:id/versions/:versionId/pdf',
  authorizeProposal(['accounting:read', 'leads:read'], 'any'),
  downloadVersionPdf
);
proposalExtendedActionsRouter.post(
  '/:id/dispatch',
  authorizeProposal(['accounting:write'], 'all'),
  dispatchMessage
);
proposalExtendedActionsRouter.put(
  '/:id/negotiation',
  authorizeProposal(['accounting:write'], 'all'),
  upsertNegotiation
);

// Follow-ups Router
export const proposalFollowUpsRouter = Router();
proposalFollowUpsRouter.use(authenticate, tenantIsolation);
proposalFollowUpsRouter.get(
  '/',
  authorizeProposal(['accounting:read', 'leads:read'], 'any'),
  listFollowUps
);
proposalFollowUpsRouter.post(
  '/',
  authorizeProposal(['accounting:write'], 'all'),
  createFollowUp
);
proposalFollowUpsRouter.patch(
  '/:id',
  authorizeProposal(['accounting:write'], 'all'),
  updateFollowUp
);

// Notifications Router
export const proposalNotificationsRouter = Router();
proposalNotificationsRouter.use(authenticate, tenantIsolation);
proposalNotificationsRouter.get(
  '/',
  authorizeProposal(['accounting:read', 'leads:read'], 'any'),
  listNotifications
);
proposalNotificationsRouter.patch(
  '/:id/read',
  authorizeProposal(['accounting:read', 'leads:read'], 'any'),
  markNotificationRead
);
