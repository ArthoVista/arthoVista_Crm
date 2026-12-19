import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRightLeft,
  BarChart3,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  History,
  Link2,
  Send,
  TrendingUp,
  Users,
  XCircle,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge, Button, Card } from '../../../components/ui';
import { ProposalActivityTimeline } from '../components/ProposalActivityTimeline';
import { ProposalConversionModal } from '../components/ProposalConversionModal';
import { ProposalDemoModeBanner } from '../components/ProposalDemoModeBanner';
import { ProposalPDFPreview } from '../components/ProposalPDFPreview';
import { ProposalShareModal } from '../components/ProposalShareModal';
import { ProposalVersionHistory } from '../components/ProposalVersionHistory';
import {
  addDemoActivity,
  computeDemoAnalytics,
  convertDemoProposalOp,
  createDemoShareLinkOp,
  loadDemoState,
  resetDemoState,
  revokeDemoShareLinkOp,
  saveDemoState,
  type DemoProposalRecord,
  type DemoProposalSnapshot,
  type DemoWorkspaceState,
} from '../demo/proposalDemoStore';
import { formatInr } from '../utils/proposalCalculations';

export const ProposalDemoStudioPage: React.FC = () => {
  const [state, setState] = useState<DemoWorkspaceState>(() => loadDemoState());
  const [selectedId, setSelectedId] = useState<string>(
    () => loadDemoState().proposals[0]?.id || ''
  );
  const [detailTab, setDetailTab] = useState<'activity' | 'versions'>('activity');
  const [pdfSnapshot, setPdfSnapshot] = useState<DemoProposalSnapshot | null>(null);
  const [shareTarget, setShareTarget] = useState<DemoProposalRecord | null>(null);
  const [convertTarget, setConvertTarget] = useState<DemoProposalRecord | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const commit = (next: DemoWorkspaceState, msg?: string) => {
    saveDemoState(next);
    setState(next);
    if (msg) {
      setNotice(msg);
      setTimeout(() => setNotice(null), 4000);
    }
  };

  const analytics = useMemo(() => computeDemoAnalytics(state), [state]);
  const selected = state.proposals.find((p) => p.id === selectedId) || state.proposals[0];
  const selectedSnapshot = selected
    ? selected.versions.find((v) => v.versionNumber === selected.currentVersion) ||
      selected.versions[selected.versions.length - 1]
    : null;
  const selectedActivities = selected
    ? state.activities.filter((a) => a.proposalId === selected.id)
    : [];

  const handleReset = () => {
    const fresh = resetDemoState();
    setState(fresh);
    setSelectedId(fresh.proposals[0]?.id || '');
    setNotice('Phase 3 Demo Workspace reset to fresh sample data.');
    setTimeout(() => setNotice(null), 3500);
  };

  const kpis = [
    { label: 'Total Proposals', value: analytics.counts.total, icon: FileText, accent: true },
    { label: 'Sent', value: analytics.counts.sent, icon: Send },
    { label: 'Viewed', value: analytics.counts.viewed, icon: Eye },
    { label: 'Accepted', value: analytics.counts.accepted, icon: CheckCircle2 },
    { label: 'Rejected', value: analytics.counts.rejected, icon: XCircle },
    { label: 'Pending Responses', value: analytics.counts.pendingResponse, icon: Clock },
    { label: 'Accepted Value', value: formatInr(analytics.acceptedValue), icon: TrendingUp },
    { label: 'Conversion Rate', value: `${analytics.conversionRate}%`, icon: BarChart3 },
  ];

  return (
    <div className="space-y-5">
      <ProposalDemoModeBanner onReset={handleReset} />

      {notice && (
        <div className="px-4 py-2.5 rounded-xl bg-[#ECFDF3] border border-[#BBF7D0] text-xs font-medium text-[#166534]">
          {notice}
        </div>
      )}

      {/* 8 Demo KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <Card key={k.label} padding="md" className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium text-[#667085] dark:text-[#98A2B3]">
                  {k.label}
                </p>
                <p
                  className={`text-xl font-bold mt-1 tabular-nums ${
                    k.accent ? 'text-[#EA580C]' : 'text-[#20252E] dark:text-[#F8F8F7]'
                  }`}
                >
                  {k.value}
                </p>
              </div>
              <div className="w-9 h-9 rounded-lg bg-[#FFF1E8] text-[#EA580C] flex items-center justify-center flex-shrink-0">
                <Icon className="h-4 w-4" />
              </div>
            </Card>
          );
        })}
      </div>

      {/* Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card padding="md" className="space-y-2">
          <h3 className="text-xs font-bold text-[#20252E] dark:text-[#F8F8F7] flex items-center gap-1.5">
            <BarChart3 className="h-3.5 w-3.5 text-[#EA580C]" />
            <span>Conversion Funnel (Demo)</span>
          </h3>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.funnel} layout="vertical" margin={{ left: 12, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E3" horizontal={false} />
                <XAxis type="number" allowDecimals={false} fontSize={10} />
                <YAxis type="category" dataKey="stage" width={88} fontSize={10} />
                <Tooltip />
                <Bar dataKey="count" fill="#EA580C" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card padding="md" className="space-y-2">
          <h3 className="text-xs font-bold text-[#20252E] dark:text-[#F8F8F7] flex items-center gap-1.5">
            <TrendingUp className="h-3.5 w-3.5 text-[#EA580C]" />
            <span>Monthly Value Trends (Demo)</span>
          </h3>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics.monthlyTrends} margin={{ left: 0, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E3" vertical={false} />
                <XAxis dataKey="month" fontSize={10} />
                <YAxis fontSize={10} tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`} />
                <Tooltip formatter={(val: any) => formatInr(Number(val))} />
                <Area type="monotone" dataKey="value" stroke="#EA580C" fill="#FFF1E8" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card padding="md" className="space-y-3">
          <h3 className="text-xs font-bold text-[#20252E] dark:text-[#F8F8F7] flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-[#EA580C]" />
            <span>Top Services &amp; Reps (Demo)</span>
          </h3>
          <div className="space-y-2 text-xs">
            <p className="text-[10px] font-bold uppercase text-[#667085]">Top Services</p>
            {analytics.topServices.slice(0, 3).map((s) => (
              <div key={s.name} className="flex items-center justify-between gap-2">
                <span className="truncate text-[#475467] dark:text-[#D0D5DD]">{s.name}</span>
                <span className="font-semibold tabular-nums">{formatInr(s.value)}</span>
              </div>
            ))}
            <p className="text-[10px] font-bold uppercase text-[#667085] pt-2 border-t border-[#E5E5E3]">
              Salesperson Performance
            </p>
            {analytics.salespersonPerformance.map((rep) => (
              <div key={rep.name} className="flex items-center justify-between gap-2">
                <span className="truncate text-[#475467] dark:text-[#D0D5DD]">
                  {rep.name} ({rep.accepted}/{rep.total} won)
                </span>
                <span className="font-semibold tabular-nums text-[#EA580C]">
                  {formatInr(rep.value)}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Interactive Demo Proposals Table */}
      <Card padding="md" className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7]">
              Interactive Demo Proposals
            </h3>
            <p className="text-xs text-[#667085]">
              Select any proposal to generate its branded PDF, create a client share link, inspect versions, or simulate conversion.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto border border-[#E5E5E3] dark:border-[#343B46] rounded-xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F8F7] dark:bg-[#171B22] text-[10px] uppercase font-semibold text-[#667085] border-b border-[#E5E5E3] dark:border-[#343B46]">
              <tr>
                <th className="py-2.5 px-3">Proposal</th>
                <th className="py-2.5 px-3">Client</th>
                <th className="py-2.5 px-3">Advisor</th>
                <th className="py-2.5 px-3 text-right">Amount</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Phase 3 Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E3] dark:divide-[#343B46]">
              {state.proposals.map((p) => {
                const snap =
                  p.versions.find((v) => v.versionNumber === p.currentVersion) ||
                  p.versions[p.versions.length - 1];
                const isSelected = p.id === selected?.id;
                return (
                  <tr
                    key={p.id}
                    onClick={() => setSelectedId(p.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#FFF1E8]/50 dark:bg-[#EA580C]/10'
                        : 'hover:bg-[#F8F8F7]/80 dark:hover:bg-[#272D37]/40'
                    }`}
                  >
                    <td className="py-3 px-3">
                      <p className="font-mono font-bold text-[#EA580C]">
                        {p.proposalNumber} · v{p.currentVersion}
                      </p>
                      <p className="font-semibold text-[#20252E] dark:text-[#F8F8F7] truncate max-w-[230px]">
                        {p.title}
                      </p>
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-medium text-[#20252E] dark:text-[#F8F8F7]">
                        {p.clientName}
                      </p>
                      <p className="text-[11px] text-[#667085]">{p.contactPerson}</p>
                    </td>
                    <td className="py-3 px-3 text-[#475467] dark:text-[#D0D5DD]">
                      {p.salespersonName}
                    </td>
                    <td className="py-3 px-3 text-right font-bold tabular-nums">
                      {formatInr(snap.grandTotal)}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex flex-wrap items-center gap-1">
                        <Badge
                          tone={
                            p.status === 'accepted'
                              ? 'success'
                              : p.status === 'rejected'
                                ? 'danger'
                                : p.status === 'viewed'
                                  ? 'orange'
                                  : 'info'
                          }
                          dot
                        >
                          {p.status.toUpperCase()}
                        </Badge>
                        {p.conversion && (
                          <Badge tone="success">{p.conversion.referenceCode}</Badge>
                        )}
                      </div>
                    </td>
                    <td
                      className="py-3 px-3 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={<FileText className="h-3.5 w-3.5" />}
                          onClick={() => setPdfSnapshot(snap)}
                        >
                          PDF
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={<Link2 className="h-3.5 w-3.5" />}
                          onClick={() => setShareTarget(p)}
                        >
                          Share
                        </Button>
                        {p.status === 'accepted' && (
                          <Button
                            variant="primary"
                            size="sm"
                            icon={<ArrowRightLeft className="h-3.5 w-3.5" />}
                            onClick={() => setConvertTarget(p)}
                          >
                            {p.conversion ? 'Converted' : 'Convert'}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Selected Proposal Activity & Version History */}
      {selected && selectedSnapshot && (
        <Card padding="lg" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7]">
                {selected.proposalNumber} — {selected.title}
              </h3>
              <p className="text-xs text-[#667085]">
                Frozen snapshot versions, PDF diff tracking, and simulated client activity timeline.
              </p>
            </div>
            <div className="inline-flex p-1 rounded-lg bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46] gap-1">
              <button
                type="button"
                onClick={() => setDetailTab('activity')}
                className={`px-3 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 ${
                  detailTab === 'activity'
                    ? 'bg-white dark:bg-[#20252E] text-[#EA580C] shadow-xs'
                    : 'text-[#667085]'
                }`}
              >
                <Activity className="h-3.5 w-3.5" />
                <span>Activity Timeline ({selectedActivities.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setDetailTab('versions')}
                className={`px-3 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 ${
                  detailTab === 'versions'
                    ? 'bg-white dark:bg-[#20252E] text-[#EA580C] shadow-xs'
                    : 'text-[#667085]'
                }`}
              >
                <History className="h-3.5 w-3.5" />
                <span>Version History ({selected.versions.length})</span>
              </button>
            </div>
          </div>

          {detailTab === 'activity' ? (
            <ProposalActivityTimeline events={selectedActivities} />
          ) : (
            <ProposalVersionHistory
              versions={selected.versions}
              onViewSnapshot={(snap) => setPdfSnapshot(snap)}
              onDownloaded={(verNum) => {
                const next = addDemoActivity(state, {
                  proposalId: selected.id,
                  eventType: 'pdf_generated',
                  title: `Version ${verNum} PDF Downloaded`,
                  actor: selected.salespersonName,
                  description: `Downloaded frozen PDF generated from snapshot v${verNum}.`,
                });
                commit(next);
              }}
            />
          )}
        </Card>
      )}

      {/* Modals */}
      <ProposalPDFPreview
        snapshot={pdfSnapshot}
        isOpen={Boolean(pdfSnapshot)}
        onClose={() => setPdfSnapshot(null)}
        isDemoMode
        onPdfAction={(action, fileName) => {
          if (!selected) return;
          const next = addDemoActivity(state, {
            proposalId: selected.id,
            eventType: 'pdf_generated',
            title: action === 'downloaded' ? 'PDF Downloaded (Demo)' : 'PDF Regenerated (Demo)',
            actor: selected.salespersonName,
            description: `${fileName} rendered from frozen version snapshot.`,
          });
          commit(next);
        }}
      />

      <ProposalShareModal
        isOpen={Boolean(shareTarget)}
        onClose={() => setShareTarget(null)}
        proposal={shareTarget}
        links={state.shareLinks}
        onCreateLink={(verNum, expiresAt) => {
          if (!shareTarget) return;
          const { state: next } = createDemoShareLinkOp(
            state,
            shareTarget.id,
            verNum,
            expiresAt,
            shareTarget.salespersonName
          );
          commit(next, 'Generated secure demo share link.');
        }}
        onRevokeLink={(tok) => {
          const next = revokeDemoShareLinkOp(
            state,
            tok,
            shareTarget?.salespersonName || 'Advisor'
          );
          commit(next, 'Revoked demo share link.');
        }}
        onDemoDispatch={(channel, recipient, message) => {
          if (!shareTarget) return;
          const next = addDemoActivity(state, {
            proposalId: shareTarget.id,
            eventType: 'share_dispatched',
            title:
              channel === 'email'
                ? 'Demo Email Preview Logged'
                : 'Demo WhatsApp Share Logged',
            actor: shareTarget.salespersonName,
            description: `Simulated ${channel} share to ${recipient}: "${message.slice(0, 80)}..."`,
          });
          commit(next);
        }}
      />

      <ProposalConversionModal
        isOpen={Boolean(convertTarget)}
        onClose={() => setConvertTarget(null)}
        proposal={convertTarget}
        onConfirm={(destination) => {
          if (!convertTarget) return;
          try {
            const { state: next, conversion } = convertDemoProposalOp(
              state,
              convertTarget.id,
              destination,
              convertTarget.salespersonName
            );
            commit(
              next,
              `Simulated conversion complete: ${conversion.referenceCode} (${conversion.destination.toUpperCase()}).`
            );
            setConvertTarget(null);
          } catch (err: any) {
            setNotice(err?.message || 'Conversion failed.');
          }
        }}
      />
    </div>
  );
};
