export type ProposalStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'sent'
  | 'viewed'
  | 'accepted'
  | 'rejected'
  | 'expired'
  | 'cancelled';

export type ApprovalDecisionStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export type DiscountType = 'percentage' | 'fixed';

export type ServiceCategory =
  | 'MSME Registration'
  | 'Udyam Registration Assistance'
  | 'Business Loan Assistance'
  | 'Fundraising Assistance'
  | 'Government Scheme Assistance'
  | 'Project Report Preparation'
  | 'Startup Consultancy';

export interface ProposalServiceItem {
  id: string;
  serviceId?: string | null;
  name: string;
  category?: string | null;
  description?: string | null;
  quantity: number;
  unitPrice: number;
  discountType: DiscountType;
  discountValue: number;
  discountAmount: number;
  taxApplicable: boolean;
  taxRate: number;
  taxAmount: number;
  lineSubtotal: number;
  lineTotal: number;
  sortOrder?: number;
}

export interface ProposalUserSummary {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
}

export interface ProposalLeadSummary {
  id: string;
  leadId: string;
  name: string;
  company?: string | null;
}

export interface ProposalApprovalSummary {
  id: string;
  proposalId: string;
  requestedById: string;
  reviewerId?: string | null;
  status: ApprovalDecisionStatus;
  requestedAt: string;
  reviewedAt?: string | null;
  reviewerNotes?: string | null;
  rejectionReason?: string | null;
}

export interface ProposalRecord {
  id: string;
  organizationId?: string;
  proposalNumber: string;
  title: string;
  clientName: string;
  contactPerson?: string | null;
  clientEmail?: string | null;
  clientPhone?: string | null;
  clientAddress?: string | null;
  leadId?: string | null;
  lead?: ProposalLeadSummary | null;
  assignedSalespersonId?: string | null;
  assignedSalesperson?: ProposalUserSummary | null;
  createdById?: string;
  createdBy?: ProposalUserSummary | null;
  templateId?: string | null;
  proposalDate: string;
  validUntil: string;
  status: ProposalStatus;
  subtotal: number;
  totalDiscount: number;
  totalTax: number;
  grandTotal: number;
  currency: string;
  executiveSummary?: string | null;
  clientRequirements?: string | null;
  scopeOfWork?: string | null;
  deliverables?: string | null;
  timeline?: string | null;
  paymentTerms?: string | null;
  termsAndConditions?: string | null;
  internalNotes?: string | null;
  currentVersion: number;
  sentAt?: string | null;
  viewedAt?: string | null;
  acceptedAt?: string | null;
  rejectedAt?: string | null;
  rejectionReason?: string | null;
  createdAt: string;
  updatedAt: string;
  lineItems: ProposalServiceItem[];
  approvals?: ProposalApprovalSummary[];
}

export interface ProposalTemplateContent {
  executiveSummary?: string;
  clientRequirements?: string;
  scopeOfWork?: string;
  deliverables?: string;
  timeline?: string;
  termsAndConditions?: string;
  defaultServiceIds?: string[];
}

export interface ProposalTemplate {
  id: string;
  organizationId?: string;
  name: string;
  category: string;
  description?: string | null;
  templateContent: ProposalTemplateContent;
  defaultPaymentTerms?: string | null;
  defaultValidityDays: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceCatalogItem {
  id: string;
  organizationId?: string;
  name: string;
  category: string;
  description?: string | null;
  defaultPrice: number;
  taxApplicable: boolean;
  defaultTaxRate: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt: string;
}

export interface ApprovalRequestRecord {
  id: string;
  proposalId: string;
  proposalNumber: string;
  proposalTitle: string;
  clientName: string;
  proposalAmount: number;
  subtotal: number;
  totalDiscount: number;
  discountPercent: number;
  salespersonName: string;
  requestedById: string;
  requestedBy?: ProposalUserSummary | null;
  reviewerId?: string | null;
  reviewer?: ProposalUserSummary | null;
  status: ApprovalDecisionStatus;
  requestedAt: string;
  reviewedAt?: string | null;
  reviewerNotes?: string | null;
  rejectionReason?: string | null;
  lineItems: ProposalServiceItem[];
}

export interface ProposalVersionRecord {
  id: string;
  proposalId: string;
  versionNumber: number;
  snapshotData: Record<string, any>;
  createdById: string;
  createdBy?: ProposalUserSummary | null;
  createdAt: string;
  changeReason?: string | null;
}

export interface ProposalMakerSettings {
  id?: string | null;
  organizationId?: string;
  companyName: string;
  companyLogo?: string | null;
  companyAddress?: string | null;
  companyEmail?: string | null;
  companyPhone?: string | null;
  companyWebsite?: string | null;
  gstin?: string | null;
  defaultValidityDays: number;
  defaultPaymentTerms?: string | null;
  defaultTaxEnabled: boolean;
  defaultTaxRate: number;
  numberingPrefix: string;
  numberingFormat: string;
  defaultTerms?: string | null;
}

export interface ProposalOverviewData {
  counts: Record<
    | 'total'
    | 'draft'
    | 'pending_approval'
    | 'approved'
    | 'sent'
    | 'viewed'
    | 'accepted'
    | 'rejected'
    | 'expired'
    | 'cancelled',
    number
  >;
  conversionRate: number;
  acceptedValue: number;
  totalPipelineValue: number;
  valueByStatus: Record<string, number>;
  monthlyTrends: Array<{
    month: string;
    created: number;
    accepted: number;
    rejected: number;
    value: number;
  }>;
  recentProposals: Array<{
    id: string;
    proposalNumber: string;
    title: string;
    clientName: string;
    status: ProposalStatus;
    grandTotal: number;
    proposalDate: string;
    salespersonName: string;
  }>;
  recentAuditLogs: Array<{
    id: string;
    action: string;
    entity: string;
    entityId?: string | null;
    actorName: string;
    createdAt: string;
  }>;
}
