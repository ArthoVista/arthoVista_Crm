import type { DemoProposalSnapshot } from './proposalDemoStore';
import type {
  NegotiationEntry,
  Phase4DemoState,
} from './proposalPhase4DemoStore';

export function createRevisionFromNegotiationOp(
  state: Phase4DemoState,
  input: {
    proposalId: string;
    actor: string;
    reason: string;
    discountPercent: number;
    timeline?: string;
    scopeNote?: string;
  }
): { state: Phase4DemoState; newVersion: DemoProposalSnapshot } {
  const prop = state.proposals.find((p) => p.id === input.proposalId);
  if (!prop) throw new Error('Proposal not found.');
  if (!input.reason.trim() || input.reason.trim().length < 3) {
    throw new Error('A revision reason (minimum 3 characters) is required.');
  }

  const latest =
    prop.versions.find((v) => v.versionNumber === prop.currentVersion) ||
    prop.versions[prop.versions.length - 1];
  const nextVersionNum =
    Math.max(...prop.versions.map((v) => v.versionNumber), prop.currentVersion) + 1;

  const pct = Math.min(100, Math.max(0, Number(input.discountPercent) || 0));
  const updatedItems = latest.lineItems.map((it) => {
    const gross = Math.round(it.quantity * it.unitPrice * 100) / 100;
    const discountAmount = Math.round(gross * (pct / 100) * 100) / 100;
    const lineSubtotal = Math.round((gross - discountAmount) * 100) / 100;
    const taxAmount = it.taxApplicable
      ? Math.round(lineSubtotal * (it.taxRate / 100) * 100) / 100
      : 0;
    return {
      ...it,
      discountType: 'percentage' as const,
      discountValue: pct,
      discountAmount,
      lineSubtotal,
      taxAmount,
      lineTotal: Math.round((lineSubtotal + taxAmount) * 100) / 100,
    };
  });

  const subtotal = Math.round(updatedItems.reduce((s, i) => s + i.quantity * i.unitPrice, 0) * 100) / 100;
  const totalDiscount = Math.round(updatedItems.reduce((s, i) => s + i.discountAmount, 0) * 100) / 100;
  const taxableAmount = Math.round(updatedItems.reduce((s, i) => s + i.lineSubtotal, 0) * 100) / 100;
  const totalTax = Math.round(updatedItems.reduce((s, i) => s + i.taxAmount, 0) * 100) / 100;
  const grandTotal = Math.round((taxableAmount + totalTax) * 100) / 100;

  const now = new Date().toISOString();
  const newVersion: DemoProposalSnapshot = {
    ...latest,
    versionNumber: nextVersionNum,
    status: 'viewed',
    timeline: input.timeline?.trim() || latest.timeline,
    scopeOfWork: input.scopeNote?.trim()
      ? `${latest.scopeOfWork}\n${input.scopeNote.trim()}`
      : latest.scopeOfWork,
    lineItems: updatedItems,
    subtotal,
    totalDiscount,
    taxableAmount,
    totalTax,
    grandTotal,
    createdAt: now,
    createdBy: input.actor,
    changeReason: input.reason.trim(),
  };

  const entry: NegotiationEntry = {
    id: `neg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    proposalId: prop.id,
    type: 'revised_generated',
    actor: input.actor,
    note: `Created immutable v${nextVersionNum} (${pct}% discount): ${input.reason.trim()}`,
    amountSnapshot: grandTotal,
    timestamp: now,
  };

  const existingNeg = state.negotiations.find((n) => n.proposalId === prop.id);
  const nextNegotiations = existingNeg
    ? state.negotiations.map((n) =>
        n.proposalId === prop.id
          ? {
              ...n,
              proposedDiscountPercent: pct,
              revisedAmount: grandTotal,
              reason: input.reason.trim(),
              lastInteractionDate: now.slice(0, 10),
              history: [entry, ...n.history],
            }
          : n
      )
    : [
        {
          proposalId: prop.id,
          status: 'open' as const,
          originalAmount: latest.grandTotal,
          clientRequestedAmount: grandTotal,
          proposedDiscountPercent: pct,
          revisedAmount: grandTotal,
          reason: input.reason.trim(),
          notes: '',
          assignedSalesperson: prop.salespersonName,
          lastInteractionDate: now.slice(0, 10),
          history: [entry],
        },
        ...state.negotiations,
      ];

  return {
    newVersion,
    state: {
      ...state,
      proposals: state.proposals.map((p) =>
        p.id === prop.id
          ? {
              ...p,
              status: 'revised',
              currentVersion: nextVersionNum,
              versions: [...p.versions, newVersion], // append-only: prior versions untouched
            }
          : p
      ),
      negotiations: nextNegotiations,
    },
  };
}

export interface SnapshotDiffRow {
  field: string;
  leftValue: string;
  rightValue: string;
  changed: boolean;
}

export function compareSnapshots(
  left: DemoProposalSnapshot,
  right: DemoProposalSnapshot
): {
  rows: SnapshotDiffRow[];
  addedServices: string[];
  removedServices: string[];
  modifiedServices: Array<{ name: string; leftTotal: number; rightTotal: number }>;
} {
  const rows: SnapshotDiffRow[] = [
    { field: 'Total Amount', leftValue: `₹${left.grandTotal.toLocaleString('en-IN')}`, rightValue: `₹${right.grandTotal.toLocaleString('en-IN')}`, changed: left.grandTotal !== right.grandTotal },
    { field: 'Subtotal', leftValue: `₹${left.subtotal.toLocaleString('en-IN')}`, rightValue: `₹${right.subtotal.toLocaleString('en-IN')}`, changed: left.subtotal !== right.subtotal },
    { field: 'Total Discount', leftValue: `₹${left.totalDiscount.toLocaleString('en-IN')}`, rightValue: `₹${right.totalDiscount.toLocaleString('en-IN')}`, changed: left.totalDiscount !== right.totalDiscount },
    { field: 'GST Amount', leftValue: `₹${left.totalTax.toLocaleString('en-IN')}`, rightValue: `₹${right.totalTax.toLocaleString('en-IN')}`, changed: left.totalTax !== right.totalTax },
    { field: 'Payment Terms', leftValue: left.paymentTerms, rightValue: right.paymentTerms, changed: left.paymentTerms !== right.paymentTerms },
    { field: 'Timeline', leftValue: left.timeline, rightValue: right.timeline, changed: left.timeline !== right.timeline },
    { field: 'Valid Until', leftValue: left.validUntil, rightValue: right.validUntil, changed: left.validUntil !== right.validUntil },
    { field: 'Scope of Work', leftValue: left.scopeOfWork, rightValue: right.scopeOfWork, changed: left.scopeOfWork !== right.scopeOfWork },
    { field: 'Deliverables', leftValue: left.deliverables, rightValue: right.deliverables, changed: left.deliverables !== right.deliverables },
    { field: 'Terms & Conditions', leftValue: left.termsAndConditions, rightValue: right.termsAndConditions, changed: left.termsAndConditions !== right.termsAndConditions },
  ];

  const leftMap = new Map(left.lineItems.map((i) => [i.name, i]));
  const rightMap = new Map(right.lineItems.map((i) => [i.name, i]));
  const addedServices: string[] = [];
  const removedServices: string[] = [];
  const modifiedServices: Array<{ name: string; leftTotal: number; rightTotal: number }> = [];

  for (const [name, rItem] of rightMap.entries()) {
    const lItem = leftMap.get(name);
    if (!lItem) {
      addedServices.push(name);
    } else if (
      lItem.lineTotal !== rItem.lineTotal ||
      lItem.quantity !== rItem.quantity ||
      lItem.unitPrice !== rItem.unitPrice ||
      lItem.discountAmount !== rItem.discountAmount
    ) {
      modifiedServices.push({ name, leftTotal: lItem.lineTotal, rightTotal: rItem.lineTotal });
    }
  }
  for (const name of leftMap.keys()) {
    if (!rightMap.has(name)) removedServices.push(name);
  }

  return { rows, addedServices, removedServices, modifiedServices };
}
