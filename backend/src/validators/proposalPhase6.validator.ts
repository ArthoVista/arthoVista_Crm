import { z } from 'zod';
import { MAX_DECIMAL_12_2 } from '../services/proposalFinancial.service';

export const createShareLinkSchema = z.object({
  versionNumber: z.coerce.number().int().min(1).optional(),
  expiresInDays: z.coerce.number().int().min(1).max(365).default(14),
});

export const createFollowUpSchema = z.object({
  proposalId: z.string().uuid('Valid proposalId is required.'),
  assignedToId: z.string().uuid().optional(),
  dueDate: z
    .string()
    .trim()
    .refine((v) => !Number.isNaN(Date.parse(v)), 'Valid ISO dueDate is required.'),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  notes: z.string().trim().min(1, 'Follow-up notes are required.').max(2000),
});

export const updateFollowUpSchema = z.object({
  dueDate: z
    .string()
    .trim()
    .refine((v) => !Number.isNaN(Date.parse(v)), 'Valid ISO dueDate is required.')
    .optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  status: z.enum(['pending', 'completed', 'cancelled']).optional(),
  notes: z.string().trim().min(1).max(2000).optional(),
  assignedToId: z.string().uuid().optional(),
});

export const upsertNegotiationSchema = z.object({
  status: z.enum(['open', 'awaiting_client', 'agreed', 'closed']).default('open'),
  clientRequestedAmount: z.coerce.number().finite().min(0).max(MAX_DECIMAL_12_2),
  proposedDiscountPercent: z.coerce.number().finite().min(0).max(100),
  revisedAmount: z.coerce.number().finite().min(0).max(MAX_DECIMAL_12_2),
  reason: z.string().trim().max(500).optional(),
  notes: z.string().trim().max(3000).optional(),
  historyEntry: z
    .object({
      type: z.enum([
        'client_feedback',
        'discount_discussion',
        'scope_change',
        'pricing_revision',
        'final_decision',
      ]),
      note: z.string().trim().min(1).max(1000),
      amountSnapshot: z.coerce.number().finite().min(0).max(MAX_DECIMAL_12_2).optional(),
    })
    .optional(),
});

export const dispatchMessageSchema = z.object({
  channel: z.enum(['email', 'whatsapp']),
  recipient: z.string().trim().min(3, 'Recipient is required.').max(200),
  subject: z.string().trim().max(240).optional(),
  message: z.string().trim().min(5, 'Message content is required.').max(4000),
  idempotencyKey: z
    .string()
    .trim()
    .min(8, 'Idempotency key must be at least 8 characters.')
    .max(120),
});
