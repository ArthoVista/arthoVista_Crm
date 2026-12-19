export type DemoProposalStatus =
  | 'draft'
  | 'sent'
  | 'viewed'
  | 'accepted'
  | 'rejected'
  | 'expired';

export type DemoActivityEventType =
  | 'proposal_created'
  | 'proposal_edited'
  | 'pdf_generated'
  | 'share_link_created'
  | 'share_link_revoked'
  | 'share_dispatched'
  | 'client_viewed'
  | 'client_downloaded_pdf'
  | 'client_requested_changes'
  | 'client_accepted'
  | 'client_rejected'
  | 'proposal_expired'
  | 'converted_to_quotation'
  | 'converted_to_deal';

export interface DemoLineItem {
  id: string;
  name: string;
  category: string;
  description: string;
  quantity: number;
  unitPrice: number;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  discountAmount: number;
  taxApplicable: boolean;
  taxRate: number;
  taxAmount: number;
  lineSubtotal: number;
  lineTotal: number;
}

export interface DemoProposalSnapshot {
  proposalNumber: string;
  versionNumber: number;
  title: string;
  status: DemoProposalStatus;
  clientName: string;
  contactPerson: string;
  clientEmail: string;
  clientPhone: string;
  clientAddress: string;
  preparedBy: string;
  preparedByEmail: string;
  preparedByPhone: string;
  proposalDate: string;
  validUntil: string;
  executiveSummary: string;
  clientRequirements: string;
  proposedSolution: string;
  scopeOfWork: string;
  deliverables: string;
  timeline: string;
  paymentTerms: string;
  termsAndConditions: string;
  lineItems: DemoLineItem[];
  subtotal: number;
  totalDiscount: number;
  taxableAmount: number;
  totalTax: number;
  grandTotal: number;
  currency: 'INR';
  createdAt: string;
  createdBy: string;
  changeReason: string;
}

export interface DemoShareAccessLog {
  id: string;
  timestamp: string;
  action: 'viewed' | 'downloaded_pdf' | 'accepted' | 'rejected' | 'requested_changes';
  note: string;
  deviceSummary: string;
}

export interface DemoShareLink {
  token: string;
  proposalRef: string; // public reference code (no internal DB IDs exposed to client)
  versionNumber: number;
  status: 'active' | 'revoked' | 'expired';
  createdAt: string;
  expiresAt: string;
  createdBy: string;
  viewCount: number;
  downloadCount: number;
  accessHistory: DemoShareAccessLog[];
}

export interface DemoAcceptanceRecord {
  clientName: string;
  designation: string;
  companyName: string;
  note: string;
  acceptedAt: string;
  simulatedLabel: true;
}

export interface DemoRejectionRecord {
  clientName: string;
  reason: string;
  comments: string;
  rejectedAt: string;
}

export interface DemoRevisionRequestRecord {
  id: string;
  clientName: string;
  category: 'pricing' | 'scope' | 'timeline' | 'other';
  comments: string;
  requestedAt: string;
}

export interface DemoActivityEvent {
  id: string;
  proposalId: string;
  eventType: DemoActivityEventType;
  title: string;
  actor: string;
  description: string;
  timestamp: string;
}

export interface DemoConversionRecord {
  id: string;
  proposalId: string;
  proposalNumber: string;
  destination: 'quotation' | 'deal';
  referenceCode: string;
  clientName: string;
  amount: number;
  convertedAt: string;
  convertedBy: string;
}

export interface DemoProposalRecord {
  id: string;
  proposalNumber: string;
  title: string;
  clientName: string;
  contactPerson: string;
  clientEmail: string;
  clientPhone: string;
  clientAddress: string;
  salespersonName: string;
  salespersonEmail: string;
  salespersonPhone: string;
  status: DemoProposalStatus;
  currentVersion: number;
  proposalDate: string;
  validUntil: string;
  versions: DemoProposalSnapshot[];
  acceptance?: DemoAcceptanceRecord;
  rejection?: DemoRejectionRecord;
  revisionRequests: DemoRevisionRequestRecord[];
  conversion?: DemoConversionRecord;
  isDemoData: true;
}

export interface DemoWorkspaceState {
  proposals: DemoProposalRecord[];
  shareLinks: DemoShareLink[];
  activities: DemoActivityEvent[];
  conversions: DemoConversionRecord[];
}

export const DEMO_STORAGE_KEY = 'artha_proposal_maker_phase3_demo_v1';

/**
 * Generates a cryptographically secure random hex token (64 hex chars = 256 bits).
 * Never uses sequential IDs or exposes internal database identifiers.
 */
export function generateSecureShareToken(): string {
  const bytes = new Uint8Array(32);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    throw new Error('Cryptographically secure random generator is unavailable.');
  }
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function makeLineItem(
  id: string,
  name: string,
  category: string,
  description: string,
  quantity: number,
  unitPrice: number,
  discountType: 'percentage' | 'fixed',
  discountValue: number,
  taxApplicable: boolean,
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

function aggregateItems(items: DemoLineItem[]) {
  let subtotal = 0;
  let totalDiscount = 0;
  let taxableAmount = 0;
  let totalTax = 0;
  for (const it of items) {
    subtotal += Math.round(it.quantity * it.unitPrice * 100) / 100;
    totalDiscount += it.discountAmount;
    taxableAmount += it.lineSubtotal;
    totalTax += it.taxAmount;
  }
  subtotal = Math.round(subtotal * 100) / 100;
  totalDiscount = Math.round(totalDiscount * 100) / 100;
  taxableAmount = Math.round(taxableAmount * 100) / 100;
  totalTax = Math.round(totalTax * 100) / 100;
  const grandTotal = Math.round((taxableAmount + totalTax) * 100) / 100;
  return { subtotal, totalDiscount, taxableAmount, totalTax, grandTotal };
}

function buildDemoSeed(): DemoWorkspaceState {
  const defaultTerms =
    '1. Statutory and government portal fees are billed at actuals unless explicitly bundled.\n2. Delivery timelines depend on timely KYC and financial document submission.\n3. Proposal pricing remains valid until the Validity Date stated on the cover page.\n4. This is a simulated demo proposal; acceptance is not a legally binding digital signature.';

  const p1ItemsV1 = [
    makeLineItem(
      'dl-1',
      'MSME & Udyam Registration Advisory',
      'MSME Registration',
      'NIC code mapping, Aadhaar/PAN validation, and official Udyam certificate issuance.',
      1,
      4500,
      'percentage',
      0,
      true,
      18
    ),
    makeLineItem(
      'dl-2',
      'Bankable Detailed Project Report (DPR)',
      'Project Report Preparation',
      '5-year financial projections, DSCR/IRR schedules, and credit appraisal dossier.',
      1,
      18500,
      'percentage',
      10,
      true,
      18
    ),
  ];
  const p1AggV1 = aggregateItems(p1ItemsV1);

  const p1ItemsV2 = [
    ...p1ItemsV1,
    makeLineItem(
      'dl-3',
      'CGTMSE Collateral-Free Loan Structuring',
      'Business Loan Assistance',
      'Lender-fit matrix, CMA workbook alignment, and bank query resolution.',
      1,
      15000,
      'fixed',
      2000,
      true,
      18
    ),
  ];
  const p1AggV2 = aggregateItems(p1ItemsV2);

  const p2Items = [
    makeLineItem(
      'dl-4',
      'Seed & Equity Fundraising Structuring',
      'Fundraising Assistance',
      'Investor deck refinement, 36-month financial model, and angel/VC data room setup.',
      1,
      45000,
      'percentage',
      10,
      true,
      18
    ),
    makeLineItem(
      'dl-5',
      'DPIIT Recognition & Startup Advisory',
      'Startup Consultancy',
      'Startup India recognition filing and 80-IAC tax exemption roadmap.',
      1,
      12000,
      'percentage',
      0,
      true,
      18
    ),
  ];
  const p2Agg = aggregateItems(p2Items);

  const p3Items = [
    makeLineItem(
      'dl-6',
      'Government Subsidy & Seed Fund Application',
      'Government Scheme Assistance',
      'Eligibility screening and portal filing for Startup India Seed Fund & state subsidies.',
      1,
      16000,
      'fixed',
      1000,
      true,
      18
    ),
  ];
  const p3Agg = aggregateItems(p3Items);

  const p4Items = [
    makeLineItem(
      'dl-7',
      'Udyam Amendment & NIC Code Update',
      'Udyam Registration Assistance',
      'Enterprise activity code, unit location, and turnover detail amendment.',
      2,
      2500,
      'percentage',
      0,
      false,
      0
    ),
  ];
  const p4Agg = aggregateItems(p4Items);

  const p1V1: DemoProposalSnapshot = {
    proposalNumber: 'AV-DEMO-2026-001',
    versionNumber: 1,
    title: 'MSME Registration & Working Capital Readiness Proposal',
    status: 'sent',
    clientName: 'NexaTech Precision Pvt. Ltd.',
    contactPerson: 'Aarav Mehta',
    clientEmail: 'aarav.mehta@nexatech-demo.in',
    clientPhone: '+91 98111 22334',
    clientAddress: 'Plot 42, Sector 63, Noida, Uttar Pradesh 201301',
    preparedBy: 'Riya Sharma',
    preparedByEmail: 'riya.sharma@arthovista-demo.com',
    preparedByPhone: '+91 98100 12345',
    proposalDate: '2026-10-12',
    validUntil: '2026-11-12',
    executiveSummary:
      'ArthoVista Advisory proposes a structured compliance and credit-readiness engagement to formalize MSME status and prepare lender-ready financial projections for NexaTech Precision Pvt. Ltd.',
    clientRequirements:
      'Formal Udyam classification for tender eligibility along with a bankable Detailed Project Report supporting upcoming working capital expansion.',
    proposedSolution:
      'A phased two-track engagement combining rapid Udyam registration with institutional-grade financial modeling and lender documentation packaging.',
    scopeOfWork:
      '1. Enterprise investment & turnover classification check.\n2. Accurate NIC 2-digit and 5-digit code mapping and Udyam filing.\n3. Preparation of 5-year projected P&L, balance sheet, cash flow, DSCR and IRR tables.\n4. Executive summary and lender appraisal annexures.',
    deliverables:
      'Verified Udyam Certificate (PDF), Bankable DPR Workbook & Report, NIC Advisory Note, and Lender Readiness Checklist.',
    timeline: '12 working days from receipt of complete KYC and historical financial statements.',
    paymentTerms: '50% advance upon acceptance; 50% on delivery of DPR and filing confirmation.',
    termsAndConditions: defaultTerms,
    lineItems: p1ItemsV1,
    ...p1AggV1,
    currency: 'INR',
    createdAt: '2026-10-12T09:30:00Z',
    createdBy: 'Riya Sharma',
    changeReason: 'Initial proposal issued to client (demo).',
  };

  const p1V2: DemoProposalSnapshot = {
    ...p1V1,
    versionNumber: 2,
    status: 'viewed',
    proposalDate: '2026-12-08',
    validUntil: '2027-01-15',
    scopeOfWork:
      p1V1.scopeOfWork +
      '\n5. CGTMSE collateral-free guarantee screening and bank query resolution.',
    deliverables:
      p1V1.deliverables +
      ' Plus CGTMSE Lender Comparison Matrix & Sanction Coordination.',
    timeline: '18 working days from complete document submission.',
    lineItems: p1ItemsV2,
    ...p1AggV2,
    createdAt: '2026-12-08T11:15:00Z',
    createdBy: 'Riya Sharma',
    changeReason: 'Added CGTMSE loan structuring scope per client request.',
  };

  const p2V1: DemoProposalSnapshot = {
    proposalNumber: 'AV-DEMO-2026-002',
    versionNumber: 1,
    title: 'Seed Fundraising & DPIIT Startup Structuring Package',
    status: 'accepted',
    clientName: 'GreenPulse Mobility LLP',
    contactPerson: 'Ishita Kapoor',
    clientEmail: 'ishita@greenpulse-demo.in',
    clientPhone: '+91 98220 33445',
    clientAddress: 'Indiranagar 100 Feet Road, Bengaluru 560038',
    preparedBy: 'Arjun Verma',
    preparedByEmail: 'arjun.verma@arthovista-demo.com',
    preparedByPhone: '+91 98100 54321',
    proposalDate: '2026-11-18',
    validUntil: '2027-01-10',
    executiveSummary:
      'Partnering with GreenPulse Mobility to establish DPIIT Startup India recognition and assemble an investor-ready fundraising package for angel and seed outreach.',
    clientRequirements:
      'DPIIT certificate for tax/grant eligibility, refined 15-slide investor pitch deck, and 36-month unit-economics model.',
    proposedSolution:
      'Dedicated startup advisory sprint pairing compliance specialists with capital-raise analysts.',
    scopeOfWork:
      '1. Investment thesis & financial model review.\n2. Investor deck storytelling & data room setup.\n3. DPIIT portal filing & innovation brief drafting.',
    deliverables:
      '15-slide Investor Deck, 36-month Financial Model, Data Room Checklist, and DPIIT Filing Dossier.',
    timeline: '4–6 weeks for complete fundraising readiness.',
    paymentTerms: '40% kickoff retainer; 60% upon delivery of deck, model & DPIIT filing.',
    termsAndConditions: defaultTerms,
    lineItems: p2Items,
    ...p2Agg,
    currency: 'INR',
    createdAt: '2026-11-18T10:00:00Z',
    createdBy: 'Arjun Verma',
    changeReason: 'Initial accepted demo proposal.',
  };

  const p3V1: DemoProposalSnapshot = {
    proposalNumber: 'AV-DEMO-2026-003',
    versionNumber: 1,
    title: 'Startup India Seed Fund & Grant Filing Advisory',
    status: 'sent',
    clientName: 'AgroNova Biotech Pvt. Ltd.',
    contactPerson: 'Rohan Deshmukh',
    clientEmail: 'rohan@agronova-demo.in',
    clientPhone: '+91 98440 55667',
    clientAddress: 'Baner Road, Pune, Maharashtra 411045',
    preparedBy: 'Riya Sharma',
    preparedByEmail: 'riya.sharma@arthovista-demo.com',
    preparedByPhone: '+91 98100 12345',
    proposalDate: '2026-12-10',
    validUntil: '2027-01-20',
    executiveSummary:
      'End-to-end eligibility review and portal application filing for central and state startup seed grant schemes.',
    clientRequirements:
      'Identify non-dilutive grant funding and prepare incubator-ready application responses.',
    proposedSolution:
      'Scheme-fit matrix followed by guided application drafting and compliance checks.',
    scopeOfWork:
      '1. Seed fund eligibility assessment.\n2. Application narrative drafting.\n3. Document verification and portal submission.',
    deliverables: 'Scheme Eligibility Report and Submitted Application Dossier.',
    timeline: '10 working days post document receipt.',
    paymentTerms: '50% advance; 50% on portal submission.',
    termsAndConditions: defaultTerms,
    lineItems: p3Items,
    ...p3Agg,
    currency: 'INR',
    createdAt: '2026-12-10T14:20:00Z',
    createdBy: 'Riya Sharma',
    changeReason: 'Initial proposal shared for demo.',
  };

  const p4V1: DemoProposalSnapshot = {
    proposalNumber: 'AV-DEMO-2026-004',
    versionNumber: 1,
    title: 'Multi-Unit Udyam Amendment & Compliance Update',
    status: 'rejected',
    clientName: 'Kaveri Textiles & Exports',
    contactPerson: 'Manoj Agarwal',
    clientEmail: 'manoj@kaveritextiles-demo.in',
    clientPhone: '+91 98330 77889',
    clientAddress: 'Ring Road, Surat, Gujarat 395002',
    preparedBy: 'Arjun Verma',
    preparedByEmail: 'arjun.verma@arthovista-demo.com',
    preparedByPhone: '+91 98100 54321',
    proposalDate: '2026-11-05',
    validUntil: '2026-12-05',
    executiveSummary:
      'Update existing Udyam records across two manufacturing units with revised NIC activity codes.',
    clientRequirements: 'Add export activity codes and update turnover details.',
    proposedSolution: 'Fast-track portal amendment with OTP verification support.',
    scopeOfWork: '1. Audit current Udyam profile.\n2. Submit unit and NIC code amendments.',
    deliverables: 'Updated Udyam Registration Certificates.',
    timeline: '3 working days.',
    paymentTerms: '100% advance prior to filing.',
    termsAndConditions: defaultTerms,
    lineItems: p4Items,
    ...p4Agg,
    currency: 'INR',
    createdAt: '2026-11-05T12:00:00Z',
    createdBy: 'Arjun Verma',
    changeReason: 'Initial demo proposal.',
  };

  const activeToken1 = 'd9e4f2a8b1c73056e912a4b8c3d7f0e1a2b3c4d5e6f708192a3b4c5d6e7f8091';
  const expiredToken = 'a1b2c3d4e5f60718293a4b5c6d7e8f90112233445566778899aabbccddeeff00';

  return {
    proposals: [
      {
        id: 'demo-prop-001',
        proposalNumber: 'AV-DEMO-2026-001',
        title: p1V2.title,
        clientName: p1V2.clientName,
        contactPerson: p1V2.contactPerson,
        clientEmail: p1V2.clientEmail,
        clientPhone: p1V2.clientPhone,
        clientAddress: p1V2.clientAddress,
        salespersonName: 'Riya Sharma',
        salespersonEmail: p1V2.preparedByEmail,
        salespersonPhone: p1V2.preparedByPhone,
        status: 'viewed',
        currentVersion: 2,
        proposalDate: p1V2.proposalDate,
        validUntil: p1V2.validUntil,
        versions: [p1V1, p1V2],
        revisionRequests: [],
        isDemoData: true,
      },
      {
        id: 'demo-prop-002',
        proposalNumber: 'AV-DEMO-2026-002',
        title: p2V1.title,
        clientName: p2V1.clientName,
        contactPerson: p2V1.contactPerson,
        clientEmail: p2V1.clientEmail,
        clientPhone: p2V1.clientPhone,
        clientAddress: p2V1.clientAddress,
        salespersonName: 'Arjun Verma',
        salespersonEmail: p2V1.preparedByEmail,
        salespersonPhone: p2V1.preparedByPhone,
        status: 'accepted',
        currentVersion: 1,
        proposalDate: p2V1.proposalDate,
        validUntil: p2V1.validUntil,
        versions: [p2V1],
        acceptance: {
          clientName: 'Ishita Kapoor',
          designation: 'Co-Founder & CEO',
          companyName: 'GreenPulse Mobility LLP',
          note: 'Simulated approval for Q1 fundraising kickoff.',
          acceptedAt: '2026-12-01T16:40:00Z',
          simulatedLabel: true,
        },
        revisionRequests: [],
        isDemoData: true,
      },
      {
        id: 'demo-prop-003',
        proposalNumber: 'AV-DEMO-2026-003',
        title: p3V1.title,
        clientName: p3V1.clientName,
        contactPerson: p3V1.contactPerson,
        clientEmail: p3V1.clientEmail,
        clientPhone: p3V1.clientPhone,
        clientAddress: p3V1.clientAddress,
        salespersonName: 'Riya Sharma',
        salespersonEmail: p3V1.preparedByEmail,
        salespersonPhone: p3V1.preparedByPhone,
        status: 'sent',
        currentVersion: 1,
        proposalDate: p3V1.proposalDate,
        validUntil: p3V1.validUntil,
        versions: [p3V1],
        revisionRequests: [],
        isDemoData: true,
      },
      {
        id: 'demo-prop-004',
        proposalNumber: 'AV-DEMO-2026-004',
        title: p4V1.title,
        clientName: p4V1.clientName,
        contactPerson: p4V1.contactPerson,
        clientEmail: p4V1.clientEmail,
        clientPhone: p4V1.clientPhone,
        clientAddress: p4V1.clientAddress,
        salespersonName: 'Arjun Verma',
        salespersonEmail: p4V1.preparedByEmail,
        salespersonPhone: p4V1.preparedByPhone,
        status: 'rejected',
        currentVersion: 1,
        proposalDate: p4V1.proposalDate,
        validUntil: p4V1.validUntil,
        versions: [p4V1],
        rejection: {
          clientName: 'Manoj Agarwal',
          reason: 'Deferred to next quarter',
          comments: 'Will revisit post annual audit closure.',
          rejectedAt: '2026-11-22T15:10:00Z',
        },
        revisionRequests: [],
        isDemoData: true,
      },
    ],
    shareLinks: [
      {
        token: activeToken1,
        proposalRef: 'AV-DEMO-2026-001',
        versionNumber: 2,
        status: 'active',
        createdAt: '2026-12-08T11:20:00Z',
        expiresAt: '2027-02-01T23:59:59Z',
        createdBy: 'Riya Sharma',
        viewCount: 2,
        downloadCount: 1,
        accessHistory: [
          {
            id: 'acc-1',
            timestamp: '2026-12-09T10:12:00Z',
            action: 'viewed',
            note: 'Opened public preview (Demo simulation)',
            deviceSummary: 'Desktop Browser',
          },
          {
            id: 'acc-2',
            timestamp: '2026-12-09T10:15:00Z',
            action: 'downloaded_pdf',
            note: 'Downloaded PDF snapshot v2 (Demo simulation)',
            deviceSummary: 'Desktop Browser',
          },
        ],
      },
      {
        token: expiredToken,
        proposalRef: 'AV-DEMO-2026-003',
        versionNumber: 1,
        status: 'expired',
        createdAt: '2026-10-01T09:00:00Z',
        expiresAt: '2026-10-15T23:59:59Z',
        createdBy: 'Riya Sharma',
        viewCount: 0,
        downloadCount: 0,
        accessHistory: [],
      },
    ],
    activities: [
      {
        id: 'act-1',
        proposalId: 'demo-prop-001',
        eventType: 'proposal_created',
        title: 'Proposal Created',
        actor: 'Riya Sharma',
        description: 'Created AV-DEMO-2026-001 (v1) for NexaTech Precision Pvt. Ltd.',
        timestamp: '2026-10-12T09:30:00Z',
      },
      {
        id: 'act-2',
        proposalId: 'demo-prop-001',
        eventType: 'proposal_edited',
        title: 'Version 2 Created',
        actor: 'Riya Sharma',
        description: 'Added CGTMSE loan structuring scope per client request.',
        timestamp: '2026-12-08T11:15:00Z',
      },
      {
        id: 'act-3',
        proposalId: 'demo-prop-001',
        eventType: 'share_link_created',
        title: 'Demo Share Link Created',
        actor: 'Riya Sharma',
        description: 'Generated secure random client preview token for v2.',
        timestamp: '2026-12-08T11:20:00Z',
      },
      {
        id: 'act-4',
        proposalId: 'demo-prop-001',
        eventType: 'client_viewed',
        title: 'Client Viewed Proposal (Demo)',
        actor: 'Aarav Mehta',
        description: 'Opened public proposal viewer link for v2.',
        timestamp: '2026-12-09T10:12:00Z',
      },
      {
        id: 'act-5',
        proposalId: 'demo-prop-001',
        eventType: 'client_downloaded_pdf',
        title: 'Client Downloaded PDF (Demo)',
        actor: 'Aarav Mehta',
        description: 'Downloaded branded PDF generated from frozen v2 snapshot.',
        timestamp: '2026-12-09T10:15:00Z',
      },
      {
        id: 'act-6',
        proposalId: 'demo-prop-002',
        eventType: 'client_accepted',
        title: 'Client Accepted Proposal (Simulated)',
        actor: 'Ishita Kapoor',
        description: 'Simulated acceptance recorded as Co-Founder & CEO (not legally binding).',
        timestamp: '2026-12-01T16:40:00Z',
      },
      {
        id: 'act-7',
        proposalId: 'demo-prop-004',
        eventType: 'client_rejected',
        title: 'Client Rejected Proposal (Simulated)',
        actor: 'Manoj Agarwal',
        description: 'Rejected: Deferred to next quarter.',
        timestamp: '2026-11-22T15:10:00Z',
      },
    ],
    conversions: [],
  };
}

function canUseLocalStorage(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.localStorage !== 'undefined'
  );
}

export function createDemoState(): DemoWorkspaceState {
  return buildDemoSeed();
}

export function loadDemoState(): DemoWorkspaceState {
  if (!canUseLocalStorage()) return buildDemoSeed();
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) {
      const seed = buildDemoSeed();
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as DemoWorkspaceState;
    if (!Array.isArray(parsed.proposals) || !Array.isArray(parsed.shareLinks)) {
      const seed = buildDemoSeed();
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return parsed;
  } catch {
    return buildDemoSeed();
  }
}

export function saveDemoState(state: DemoWorkspaceState): void {
  if (!canUseLocalStorage()) return;
  try {
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota failures gracefully in demo mode
  }
}

export function resetDemoState(): DemoWorkspaceState {
  const seed = buildDemoSeed();
  saveDemoState(seed);
  return seed;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function addDemoActivity(
  state: DemoWorkspaceState,
  event: Omit<DemoActivityEvent, 'id' | 'timestamp'> & { timestamp?: string }
): DemoWorkspaceState {
  const entry: DemoActivityEvent = {
    id: makeId('act'),
    proposalId: event.proposalId,
    eventType: event.eventType,
    title: event.title,
    actor: event.actor,
    description: event.description,
    timestamp: event.timestamp || new Date().toISOString(),
  };
  return {
    ...state,
    activities: [entry, ...state.activities],
  };
}

export function createDemoShareLinkOp(
  state: DemoWorkspaceState,
  proposalId: string,
  versionNumber: number,
  expiresAt: string,
  createdBy: string
): { state: DemoWorkspaceState; link: DemoShareLink } {
  const proposal = state.proposals.find((p) => p.id === proposalId);
  if (!proposal) throw new Error('Demo proposal not found.');

  const token = generateSecureShareToken();
  const link: DemoShareLink = {
    token,
    proposalRef: proposal.proposalNumber,
    versionNumber,
    status: 'active',
    createdAt: new Date().toISOString(),
    expiresAt,
    createdBy,
    viewCount: 0,
    downloadCount: 0,
    accessHistory: [],
  };

  let next: DemoWorkspaceState = {
    ...state,
    shareLinks: [link, ...state.shareLinks],
  };
  next = addDemoActivity(next, {
    proposalId: proposal.id,
    eventType: 'share_link_created',
    title: 'Demo Share Link Created',
    actor: createdBy,
    description: `Generated secure random share link for v${versionNumber} (expires ${expiresAt.slice(0, 10)}).`,
  });

  return { state: next, link };
}

export function revokeDemoShareLinkOp(
  state: DemoWorkspaceState,
  token: string,
  actor: string
): DemoWorkspaceState {
  const target = state.shareLinks.find((l) => l.token === token);
  if (!target) throw new Error('Share link not found.');
  const proposal = state.proposals.find((p) => p.proposalNumber === target.proposalRef);

  let next: DemoWorkspaceState = {
    ...state,
    shareLinks: state.shareLinks.map((l) =>
      l.token === token ? { ...l, status: 'revoked' } : l
    ),
  };

  if (proposal) {
    next = addDemoActivity(next, {
      proposalId: proposal.id,
      eventType: 'share_link_revoked',
      title: 'Demo Share Link Revoked',
      actor,
      description: `Revoked public preview token for v${target.versionNumber}.`,
    });
  }
  return next;
}

export function resolveDemoPublicProposal(
  state: DemoWorkspaceState,
  token: string,
  nowMs = Date.now()
): {
  status: 'valid' | 'invalid' | 'revoked' | 'expired';
  shareLink?: DemoShareLink;
  snapshot?: DemoProposalSnapshot;
  proposalStatus?: DemoProposalStatus;
  acceptance?: DemoAcceptanceRecord;
  rejection?: DemoRejectionRecord;
  revisionRequests?: DemoRevisionRequestRecord[];
} {
  if (!token || token.length < 16) return { status: 'invalid' };
  const link = state.shareLinks.find((l) => l.token === token);
  if (!link) return { status: 'invalid' };
  if (link.status === 'revoked') return { status: 'revoked', shareLink: link };

  const expiresMs = Date.parse(link.expiresAt);
  if (link.status === 'expired' || (!Number.isNaN(expiresMs) && expiresMs < nowMs)) {
    return { status: 'expired', shareLink: { ...link, status: 'expired' } };
  }

  const proposal = state.proposals.find((p) => p.proposalNumber === link.proposalRef);
  if (!proposal) return { status: 'invalid' };

  const snapshot =
    proposal.versions.find((v) => v.versionNumber === link.versionNumber) ||
    proposal.versions[proposal.versions.length - 1];
  if (!snapshot) return { status: 'invalid' };

  return {
    status: 'valid',
    shareLink: link,
    snapshot,
    proposalStatus: proposal.status,
    acceptance: proposal.acceptance,
    rejection: proposal.rejection,
    revisionRequests: proposal.revisionRequests,
  };
}

export function recordDemoClientViewOp(
  state: DemoWorkspaceState,
  token: string,
  deviceSummary = 'Web Browser'
): DemoWorkspaceState {
  const resolved = resolveDemoPublicProposal(state, token);
  if (resolved.status !== 'valid' || !resolved.shareLink) return state;

  const proposal = state.proposals.find(
    (p) => p.proposalNumber === resolved.shareLink!.proposalRef
  );
  if (!proposal) return state;

  const now = new Date().toISOString();
  let next: DemoWorkspaceState = {
    ...state,
    shareLinks: state.shareLinks.map((l) =>
      l.token === token
        ? {
            ...l,
            viewCount: l.viewCount + 1,
            accessHistory: [
              {
                id: makeId('acc'),
                timestamp: now,
                action: 'viewed',
                note: `Viewed v${l.versionNumber} in public demo viewer`,
                deviceSummary,
              },
              ...l.accessHistory,
            ],
          }
        : l
    ),
    proposals: state.proposals.map((p) =>
      p.id === proposal.id && p.status === 'sent'
        ? { ...p, status: 'viewed' }
        : p
    ),
  };

  next = addDemoActivity(next, {
    proposalId: proposal.id,
    eventType: 'client_viewed',
    title: 'Client Viewed Proposal (Demo)',
    actor: proposal.contactPerson || proposal.clientName,
    description: `Opened public link for v${resolved.shareLink.versionNumber}.`,
    timestamp: now,
  });

  return next;
}

export function recordDemoClientDownloadOp(
  state: DemoWorkspaceState,
  token: string
): DemoWorkspaceState {
  const resolved = resolveDemoPublicProposal(state, token);
  if (resolved.status !== 'valid' || !resolved.shareLink) return state;
  const proposal = state.proposals.find(
    (p) => p.proposalNumber === resolved.shareLink!.proposalRef
  );
  if (!proposal) return state;

  const now = new Date().toISOString();
  let next: DemoWorkspaceState = {
    ...state,
    shareLinks: state.shareLinks.map((l) =>
      l.token === token
        ? {
            ...l,
            downloadCount: l.downloadCount + 1,
            accessHistory: [
              {
                id: makeId('acc'),
                timestamp: now,
                action: 'downloaded_pdf',
                note: `Downloaded PDF for v${l.versionNumber}`,
                deviceSummary: 'Web Browser',
              },
              ...l.accessHistory,
            ],
          }
        : l
    ),
  };

  next = addDemoActivity(next, {
    proposalId: proposal.id,
    eventType: 'client_downloaded_pdf',
    title: 'Client Downloaded PDF (Demo)',
    actor: proposal.contactPerson || proposal.clientName,
    description: `Downloaded frozen PDF snapshot v${resolved.shareLink.versionNumber}.`,
    timestamp: now,
  });

  return next;
}

export function submitDemoAcceptanceOp(
  state: DemoWorkspaceState,
  token: string,
  payload: {
    clientName: string;
    designation: string;
    companyName: string;
    confirmed: boolean;
    note?: string;
  }
): DemoWorkspaceState {
  const resolved = resolveDemoPublicProposal(state, token);
  if (resolved.status !== 'valid' || !resolved.shareLink) {
    throw new Error('This share link is no longer valid.');
  }
  const proposal = state.proposals.find(
    (p) => p.proposalNumber === resolved.shareLink!.proposalRef
  );
  if (!proposal) throw new Error('Proposal not found.');

  if (proposal.status === 'accepted' || proposal.status === 'rejected') {
    throw new Error(`Proposal has already been ${proposal.status}.`);
  }
  if (!payload.confirmed) {
    throw new Error('Please tick the confirmation checkbox to proceed.');
  }
  if (!payload.clientName.trim() || !payload.designation.trim() || !payload.companyName.trim()) {
    throw new Error('Client name, designation, and company name are required.');
  }

  const now = new Date().toISOString();
  const acceptance: DemoAcceptanceRecord = {
    clientName: payload.clientName.trim(),
    designation: payload.designation.trim(),
    companyName: payload.companyName.trim(),
    note: (payload.note || '').trim(),
    acceptedAt: now,
    simulatedLabel: true,
  };

  let next: DemoWorkspaceState = {
    ...state,
    proposals: state.proposals.map((p) =>
      p.id === proposal.id ? { ...p, status: 'accepted', acceptance } : p
    ),
    shareLinks: state.shareLinks.map((l) =>
      l.token === token
        ? {
            ...l,
            accessHistory: [
              {
                id: makeId('acc'),
                timestamp: now,
                action: 'accepted',
                note: `Simulated acceptance by ${acceptance.clientName}`,
                deviceSummary: 'Web Browser',
              },
              ...l.accessHistory,
            ],
          }
        : l
    ),
  };

  next = addDemoActivity(next, {
    proposalId: proposal.id,
    eventType: 'client_accepted',
    title: 'Client Accepted Proposal (Simulated)',
    actor: acceptance.clientName,
    description: `Simulated acceptance as ${acceptance.designation}, ${acceptance.companyName}. Not a legally binding signature.`,
    timestamp: now,
  });

  return next;
}

export function submitDemoRejectionOp(
  state: DemoWorkspaceState,
  token: string,
  payload: { clientName: string; reason: string; comments?: string }
): DemoWorkspaceState {
  const resolved = resolveDemoPublicProposal(state, token);
  if (resolved.status !== 'valid' || !resolved.shareLink) {
    throw new Error('This share link is no longer valid.');
  }
  const proposal = state.proposals.find(
    (p) => p.proposalNumber === resolved.shareLink!.proposalRef
  );
  if (!proposal) throw new Error('Proposal not found.');

  if (proposal.status === 'accepted' || proposal.status === 'rejected') {
    throw new Error(`Proposal has already been ${proposal.status}.`);
  }
  if (!payload.clientName.trim() || !payload.reason.trim()) {
    throw new Error('Client name and rejection reason are required.');
  }

  const now = new Date().toISOString();
  const rejection: DemoRejectionRecord = {
    clientName: payload.clientName.trim(),
    reason: payload.reason.trim(),
    comments: (payload.comments || '').trim(),
    rejectedAt: now,
  };

  let next: DemoWorkspaceState = {
    ...state,
    proposals: state.proposals.map((p) =>
      p.id === proposal.id ? { ...p, status: 'rejected', rejection } : p
    ),
    shareLinks: state.shareLinks.map((l) =>
      l.token === token
        ? {
            ...l,
            accessHistory: [
              {
                id: makeId('acc'),
                timestamp: now,
                action: 'rejected',
                note: `Rejected by ${rejection.clientName}: ${rejection.reason}`,
                deviceSummary: 'Web Browser',
              },
              ...l.accessHistory,
            ],
          }
        : l
    ),
  };

  next = addDemoActivity(next, {
    proposalId: proposal.id,
    eventType: 'client_rejected',
    title: 'Client Rejected Proposal (Simulated)',
    actor: rejection.clientName,
    description: `Reason: ${rejection.reason}`,
    timestamp: now,
  });

  return next;
}

export function submitDemoRevisionRequestOp(
  state: DemoWorkspaceState,
  token: string,
  payload: {
    clientName: string;
    category: 'pricing' | 'scope' | 'timeline' | 'other';
    comments: string;
  }
): DemoWorkspaceState {
  const resolved = resolveDemoPublicProposal(state, token);
  if (resolved.status !== 'valid' || !resolved.shareLink) {
    throw new Error('This share link is no longer valid.');
  }
  const proposal = state.proposals.find(
    (p) => p.proposalNumber === resolved.shareLink!.proposalRef
  );
  if (!proposal) throw new Error('Proposal not found.');

  if (proposal.status === 'accepted' || proposal.status === 'rejected') {
    throw new Error(`Cannot request changes after proposal is ${proposal.status}.`);
  }
  if (!payload.comments.trim()) {
    throw new Error('Please describe the requested changes.');
  }

  const now = new Date().toISOString();
  const reqRecord: DemoRevisionRequestRecord = {
    id: makeId('rev'),
    clientName: payload.clientName.trim() || proposal.contactPerson || proposal.clientName,
    category: payload.category,
    comments: payload.comments.trim(),
    requestedAt: now,
  };

  let next: DemoWorkspaceState = {
    ...state,
    proposals: state.proposals.map((p) =>
      p.id === proposal.id
        ? { ...p, revisionRequests: [reqRecord, ...p.revisionRequests] }
        : p
    ),
    shareLinks: state.shareLinks.map((l) =>
      l.token === token
        ? {
            ...l,
            accessHistory: [
              {
                id: makeId('acc'),
                timestamp: now,
                action: 'requested_changes',
                note: `Change request (${reqRecord.category})`,
                deviceSummary: 'Web Browser',
              },
              ...l.accessHistory,
            ],
          }
        : l
    ),
  };

  next = addDemoActivity(next, {
    proposalId: proposal.id,
    eventType: 'client_requested_changes',
    title: 'Client Requested Changes (Demo)',
    actor: reqRecord.clientName,
    description: `[${reqRecord.category.toUpperCase()}] ${reqRecord.comments}`,
    timestamp: now,
  });

  return next;
}

export function convertDemoProposalOp(
  state: DemoWorkspaceState,
  proposalId: string,
  destination: 'quotation' | 'deal',
  actor: string
): { state: DemoWorkspaceState; conversion: DemoConversionRecord } {
  const proposal = state.proposals.find((p) => p.id === proposalId);
  if (!proposal) throw new Error('Proposal not found.');
  if (proposal.status !== 'accepted') {
    throw new Error('Only accepted proposals can be converted.');
  }
  if (proposal.conversion) {
    throw new Error(
      `This proposal has already been converted to ${proposal.conversion.referenceCode}.`
    );
  }

  const latest =
    proposal.versions.find((v) => v.versionNumber === proposal.currentVersion) ||
    proposal.versions[proposal.versions.length - 1];

  const seq = state.conversions.length + 1;
  const referenceCode =
    destination === 'quotation'
      ? `QT-DEMO-${String(seq).padStart(4, '0')}`
      : `DEAL-DEMO-${String(seq).padStart(4, '0')}`;

  const conversion: DemoConversionRecord = {
    id: makeId('conv'),
    proposalId: proposal.id,
    proposalNumber: proposal.proposalNumber,
    destination,
    referenceCode,
    clientName: proposal.clientName,
    amount: latest.grandTotal,
    convertedAt: new Date().toISOString(),
    convertedBy: actor,
  };

  let next: DemoWorkspaceState = {
    ...state,
    proposals: state.proposals.map((p) =>
      p.id === proposal.id ? { ...p, conversion } : p
    ),
    conversions: [conversion, ...state.conversions],
  };

  next = addDemoActivity(next, {
    proposalId: proposal.id,
    eventType:
      destination === 'quotation' ? 'converted_to_quotation' : 'converted_to_deal',
    title:
      destination === 'quotation'
        ? 'Converted to CRM Quotation (Demo)'
        : 'Converted to CRM Deal / OT Pipeline (Demo)',
    actor,
    description: `Simulated ${referenceCode} created referencing ${proposal.proposalNumber} (no real DB write).`,
  });

  return { state: next, conversion };
}

export function computeDemoAnalytics(state: DemoWorkspaceState) {
  const counts = {
    total: state.proposals.length,
    draft: 0,
    sent: 0,
    viewed: 0,
    accepted: 0,
    rejected: 0,
    expired: 0,
    pendingResponse: 0,
  };

  let acceptedValue = 0;
  let totalValue = 0;

  const serviceMap = new Map<string, { name: string; count: number; value: number }>();
  const repMap = new Map<
    string,
    { name: string; total: number; accepted: number; value: number }
  >();
  const monthMap = new Map<
    string,
    { month: string; sortKey: string; accepted: number; total: number; value: number }
  >();

  for (const p of state.proposals) {
    const latest =
      p.versions.find((v) => v.versionNumber === p.currentVersion) ||
      p.versions[p.versions.length - 1];
    const amt = latest?.grandTotal || 0;
    totalValue += amt;
    counts[p.status] += 1;
    if (p.status === 'sent' || p.status === 'viewed') counts.pendingResponse += 1;
    if (p.status === 'accepted') acceptedValue += amt;

    const rep = repMap.get(p.salespersonName) || {
      name: p.salespersonName,
      total: 0,
      accepted: 0,
      value: 0,
    };
    rep.total += 1;
    rep.value = Math.round((rep.value + amt) * 100) / 100;
    if (p.status === 'accepted') rep.accepted += 1;
    repMap.set(p.salespersonName, rep);

    for (const item of latest?.lineItems || []) {
      const srv = serviceMap.get(item.category) || {
        name: item.category,
        count: 0,
        value: 0,
      };
      srv.count += 1;
      srv.value = Math.round((srv.value + item.lineTotal) * 100) / 100;
      serviceMap.set(item.category, srv);
    }

    const dt = new Date(p.proposalDate);
    if (!Number.isNaN(dt.getTime())) {
      const sortKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const label = dt.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      const bucket = monthMap.get(sortKey) || {
        month: label,
        sortKey,
        accepted: 0,
        total: 0,
        value: 0,
      };
      bucket.total += 1;
      bucket.value = Math.round((bucket.value + amt) * 100) / 100;
      if (p.status === 'accepted') bucket.accepted += 1;
      monthMap.set(sortKey, bucket);
    }
  }

  const decided = counts.accepted + counts.rejected;
  const conversionRate =
    decided > 0 ? Math.round((counts.accepted / decided) * 10000) / 100 : 0;

  return {
    counts,
    totalValue: Math.round(totalValue * 100) / 100,
    acceptedValue: Math.round(acceptedValue * 100) / 100,
    conversionRate,
    funnel: [
      { stage: 'Total', count: counts.total },
      { stage: 'Sent / Shared', count: counts.sent + counts.viewed + counts.accepted + counts.rejected },
      { stage: 'Viewed', count: counts.viewed + counts.accepted },
      { stage: 'Accepted', count: counts.accepted },
    ],
    monthlyTrends: Array.from(monthMap.values()).sort((a, b) =>
      a.sortKey.localeCompare(b.sortKey)
    ),
    topServices: Array.from(serviceMap.values()).sort((a, b) => b.value - a.value),
    salespersonPerformance: Array.from(repMap.values()).sort(
      (a, b) => b.value - a.value
    ),
    recentClientResponses: state.activities.filter((a) =>
      [
        'client_viewed',
        'client_downloaded_pdf',
        'client_requested_changes',
        'client_accepted',
        'client_rejected',
      ].includes(a.eventType)
    ),
  };
}
