import { Router } from 'express';
import {
  approveProposalRequest,
  createProposal,
  createProposalServiceEndpoint,
  createProposalTemplateEndpoint,
  deleteProposal,
  deleteProposalServiceEndpoint,
  deleteProposalTemplateEndpoint,
  duplicateProposal,
  getProposalApprovalById,
  getProposalApprovals,
  getProposalById,
  getProposalOverview,
  getProposals,
  getProposalServices,
  getProposalSettings,
  getProposalTemplates,
  getProposalVersionById,
  getProposalVersions,
  rejectProposalRequest,
  submitProposalApproval,
  transitionProposalStatus,
  updateProposal,
  updateProposalServiceEndpoint,
  updateProposalSettings,
  updateProposalTemplateEndpoint,
} from '../controllers/proposalMaker.controller';
import { authenticate } from '../middleware/auth.middleware';
import { authorizeProposal } from '../middleware/rbac.middleware';
import { tenantIsolation } from '../middleware/tenant.middleware';

export const proposalsRouter = Router();
proposalsRouter.use(authenticate, tenantIsolation);

proposalsRouter.get(
  '/overview',
  authorizeProposal(['accounting:read', 'leads:read'], 'any'),
  getProposalOverview
);
proposalsRouter.get(
  '/',
  authorizeProposal(['accounting:read', 'leads:read'], 'any'),
  getProposals
);
proposalsRouter.get(
  '/:id',
  authorizeProposal(['accounting:read', 'leads:read'], 'any'),
  getProposalById
);
proposalsRouter.post(
  '/',
  authorizeProposal(['accounting:write'], 'all'),
  createProposal
);
proposalsRouter.put(
  '/:id',
  authorizeProposal(['accounting:write'], 'all'),
  updateProposal
);
proposalsRouter.post(
  '/:id/duplicate',
  authorizeProposal(['accounting:write'], 'all'),
  duplicateProposal
);
proposalsRouter.delete(
  '/:id',
  authorizeProposal(['accounting:delete', 'leads:delete'], 'any'),
  deleteProposal
);
proposalsRouter.post(
  '/:id/submit-approval',
  authorizeProposal(['accounting:write'], 'all'),
  submitProposalApproval
);
proposalsRouter.patch(
  '/:id/status',
  authorizeProposal(['accounting:write'], 'all'),
  transitionProposalStatus
);
proposalsRouter.get(
  '/:id/versions',
  authorizeProposal(['accounting:read', 'leads:read'], 'any'),
  getProposalVersions
);
proposalsRouter.get(
  '/:id/versions/:versionId',
  authorizeProposal(['accounting:read', 'leads:read'], 'any'),
  getProposalVersionById
);

export const proposalServicesRouter = Router();
proposalServicesRouter.use(authenticate, tenantIsolation);

proposalServicesRouter.get(
  '/',
  authorizeProposal(['accounting:read', 'leads:read'], 'any'),
  getProposalServices
);
proposalServicesRouter.post(
  '/',
  authorizeProposal(['accounting:write'], 'all'),
  createProposalServiceEndpoint
);
proposalServicesRouter.put(
  '/:id',
  authorizeProposal(['accounting:write'], 'all'),
  updateProposalServiceEndpoint
);
proposalServicesRouter.delete(
  '/:id',
  authorizeProposal(['accounting:delete', 'settings:write'], 'any'),
  deleteProposalServiceEndpoint
);

export const proposalTemplatesRouter = Router();
proposalTemplatesRouter.use(authenticate, tenantIsolation);

proposalTemplatesRouter.get(
  '/',
  authorizeProposal(['accounting:read', 'leads:read'], 'any'),
  getProposalTemplates
);
proposalTemplatesRouter.post(
  '/',
  authorizeProposal(['accounting:write'], 'all'),
  createProposalTemplateEndpoint
);
proposalTemplatesRouter.put(
  '/:id',
  authorizeProposal(['accounting:write'], 'all'),
  updateProposalTemplateEndpoint
);
proposalTemplatesRouter.delete(
  '/:id',
  authorizeProposal(['accounting:delete', 'settings:write'], 'any'),
  deleteProposalTemplateEndpoint
);

export const proposalApprovalsRouter = Router();
proposalApprovalsRouter.use(authenticate, tenantIsolation);

proposalApprovalsRouter.get(
  '/',
  authorizeProposal(['accounting:read', 'leads:read'], 'any'),
  getProposalApprovals
);
proposalApprovalsRouter.get(
  '/:id',
  authorizeProposal(['accounting:read', 'leads:read'], 'any'),
  getProposalApprovalById
);
proposalApprovalsRouter.post(
  '/:id/approve',
  authorizeProposal(['accounting:write'], 'all'),
  approveProposalRequest
);
proposalApprovalsRouter.post(
  '/:id/reject',
  authorizeProposal(['accounting:write'], 'all'),
  rejectProposalRequest
);

export const proposalSettingsRouter = Router();
proposalSettingsRouter.use(authenticate, tenantIsolation);

proposalSettingsRouter.get(
  '/',
  authorizeProposal(['accounting:read', 'settings:read'], 'any'),
  getProposalSettings
);
proposalSettingsRouter.put(
  '/',
  authorizeProposal(['settings:write'], 'all'),
  updateProposalSettings
);
