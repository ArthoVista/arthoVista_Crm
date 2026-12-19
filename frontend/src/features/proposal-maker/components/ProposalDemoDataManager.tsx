import React, { useState } from 'react';
import { Database, RotateCcw, Sparkles } from 'lucide-react';
import { Button, Card, Modal } from '../../../components/ui';

interface ProposalDemoDataManagerProps {
  onResetAll: () => void;
  onGenerateSample: (type: 'follow_up' | 'negotiation' | 'approval' | 'expired') => void;
}

export const ProposalDemoDataManager: React.FC<ProposalDemoDataManagerProps> = ({
  onResetAll,
  onGenerateSample,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <Card padding="md" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-[#EA580C]" />
          <div>
            <h4 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7]">
              Phase 4 Demo Data Manager
            </h4>
            <p className="text-xs text-[#667085]">
              Isolated local mock data only. Never touches Phase 2 database or Phase 3 demo data.
            </p>
          </div>
        </div>
        <Button
          variant="danger"
          size="sm"
          icon={<RotateCcw className="h-3.5 w-3.5" />}
          onClick={() => setConfirmReset(true)}
        >
          Reset Phase 4 Data
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          size="sm"
          icon={<Sparkles className="h-3.5 w-3.5" />}
          onClick={() => onGenerateSample('follow_up')}
        >
          + Sample Follow-up
        </Button>
        <Button
          variant="secondary"
          size="sm"
          icon={<Sparkles className="h-3.5 w-3.5" />}
          onClick={() => onGenerateSample('negotiation')}
        >
          + Sample Negotiation
        </Button>
        <Button
          variant="secondary"
          size="sm"
          icon={<Sparkles className="h-3.5 w-3.5" />}
          onClick={() => onGenerateSample('approval')}
        >
          + Sample Approval Stage
        </Button>
        <Button
          variant="secondary"
          size="sm"
          icon={<Sparkles className="h-3.5 w-3.5" />}
          onClick={() => onGenerateSample('expired')}
        >
          + Expired Example
        </Button>
      </div>

      <Modal
        isOpen={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset Phase 4 Demo Data?"
        maxWidth="sm"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setConfirmReset(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                onResetAll();
                setConfirmReset(false);
              }}
            >
              Confirm Reset
            </Button>
          </>
        }
      >
        <p className="text-xs text-[#475467]">
          This restores Phase 4 demo proposals, follow-ups, negotiations, templates, approvals, and notifications back to defaults. Phase 2 PostgreSQL and Phase 3 demo data are unaffected.
        </p>
      </Modal>
    </Card>
  );
};
