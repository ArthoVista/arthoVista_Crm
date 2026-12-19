import type { ServiceCategory } from '../types/proposal.types';

export interface StarterServiceCatalogPreset {
  name: string;
  category: ServiceCategory;
  description: string;
  defaultPrice: number;
  gstApplicable: boolean;
  gstRate: number;
  isActive: boolean;
}

export interface StarterTemplatePreset {
  name: string;
  category: string;
  description: string;
  executiveSummary: string;
  clientRequirements: string;
  scopeOfWork: string;
  deliverables: string;
  timeline: string;
  paymentTerms: string;
  termsAndConditions: string;
}

const DEFAULT_STARTER_TERMS =
  '1. Statutory / government portal fees are billed at actuals unless explicitly bundled.\n2. Delivery timelines depend on timely KYC and financial document submission by the client.\n3. Proposal pricing remains valid until the Valid Until date shown above.\n4. Engagement commences once written acceptance and initial milestone payment are received.';

export const SERVICE_CATEGORIES: ServiceCategory[] = [
  'MSME Registration',
  'Udyam Registration Assistance',
  'Business Loan Assistance',
  'Fundraising Assistance',
  'Government Scheme Assistance',
  'Project Report Preparation',
  'Startup Consultancy',
];

/**
 * Optional configurable starter service catalogue presets.
 * Only imported when an organization user explicitly invokes "Import Starter Services".
 */
export const SEED_SERVICE_CATALOG: StarterServiceCatalogPreset[] = [
  {
    name: 'MSME Advisory & Registration Package',
    category: 'MSME Registration',
    description:
      'End-to-end MSME classification assessment, NIC code mapping, and registration filing support.',
    defaultPrice: 2500,
    gstApplicable: true,
    gstRate: 18,
    isActive: true,
  },
  {
    name: 'Udyam Registration & Certificate Assistance',
    category: 'Udyam Registration Assistance',
    description:
      'Aadhaar/PAN verification, turnover/investment validation, and official Udyam certificate issuance.',
    defaultPrice: 1800,
    gstApplicable: true,
    gstRate: 18,
    isActive: true,
  },
  {
    name: 'Term Loan & Working Capital Advisory',
    category: 'Business Loan Assistance',
    description:
      'Bank/NBFC eligibility screening, CMA data alignment, and credit sanction coordination.',
    defaultPrice: 15000,
    gstApplicable: true,
    gstRate: 18,
    isActive: true,
  },
  {
    name: 'Seed & Equity Fundraising Structuring',
    category: 'Fundraising Assistance',
    description:
      'Investor deck refinement, financial model review, and angel/VC outreach readiness.',
    defaultPrice: 35000,
    gstApplicable: true,
    gstRate: 18,
    isActive: true,
  },
  {
    name: 'Government Subsidy & Seed Fund Application',
    category: 'Government Scheme Assistance',
    description:
      'Eligibility check and end-to-end portal filing for Startup India Seed Fund, CGTMSE, and state subsidies.',
    defaultPrice: 12000,
    gstApplicable: true,
    gstRate: 18,
    isActive: true,
  },
  {
    name: 'Bankable Detailed Project Report (DPR)',
    category: 'Project Report Preparation',
    description:
      '5-year financial projections, DSCR/IRR schedules, and technical feasibility report for lenders.',
    defaultPrice: 9500,
    gstApplicable: true,
    gstRate: 18,
    isActive: true,
  },
  {
    name: 'DPIIT Recognition & Startup Advisory',
    category: 'Startup Consultancy',
    description:
      'Entity structuring, DPIIT Startup India recognition filing, and 80-IAC tax exemption roadmap.',
    defaultPrice: 8500,
    gstApplicable: true,
    gstRate: 18,
    isActive: true,
  },
  {
    name: 'Udyam Amendment & NIC Code Update',
    category: 'Udyam Registration Assistance',
    description:
      'Update enterprise activity codes, unit locations, or turnover details on existing Udyam records.',
    defaultPrice: 1200,
    gstApplicable: false,
    gstRate: 0,
    isActive: true,
  },
];

/**
 * Optional configurable starter proposal templates.
 * Only imported when an organization user explicitly invokes "Import 6 Starter Templates".
 */
export const SEED_TEMPLATES: StarterTemplatePreset[] = [
  {
    name: 'MSME Registration',
    category: 'MSME Registration',
    description:
      'Structured onboarding proposal for micro, small, and medium enterprises seeking formal MSME status.',
    executiveSummary:
      'This proposal outlines ArthoVista Advisory’s structured support to classify, verify, and register your enterprise under the MSME framework, unlocking priority sector lending and government tender preferences.',
    clientRequirements:
      'PAN & Aadhaar of authorized signatory, business bank account details, GSTIN (if applicable), and primary NIC business activity details.',
    scopeOfWork:
      '1. Enterprise size & investment/turnover classification audit.\n2. Accurate NIC 2-digit/5-digit activity code mapping.\n3. Portal filing, verification follow-up, and certificate delivery.',
    deliverables:
      'Official MSME/Udyam Registration Certificate, NIC code advisory summary, and compliance checklist.',
    timeline: '2–3 working days from complete document submission.',
    paymentTerms: '100% advance prior to portal filing.',
    termsAndConditions: DEFAULT_STARTER_TERMS,
  },
  {
    name: 'Udyam Registration',
    category: 'Udyam Registration Assistance',
    description:
      'Fast-track Udyam portal filing and certificate verification proposal with bank/scheme readiness.',
    executiveSummary:
      'ArthoVista will execute end-to-end Udyam Registration Assistance so your business obtains an authenticated Udyam Registration Number (URN) without portal errors or classification mismatches.',
    clientRequirements:
      'Proprietor/Director Aadhaar linked with mobile OTP, enterprise PAN, GST registration details, and unit address.',
    scopeOfWork:
      '1. Pre-filing data validation against Income Tax & GST portals.\n2. Udyam portal submission and OTP verification.\n3. Post-registration certificate validation and download.',
    deliverables:
      'Verified Udyam Registration Certificate (PDF) and URN reference dossier.',
    timeline: '1–2 working days post OTP & KYC verification.',
    paymentTerms: '100% advance upon confirmation.',
    termsAndConditions: DEFAULT_STARTER_TERMS,
  },
  {
    name: 'Business Loan Assistance',
    category: 'Business Loan Assistance',
    description:
      'Comprehensive debt syndication, CMA data, and bankable DPR proposal for working capital or term loans.',
    executiveSummary:
      'This proposal covers financial structuring, bankable project report preparation, and lender coordination to secure competitive business loan or CGTMSE-backed credit facilities.',
    clientRequirements:
      'Last 2–3 years ITR & audited financials, 12-month bank statements, GST returns, and KYC of promoters.',
    scopeOfWork:
      '1. Credit eligibility & lender-fit benchmarking.\n2. Detailed Project Report (DPR) & CMA data preparation.\n3. Application packaging and bank query resolution until sanction.',
    deliverables:
      'Bankable DPR, CMA projection workbook, lender comparison matrix, and sanction coordination.',
    timeline: '10–18 working days depending on lender appraisal cycles.',
    paymentTerms:
      '40% retainer at onboarding; 60% upon DPR completion and bank file login.',
    termsAndConditions: DEFAULT_STARTER_TERMS,
  },
  {
    name: 'Fundraising Assistance',
    category: 'Fundraising Assistance',
    description:
      'End-to-end investor readiness, valuation modeling, pitch deck structuring, and capital raise advisory.',
    executiveSummary:
      'ArthoVista Advisory partners with high-growth founders to refine unit economics, build an institutional-grade data room, and execute targeted angel/seed fundraising outreach.',
    clientRequirements:
      'Cap table, historical MIS/revenue metrics, product roadmap, and incorporation documents.',
    scopeOfWork:
      '1. Investment thesis & 3-year financial model build.\n2. Pitch deck narrative & investor data room setup.\n3. Curated investor outreach and term-sheet advisory.',
    deliverables:
      '15-slide investor pitch deck, 36-month financial model, data room checklist, and monthly outreach tracker.',
    timeline: '4–8 weeks for investor readiness and initial round outreach.',
    paymentTerms:
      '50% engagement initiation fee; 50% on delivery of pitch deck & financial model.',
    termsAndConditions: DEFAULT_STARTER_TERMS,
  },
  {
    name: 'Startup Consultancy',
    category: 'Startup Consultancy',
    description:
      'DPIIT Startup India recognition, government seed fund eligibility, and early-stage compliance roadmap.',
    executiveSummary:
      'Designed for early-stage ventures, this engagement establishes DPIIT recognition, maps eligible government grant/seed schemes, and structures foundational business compliance.',
    clientRequirements:
      'Certificate of Incorporation, brief innovation write-up, pitch overview, and founder KYC.',
    scopeOfWork:
      '1. DPIIT Startup India application drafting & filing.\n2. Government scheme & seed fund eligibility mapping.\n3. Compliance and tax-exemption readiness review.',
    deliverables:
      'DPIIT Recognition filing dossier, scheme eligibility report, and startup advisory roadmap.',
    timeline: '7–12 working days from receipt of incorporation & innovation brief.',
    paymentTerms: '50% advance; 50% upon DPIIT application submission.',
    termsAndConditions: DEFAULT_STARTER_TERMS,
  },
  {
    name: 'Custom Proposal',
    category: 'Custom',
    description:
      'Blank flexible proposal blueprint for bespoke multi-service engagements and custom commercial structures.',
    executiveSummary:
      'Tailored advisory engagement designed to address your organization’s specific growth, compliance, and capital objectives.',
    clientRequirements:
      'Company profile, primary objectives, and relevant supporting documents to be shared post-kickoff.',
    scopeOfWork:
      'Custom scope to be configured per client engagement milestones.',
    deliverables:
      'Milestone-based advisory deliverables as agreed in the commercial schedule.',
    timeline: 'To be finalized based on selected services.',
    paymentTerms:
      '50% advance upon proposal acceptance; remaining 50% upon filing / milestone completion.',
    termsAndConditions: DEFAULT_STARTER_TERMS,
  },
];
