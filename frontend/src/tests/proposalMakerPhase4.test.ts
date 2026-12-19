import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_LIFECYCLE_STATUSES,
  bulkArchiveProposalsOp,
  bulkAssignSalespersonOp,
  createPhase4DemoState,
  decideApprovalStageOp,
  exportProposalsCsv,
  getTodayYmd,
  PHASE4_STORAGE_KEY,
  renderTemplatePlaceholders,
  transitionLifecycleOp,
} from '../features/proposal-maker/demo/proposalPhase4DemoStore.ts';
import {
  bucketFollowUps,
  completeFollowUpOp,
  createFollowUpOp,
  rescheduleFollowUpOp,
} from '../features/proposal-maker/demo/proposalFollowUpService.ts';
import {
  compareSnapshots,
  createRevisionFromNegotiationOp,
} from '../features/proposal-maker/demo/proposalNegotiationService.ts';
import { computePhase4Analytics } from '../features/proposal-maker/demo/proposalAnalyticsService.ts';
import {
  dismissNotificationOp,
  filterNotifications,
  getUnreadNotificationCount,
  markAllNotificationsReadOp,
  markNotificationReadOp,
} from '../features/proposal-maker/demo/proposalNotificationService.ts';
import { DEMO_STORAGE_KEY } from '../features/proposal-maker/demo/proposalDemoStore.ts';

const FRONTEND_ROOT = path.resolve(import.meta.dirname, '../..');

test('Phase 4 Lifecycle - Covers 14 statuses, valid/invalid transitions, and mandatory reject/withdraw reasons', () => {
  assert.equal(ALL_LIFECYCLE_STATUSES.length, 14);
  assert.notEqual(PHASE4_STORAGE_KEY, DEMO_STORAGE_KEY, 'Phase 4 store must be isolated from Phase 3');

  let state = createPhase4DemoState();
  // Valid transition: accepted -> converted
  state = transitionLifecycleOp(state, 'p4-prop-102', 'converted', 'Vikram', 'Won order');
  assert.equal(state.proposals.find((p) => p.id === 'p4-prop-102')!.status, 'converted');

  // Invalid transition: converted -> draft
  assert.throws(
    () => transitionLifecycleOp(state, 'p4-prop-102', 'draft', 'Vikram', 'Undo'),
    /Invalid transition/
  );

  // Reason mandatory on withdraw/reject
  assert.throws(
    () => transitionLifecycleOp(state, 'p4-prop-101', 'withdrawn', 'Riya', ''),
    /reason is required/i
  );
  state = transitionLifecycleOp(state, 'p4-prop-101', 'withdrawn', 'Riya', 'Client cancelled tender');
  assert.equal(state.proposals.find((p) => p.id === 'p4-prop-101')!.status, 'withdrawn');
});

test('Phase 4 Follow-ups - Create, reschedule, complete, and overdue bucketing', () => {
  let state = createPhase4DemoState();
  const initialBuckets = bucketFollowUps(state.followUps);
  assert.ok(initialBuckets.today.length >= 1);
  assert.ok(initialBuckets.overdue.length >= 1);
  assert.ok(initialBuckets.completed.length >= 1);

  state = createFollowUpOp(state, {
    proposalId: 'p4-prop-101',
    dueDate: getTodayYmd(3),
    assignedTo: 'Riya Sharma',
    priority: 'urgent',
    notes: 'Confirm final payment terms',
  });
  const created = state.followUps[0];
  state = rescheduleFollowUpOp(state, created.id, getTodayYmd(10), 'Moved by client');
  assert.equal(state.followUps.find((f) => f.id === created.id)!.dueDate, getTodayYmd(10));

  state = completeFollowUpOp(state, created.id);
  assert.equal(state.followUps.find((f) => f.id === created.id)!.completed, true);
});

test('Phase 4 Negotiations & Comparison - Immutable versions and accurate diffs', () => {
  let state = createPhase4DemoState();
  const propBefore = state.proposals.find((p) => p.id === 'p4-prop-101')!;
  const v1Total = propBefore.versions[0].grandTotal;
  const vCountBefore = propBefore.versions.length;

  const { state: next, newVersion } = createRevisionFromNegotiationOp(state, {
    proposalId: 'p4-prop-101',
    actor: 'Riya Sharma',
    reason: 'Approved 15% bundled discount',
    discountPercent: 15,
    timeline: '14 working days',
  });
  state = next;
  const propAfter = state.proposals.find((p) => p.id === 'p4-prop-101')!;
  assert.equal(propAfter.versions.length, vCountBefore + 1);
  assert.equal(propAfter.versions[0].grandTotal, v1Total, 'Prior v1 snapshot must remain immutable');
  assert.equal(newVersion.changeReason, 'Approved 15% bundled discount');

  const diff = compareSnapshots(propAfter.versions[0], newVersion);
  assert.ok(diff.rows.some((r) => r.field === 'Total Amount' && r.changed));
  assert.ok(diff.modifiedServices.length > 0);
});

test('Phase 4 Approvals - Enforces sequence, separation of duties, and duplicate prevention', () => {
  let state = createPhase4DemoState();

  // Separation of duties: creator Riya Sharma cannot approve
  assert.throws(
    () =>
      decideApprovalStageOp(state, 'p4-prop-103', 'team_leader_review', 'approved', 'Riya Sharma', 'Self'),
    /Separation of duties/
  );

  // Cannot skip Team Leader stage straight to Finance
  assert.throws(
    () =>
      decideApprovalStageOp(state, 'p4-prop-103', 'finance_review', 'approved', 'Kunal Finance', 'Skip'),
    /Complete "Team Leader Review" first/
  );

  // Proper sequence: Team Leader -> Finance -> Manager
  state = decideApprovalStageOp(state, 'p4-prop-103', 'team_leader_review', 'approved', 'Sonia TL', 'Looks good');
  // Duplicate decision on Team Leader blocked
  assert.throws(
    () =>
      decideApprovalStageOp(state, 'p4-prop-103', 'team_leader_review', 'approved', 'Sonia TL', 'Again'),
    /already been decided/
  );
  state = decideApprovalStageOp(state, 'p4-prop-103', 'finance_review', 'approved', 'Kunal Finance', 'Margin OK');
  state = decideApprovalStageOp(state, 'p4-prop-103', 'manager_approval', 'approved', 'Vikram Manager', 'Final OK');
  assert.equal(state.proposals.find((p) => p.id === 'p4-prop-103')!.status, 'approved');
});

test('Phase 4 Templates, Bulk Ops, CSV Export, Analytics & Notifications', () => {
  const rendered = renderTemplatePlaceholders('Hello {{client_name}} ({{missing_key}})', {
    client_name: 'Aarav',
  });
  assert.equal(rendered, 'Hello Aarav ({{missing_key}})');

  let state = createPhase4DemoState();
  const csv = exportProposalsCsv(state.proposals);
  assert.ok(csv.startsWith('Proposal Number,Title,Client Name'));
  assert.ok(csv.includes('AV-P4-2026-101'));

  state = bulkAssignSalespersonOp(state, ['p4-prop-101'], 'Arjun Verma');
  assert.equal(state.proposals.find((p) => p.id === 'p4-prop-101')!.salespersonName, 'Arjun Verma');

  state = bulkArchiveProposalsOp(state, ['p4-prop-105']);
  assert.equal(state.proposals.find((p) => p.id === 'p4-prop-105')!.archived, true);

  const analytics = computePhase4Analytics(state);
  assert.equal(analytics.kpis.totalProposals, 4); // archived excluded
  assert.ok(analytics.kpis.totalValue > 0);
  assert.ok(analytics.insights.topSalesperson);

  // Empty date range safety
  const emptyAnalytics = computePhase4Analytics(state, { from: '2099-01-01', to: '2099-12-31' });
  assert.equal(emptyAnalytics.kpis.totalProposals, 0);
  assert.equal(emptyAnalytics.kpis.averageProposalValue, 0);

  // Notifications
  assert.ok(getUnreadNotificationCount(state) > 0);
  state = markNotificationReadOp(state, 'ntf-1');
  state = dismissNotificationOp(state, 'ntf-2');
  assert.equal(filterNotifications(state, 'follow_up').some((n) => n.id === 'ntf-2'), false);
  state = markAllNotificationsReadOp(state);
  assert.equal(getUnreadNotificationCount(state), 0);
});

test('Phase 4 Routes Regression - New routes wired and Quotations untouched', () => {
  const appSrc = fs.readFileSync(path.join(FRONTEND_ROOT, 'src/App.tsx'), 'utf8');
  for (const r of ['follow-ups', 'negotiations', 'comparisons', 'notifications', 'reports']) {
    assert.ok(appSrc.includes(`path="${r}"`), `Missing Phase 4 route: ${r}`);
  }
  assert.ok(appSrc.includes('path="/public/proposal/:token"'));
  assert.ok(appSrc.includes('path="/accounting/quotations"'));
});
