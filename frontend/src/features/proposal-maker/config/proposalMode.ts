export type ProposalDataMode = 'demo' | 'api';

export interface ProposalModeConfig {
  mode: ProposalDataMode;
  isDemoMode: boolean;
  isProductionApiEnabled: boolean;
  badgeLabel: string;
  description: string;
}

/**
 * Explicit data-mode resolver separating Demo Mode from Production API Mode.
 * Never silently falls back between modes during runtime API failures.
 */
export function resolveProposalDataMode(rawValue?: string | null): ProposalDataMode {
  const normalized = String(rawValue || '').trim().toLowerCase();
  if (normalized === 'api' || normalized === 'production') {
    return 'api';
  }
  return 'demo';
}

export function getProposalModeConfig(rawValue?: string | null): ProposalModeConfig {
  const mode = resolveProposalDataMode(rawValue);
  if (mode === 'api') {
    return {
      mode: 'api',
      isDemoMode: false,
      isProductionApiEnabled: true,
      badgeLabel: 'API Mode (Migration Required)',
      description:
        'Configured for backend PostgreSQL APIs. Errors are surfaced explicitly with zero fallback to mock data.',
    };
  }
  return {
    mode: 'demo',
    isDemoMode: true,
    isProductionApiEnabled: false,
    badgeLabel: 'Demo Mode (Isolated Mock Data)',
    description:
      'All Phase 3 & Phase 4 interactions run strictly inside local isolated demo stores with zero database writes.',
  };
}

export const ACTIVE_PROPOSAL_MODE: ProposalModeConfig = getProposalModeConfig(
  typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env.VITE_PROPOSAL_MAKER_MODE
    : 'demo'
);

export function assertApiModeExplicitlyEnabled(mode: ProposalDataMode): void {
  if (mode !== 'api') {
    throw new Error(
      'Production API writes are blocked while Proposal Maker is in Demo Mode.'
    );
  }
}
