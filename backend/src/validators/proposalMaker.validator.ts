import { z } from 'zod';
import {
  MAX_DECIMAL_10_2,
  MAX_DECIMAL_12_2,
} from '../services/proposalFinancial.service';

export const proposalStatusEnum = z.enum([
  'draft',
  'pending_approval',
  'approved',
  'sent',
  'viewed',
  'accepted',
  'rejected',
  'expired',
  'cancelled',
]);

const validDateString = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required.`)
    .refine((val) => !Number.isNaN(Date.parse(val)), {
      message: `${label} must be a valid ISO date.`,
    });

const optionalValidDateString = (label: string) =>
  z
    .string()
    .trim()
    .refine((val) => val === '' || !Number.isNaN(Date.parse(val)), {
      message: `${label} must be a valid ISO date.`,
    })
    .transform((val) => (val === '' ? undefined : val));

export const proposalLineItemInputSchema = z
  .object({
    serviceId: z.string().uuid().nullable().optional(),
    name: z.string().trim().min(1, 'Service name is required.').max(200),
    category: z.string().trim().max(120).nullable().optional(),
    description: z.string().trim().max(1500).nullable().optional(),
    quantity: z.coerce
      .number()
      .finite()
      .positive('Quantity must be greater than 0.')
      .max(
        MAX_DECIMAL_10_2,
        `Quantity cannot exceed ${MAX_DECIMAL_10_2}.`
      ),
    unitPrice: z.coerce
      .number()
      .finite()
      .min(0, 'Unit price cannot be negative.')
      .max(
        MAX_DECIMAL_12_2,
        `Unit price cannot exceed ${MAX_DECIMAL_12_2}.`
      ),
    discountType: z.enum(['percentage', 'fixed']).default('percentage'),
    discountValue: z.coerce
      .number()
      .finite()
      .min(0, 'Discount cannot be negative.')
      .max(
        MAX_DECIMAL_12_2,
        `Discount cannot exceed ${MAX_DECIMAL_12_2}.`
      )
      .default(0),
    taxApplicable: z.boolean().default(true),
    taxRate: z.coerce.number().finite().min(0).max(100).default(18),
    sortOrder: z.coerce.number().int().min(0).optional(),
  })
  .superRefine((item, ctx) => {
    if (item.discountType === 'percentage' && item.discountValue > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['discountValue'],
        message: 'Percentage discount cannot exceed 100%.',
      });
    }
  });

const proposalBaseObjectSchema = z.object({
  title: z.string().trim().min(1, 'Proposal title is required.').max(240),
  clientName: z.string().trim().min(1, 'Client / company name is required.').max(200),
  contactPerson: z.string().trim().max(160).nullable().optional(),
  clientEmail: z
    .string()
    .trim()
    .email('Invalid client email.')
    .or(z.literal(''))
    .nullable()
    .optional(),
  clientPhone: z.string().trim().max(40).nullable().optional(),
  clientAddress: z.string().trim().max(500).nullable().optional(),
  leadId: z.string().uuid().nullable().optional(),
  assignedSalespersonId: z.string().uuid().nullable().optional(),
  templateId: z.string().uuid().nullable().optional(),
  proposalDate: optionalValidDateString('Proposal date').optional(),
  validUntil: validDateString('Valid until date'),
  currency: z.string().trim().min(3).max(8).default('INR'),
  executiveSummary: z.string().max(10000).nullable().optional(),
  clientRequirements: z.string().max(10000).nullable().optional(),
  scopeOfWork: z.string().max(15000).nullable().optional(),
  deliverables: z.string().max(10000).nullable().optional(),
  timeline: z.string().max(2000).nullable().optional(),
  paymentTerms: z.string().max(5000).nullable().optional(),
  termsAndConditions: z.string().max(15000).nullable().optional(),
  internalNotes: z.string().max(5000).nullable().optional(),
  items: z.array(proposalLineItemInputSchema).min(1, 'At least one line item is required.'),
});

export const createProposalSchema = proposalBaseObjectSchema.superRefine((data, ctx) => {
  if (data.proposalDate && data.validUntil) {
    const pTime = Date.parse(data.proposalDate);
    const vTime = Date.parse(data.validUntil);
    if (!Number.isNaN(pTime) && !Number.isNaN(vTime) && vTime < pTime) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['validUntil'],
        message: 'Valid until date must be on or after the proposal date.',
      });
    }
  }
});

export const updateProposalSchema = proposalBaseObjectSchema
  .partial()
  .extend({
    createNewVersion: z.boolean().optional(),
    changeReason: z.string().trim().max(500).optional(),
  });

export const transitionProposalStatusSchema = z.object({
  status: proposalStatusEnum,
  rejectionReason: z.string().trim().max(1000).optional(),
});

export const submitApprovalSchema = z.object({
  reviewerId: z.string().uuid().nullable().optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const approveProposalSchema = z.object({
  reviewerNotes: z.string().trim().max(1000).optional(),
});

export const rejectProposalSchema = z.object({
  rejectionReason: z
    .string()
    .trim()
    .min(3, 'Rejection reason is required.')
    .max(1000),
  reviewerNotes: z.string().trim().max(1000).optional(),
});

export const createProposalServiceSchema = z.object({
  name: z.string().trim().min(1, 'Service name is required.').max(200),
  category: z.string().trim().min(1, 'Category is required.').max(120),
  description: z.string().trim().max(2000).nullable().optional(),
  defaultPrice: z.coerce
    .number()
    .finite()
    .min(0, 'Default price cannot be negative.')
    .max(MAX_DECIMAL_12_2, `Default price cannot exceed ${MAX_DECIMAL_12_2}.`),
  taxApplicable: z.boolean().default(true),
  defaultTaxRate: z.coerce.number().finite().min(0).max(100).default(18),
  isActive: z.boolean().default(true),
});

export const updateProposalServiceSchema = createProposalServiceSchema.partial();

export const templateContentSchema = z.object({
  executiveSummary: z.string().max(10000).optional(),
  clientRequirements: z.string().max(10000).optional(),
  scopeOfWork: z.string().max(15000).optional(),
  deliverables: z.string().max(10000).optional(),
  timeline: z.string().max(2000).optional(),
  termsAndConditions: z.string().max(15000).optional(),
  defaultServiceIds: z.array(z.string()).optional(),
});

export const createProposalTemplateSchema = z.object({
  name: z.string().trim().min(1, 'Template name is required.').max(180),
  category: z.string().trim().min(1, 'Category is required.').max(120),
  description: z.string().trim().max(2000).nullable().optional(),
  templateContent: templateContentSchema.default({}),
  defaultPaymentTerms: z.string().max(5000).nullable().optional(),
  defaultValidityDays: z.coerce.number().int().min(1).max(365).default(15),
  isActive: z.boolean().default(true),
});

export const updateProposalTemplateSchema = createProposalTemplateSchema.partial();

export const updateProposalSettingsSchema = z.object({
  companyName: z.string().trim().min(1, 'Company name is required.').max(200),
  companyLogo: z.string().trim().max(500).nullable().optional(),
  companyAddress: z.string().trim().max(1000).nullable().optional(),
  companyEmail: z
    .string()
    .trim()
    .email('Invalid company email.')
    .or(z.literal(''))
    .nullable()
    .optional(),
  companyPhone: z.string().trim().max(40).nullable().optional(),
  companyWebsite: z.string().trim().max(250).nullable().optional(),
  gstin: z.string().trim().max(40).nullable().optional(),
  defaultValidityDays: z.coerce.number().int().min(1).max(365).default(15),
  defaultPaymentTerms: z.string().max(5000).nullable().optional(),
  defaultTaxEnabled: z.boolean().default(true),
  defaultTaxRate: z.coerce.number().finite().min(0).max(100).default(18),
  numberingPrefix: z
    .string()
    .trim()
    .min(1, 'Prefix is required.')
    .max(24)
    .regex(/^[A-Za-z0-9_-]+$/, 'Prefix may only contain letters, numbers, - or _.'),
  numberingFormat: z
    .string()
    .trim()
    .min(5, 'Numbering format is too short.')
    .max(60)
    .regex(/^[A-Za-z0-9_{}/-]+$/, 'Numbering format contains invalid characters.')
    .refine((val) => val.includes('{SEQ}'), {
      message: 'Numbering format must include the {SEQ} sequence token.',
    }),
  defaultTerms: z.string().max(15000).nullable().optional(),
});

export const ALLOWED_PROPOSAL_SORT_FIELDS = [
  'proposalDate',
  'validUntil',
  'grandTotal',
  'title',
  'proposalNumber',
  'createdAt',
] as const;

export const listProposalsQuerySchema = z.object({
  search: z.string().trim().max(160).optional(),
  status: z.union([proposalStatusEnum, z.literal('all')]).optional(),
  salespersonId: z.string().uuid().optional(),
  dateFrom: optionalValidDateString('dateFrom').optional(),
  dateTo: optionalValidDateString('dateTo').optional(),
  sortBy: z.enum(ALLOWED_PROPOSAL_SORT_FIELDS).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
