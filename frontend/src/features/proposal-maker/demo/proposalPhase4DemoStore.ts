import type { DemoLineItem, DemoProposalSnapshot } from './proposalDemoStore';

export type LifecycleStatus =
  | 'draft'
  | 'internal_review'
  | 'approval_pending'
  | 'approved'
  | 'sent'
  | 'viewed'
  | 'negotiation'
  | 'revision_requested'
  | 'revised'
  | 'accepted'
  | 'rejected'
  | 'expired'
  | 'withdrawn'
  | 'converted';

export const ALL_LIFECYCLE_STATUSES: LifecycleStatus[] = [
  'draft',
  'internal_review',
  'approval_pending',
  'approved',
  'sent',
  'viewed',
  'negotiation',
  'revision_requested',
  'revised',
  'accepted',
  'rejected',
  'expired',
  'withdrawn',
  'converted',
];

export const LIFECYCLE_STATUS_LABELS: Record<LifecycleStatus, string> = {
  draft: 'Draft',
  internal_review: 'Internal Review',
  approval_pending: 'Approval Pending',
  approved: 'Approved',
  sent: 'Sent',
  viewed: 'Viewed',
  negotiation: 'Negotiation',
  revision_requested: 'Revision Requested',
  revised: 'Revised',
  accepted: 'Accepted',
  rejected: 'Rejected',
  expired: 'Expired',
  withdrawn: 'Withdrawn',
  converted: 'Converted',
};

export const LIFECYCLE_TRANSITIONS: Record<LifecycleStatus, LifecycleStatus[]> = {
  draft: ['internal_review', 'approval_pending', 'withdrawn'],
  internal_review: ['approval_pending', 'draft', 'withdrawn'],
  approval_pending: ['approved', 'rejected', 'revision_requested', 'withdrawn'],
  approved: ['sent', 'revision_requested', 'withdrawn'],
  sent: ['viewed', 'negotiation', 'revision_requested', 'accepted', 'rejected', 'expired', 'withdrawn'],
  viewed: ['negotiation', 'revision_requested', 'accepted', 'rejected', 'expired', 'withdrawn'],
  negotiation: ['revision_requested', 'revised', 'accepted', 'rejected', 'expired', 'withdrawn'],
  revision_requested: ['revised', 'draft', 'withdrawn'],
  revised: ['internal_review', 'approval_pending', 'sent', 'withdrawn'],
  accepted: ['converted'],
  rejected: ['revised', 'draft'],
  expired: ['revised'],
  withdrawn: ['draft'],
  converted: [],
};

export interface StatusHistoryEntry {
  id: string;
  fromStatus: LifecycleStatus | null;
  toStatus: LifecycleStatus;
  actor: string;
  reason: string;
  timestamp: string;
}

export type FollowUpPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface ProposalFollowUp {
  id: string;
  proposalId: string;
  proposalNumber: string;
  clientName: string;
  dueDate: string; // YYYY-MM-DD
  assignedTo: string;
  priority: FollowUpPriority;
  notes: string;
  completed: boolean;
  completedAt?: string;
  createdAt: string;
}

export interface NegotiationEntry {
  id: string;
  proposalId: string;
  type:
    | 'original_shared'
    | 'client_feedback'
    | 'discount_discussion'
    | 'scope_change'
    | 'pricing_revision'
    | 'revised_generated'
    | 'final_decision';
  actor: string;
  note: string;
  amountSnapshot?: number;
  timestamp: string;
}

export interface ProposalNegotiation {
  proposalId: string;
  status: 'open' | 'awaiting_client' | 'agreed' | 'closed';
  originalAmount: number;
  clientRequestedAmount: number;
  proposedDiscountPercent: number;
  revisedAmount: number;
  reason: string;
  notes: string;
  assignedSalesperson: string;
  lastInteractionDate: string;
  history: NegotiationEntry[];
}

export type ApprovalStageKey =
  | 'sales_submission'
  | 'team_leader_review'
  | 'finance_review'
  | 'manager_approval';

export interface ApprovalStageRecord {
  stage: ApprovalStageKey;
  label: string;
  enabled: boolean;
  status: 'pending' | 'approved' | 'rejected' | 'changes_requested' | 'skipped';
  reviewer: string;
  decidedAt?: string;
  comment?: string;
}

export interface ProposalApprovalChain {
  proposalId: string;
  proposalNumber: string;
  creatorName: string;
  currentStageIndex: number;
  overallStatus: 'pending' | 'approved' | 'rejected' | 'changes_requested';
  stages: ApprovalStageRecord[];
}

export interface CustomTemplateConfig {
  id: string;
  name: string;
  companyName: string;
  logoUrl: string;
  primaryColor: string;
  accentColor: string;
  coverLayout: 'corporate_dark' | 'minimal_light' | 'split_accent';
  typography: 'Inter' | 'System Sans' | 'Classic Serif';
  headerText: string;
  footerText: string;
  pricingTableLayout: 'detailed' | 'compact';
  gstPresentation: 'summary_box' | 'inline_columns';
  showExecutiveSummary: boolean;
  showScope: boolean;
  showTimeline: boolean;
  showPaymentTerms: boolean;
  showSignature: boolean;
  bodyTemplate: string;
  termsText: string;
  isDefault: boolean;
  updatedAt: string;
}

export type NotificationCategory =
  | 'approval'
  | 'client_activity'
  | 'expiry'
  | 'follow_up'
  | 'conversion';

export interface ProposalNotification {
  id: string;
  category: NotificationCategory;
  title: string;
  message: string;
  proposalId?: string;
  proposalNumber?: string;
  read: boolean;
  dismissed: boolean;
  timestamp: string;
}

export interface Phase4ProposalRecord {
  id: string;
  proposalNumber: string;
  title: string;
  clientName: string;
  companyName: string;
  salespersonName: string;
  templateName: string;
  status: LifecycleStatus;
  approvalStatus: 'not_required' | 'pending' | 'approved' | 'rejected' | 'changes_requested';
  createdAt: string; // YYYY-MM-DD
  sentAt?: string;
  acceptedAt?: string;
  expiryDate: string; // YYYY-MM-DD
  followUpDate?: string; // YYYY-MM-DD
  archived: boolean;
  currentVersion: number;
  versions: DemoProposalSnapshot[];
  statusHistory: StatusHistoryEntry[];
  isDemoData: true;
}

export interface SavedFilterPreset {
  id: string;
  name: string;
  status?: LifecycleStatus | 'all';
  salesperson?: string;
  minAmount?: number;
  maxAmount?: number;
}

export interface Phase4DemoState {
  proposals: Phase4ProposalRecord[];
  followUps: ProposalFollowUp[];
  negotiations: ProposalNegotiation[];
  approvalChains: ProposalApprovalChain[];
  templates: CustomTemplateConfig[];
  notifications: ProposalNotification[];
  approvalStageConfig: Array<{ key: ApprovalStageKey; label: string; enabled: boolean }>;
  filterPresets: SavedFilterPreset[];
}

export const PHASE4_STORAGE_KEY = 'artha_proposal_maker_phase4_demo_v1';

export const TEMPLATE_PLACEHOLDERS = [
  '{{client_name}}',
  '{{company_name}}',
  '{{proposal_number}}',
  '{{proposal_date}}',
  '{{valid_until}}',
  '{{proposal_title}}',
  '{{salesperson_name}}',
  '{{subtotal}}',
  '{{tax_amount}}',
  '{{total_amount}}',
] as const;

export function renderTemplatePlaceholders(
  template: string,
  values: Record<string, string>
): string {
  return String(template || '').replace(/\{\{([a-z_]+)\}\}/g, (match, key) => {
    return Object.prototype.hasOwnProperty.call(values, key)
      ? values[key]
      : match;
  });
}

function makeLine(
  id: string,
  name: string,
  category: string,
  description: string,
  quantity: number,
  unitPrice: number,
  discountType: 'percentage' | 'fixed',
  discountValue: number,
  taxApplicable = true,
  taxRate = 18
): DemoLineItem {
  const gross = Math.round(quantity * unitPrice * 100) / 100;
  const discountAmount =
    discountType === 'fixed'
      ? Math.min(gross, Math.round(discountValue * 100) / 100)
      : Math.round(gross * (Math.min(100, discountValue) / 100) * 100) / 100;
  const lineSubtotal = Math.round((gross - discountAmount) * 100) / 100;
  const taxAmount = taxApplicable
    ? Math.round(lineSubtotal * (taxRate / 100) * 100) / 100
    : 0;
  const lineTotal = Math.round((lineSubtotal + taxAmount) * 100) / 100;
  return {
    id,
    name,
    category,
    description,
    quantity,
    unitPrice,
    discountType,
    discountValue,
    discountAmount,
    taxApplicable,
    taxRate: taxApplicable ? taxRate : 0,
    taxAmount,
    lineSubtotal,
    lineTotal,
  };
}

function makeSnapshot(
  base: Omit<DemoProposalSnapshot, 'subtotal' | 'totalDiscount' | 'taxableAmount' | 'totalTax' | 'grandTotal' | 'currency'>
): DemoProposalSnapshot {
  let subtotal = 0;
  let totalDiscount = 0;
  let taxableAmount = 0;
  let totalTax = 0;
  for (const li of base.lineItems) {
    subtotal += Math.round(li.quantity * li.unitPrice * 100) / 100;
    totalDiscount += li.discountAmount;
    taxableAmount += li.lineSubtotal;
    totalTax += li.taxAmount;
  }
  subtotal = Math.round(subtotal * 100) / 100;
  totalDiscount = Math.round(totalDiscount * 100) / 100;
  taxableAmount = Math.round(taxableAmount * 100) / 100;
  totalTax = Math.round(totalTax * 100) / 100;
  const grandTotal = Math.round((taxableAmount + totalTax) * 100) / 100;
  return {
    ...base,
    subtotal,
    totalDiscount,
    taxableAmount,
    totalTax,
    grandTotal,
    currency: 'INR',
  };
}

export function getTodayYmd(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return d.toISOString().slice(0, 10);
}

export function buildDefaultTemplate(): CustomTemplateConfig {
  return {
    id: 'tpl-p4-default',
    name: 'ArthoVista Corporate Default',
    companyName: 'ArthoVista Advisory Pvt. Ltd.',
    logoUrl: '/logo.png',
    primaryColor: '#EA580C',
    accentColor: '#20252E',
    coverLayout: 'corporate_dark',
    typography: 'Inter',
    headerText: 'ArthoVista Advisory — Confidential Commercial Proposal',
    footerText: 'Demo Mode Preview • Not a legally binding contract',
    pricingTableLayout: 'detailed',
    gstPresentation: 'summary_box',
    showExecutiveSummary: true,
    showScope: true,
    showTimeline: true,
    showPaymentTerms: true,
    showSignature: true,
    bodyTemplate:
      'Dear {{client_name}},\n\nWe are pleased to present proposal {{proposal_number}} ("{{proposal_title}}") for {{company_name}}. Prepared on {{proposal_date}} by {{salesperson_name}}, valid until {{valid_until}}.\n\nCommercial Summary: Subtotal {{subtotal}} + GST {{tax_amount}} = Total {{total_amount}}.',
    termsText:
      '1. Statutory fees are billed at actuals.\n2. Pricing remains valid until {{valid_until}}.\n3. Engagement starts upon confirmation and advance milestone.',
    isDefault: true,
    updatedAt: new Date().toISOString(),
  };
}

export function createPhase4DemoState(): Phase4DemoState {
  const today = getTodayYmd(0);
  const yesterday = getTodayYmd(-2);
  const nextWeek = getTodayYmd(5);
  const inTwoWeeks = getTodayYmd(14);
  const lastMonth = getTodayYmd(-25);
  const twoMonthsAgo = getTodayYmd(-55);
  const expiredDate = getTodayYmd(-5);

  const p1v1 = makeSnapshot({
    proposalNumber: 'AV-P4-2026-101',
    versionNumber: 1,
    title: 'MSME Compliance & CGTMSE Loan Package',
    status: 'sent',
    clientName: 'NexaTech Precision Pvt. Ltd.',
    contactPerson: 'Aarav Mehta',
    clientEmail: 'aarav@nexatech-demo.in',
    clientPhone: '+91 98111 22334',
    clientAddress: 'Sector 63, Noida',
    preparedBy: 'Riya Sharma',
    preparedByEmail: 'riya@arthovista-demo.com',
    preparedByPhone: '+91 98100 12345',
    proposalDate: lastMonth,
    validUntil: nextWeek,
    executiveSummary: 'Structured MSME classification and working capital loan readiness.',
    clientRequirements: 'Udyam certificate plus bankable 5-year DPR.',
    proposedSolution: 'Integrated compliance + credit appraisal sprint.',
    scopeOfWork: '1. Udyam registration\n2. 5-year DPR\n3. CGTMSE screening',
    deliverables: 'Udyam Certificate, DPR PDF & CMA workbook.',
    timeline: '15 working days',
    paymentTerms: '50% advance, 50% on delivery',
    termsAndConditions: 'Standard demo terms apply.',
    lineItems: [
      makeLine('p4l1', 'MSME Registration', 'MSME Registration', 'NIC mapping & filing', 1, 5000, 'percentage', 0),
      makeLine('p4l2', 'Bankable DPR', 'Project Report Preparation', '5-yr financial model', 1, 22000, 'percentage', 5),
      makeLine('p4l3', 'CGTMSE Structuring', 'Business Loan Assistance', 'Lender coordination', 1, 18000, 'fixed', 0),
    ],
    createdAt: `${lastMonth}T10:00:00Z`,
    createdBy: 'Riya Sharma',
    changeReason: 'Initial version issued to client.',
  });

  const p1v2 = makeSnapshot({
    ...p1v1,
    versionNumber: 2,
    status: 'viewed',
    lineItems: [
      makeLine('p4l1', 'MSME Registration', 'MSME Registration', 'NIC mapping & filing', 1, 5000, 'percentage', 10),
      makeLine('p4l2', 'Bankable DPR', 'Project Report Preparation', '5-yr financial model', 1, 22000, 'percentage', 12),
      makeLine('p4l3', 'CGTMSE Structuring', 'Business Loan Assistance', 'Lender coordination', 1, 18000, 'fixed', 2500),
    ],
    timeline: '18 working days (with bank review buffer)',
    createdAt: `${getTodayYmd(-3)}T11:30:00Z`,
    changeReason: 'Client requested volume discount on bundled DPR + loan package.',
  });

  const p2v1 = makeSnapshot({
    proposalNumber: 'AV-P4-2026-102',
    versionNumber: 1,
    title: 'Seed Round Fundraising & Pitch Deck Sprint',
    status: 'accepted',
    clientName: 'GreenPulse Mobility LLP',
    contactPerson: 'Ishita Kapoor',
    clientEmail: 'ishita@greenpulse-demo.in',
    clientPhone: '+91 98220 33445',
    clientAddress: 'Indiranagar, Bengaluru',
    preparedBy: 'Arjun Verma',
    preparedByEmail: 'arjun@arthovista-demo.com',
    preparedByPhone: '+91 98100 54321',
    proposalDate: twoMonthsAgo,
    validUntil: inTwoWeeks,
    executiveSummary: 'End-to-end investor readiness & DPIIT structuring.',
    clientRequirements: '15-slide investor deck, 36-month model, DPIIT recognition.',
    proposedSolution: 'Dedicated capital advisory team.',
    scopeOfWork: '1. Financial model\n2. Pitch deck\n3. DPIIT filing',
    deliverables: 'Pitch Deck, Excel Model, DPIIT Dossier.',
    timeline: '5 weeks',
    paymentTerms: '40% retainer, 60% on completion',
    termsAndConditions: 'Standard demo terms apply.',
    lineItems: [
      makeLine('p4l4', 'Fundraising Structuring', 'Fundraising Assistance', 'Deck + financial model', 1, 55000, 'percentage', 8),
      makeLine('p4l5', 'DPIIT Recognition', 'Startup Consultancy', 'Startup India filing', 1, 12000, 'percentage', 0),
    ],
    createdAt: `${twoMonthsAgo}T09:00:00Z`,
    createdBy: 'Arjun Verma',
    changeReason: 'Initial accepted commercial proposal.',
  });

  const p3v1 = makeSnapshot({
    proposalNumber: 'AV-P4-2026-103',
    versionNumber: 1,
    title: 'Startup India Seed Fund Grant Application',
    status: 'draft',
    clientName: 'AgroNova Biotech Pvt. Ltd.',
    contactPerson: 'Rohan Deshmukh',
    clientEmail: 'rohan@agronova-demo.in',
    clientPhone: '+91 98440 55667',
    clientAddress: 'Baner, Pune',
    preparedBy: 'Riya Sharma',
    preparedByEmail: 'riya@arthovista-demo.com',
    preparedByPhone: '+91 98100 12345',
    proposalDate: getTodayYmd(-4),
    validUntil: inTwoWeeks,
    executiveSummary: 'Grant eligibility and application drafting.',
    clientRequirements: 'Seed Fund application submission.',
    proposedSolution: 'Guided incubator dossier prep.',
    scopeOfWork: '1. Scheme screening\n2. Application drafting',
    deliverables: 'Scheme Report & Portal Dossier.',
    timeline: '10 working days',
    paymentTerms: '50% advance, 50% on submission',
    termsAndConditions: 'Standard demo terms apply.',
    lineItems: [
      makeLine('p4l6', 'Seed Fund Application', 'Government Scheme Assistance', 'End-to-end filing', 1, 28000, 'percentage', 15),
    ],
    createdAt: `${getTodayYmd(-4)}T14:00:00Z`,
    createdBy: 'Riya Sharma',
    changeReason: 'Submitted for 15% discount internal approval.',
  });

  const p4v1 = makeSnapshot({
    proposalNumber: 'AV-P4-2026-104',
    versionNumber: 1,
    title: 'Multi-Unit Udyam Compliance Update',
    status: 'expired',
    clientName: 'Kaveri Textiles & Exports',
    contactPerson: 'Manoj Agarwal',
    clientEmail: 'manoj@kaveri-demo.in',
    clientPhone: '+91 98330 77889',
    clientAddress: 'Surat, Gujarat',
    preparedBy: 'Karan Nair',
    preparedByEmail: 'karan@arthovista-demo.com',
    preparedByPhone: '+91 98100 99887',
    proposalDate: twoMonthsAgo,
    validUntil: expiredDate,
    executiveSummary: 'Udyam record update across manufacturing units.',
    clientRequirements: 'Export NIC code addition.',
    proposedSolution: 'Fast-track amendment service.',
    scopeOfWork: '1. Audit\n2. Amendment filing',
    deliverables: 'Updated Udyam certificates.',
    timeline: '3 working days',
    paymentTerms: '100% advance',
    termsAndConditions: 'Standard demo terms apply.',
    lineItems: [
      makeLine('p4l7', 'Udyam Amendment', 'Udyam Registration Assistance', 'NIC updates', 2, 3500, 'percentage', 0, false, 0),
    ],
    createdAt: `${twoMonthsAgo}T11:00:00Z`,
    createdBy: 'Karan Nair',
    changeReason: 'Initial proposal (past expiry).',
  });

  const p5v1 = makeSnapshot({
    proposalNumber: 'AV-P4-2026-105',
    versionNumber: 1,
    title: 'Project Report & Working Capital Advisory',
    status: 'rejected',
    clientName: 'Vanguard Logistics',
    contactPerson: 'Neha Kulkarni',
    clientEmail: 'neha@vanguard-demo.in',
    clientPhone: '+91 98550 11223',
    clientAddress: 'Mumbai, Maharashtra',
    preparedBy: 'Karan Nair',
    preparedByEmail: 'karan@arthovista-demo.com',
    preparedByPhone: '+91 98100 99887',
    proposalDate: getTodayYmd(-18),
    validUntil: nextWeek,
    executiveSummary: 'Working capital syndication proposal.',
    clientRequirements: 'CC limit expansion DPR.',
    proposedSolution: 'CMA + lender submission.',
    scopeOfWork: '1. CMA modeling\n2. Bank liaison',
    deliverables: 'DPR & CMA pack.',
    timeline: '12 working days',
    paymentTerms: '50% advance, 50% on sanction',
    termsAndConditions: 'Standard demo terms apply.',
    lineItems: [
      makeLine('p4l8', 'Term Loan Advisory', 'Business Loan Assistance', 'Syndication support', 1, 32000, 'percentage', 5),
    ],
    createdAt: `${getTodayYmd(-18)}T15:00:00Z`,
    createdBy: 'Karan Nair',
    changeReason: 'Initial proposal.',
  });

  return {
    proposals: [
      {
        id: 'p4-prop-101',
        proposalNumber: 'AV-P4-2026-101',
        title: p1v2.title,
        clientName: 'Aarav Mehta',
        companyName: 'NexaTech Precision Pvt. Ltd.',
        salespersonName: 'Riya Sharma',
        templateName: 'ArthoVista Corporate Default',
        status: 'negotiation',
        approvalStatus: 'approved',
        createdAt: lastMonth,
        sentAt: getTodayYmd(-20),
        expiryDate: nextWeek,
        followUpDate: today,
        archived: false,
        currentVersion: 2,
        versions: [p1v1, p1v2],
        statusHistory: [
          { id: 'sh-1', fromStatus: null, toStatus: 'draft', actor: 'Riya Sharma', reason: 'Initial draft created', timestamp: `${lastMonth}T10:00:00Z` },
          { id: 'sh-2', fromStatus: 'draft', toStatus: 'sent', actor: 'Riya Sharma', reason: 'Shared v1 with client', timestamp: `${getTodayYmd(-20)}T12:00:00Z` },
          { id: 'sh-3', fromStatus: 'sent', toStatus: 'negotiation', actor: 'Aarav Mehta', reason: 'Discount discussion opened', timestamp: `${getTodayYmd(-3)}T11:30:00Z` },
        ],
        isDemoData: true,
      },
      {
        id: 'p4-prop-102',
        proposalNumber: 'AV-P4-2026-102',
        title: p2v1.title,
        clientName: 'Ishita Kapoor',
        companyName: 'GreenPulse Mobility LLP',
        salespersonName: 'Arjun Verma',
        templateName: 'Startup Fundraising Deck',
        status: 'accepted',
        approvalStatus: 'approved',
        createdAt: twoMonthsAgo,
        sentAt: getTodayYmd(-48),
        acceptedAt: getTodayYmd(-40),
        expiryDate: inTwoWeeks,
        archived: false,
        currentVersion: 1,
        versions: [p2v1],
        statusHistory: [
          { id: 'sh-4', fromStatus: null, toStatus: 'draft', actor: 'Arjun Verma', reason: 'Draft created', timestamp: `${twoMonthsAgo}T09:00:00Z` },
          { id: 'sh-5', fromStatus: 'draft', toStatus: 'sent', actor: 'Arjun Verma', reason: 'Sent to client', timestamp: `${getTodayYmd(-48)}T10:00:00Z` },
          { id: 'sh-6', fromStatus: 'sent', toStatus: 'accepted', actor: 'Ishita Kapoor', reason: 'Accepted (demo)', timestamp: `${getTodayYmd(-40)}T15:20:00Z` },
        ],
        isDemoData: true,
      },
      {
        id: 'p4-prop-103',
        proposalNumber: 'AV-P4-2026-103',
        title: p3v1.title,
        clientName: 'Rohan Deshmukh',
        companyName: 'AgroNova Biotech Pvt. Ltd.',
        salespersonName: 'Riya Sharma',
        templateName: 'Government Grant Pack',
        status: 'approval_pending',
        approvalStatus: 'pending',
        createdAt: getTodayYmd(-4),
        expiryDate: inTwoWeeks,
        followUpDate: nextWeek,
        archived: false,
        currentVersion: 1,
        versions: [p3v1],
        statusHistory: [
          { id: 'sh-7', fromStatus: null, toStatus: 'draft', actor: 'Riya Sharma', reason: 'Draft created', timestamp: `${getTodayYmd(-4)}T14:00:00Z` },
          { id: 'sh-8', fromStatus: 'draft', toStatus: 'approval_pending', actor: 'Riya Sharma', reason: 'Submitted for 15% discount review', timestamp: `${getTodayYmd(-3)}T09:30:00Z` },
        ],
        isDemoData: true,
      },
      {
        id: 'p4-prop-104',
        proposalNumber: 'AV-P4-2026-104',
        title: p4v1.title,
        clientName: 'Manoj Agarwal',
        companyName: 'Kaveri Textiles & Exports',
        salespersonName: 'Karan Nair',
        templateName: 'ArthoVista Corporate Default',
        status: 'expired',
        approvalStatus: 'not_required',
        createdAt: twoMonthsAgo,
        sentAt: getTodayYmd(-35),
        expiryDate: expiredDate,
        followUpDate: yesterday,
        archived: false,
        currentVersion: 1,
        versions: [p4v1],
        statusHistory: [
          { id: 'sh-9', fromStatus: null, toStatus: 'draft', actor: 'Karan Nair', reason: 'Draft created', timestamp: `${twoMonthsAgo}T11:00:00Z` },
          { id: 'sh-10', fromStatus: 'draft', toStatus: 'expired', actor: 'System (Demo)', reason: 'Passed validity window', timestamp: `${expiredDate}T23:59:00Z` },
        ],
        isDemoData: true,
      },
      {
        id: 'p4-prop-105',
        proposalNumber: 'AV-P4-2026-105',
        title: p5v1.title,
        clientName: 'Neha Kulkarni',
        companyName: 'Vanguard Logistics',
        salespersonName: 'Karan Nair',
        templateName: 'ArthoVista Corporate Default',
        status: 'rejected',
        approvalStatus: 'approved',
        createdAt: getTodayYmd(-18),
        sentAt: getTodayYmd(-15),
        expiryDate: nextWeek,
        archived: false,
        currentVersion: 1,
        versions: [p5v1],
        statusHistory: [
          { id: 'sh-11', fromStatus: null, toStatus: 'draft', actor: 'Karan Nair', reason: 'Draft created', timestamp: `${getTodayYmd(-18)}T15:00:00Z` },
          { id: 'sh-12', fromStatus: 'sent', toStatus: 'rejected', actor: 'Neha Kulkarni', reason: 'Budget hold for Q4', timestamp: `${getTodayYmd(-10)}T17:00:00Z` },
        ],
        isDemoData: true,
      },
    ],
    followUps: [
      {
        id: 'fu-1',
        proposalId: 'p4-prop-101',
        proposalNumber: 'AV-P4-2026-101',
        clientName: 'NexaTech Precision Pvt. Ltd.',
        dueDate: today,
        assignedTo: 'Riya Sharma',
        priority: 'high',
        notes: 'Confirm revised CGTMSE bundled pricing with Aarav.',
        completed: false,
        createdAt: getTodayYmd(-2),
      },
      {
        id: 'fu-2',
        proposalId: 'p4-prop-104',
        proposalNumber: 'AV-P4-2026-104',
        clientName: 'Kaveri Textiles & Exports',
        dueDate: yesterday,
        assignedTo: 'Karan Nair',
        priority: 'urgent',
        notes: 'Proposal expired — check if client needs refreshed quote.',
        completed: false,
        createdAt: getTodayYmd(-6),
      },
      {
        id: 'fu-3',
        proposalId: 'p4-prop-103',
        proposalNumber: 'AV-P4-2026-103',
        clientName: 'AgroNova Biotech Pvt. Ltd.',
        dueDate: nextWeek,
        assignedTo: 'Riya Sharma',
        priority: 'medium',
        notes: 'Follow up after internal Finance approval completes.',
        completed: false,
        createdAt: getTodayYmd(-1),
      },
      {
        id: 'fu-4',
        proposalId: 'p4-prop-102',
        proposalNumber: 'AV-P4-2026-102',
        clientName: 'GreenPulse Mobility LLP',
        dueDate: getTodayYmd(-12),
        assignedTo: 'Arjun Verma',
        priority: 'low',
        notes: 'Kickoff call completed post acceptance.',
        completed: true,
        completedAt: `${getTodayYmd(-11)}T11:00:00Z`,
        createdAt: getTodayYmd(-16),
      },
    ],
    negotiations: [
      {
        proposalId: 'p4-prop-101',
        status: 'open',
        originalAmount: p1v1.grandTotal,
        clientRequestedAmount: 42000,
        proposedDiscountPercent: 12,
        revisedAmount: p1v2.grandTotal,
        reason: 'Bundled MSME + DPR + CGTMSE discount request',
        notes: 'Client asked for 12% bundle adjustment; revised v2 snapshot generated.',
        assignedSalesperson: 'Riya Sharma',
        lastInteractionDate: getTodayYmd(-3),
        history: [
          {
            id: 'neg-1',
            proposalId: 'p4-prop-101',
            type: 'original_shared',
            actor: 'Riya Sharma',
            note: 'Shared original v1 proposal.',
            amountSnapshot: p1v1.grandTotal,
            timestamp: `${getTodayYmd(-20)}T12:00:00Z`,
          },
          {
            id: 'neg-2',
            proposalId: 'p4-prop-101',
            type: 'client_feedback',
            actor: 'Aarav Mehta',
            note: 'Requested bundled pricing closer to ₹42,000.',
            amountSnapshot: 42000,
            timestamp: `${getTodayYmd(-5)}T15:30:00Z`,
          },
          {
            id: 'neg-3',
            proposalId: 'p4-prop-101',
            type: 'revised_generated',
            actor: 'Riya Sharma',
            note: 'Created immutable v2 snapshot with updated discounts & timeline.',
            amountSnapshot: p1v2.grandTotal,
            timestamp: `${getTodayYmd(-3)}T11:30:00Z`,
          },
        ],
      },
    ],
    approvalChains: [
      {
        proposalId: 'p4-prop-103',
        proposalNumber: 'AV-P4-2026-103',
        creatorName: 'Riya Sharma',
        currentStageIndex: 1,
        overallStatus: 'pending',
        stages: [
          {
            stage: 'sales_submission',
            label: 'Salesperson Submission',
            enabled: true,
            status: 'approved',
            reviewer: 'Riya Sharma',
            decidedAt: `${getTodayYmd(-3)}T09:30:00Z`,
            comment: 'Submitted for 15% grant-filing discount.',
          },
          {
            stage: 'team_leader_review',
            label: 'Team Leader Review',
            enabled: true,
            status: 'pending',
            reviewer: 'Sonia TL',
          },
          {
            stage: 'finance_review',
            label: 'Finance Pricing Review',
            enabled: true,
            status: 'pending',
            reviewer: 'Kunal Finance',
          },
          {
            stage: 'manager_approval',
            label: 'Manager Final Approval',
            enabled: true,
            status: 'pending',
            reviewer: 'Vikram Manager',
          },
        ],
      },
    ],
    templates: [
      buildDefaultTemplate(),
      {
        ...buildDefaultTemplate(),
        id: 'tpl-p4-startup',
        name: 'Startup Fundraising Deck',
        coverLayout: 'split_accent',
        primaryColor: '#EA580C',
        accentColor: '#1E293B',
        pricingTableLayout: 'compact',
        gstPresentation: 'inline_columns',
        isDefault: false,
      },
    ],
    notifications: [
      {
        id: 'ntf-1',
        category: 'approval',
        title: 'Approval Requested (Demo)',
        message: 'AV-P4-2026-103 awaits Team Leader review for 15% discount.',
        proposalId: 'p4-prop-103',
        proposalNumber: 'AV-P4-2026-103',
        read: false,
        dismissed: false,
        timestamp: `${getTodayYmd(-3)}T09:31:00Z`,
      },
      {
        id: 'ntf-2',
        category: 'follow_up',
        title: 'Follow-up Due Today (Demo)',
        message: 'Confirm revised CGTMSE pricing with NexaTech (AV-P4-2026-101).',
        proposalId: 'p4-prop-101',
        proposalNumber: 'AV-P4-2026-101',
        read: false,
        dismissed: false,
        timestamp: `${today}T09:00:00Z`,
      },
      {
        id: 'ntf-3',
        category: 'follow_up',
        title: 'Overdue Follow-up (Demo)',
        message: 'Kaveri Textiles follow-up for AV-P4-2026-104 is overdue.',
        proposalId: 'p4-prop-104',
        proposalNumber: 'AV-P4-2026-104',
        read: false,
        dismissed: false,
        timestamp: `${yesterday}T10:00:00Z`,
      },
      {
        id: 'ntf-4',
        category: 'client_activity',
        title: 'Proposal Accepted (Demo)',
        message: 'GreenPulse Mobility accepted AV-P4-2026-102.',
        proposalId: 'p4-prop-102',
        proposalNumber: 'AV-P4-2026-102',
        read: true,
        dismissed: false,
        timestamp: `${getTodayYmd(-40)}T15:20:00Z`,
      },
    ],
    approvalStageConfig: [
      { key: 'sales_submission', label: 'Salesperson Submission', enabled: true },
      { key: 'team_leader_review', label: 'Team Leader Review', enabled: true },
      { key: 'finance_review', label: 'Finance Pricing Review', enabled: true },
      { key: 'manager_approval', label: 'Manager Final Approval', enabled: true },
    ],
    filterPresets: [
      { id: 'pre-neg', name: 'Active Negotiations', status: 'negotiation' },
      { id: 'pre-pending', name: 'Pending Approval', status: 'approval_pending' },
      { id: 'pre-highval', name: 'High Value (₹40k+)', minAmount: 40000 },
    ],
  };
}

function canStore(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function loadPhase4State(): Phase4DemoState {
  if (!canStore()) return createPhase4DemoState();
  try {
    const raw = window.localStorage.getItem(PHASE4_STORAGE_KEY);
    if (!raw) {
      const seed = createPhase4DemoState();
      window.localStorage.setItem(PHASE4_STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as Phase4DemoState;
    if (!Array.isArray(parsed.proposals) || !Array.isArray(parsed.followUps)) {
      const seed = createPhase4DemoState();
      window.localStorage.setItem(PHASE4_STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return parsed;
  } catch {
    return createPhase4DemoState();
  }
}

export function savePhase4State(state: Phase4DemoState): void {
  if (!canStore()) return;
  try {
    window.localStorage.setItem(PHASE4_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Graceful demo mode storage error ignore
  }
}

export function resetPhase4State(): Phase4DemoState {
  const fresh = createPhase4DemoState();
  savePhase4State(fresh);
  return fresh;
}

export function transitionLifecycleOp(
  state: Phase4DemoState,
  proposalId: string,
  toStatus: LifecycleStatus,
  actor: string,
  reason: string
): Phase4DemoState {
  const prop = state.proposals.find((p) => p.id === proposalId);
  if (!prop) throw new Error('Proposal not found.');

  const allowed = LIFECYCLE_TRANSITIONS[prop.status] || [];
  if (!allowed.includes(toStatus)) {
    throw new Error(
      `Invalid transition from "${LIFECYCLE_STATUS_LABELS[prop.status]}" to "${LIFECYCLE_STATUS_LABELS[toStatus]}".`
    );
  }
  if ((toStatus === 'rejected' || toStatus === 'withdrawn') && reason.trim().length < 3) {
    throw new Error(`A reason is required when marking a proposal as ${toStatus}.`);
  }

  const now = new Date().toISOString();
  const entry: StatusHistoryEntry = {
    id: `sh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    fromStatus: prop.status,
    toStatus,
    actor,
    reason: reason.trim() || `Transitioned to ${LIFECYCLE_STATUS_LABELS[toStatus]}`,
    timestamp: now,
  };

  return {
    ...state,
    proposals: state.proposals.map((p) =>
      p.id === proposalId
        ? {
            ...p,
            status: toStatus,
            ...(toStatus === 'sent' && !p.sentAt ? { sentAt: now.slice(0, 10) } : {}),
            ...(toStatus === 'accepted' ? { acceptedAt: now.slice(0, 10) } : {}),
            statusHistory: [entry, ...p.statusHistory],
          }
        : p
    ),
  };
}

export function decideApprovalStageOp(
  state: Phase4DemoState,
  proposalId: string,
  stageKey: ApprovalStageKey,
  decision: 'approved' | 'rejected' | 'changes_requested',
  actor: string,
  comment = ''
): Phase4DemoState {
  const chain = state.approvalChains.find((c) => c.proposalId === proposalId);
  if (!chain) throw new Error('Approval workflow not found.');
  if (chain.overallStatus === 'approved' || chain.overallStatus === 'rejected') {
    throw new Error(`Approval workflow is already ${chain.overallStatus}.`);
  }

  // Separation of duties: proposal creator cannot approve their own proposal stages
  if (
    decision === 'approved' &&
    actor.trim().toLowerCase() === chain.creatorName.trim().toLowerCase()
  ) {
    throw new Error(
      'Separation of duties: proposal creator cannot approve their own proposal.'
    );
  }

  const stageIdx = chain.stages.findIndex((s) => s.stage === stageKey);
  if (stageIdx === -1) throw new Error('Approval stage not found.');
  const stage = chain.stages[stageIdx];
  if (stage.status !== 'pending') {
    throw new Error(`Stage "${stage.label}" has already been decided (${stage.status}).`);
  }
  if (stageIdx !== chain.currentStageIndex) {
    throw new Error(`Complete "${chain.stages[chain.currentStageIndex]?.label}" first.`);
  }
  if ((decision === 'rejected' || decision === 'changes_requested') && comment.trim().length < 3) {
    throw new Error('A comment/reason is required for rejection or change request.');
  }

  const now = new Date().toISOString();
  const updatedStages = chain.stages.map((s, idx) =>
    idx === stageIdx
      ? { ...s, status: decision, reviewer: actor, decidedAt: now, comment: comment.trim() }
      : s
  );

  let nextIdx = chain.currentStageIndex;
  let overallStatus: ProposalApprovalChain['overallStatus'] = chain.overallStatus;
  if (decision === 'rejected') {
    overallStatus = 'rejected';
  } else if (decision === 'changes_requested') {
    overallStatus = 'changes_requested';
  } else {
    // Advance to next enabled pending stage
    let foundNext = -1;
    for (let i = stageIdx + 1; i < updatedStages.length; i++) {
      if (updatedStages[i].enabled && updatedStages[i].status === 'pending') {
        foundNext = i;
        break;
      }
    }
    if (foundNext === -1) {
      overallStatus = 'approved';
    } else {
      nextIdx = foundNext;
    }
  }

  return {
    ...state,
    approvalChains: state.approvalChains.map((c) =>
      c.proposalId === proposalId
        ? { ...c, stages: updatedStages, currentStageIndex: nextIdx, overallStatus }
        : c
    ),
    proposals: state.proposals.map((p) => {
      if (p.id !== proposalId) return p;
      const newApprovalStatus =
        overallStatus === 'approved'
          ? 'approved'
          : overallStatus === 'rejected'
            ? 'rejected'
            : overallStatus === 'changes_requested'
              ? 'changes_requested'
              : 'pending';
      const newLifecycleStatus: LifecycleStatus =
        overallStatus === 'approved'
          ? 'approved'
          : overallStatus === 'rejected'
            ? 'rejected'
            : overallStatus === 'changes_requested'
              ? 'revision_requested'
              : p.status;
      return {
        ...p,
        approvalStatus: newApprovalStatus,
        status: newLifecycleStatus,
      };
    }),
  };
}

export function exportProposalsCsv(proposals: Phase4ProposalRecord[]): string {
  const esc = (v: unknown) => {
    const str = String(v ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const header = [
    'Proposal Number',
    'Title',
    'Client Name',
    'Company',
    'Salesperson',
    'Status',
    'Version',
    'Amount (INR)',
    'Created Date',
    'Expiry Date',
  ];
  const rows = proposals.map((p) => {
    const snap =
      p.versions.find((v) => v.versionNumber === p.currentVersion) ||
      p.versions[p.versions.length - 1];
    return [
      p.proposalNumber,
      p.title,
      p.clientName,
      p.companyName,
      p.salespersonName,
      LIFECYCLE_STATUS_LABELS[p.status],
      `v${p.currentVersion}`,
      snap?.grandTotal ?? 0,
      p.createdAt,
      p.expiryDate,
    ]
      .map(esc)
      .join(',');
  });
  return [header.map(esc).join(','), ...rows].join('\n');
}

export function bulkArchiveProposalsOp(
  state: Phase4DemoState,
  ids: string[]
): Phase4DemoState {
  const idSet = new Set(ids);
  return {
    ...state,
    proposals: state.proposals.map((p) =>
      idSet.has(p.id) ? { ...p, archived: true } : p
    ),
  };
}

export function bulkAssignSalespersonOp(
  state: Phase4DemoState,
  ids: string[],
  salespersonName: string
): Phase4DemoState {
  const idSet = new Set(ids);
  return {
    ...state,
    proposals: state.proposals.map((p) =>
      idSet.has(p.id) ? { ...p, salespersonName } : p
    ),
  };
}
