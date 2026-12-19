import React, { useMemo, useState } from 'react';
import { GitCompare } from 'lucide-react';
import { Card, Field, inputBaseClass } from '../../../components/ui';
import { ProposalComparisonView } from '../components/ProposalComparisonView';
import { ProposalDemoModeBanner } from '../components/ProposalDemoModeBanner';
import { loadPhase4State } from '../demo/proposalPhase4DemoStore';

export const ProposalComparisonsPage: React.FC = () => {
  const state = useMemo(() => loadPhase4State(), []);

  const options = useMemo(
    () =>
      state.proposals.flatMap((p) =>
        p.versions.map((v) => ({
          key: `${p.id}::${v.versionNumber}`,
          label: `${p.proposalNumber} v${v.versionNumber} — ${p.companyName}`,
          snapshot: v,
        }))
      ),
    [state.proposals]
  );

  const [leftKey, setLeftKey] = useState(options[0]?.key || '');
  const [rightKey, setRightKey] = useState(options[1]?.key || options[0]?.key || '');

  const leftSnap = options.find((o) => o.key === leftKey)?.snapshot;
  const rightSnap = options.find((o) => o.key === rightKey)?.snapshot;

  return (
    <div className="space-y-4">
      <ProposalDemoModeBanner
        compact
        label="Read-only side-by-side comparison of Phase 4 demo proposals and versions."
      />

      <Card padding="md" className="space-y-4">
        <div className="flex items-center gap-2">
          <GitCompare className="h-4 w-4 text-[#EA580C]" />
          <div>
            <h3 className="text-sm font-bold text-[#20252E]">
              Proposal &amp; Version Comparison
            </h3>
            <p className="text-xs text-[#667085]">
              Compare pricing, services, discounts, GST, scope, timeline, and terms side by side without modifying records.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Left Proposal / Version">
            <select
              value={leftKey}
              onChange={(e) => setLeftKey(e.target.value)}
              className={inputBaseClass}
            >
              {options.map((o) => (
                <option key={o.key} value={o.key}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Right Proposal / Version">
            <select
              value={rightKey}
              onChange={(e) => setRightKey(e.target.value)}
              className={inputBaseClass}
            >
              {options.map((o) => (
                <option key={o.key} value={o.key}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {leftSnap && rightSnap && (
          <ProposalComparisonView left={leftSnap} right={rightSnap} />
        )}
      </Card>
    </div>
  );
};
