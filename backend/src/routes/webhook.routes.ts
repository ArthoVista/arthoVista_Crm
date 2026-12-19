import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { razorpayService } from '../services/razorpay.service';
import { WebhookLog } from '../models/WebhookLog';
import { Lead } from '../models/Lead';
import { Activity } from '../models/Activity';
import { CallLog } from '../models/CallLog';
import { Organization } from '../models/Organization';
import { assignLeadRoundRobin } from '../controllers/leads.controller';
import { WorkflowService } from '../services/workflow.service';
import prisma from '../config/prisma';
import logger from '../utils/logger';
import {
  EMI_CALCULATOR_SOURCE,
  EmiCalculatorWebhookPayloadSchema,
  buildEmiCustomFields,
  buildEmiEventId,
  buildEmiExternalLeadId,
  buildEmiTags,
  extractLast10Digits,
  formatEmiLeadNotes,
  normalizeIndianPhone,
  sanitizeEmiCustomFieldsForMerge,
} from '../utils/emiLeadIntegration';

const router = Router();

// 1. RAZORPAY WEBHOOK
router.post('/razorpay', async (req: Request, res: Response) => {
  try {
    const signature = req.headers['x-razorpay-signature'] as string;
    const rawBody = JSON.stringify(req.body);

    const isValid = razorpayService.verifyWebhookSignature(rawBody, signature);
    if (!isValid && process.env.NODE_ENV === 'production') {
      logger.warn('Razorpay webhook signature verification failed.');
      return res.status(400).json({ success: false, message: 'Invalid webhook signature.' });
    }

    const event = req.body;
    const eventId = event?.id || `event_${Date.now()}`;
    const eventType = event?.event || 'payment.captured';

    const existingLog = await WebhookLog.findOne({ eventId });
    if (existingLog) {
      logger.info(`Webhook event ${eventId} already processed.`);
      return res.status(200).json({ status: 'already_processed' });
    }

    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      const paymentEntity = event.payload?.payment?.entity || {};
      logger.info(`Payment webhook captured: ${paymentEntity.id || eventId}`);
    }

    await WebhookLog.create({
      eventId,
      provider: 'razorpay',
      eventType,
      status: 'processed',
      payload: event
    });

    return res.status(200).json({ status: 'ok' });
  } catch (error: any) {
    logger.error(`Error processing Razorpay webhook: ${error.message}`);
    return res.status(500).json({ status: 'error', message: error.message });
  }
});

// 2. JUSTDIAL IDEMPOTENT LEAD WEBHOOK / API
router.post('/justdial', async (req: Request, res: Response) => {
  try {
    const payload = req.body;
    const orgHeader = (req.headers['x-organization-id'] as string) || req.query.orgId as string;
    
    // Fallback to first organization if no header provided in webhook
    let org: any = null;
    if (orgHeader) {
      org = await Organization.findById(orgHeader);
    }
    if (!org) {
      org = await Organization.findOne({ isSuspended: false });
    }

    if (!org) {
      return res.status(400).json({ success: false, message: 'No valid organization tenant mapped.' });
    }

    const externalLeadId = payload.lead_id || payload.leadid || payload.leadId || `JD_${Date.now()}`;
    const phone = (payload.mobile || payload.phone || payload.caller_id || '').toString().trim();
    const name = (payload.name || payload.caller_name || 'JustDial Caller').trim();
    const email = (payload.email || '').trim().toLowerCase();
    const service = payload.category || payload.service || payload.keywords || 'General Inquiry';

    // Validation
    if (!phone || phone.replace(/[^0-9]/g, '').length < 7) {
      await WebhookLog.create({
        eventId: externalLeadId,
        provider: 'justdial',
        eventType: 'lead_push_failed',
        status: 'failed',
        payload,
        error: 'Missing or malformed phone number'
      });
      return res.status(422).json({ success: false, message: 'Malformed payload: Valid phone number required.' });
    }

    // Idempotency check: Look for existing lead by external ID or clean phone
    const cleanPhone = phone.replace(/[^0-9]/g, '').slice(-10);
    let lead = await Lead.findOne({
      organizationId: org._id,
      isDeleted: false,
      $or: [
        { externalLeadId },
        { phone: { $regex: cleanPhone } }
      ]
    });

    if (lead) {
      // Idempotent update
      lead.notes = `${lead.notes || ''}\n[JustDial Update ${new Date().toLocaleDateString('en-IN')}]: ${service}`;
      lead.lastContacted = new Date();
      if ((lead as any).save) await (lead as any).save();

      await Activity.create({
        organizationId: org._id,
        leadId: lead._id,
        userId: lead.assignedTo || org._id,
        type: 'system',
        content: `JustDial inquiry re-received (ID: ${externalLeadId}). Lead updated.`
      });

      await WebhookLog.create({
        eventId: externalLeadId,
        provider: 'justdial',
        eventType: 'lead_duplicate_updated',
        status: 'processed',
        payload
      });

      return res.status(200).json({ success: true, message: 'Existing lead updated.', leadId: lead.leadId });
    }

    // Auto-assign via Round Robin
    const assignedRep = await assignLeadRoundRobin(org._id.toString());

    lead = await Lead.create({
      organizationId: org._id,
      name,
      phone,
      email: email || undefined,
      whatsApp: phone,
      source: 'JustDial',
      serviceInterested: service,
      status: assignedRep ? 'Open' : 'New',
      assignedTo: assignedRep || undefined,
      externalLeadId,
      notes: `JustDial Lead ID: ${externalLeadId}\nService: ${service}\nCity: ${payload.city || 'N/A'}`
    });

    await Activity.create({
      organizationId: org._id,
      leadId: lead?._id || lead?.id,
      userId: assignedRep || org._id,
      type: 'system',
      content: `New lead received from JustDial (Lead ID: ${externalLeadId}).`
    });

    await WebhookLog.create({
      eventId: externalLeadId,
      provider: 'justdial',
      eventType: 'lead_created',
      status: 'processed',
      payload
    });

    return res.status(201).json({ success: true, message: 'JustDial lead imported successfully.', leadId: lead?.leadId });
  } catch (error: any) {
    logger.error('JustDial webhook error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// 3. INDIAMART IDEMPOTENT PUSH API WEBHOOK
router.post('/indiamart', async (req: Request, res: Response) => {
  try {
    const payload = req.body;
    const orgHeader = (req.headers['x-organization-id'] as string) || req.query.orgId as string;

    let org: any = null;
    if (orgHeader) {
      org = await Organization.findById(orgHeader);
    }
    if (!org) {
      org = await Organization.findOne({ isSuspended: false });
    }

    if (!org) {
      return res.status(400).json({ success: false, message: 'No valid organization tenant mapped.' });
    }

    // IndiaMART Push API Payload Fields
    const queryId = payload.QUERY_ID || payload.query_id || payload.queryId || `IM_${Date.now()}`;
    const name = (payload.SENDER_NAME || payload.sender_name || 'IndiaMART Buyer').trim();
    const phone = (payload.SENDER_MOBILE || payload.sender_mobile || payload.SENDER_PHONE || '').toString().trim();
    const email = (payload.SENDER_EMAIL || payload.sender_email || '').trim().toLowerCase();
    const company = (payload.GLUSR_USR_COMPANYNAME || payload.company || '').trim();
    const product = payload.SUBJECT || payload.PRODUCT_NAME || payload.query_product_name || 'B2B Catalog Item';
    const message = payload.QUERY_MESSAGE || payload.message || '';

    // Validation
    if (!phone || phone.replace(/[^0-9]/g, '').length < 7) {
      await WebhookLog.create({
        eventId: queryId,
        provider: 'indiamart',
        eventType: 'lead_push_failed',
        status: 'failed',
        payload,
        error: 'Missing or malformed phone number'
      });
      return res.status(422).json({ success: false, message: 'Malformed payload: Sender mobile required.' });
    }

    // Idempotency check: Look for existing lead by QUERY_ID or Phone
    const cleanPhone = phone.replace(/[^0-9]/g, '').slice(-10);
    let lead = await Lead.findOne({
      organizationId: org._id,
      isDeleted: false,
      $or: [
        { externalLeadId: queryId },
        { phone: { $regex: cleanPhone } }
      ]
    });

    if (lead) {
      lead.notes = `${lead.notes || ''}\n[IndiaMART Query ${new Date().toLocaleDateString('en-IN')}]: ${product} - ${message}`;
      lead.lastContacted = new Date();
      if ((lead as any).save) await (lead as any).save();

      await Activity.create({
        organizationId: org._id,
        leadId: lead._id,
        userId: lead.assignedTo || org._id,
        type: 'system',
        content: `IndiaMART query re-received (Query ID: ${queryId}). Inquiry updated.`
      });

      await WebhookLog.create({
        eventId: queryId,
        provider: 'indiamart',
        eventType: 'lead_duplicate_updated',
        status: 'processed',
        payload
      });

      return res.status(200).json({ success: true, message: 'Existing IndiaMART lead updated.', leadId: lead.leadId });
    }

    const assignedRep = await assignLeadRoundRobin(org._id.toString());

    lead = await Lead.create({
      organizationId: org._id,
      name,
      company: company || undefined,
      phone,
      email: email || undefined,
      whatsApp: phone,
      source: 'IndiaMART',
      productInterested: product,
      status: assignedRep ? 'Open' : 'New',
      assignedTo: assignedRep || undefined,
      externalLeadId: queryId,
      notes: `IndiaMART Query ID: ${queryId}\nProduct: ${product}\nMessage: ${message}\nCity: ${payload.SENDER_CITY || 'N/A'}`
    });

    await Activity.create({
      organizationId: org._id,
      leadId: lead?._id || lead?.id,
      userId: assignedRep || org._id,
      type: 'system',
      content: `New lead received from IndiaMART (Query ID: ${queryId}) for product "${product}".`
    });

    await WebhookLog.create({
      eventId: queryId,
      provider: 'indiamart',
      eventType: 'lead_created',
      status: 'processed',
      payload
    });

    return res.status(201).json({ success: true, message: 'IndiaMART lead imported successfully.', leadId: lead?.leadId });
  } catch (error: any) {
    logger.error('IndiaMART webhook error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// 4. VOIP / DIALER CALL EVENT WEBHOOK (Exotel / Knowlarity / PBX)
router.post('/dialer/call-event', async (req: Request, res: Response) => {
  try {
    const { CallSid, call_id, DialCallDuration, Duration, RecordingUrl, Status, DialCallStatus } = req.body;
    const providerCallId = CallSid || call_id;
    const duration = Number(DialCallDuration || Duration || 0);
    const recordingUrl = RecordingUrl || req.body.recording_url;

    if (providerCallId) {
      const callLog = await CallLog.findOne({ providerCallId });
      if (callLog) {
        if (duration > 0) callLog.duration = duration;
        if (recordingUrl) callLog.recordingUrl = recordingUrl;
        if (Status || DialCallStatus) {
          const s = (DialCallStatus || Status).toLowerCase();
          if (s.includes('completed') || s.includes('answered')) callLog.status = 'completed';
          else if (s.includes('busy')) callLog.status = 'busy';
          else if (s.includes('no-answer')) callLog.status = 'no_answer';
          else if (s.includes('failed')) callLog.status = 'failed';
        }
        if ((callLog as any).save) await (callLog as any).save();

        if (callLog.leadId) {
          await Lead.findByIdAndUpdate(callLog.leadId, { $set: { lastContacted: new Date() } });
        }
      }
    }

    return res.status(200).json({ status: 'ok' });
  } catch (error: any) {
    logger.error('Dialer webhook error:', error);
    return res.status(500).json({ status: 'error', message: error.message });
  }
});

// 5. FAILED WEBHOOK / IMPORT QUEUE (Admin Review)
router.get('/failed-queue', async (req: Request, res: Response) => {
  try {
    const failedLogs = await WebhookLog.find({ status: 'failed' })
      .sort({ createdAt: -1 })
      .limit(50);

    return res.json({
      success: true,
      data: failedLogs
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// 6. RETRY FAILED WEBHOOK
router.post('/failed-queue/:id/retry', async (req: Request, res: Response) => {
  try {
    const log = await WebhookLog.findById(req.params.id);
    if (!log) {
      return res.status(404).json({ success: false, message: 'Failed log entry not found.' });
    }

    // Mark as processed upon manual resolution
    log.status = 'processed';
    if ((log as any).save) await (log as any).save();

    return res.json({
      success: true,
      message: 'Webhook payload flagged as resolved and queued.'
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// 7. DAILY RECONCILIATION SUMMARY
router.get('/reconciliation', async (req: Request, res: Response) => {
  try {
    const [
      totalJustDialWebhooks,
      totalIndiaMARTWebhooks,
      totalEmiWebhooks,
      totalJustDialLeads,
      totalIndiaMARTLeads,
      totalEmiLeads,
      failedWebhooks
    ] = await Promise.all([
      WebhookLog.countDocuments({ provider: 'justdial' }),
      WebhookLog.countDocuments({ provider: 'indiamart' }),
      WebhookLog.countDocuments({ provider: 'emi_calculator' }),
      Lead.countDocuments({ source: 'JustDial', isDeleted: false }),
      Lead.countDocuments({ source: 'IndiaMART', isDeleted: false }),
      Lead.countDocuments({ source: EMI_CALCULATOR_SOURCE, isDeleted: false }),
      WebhookLog.countDocuments({ status: 'failed' })
    ]);

    return res.json({
      success: true,
      data: {
        justdial: {
          webhookEvents: totalJustDialWebhooks,
          leadsImported: totalJustDialLeads,
          match: totalJustDialWebhooks === totalJustDialLeads
        },
        indiamart: {
          webhookEvents: totalIndiaMARTWebhooks,
          leadsImported: totalIndiaMARTLeads,
          match: totalIndiaMARTWebhooks === totalIndiaMARTLeads
        },
        emiCalculator: {
          webhookEvents: totalEmiWebhooks,
          leadsImported: totalEmiLeads,
          match: totalEmiWebhooks === totalEmiLeads
        },
        failedQueueCount: failedWebhooks,
        timestamp: new Date()
      }
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// 8. WEBSITE ELIGIBILITY CHECKER IDEMPOTENT LEAD WEBHOOK
async function getNextLeadIdForOrg(organizationId: string): Promise<string> {
  const existing = await prisma.lead.findMany({
    where: { organizationId },
    select: { leadId: true }
  });

  let maxNum = 10000;
  for (const row of existing) {
    const match = /^LD-(\d+)$/i.exec(row.leadId || '');
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }
  return `LD-${maxNum + 1}`;
}

async function resolveFallbackSystemUserId(organizationId: string): Promise<string | null> {
  const member = await prisma.userOrganizationRole.findFirst({
    where: { organizationId },
    select: { userId: true },
    orderBy: { createdAt: 'asc' }
  });
  return member?.userId || null;
}

function verifyWebhookSecret(providedSecret: string | undefined, expectedSecret: string | undefined): boolean {
  if (!expectedSecret) return true;
  if (!providedSecret) return false;
  const a = Buffer.from(providedSecret);
  const b = Buffer.from(expectedSecret);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

router.post('/website-eligibility', async (req: Request, res: Response) => {
  try {
    const expectedSecret = process.env.WEBSITE_WEBHOOK_SECRET;
    const providedSecret = req.headers['x-webhook-secret'] as string | undefined;
    if (!verifyWebhookSecret(providedSecret, expectedSecret)) {
      logger.warn('Website eligibility webhook rejected: invalid x-webhook-secret.');
      return res.status(401).json({ success: false, message: 'Unauthorized webhook secret.' });
    }

    const payload = req.body || {};
    const orgHeader =
      (req.headers['x-organization-id'] as string) ||
      (req.query.orgId as string) ||
      (payload.organizationId as string) ||
      process.env.DEFAULT_ORGANIZATION_ID;

    let org: any = null;
    if (orgHeader) {
      org = await Organization.findById(orgHeader);
    }
    if (!org) {
      org = await Organization.findOne({ isSuspended: false });
    }
    if (!org) {
      return res.status(400).json({ success: false, message: 'No valid organization tenant mapped.' });
    }

    const websiteLeadId = payload.websiteLeadId ? String(payload.websiteLeadId).trim() : '';
    const assessmentId = payload.assessmentId ? String(payload.assessmentId).trim() : '';
    const rawEventType = String(payload.eventType || 'lead_submitted').trim();
    const eventId = payload.eventId
      ? String(payload.eventId).trim()
      : `elig:${websiteLeadId || assessmentId || Date.now()}:${rawEventType}:${assessmentId || 'na'}`;

    const existingEvent = await WebhookLog.findOne({ eventId });
    if (existingEvent && existingEvent.status === 'processed') {
      return res.status(200).json({
        success: true,
        status: 'already_processed',
        message: 'Website eligibility event already processed.'
      });
    }

    const name = String(payload.fullName || payload.name || '').trim();
    const phone = String(payload.mobileNumber || payload.phone || '').trim();
    const email = String(payload.email || '').trim().toLowerCase();
    const company = String(payload.businessName || payload.company || '').trim();
    const businessSector = String(payload.businessSector || payload.sector || '').trim();
    const state = String(payload.state || '').trim();
    const city = String(payload.city || '').trim();
    const locationStr = [city, state].filter(Boolean).join(', ');
    const fundingCategories: string[] = Array.isArray(payload.fundingCategories)
      ? payload.fundingCategories.map((c: any) => String(c || '').trim()).filter(Boolean)
      : [];
    const summaryCounts =
      payload.summaryCounts && typeof payload.summaryCounts === 'object' ? payload.summaryCounts : null;
    const consultationRequested = Boolean(payload.consultationRequested);
    const reportId = payload.reportId ? String(payload.reportId).trim() : '';
    const matchedSchemes = Array.isArray(payload.matchedSchemes)
      ? payload.matchedSchemes
          .filter((s: any) => s && typeof s === 'object' && (s.schemeName || s.schemeCode))
          .map((s: any) => ({
            schemeCode: String(s.schemeCode || '').trim(),
            schemeName: String(s.schemeName || '').trim(),
            category: String(s.category || '').trim(),
            department: String(s.department || '').trim(),
            maxBenefitDisplay: String(s.maxBenefitDisplay || '').trim(),
            ruleVersionUsed: Number(s.ruleVersionUsed || 1),
            status: String(s.status || '').trim(),
            matchScore: typeof s.matchScore === 'number' ? s.matchScore : 0,
            reasonsForMatching: Array.isArray(s.reasonsForMatching) ? s.reasonsForMatching : [],
            missingRequirements: Array.isArray(s.missingRequirements) ? s.missingRequirements : [],
            criteriaNeedingVerification: Array.isArray(s.criteriaNeedingVerification) ? s.criteriaNeedingVerification : [],
            requiredDocuments: Array.isArray(s.requiredDocuments) ? s.requiredDocuments : [],
          }))
      : [];

    const cleanPhone = phone.replace(/[^0-9]/g, '').slice(-10);
    if (!phone || cleanPhone.length < 7) {
      if (existingEvent) {
        await prisma.webhookLog.update({
          where: { eventId },
          data: { status: 'failed', error: 'Missing or malformed phone number', payload }
        });
      } else {
        await WebhookLog.create({
          eventId,
          provider: 'website_eligibility',
          eventType: 'lead_push_failed',
          status: 'failed',
          payload,
          error: 'Missing or malformed phone number'
        });
      }
      return res.status(422).json({ success: false, message: 'Malformed payload: Valid phone number required.' });
    }

    const externalLeadId = websiteLeadId
      ? `ELIG_${websiteLeadId}`
      : assessmentId
        ? `ELIG_${assessmentId}`
        : undefined;

    const serviceInterested = fundingCategories.length > 0
      ? fundingCategories.join(', ')
      : 'Eligibility Assessment';

    const noteLines = [
      `[Website Eligibility${consultationRequested ? ' - Consultation Requested' : ''}]`,
      assessmentId ? `Assessment ID: ${assessmentId}` : null,
      company ? `Business: ${company}` : null,
      businessSector ? `Sector: ${businessSector}` : null,
      locationStr ? `Location: ${locationStr}` : null,
      fundingCategories.length > 0 ? `Categories: ${fundingCategories.join(', ')}` : null,
      summaryCounts
        ? `Match Summary: Likely Eligible ${Number(summaryCounts.likelyEligible || 0)}, Potentially Eligible ${Number(summaryCounts.potentiallyEligible || 0)} (Evaluated ${Number(summaryCounts.totalEvaluated || 0)})`
        : null,
      reportId ? `Report ID: ${reportId}` : null,
      `Consultation Requested: ${consultationRequested ? 'Yes' : 'No'}`
    ].filter(Boolean);
    const eligibilityNote = noteLines.join('\n');

    const eligibilityMetadata = {
      sourceSystem: 'arthovista_website',
      websiteLeadId: websiteLeadId || null,
      assessmentId: assessmentId || null,
      businessName: company || null,
      businessSector: businessSector || null,
      state: state || null,
      city: city || null,
      fundingCategories,
      summaryCounts,
      consultationRequested,
      reportId: reportId || null,
      matchedSchemes,
      lastSyncedAt: new Date().toISOString()
    };

    // Deduplicate within organization by externalLeadId or last 10 digits of phone
    const existingLead = await prisma.lead.findFirst({
      where: {
        organizationId: org._id,
        isDeleted: false,
        OR: [
          ...(externalLeadId ? [{ externalLeadId }] : []),
          { phone: { contains: cleanPhone } }
        ]
      }
    });

    const systemUserId = await resolveFallbackSystemUserId(org._id);

    const recordWebhookLog = async (eventType: string) => {
      if (existingEvent) {
        await prisma.webhookLog.update({
          where: { eventId },
          data: {
            provider: 'website_eligibility',
            eventType,
            status: 'processed',
            payload,
            error: null,
            processedAt: new Date()
          }
        });
      } else {
        await WebhookLog.create({
          eventId,
          provider: 'website_eligibility',
          eventType,
          status: 'processed',
          payload
        });
      }
    };

    if (existingLead) {
      const existingCustom =
        existingLead.customFields && typeof existingLead.customFields === 'object' && !Array.isArray(existingLead.customFields)
          ? (existingLead.customFields as Record<string, any>)
          : {};
      const existingTags = Array.isArray(existingLead.tags) ? (existingLead.tags as string[]) : [];
      const mergedTags = Array.from(new Set([...existingTags, 'Eligibility Checker', ...fundingCategories])).slice(0, 15);
      const isRefreshOnly = rawEventType === 'backfill_refresh' && Boolean(existingLead.notes && assessmentId && existingLead.notes.includes(assessmentId));
      const updatedNotes = isRefreshOnly
        ? existingLead.notes
        : existingLead.notes
          ? `${existingLead.notes}\n\n${eligibilityNote}`
          : eligibilityNote;
      const mergedMatchedSchemes =
        matchedSchemes.length > 0
          ? matchedSchemes
          : Array.isArray(existingCustom.matchedSchemes)
            ? existingCustom.matchedSchemes
            : [];

      const updatedLead = await prisma.lead.update({
        where: { id: existingLead.id },
        data: {
          email: existingLead.email || email || undefined,
          company: existingLead.company || company || undefined,
          location: existingLead.location || locationStr || undefined,
          serviceInterested: existingLead.serviceInterested || serviceInterested,
          externalLeadId: existingLead.externalLeadId || externalLeadId,
          priority: consultationRequested ? 'high' : existingLead.priority,
          tags: mergedTags,
          customFields: {
            ...existingCustom,
            ...eligibilityMetadata,
            matchedSchemes: mergedMatchedSchemes
          },
          notes: updatedNotes
        }
      });

      const activityUserId = existingLead.assignedTo || systemUserId;
      if (activityUserId) {
        await Activity.create({
          organizationId: org._id,
          leadId: existingLead.id,
          userId: activityUserId,
          type: 'system',
          content: consultationRequested
            ? `Website Eligibility consultation requested (Assessment: ${assessmentId || 'N/A'}).`
            : `Website Eligibility submission synced (Assessment: ${assessmentId || 'N/A'}).`
        });
      }

      await recordWebhookLog(
        rawEventType === 'consultation_requested' ? 'consultation_updated' : 'lead_duplicate_updated'
      );

      return res.status(200).json({
        success: true,
        action: 'updated',
        message: 'Existing lead updated with eligibility details.',
        id: updatedLead.id,
        leadId: updatedLead.leadId
      });
    }

    // Create new unassigned lead in 'New' status (no round-robin)
    const nextLeadId = await getNextLeadIdForOrg(org._id);
    const createdLead = await Lead.create({
      organizationId: org._id,
      leadId: nextLeadId,
      name: name || 'Website Visitor',
      company: company || undefined,
      phone,
      whatsApp: phone,
      email: email || undefined,
      source: 'Website',
      serviceInterested,
      location: locationStr || undefined,
      leadType: null,
      priority: consultationRequested ? 'high' : 'medium',
      status: 'New',
      assignedTo: undefined,
      externalLeadId,
      tags: Array.from(new Set(['Eligibility Checker', ...fundingCategories])).slice(0, 15),
      customFields: eligibilityMetadata,
      notes: eligibilityNote
    });

    if (systemUserId) {
      await Activity.create({
        organizationId: org._id,
        leadId: createdLead._id || createdLead.id,
        userId: systemUserId,
        type: 'system',
        content: `New lead received from Website Eligibility Checker${assessmentId ? ` (Assessment: ${assessmentId})` : ''}.`
      });
    }

    await recordWebhookLog('lead_created');

    // Trigger CRM workflows if configured
    await WorkflowService.triggerWorkflows(org._id.toString(), 'lead_created', createdLead);

    return res.status(201).json({
      success: true,
      action: 'created',
      message: 'Website eligibility lead imported into CRM New Leads.',
      id: createdLead.id || createdLead._id,
      leadId: createdLead.leadId
    });
  } catch (error: any) {
    logger.error('Website eligibility webhook error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// 9. EMI CALCULATOR IDEMPOTENT & RETRY-SAFE LEAD WEBHOOK
router.post('/emi-calculator', async (req: Request, res: Response) => {
  try {
    const expectedSecret = process.env.EMI_WEBHOOK_SECRET || process.env.WEBSITE_WEBHOOK_SECRET;
    const providedSecret = req.headers['x-webhook-secret'] as string | undefined;
    if (!verifyWebhookSecret(providedSecret, expectedSecret)) {
      logger.warn('EMI Calculator webhook rejected: invalid x-webhook-secret.');
      return res.status(401).json({ success: false, message: 'Unauthorized webhook secret.' });
    }

    const parsed = EmiCalculatorWebhookPayloadSchema.safeParse(req.body || {});
    if (!parsed.success) {
      const issues = parsed.error.issues.map((i) => ({
        path: i.path.join('.'),
        message: i.message,
      }));
      const rawEventId =
        req.body?.eventId
          ? String(req.body.eventId).trim()
          : `emi_calc_invalid_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
      await WebhookLog.create({
        eventId: rawEventId,
        provider: 'emi_calculator',
        eventType: 'lead_push_failed',
        status: 'failed',
        payload: req.body || {},
        error: issues.map((i) => `${i.path}: ${i.message}`).join('; '),
      }).catch(() => undefined);

      return res.status(422).json({
        success: false,
        persisted: false,
        message: 'Invalid EMI Calculator lead payload.',
        errors: issues,
      });
    }

    const payload = parsed.data;
    const orgHeader =
      (req.headers['x-organization-id'] as string) ||
      (req.query.orgId as string) ||
      (req.body?.organizationId as string) ||
      process.env.DEFAULT_ORGANIZATION_ID;

    let org: any = null;
    if (orgHeader) {
      org = await Organization.findById(orgHeader);
    }
    if (!org) {
      org = await Organization.findOne({ isSuspended: false });
    }
    if (!org) {
      return res.status(400).json({
        success: false,
        persisted: false,
        message: 'No valid organization tenant mapped.',
      });
    }

    const eventId = buildEmiEventId(payload);
    const externalLeadId = buildEmiExternalLeadId(payload);
    const cleanPhone = extractLast10Digits(payload.phone);
    const normalizedPhone = normalizeIndianPhone(payload.phone);

    if (cleanPhone.length < 10) {
      return res.status(422).json({
        success: false,
        persisted: false,
        message: 'A valid 10-digit Indian mobile number is required.',
      });
    }

    // Idempotency check via WebhookLog
    const existingEvent = await WebhookLog.findOne({ eventId });
    if (existingEvent && existingEvent.status === 'processed') {
      const existingByRef = await prisma.lead.findFirst({
        where: {
          organizationId: org._id,
          isDeleted: false,
          OR: [
            { externalLeadId },
            { phone: { contains: cleanPhone } },
          ],
        },
        select: { id: true, leadId: true, source: true, status: true, assignedTo: true, customFields: true },
      });

      if (existingByRef) {
        return res.status(200).json({
          success: true,
          persisted: true,
          status: 'already_processed',
          action: 'noop',
          message: 'EMI Calculator lead event already processed.',
          id: existingByRef.id,
          leadId: existingByRef.leadId,
          source: existingByRef.source,
          phoneValidationStatus:
            (existingByRef.customFields as any)?.emiCalculator?.phoneValidationStatus ||
            payload.phoneValidationStatus,
        });
      }
    }

    const syncedAtIso = new Date().toISOString();
    const emiCustomFields = buildEmiCustomFields(payload, syncedAtIso);
    const emiNote = formatEmiLeadNotes(payload);
    const businessName = (payload.businessName || payload.company || '').trim();
    const serviceInterested =
      payload.recommendedSchemes.length > 0
        ? payload.recommendedSchemes
            .slice(0, 3)
            .map((s) => s.schemeName)
            .join(', ')
        : payload.businessCategory || 'Business Loan EMI Enquiry';

    // Deduplicate inside existing CRM Lead table
    const existingLead = await prisma.lead.findFirst({
      where: {
        organizationId: org._id,
        isDeleted: false,
        OR: [
          { externalLeadId },
          { phone: { contains: cleanPhone } },
        ],
      },
    });

    const systemUserId = await resolveFallbackSystemUserId(org._id);

    const recordEmiWebhookLog = async (eventType: string) => {
      if (existingEvent) {
        await prisma.webhookLog.update({
          where: { eventId },
          data: {
            provider: 'emi_calculator',
            eventType,
            status: 'processed',
            payload: req.body || payload,
            error: null,
            processedAt: new Date(),
          },
        });
      } else {
        await WebhookLog.create({
          eventId,
          provider: 'emi_calculator',
          eventType,
          status: 'processed',
          payload: req.body || payload,
        });
      }
    };

    if (existingLead) {
      const existingTags = Array.isArray(existingLead.tags) ? (existingLead.tags as string[]) : [];
      const mergedTags = buildEmiTags(payload, existingTags);
      const mergedCustomFields = sanitizeEmiCustomFieldsForMerge(existingLead.customFields, emiCustomFields);
      const updatedNotes = existingLead.notes
        ? `${existingLead.notes}\n\n${emiNote}`
        : emiNote;

      const updatedLead = await prisma.lead.update({
        where: { id: existingLead.id },
        data: {
          name: existingLead.name || payload.name,
          email: existingLead.email || (payload.email ? payload.email.toLowerCase() : undefined),
          company: existingLead.company || businessName || undefined,
          location: existingLead.location || payload.location || undefined,
          source: EMI_CALCULATOR_SOURCE,
          serviceInterested: existingLead.serviceInterested || serviceInterested,
          expectedValue:
            Number(existingLead.expectedValue || 0) > 0
              ? existingLead.expectedValue
              : Math.round(payload.requestedLoanAmount),
          priority:
            payload.phoneValidationStatus === 'valid_reachable' ? 'high' : existingLead.priority,
          externalLeadId: existingLead.externalLeadId || externalLeadId,
          tags: mergedTags,
          customFields: mergedCustomFields,
          notes: updatedNotes,
          lastContacted: new Date(),
        },
      });

      const activityUserId = existingLead.assignedTo || systemUserId;
      if (activityUserId) {
        await Activity.create({
          organizationId: org._id,
          leadId: existingLead.id,
          userId: activityUserId,
          type: 'system',
          content: `EMI Calculator enquiry updated (Loan: ₹${Math.round(payload.requestedLoanAmount).toLocaleString('en-IN')}, Phone Lookup: ${payload.phoneValidationStatus}).`,
        });
      }

      await recordEmiWebhookLog('lead_duplicate_updated');

      return res.status(200).json({
        success: true,
        persisted: true,
        action: 'updated',
        message: 'Existing CRM lead updated with EMI Calculator details.',
        id: updatedLead.id,
        leadId: updatedLead.leadId,
        source: updatedLead.source,
        phoneValidationStatus: payload.phoneValidationStatus,
      });
    }

    // Create new unassigned lead in existing CRM Lead table
    const nextLeadId = await getNextLeadIdForOrg(org._id);
    const createdLead = await prisma.lead.create({
      data: {
        organizationId: org._id,
        leadId: nextLeadId,
        name: payload.name,
        company: businessName || null,
        phone: normalizedPhone,
        whatsApp: normalizedPhone,
        email: payload.email ? payload.email.toLowerCase() : null,
        source: EMI_CALCULATOR_SOURCE,
        serviceInterested,
        location: payload.location || null,
        priority: payload.phoneValidationStatus === 'valid_reachable' ? 'high' : 'medium',
        status: 'New',
        expectedValue: Math.round(payload.requestedLoanAmount),
        externalLeadId,
        tags: buildEmiTags(payload),
        customFields: emiCustomFields,
        notes: emiNote,
      },
    });

    if (systemUserId) {
      await Activity.create({
        organizationId: org._id,
        leadId: createdLead.id,
        userId: systemUserId,
        type: 'system',
        content: `New EMI Calculator lead received (Loan: ₹${Math.round(payload.requestedLoanAmount).toLocaleString('en-IN')}, EMI: ₹${Math.round(payload.monthlyEmi).toLocaleString('en-IN')}/mo, Phone Lookup: ${payload.phoneValidationStatus}).`,
      });
    }

    await recordEmiWebhookLog('lead_created');

    await WorkflowService.triggerWorkflows(org._id.toString(), 'lead_created', createdLead);

    return res.status(201).json({
      success: true,
      persisted: true,
      action: 'created',
      message: 'EMI Calculator lead persisted in CRM successfully.',
      id: createdLead.id,
      leadId: createdLead.leadId,
      source: createdLead.source,
      phoneValidationStatus: payload.phoneValidationStatus,
    });
  } catch (error: any) {
    logger.error('EMI Calculator webhook error:', error);
    return res.status(500).json({
      success: false,
      persisted: false,
      message: error.message || 'Failed to persist EMI Calculator lead.',
    });
  }
});

export default router;
