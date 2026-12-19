import {
  getTodayYmd,
  LIFECYCLE_STATUS_LABELS,
  type Phase4DemoState,
} from './proposalPhase4DemoStore.ts';

export function computePhase4Analytics(
  state: Phase4DemoState,
  dateFilter: { from?: string; to?: string } = {}
) {
  const today = getTodayYmd(0);
  const in7Days = getTodayYmd(7);

  const filteredProposals = state.proposals.filter((p) => {
    if (p.archived) return false;
    if (dateFilter.from && p.createdAt < dateFilter.from) return false;
    if (dateFilter.to && p.createdAt > dateFilter.to) return false;
    return true;
  });

  let totalValue = 0;
  let acceptedValue = 0;
  let rejectedValue = 0;
  let pendingApprovalValue = 0;
  let negotiationValue = 0;
  let expiredCount = 0;
  let acceptanceDaysSum = 0;
  let acceptanceDaysCount = 0;

  const statusMap = new Map<string, number>();
  const monthMap = new Map<string, { month: string; sortKey: string; value: number; accepted: number; total: number }>();
  const repMap = new Map<string, { name: string; total: number; accepted: number; value: number; acceptanceRate: number }>();
  const serviceMap = new Map<string, { name: string; value: number; count: number }>();
  const discountRows: Array<{ proposalNumber: string; discountPercent: number; grandTotal: number }> = [];

  for (const p of filteredProposals) {
    const snap =
      p.versions.find((v) => v.versionNumber === p.currentVersion) ||
      p.versions[p.versions.length - 1];
    const amt = snap?.grandTotal || 0;
    totalValue += amt;
    statusMap.set(p.status, (statusMap.get(p.status) || 0) + 1);

    if (p.status === 'accepted' || p.status === 'converted') acceptedValue += amt;
    if (p.status === 'rejected') rejectedValue += amt;
    if (p.status === 'approval_pending' || p.approvalStatus === 'pending') pendingApprovalValue += amt;
    if (p.status === 'negotiation' || p.status === 'revision_requested') negotiationValue += amt;
    if (p.status === 'expired' || p.expiryDate < today) expiredCount += 1;

    if (p.sentAt && p.acceptedAt) {
      const days = Math.max(
        0,
        Math.round((Date.parse(p.acceptedAt) - Date.parse(p.sentAt)) / 86400000)
      );
      if (!Number.isNaN(days)) {
        acceptanceDaysSum += days;
        acceptanceDaysCount += 1;
      }
    }

    const dt = new Date(p.createdAt);
    if (!Number.isNaN(dt.getTime())) {
      const sortKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const label = dt.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      const b = monthMap.get(sortKey) || { month: label, sortKey, value: 0, accepted: 0, total: 0 };
      b.total += 1;
      b.value = Math.round((b.value + amt) * 100) / 100;
      if (p.status === 'accepted' || p.status === 'converted') b.accepted += 1;
      monthMap.set(sortKey, b);
    }

    const rep = repMap.get(p.salespersonName) || {
      name: p.salespersonName,
      total: 0,
      accepted: 0,
      value: 0,
      acceptanceRate: 0,
    };
    rep.total += 1;
    rep.value = Math.round((rep.value + amt) * 100) / 100;
    if (p.status === 'accepted' || p.status === 'converted') rep.accepted += 1;
    rep.acceptanceRate = Math.round((rep.accepted / rep.total) * 100);
    repMap.set(p.salespersonName, rep);

    for (const item of snap?.lineItems || []) {
      const s = serviceMap.get(item.category) || { name: item.category, value: 0, count: 0 };
      s.value = Math.round((s.value + item.lineTotal) * 100) / 100;
      s.count += 1;
      serviceMap.set(item.category, s);
    }

    if (snap && snap.subtotal > 0) {
      discountRows.push({
        proposalNumber: p.proposalNumber,
        discountPercent: Math.round((snap.totalDiscount / snap.subtotal) * 10000) / 100,
        grandTotal: amt,
      });
    }
  }

  const totalCount = filteredProposals.length;
  const averageProposalValue =
    totalCount > 0 ? Math.round((totalValue / totalCount) * 100) / 100 : 0;
  const averageAcceptanceDays =
    acceptanceDaysCount > 0
      ? Math.round((acceptanceDaysSum / acceptanceDaysCount) * 10) / 10
      : 0;

  const followUpsDue = state.followUps.filter(
    (f) => !f.completed && f.dueDate <= today
  ).length;
  const followUpCompletionRate =
    state.followUps.length > 0
      ? Math.round(
          (state.followUps.filter((f) => f.completed).length / state.followUps.length) *
            100
        )
      : 0;

  const salespersonPerformance = Array.from(repMap.values()).sort(
    (a, b) => b.acceptanceRate - a.acceptanceRate || b.value - a.value
  );
  const serviceRevenue = Array.from(serviceMap.values()).sort((a, b) => b.value - a.value);
  const highestDiscounts = [...discountRows].sort(
    (a, b) => b.discountPercent - a.discountPercent
  );

  const awaitingClient = filteredProposals.filter((p) =>
    ['sent', 'viewed', 'negotiation', 'revised'].includes(p.status)
  );
  const approachingExpiry = filteredProposals.filter(
    (p) =>
      !['accepted', 'rejected', 'withdrawn', 'converted', 'expired'].includes(p.status) &&
      p.expiryDate >= today &&
      p.expiryDate <= in7Days
  );

  return {
    kpis: {
      totalProposals: totalCount,
      totalValue: Math.round(totalValue * 100) / 100,
      acceptedValue: Math.round(acceptedValue * 100) / 100,
      rejectedValue: Math.round(rejectedValue * 100) / 100,
      pendingApprovalValue: Math.round(pendingApprovalValue * 100) / 100,
      negotiationValue: Math.round(negotiationValue * 100) / 100,
      expiredProposals: expiredCount,
      averageProposalValue,
      averageAcceptanceDays,
      followUpsDue,
      followUpCompletionRate,
    },
    charts: {
      statusDistribution: Array.from(statusMap.entries()).map(([status, count]) => ({
        status,
        name: LIFECYCLE_STATUS_LABELS[status as keyof typeof LIFECYCLE_STATUS_LABELS] || status,
        count,
      })),
      monthlyTrends: Array.from(monthMap.values()).sort((a, b) =>
        a.sortKey.localeCompare(b.sortKey)
      ),
      salespersonPerformance,
      serviceRevenue,
      discountAnalysis: highestDiscounts,
      funnel: [
        { stage: 'Total', count: totalCount },
        { stage: 'Sent+', count: filteredProposals.filter((p) => Boolean(p.sentAt)).length },
        { stage: 'Negotiation', count: statusMap.get('negotiation') || 0 },
        {
          stage: 'Accepted',
          count: (statusMap.get('accepted') || 0) + (statusMap.get('converted') || 0),
        },
      ],
      followUpBreakdown: [
        {
          name: 'Completed',
          count: state.followUps.filter((f) => f.completed).length,
        },
        {
          name: 'Pending',
          count: state.followUps.filter((f) => !f.completed).length,
        },
      ],
    },
    insights: {
      topSalesperson: salespersonPerformance[0] || null,
      topService: serviceRevenue[0] || null,
      awaitingClientCount: awaitingClient.length,
      approachingExpiryCount: approachingExpiry.length,
      highestDiscountProposal: highestDiscounts[0] || null,
      stuckInNegotiationCount: filteredProposals.filter((p) => p.status === 'negotiation').length,
      averageAcceptanceDays,
    },
  };
}
