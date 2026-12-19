import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import {
  Plus, Search, Users, AlertCircle, Phone,
  MessageSquare, Mail, Send, X,
  ArrowRightLeft, Tag, Trash2, Eye,
  CheckCircle2, Loader2, Clock,
  Sparkles, Trophy, XCircle, PhoneCall, Check,
  Zap, Target, FileText, Receipt
} from 'lucide-react';
import { PipelineStatusDropdown } from '../../components/PipelineStatusDropdown';

interface LeadsListProps {
  defaultMode?: 'all' | 'today' | 'open' | 'followup' | 'converted' | 'lost';
}

const convertTimeTo24 = (timeStr: string = '11:00 AM') => {
  const parts = timeStr.trim().split(' ');
  const time = parts[0] || '11:00';
  const modifier = (parts[1] || 'AM').toUpperCase();
  let [hours, minutes] = time.split(':');
  let h = parseInt(hours, 10);
  if (modifier === 'PM' && h < 12) h += 12;
  if (modifier === 'AM' && h === 12) h = 0;
  return `${String(h).padStart(2, '0')}:${(minutes || '00').padStart(2, '0')}`;
};

export const LeadsList: React.FC<LeadsListProps> = ({ defaultMode }) => {
  const queryClient = useQueryClient();
  const location = useLocation();
  const { user, organizations, activeOrganizationId } = useAuthStore();
  const activeOrg = organizations.find(org => org.id === activeOrganizationId) || organizations[0];
  const activeRole = activeOrg?.role || (['shivam.arthaventures@gmail.com', 'shivamthakur12012@gmail.com'].includes(user?.email || '') ? 'Admin' : 'Sale Executive');
  const isAdmin = ['Admin', 'Super Admin'].includes(activeRole) || ['shivam.arthaventures@gmail.com', 'shivamthakur12012@gmail.com'].includes(user?.email || '');
  const isManager = isAdmin || activeRole === 'Manager';
  const isPrivileged = isManager;

  // Detect mode from prop or URL path
  const currentMode = defaultMode || (
    location.pathname.includes('today') ? 'today' :
      location.pathname.includes('open-leads') ? 'open' :
        location.pathname.includes('follow') ? 'followup' :
          location.pathname.includes('converted-leads') ? 'converted' :
            location.pathname.includes('lost-leads') ? 'lost' : 'all'
  );

  const isLeadsMode = ['all', 'today', 'open'].includes(currentMode);

  // Show payment columns in converted pipeline (visible to assigned employees, finance, operation, and management)
  const showPaymentColumns = currentMode === 'converted';


  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [unassignedOnly, setUnassignedOnly] = useState(false);
  const [subFilter, setSubFilter] = useState<string>(() => {
    if (location.pathname.includes('today') || defaultMode === 'today') return 'new';
    return 'all';
  });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [selectedLeads, setSelectedLeads] = useState<string[]>([]);

  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [bulkAssignModal, setBulkAssignModal] = useState(false);
  const [targetRepId, setTargetRepId] = useState('');

  // Quick-Add Lead form state
  const [newName, setNewName] = useState('');
  const [newCompany, setNewCompany] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newSource, setNewSource] = useState('Website');
  const [newService, setNewService] = useState('');
  const [newAssignedTo, setNewAssignedTo] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [duplicateWarning, setDuplicateWarning] = useState<any>(null);

  // WhatsApp & Email Quick Dispatch Modal state
  const [selectedLeadForAction, setSelectedLeadForAction] = useState<any>(null);
  const [activeActionModal, setActiveActionModal] = useState<'whatsapp' | 'email' | null>(null);
  const [waTemplate, setWaTemplate] = useState('quotation_followup');
  const [waCustomMessage, setWaCustomMessage] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [emailSuccessMsg, setEmailSuccessMsg] = useState<string | null>(null);
  const [emailErrorMsg, setEmailErrorMsg] = useState<string | null>(null);

  // Quick Call Outcome & Follow-Up Modal state
  const [callModalLead, setCallModalLead] = useState<any>(null);
  const [callOutcome, setCallOutcome] = useState<string>('No Answer');
  const [callFollowUpDate, setCallFollowUpDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  });
  const [callFollowUpTime, setCallFollowUpTime] = useState<string>('11:00 AM');
  const [callNotes, setCallNotes] = useState<string>('No answer, rang full.');
  const [autoSendWhatsAppPing, setAutoSendWhatsAppPing] = useState<boolean>(false);
  const [callSuccessFeedback, setCallSuccessFeedback] = useState<string | null>(null);

  // Quick Direct Schedule Follow-Up Modal state
  const [scheduleModalLead, setScheduleModalLead] = useState<any>(null);
  const [directFollowUpDate, setDirectFollowUpDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  });
  const [directFollowUpTime, setDirectFollowUpTime] = useState<string>('11:00 AM');
  const [directFollowUpPurpose, setDirectFollowUpPurpose] = useState<string>('Follow-up Discussion');
  const [directFollowUpChannel, setDirectFollowUpChannel] = useState<'phone' | 'whatsapp' | 'email'>('phone');
  const [scheduleSuccessFeedback, setScheduleSuccessFeedback] = useState<string | null>(null);
  const [eligibilityModalLead, setEligibilityModalLead] = useState<any>(null);
  const [eligibilityModalLoading, setEligibilityModalLoading] = useState(false);
  const [emiModalLead, setEmiModalLead] = useState<any>(null);

  const hasEmiCalculatorData = (lead: any) => {
    if (!lead) return false;
    const cf = lead.customFields;
    return Boolean(
      lead.source === 'EMI_CALCULATOR' ||
      (cf && typeof cf === 'object' && (cf.sourceSystem === 'emi_calculator' || cf.emiCalculator))
    );
  };

  const handleOpenEmiModal = async (lead: any) => {
    setEmiModalLead(lead);
    try {
      const res = await api.get(`/leads/${lead._id}`);
      const freshLead = res.data?.data?.lead;
      if (freshLead) {
        setEmiModalLead((prev: any) => (prev && prev._id === lead._id ? freshLead : prev));
      }
    } catch {
      // Keep cached lead data if refresh fails
    }
  };

  const handleOpenEligibilityModal = async (lead: any) => {
    setEligibilityModalLead(lead);
    const existingSchemes = lead?.customFields?.matchedSchemes;
    if (!Array.isArray(existingSchemes) || existingSchemes.length === 0) {
      setEligibilityModalLoading(true);
    }
    try {
      const res = await api.get(`/leads/${lead._id}`);
      const freshLead = res.data?.data?.lead;
      if (freshLead) {
        setEligibilityModalLead((prev: any) => (prev && prev._id === lead._id ? freshLead : prev));
      }
    } catch {
      // Keep cached lead data if background refresh fails
    } finally {
      setEligibilityModalLoading(false);
    }
  };

  const hasEligibilityData = (lead: any) => {
    const cf = lead?.customFields;
    if (!cf || typeof cf !== 'object') return false;
    return Boolean(
      cf.sourceSystem === 'arthovista_website' ||
      cf.assessmentId ||
      (Array.isArray(cf.matchedSchemes) && cf.matchedSchemes.length > 0)
    );
  };

  // Helpers for date presets
  const getTomorrowDate = () => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  };

  const getTodayDate = () => {
    return new Date().toISOString().split('T')[0];
  };

  const getInDaysDate = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().split('T')[0];
  };

  const handleOpenCallModal = (lead: any) => {
    setCallModalLead(lead);
    setCallOutcome('No Answer');
    setCallFollowUpDate(getTomorrowDate());
    setCallFollowUpTime('11:00 AM');
    setCallNotes('No answer, rang full.');
    setAutoSendWhatsAppPing(false);
    setCallSuccessFeedback(null);
  };

  const handleOpenScheduleModal = (lead: any) => {
    setScheduleModalLead(lead);
    setDirectFollowUpDate(lead.nextFollowUp ? new Date(lead.nextFollowUp).toISOString().split('T')[0] : getTomorrowDate());
    setDirectFollowUpTime('11:00 AM');
    setDirectFollowUpPurpose('Follow-up Discussion');
    setDirectFollowUpChannel('phone');
    setScheduleSuccessFeedback(null);
  };

  // 1. Log Call Outcome & Follow-Up Mutation
  const logCallAndFollowUpMutation = useMutation({
    mutationFn: async (payload: {
      leadId: string;
      phoneNumber: string;
      outcome: string;
      notes: string;
      nextFollowUpDate?: string;
      nextFollowUpTime?: string;
      autoSendWhatsApp?: boolean;
      leadName?: string;
    }) => {
      let nextDateTime: string | undefined = undefined;
      if (payload.nextFollowUpDate) {
        const time24 = convertTimeTo24(payload.nextFollowUpTime || '11:00 AM');
        nextDateTime = `${payload.nextFollowUpDate}T${time24}:00.000Z`;
      }

      await api.post('/outreach/calls/manual', {
        leadId: payload.leadId,
        phoneNumber: payload.phoneNumber,
        direction: 'outbound',
        duration: ['No Answer', 'Busy', 'Switched Off'].includes(payload.outcome) ? 0 : 45,
        outcome: payload.outcome,
        notes: payload.notes || `Call logged with outcome: ${payload.outcome}`,
        nextFollowUpDate: nextDateTime,
        nextFollowUpChannel: 'phone',
        nextFollowUpPurpose: `Follow-up after ${payload.outcome}`
      });

      const leadUpdate: any = {};
      if (nextDateTime) {
        leadUpdate.nextFollowUp = nextDateTime;
      }
      if (payload.outcome === 'Converted') {
        leadUpdate.status = 'Converted';
      }
      if (Object.keys(leadUpdate).length > 0) {
        await api.put(`/leads/${payload.leadId}`, leadUpdate);
      }

      if (payload.autoSendWhatsApp) {
        try {
          const msg = `Hi ${payload.leadName || ''}, tried calling you regarding your inquiry with Artho Vista. Please let us know a suitable time to connect. Thanks!`;
          await api.post('/outreach/whatsapp/send', {
            leadId: payload.leadId,
            phone: payload.phoneNumber,
            message: msg
          });
        } catch (e) {
          // ignore if whatsapp isn't connected
        }
      }

      return { success: true };
    },
    onSuccess: () => {
      setCallSuccessFeedback('Call outcome logged & next follow-up saved!');
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['followups-planner'] });
      queryClient.invalidateQueries({ queryKey: ['calls-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      setTimeout(() => {
        setCallSuccessFeedback(null);
        setCallModalLead(null);
      }, 1000);
    }
  });

  // 2. Direct Schedule Follow-Up Mutation
  const directScheduleFollowUpMutation = useMutation({
    mutationFn: async (payload: {
      leadId: string;
      date: string;
      time: string;
      channel: string;
      purpose: string;
    }) => {
      const res = await api.post('/outreach/followups', {
        leadId: payload.leadId,
        date: payload.date,
        time: payload.time,
        channel: payload.channel,
        purpose: payload.purpose,
        notes: `Scheduled ${payload.channel.toUpperCase()} follow-up (${payload.purpose})`
      });

      const time24 = convertTimeTo24(payload.time || '11:00 AM');
      const nextDateTime = `${payload.date}T${time24}:00.000Z`;
      await api.put(`/leads/${payload.leadId}`, { nextFollowUp: nextDateTime });

      return res.data;
    },
    onSuccess: () => {
      setScheduleSuccessFeedback('Follow-up scheduled successfully!');
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['followups-planner'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      setTimeout(() => {
        setScheduleSuccessFeedback(null);
        setScheduleModalLead(null);
      }, 1000);
    }
  });

  // Dispatch Email Mutation (MailerCloud SMTP Integration)
  const sendEmailMutation = useMutation({
    mutationFn: async (payload: { to: string; subject: string; text?: string; leadId?: string }) => {
      const res = await api.post('/outreach/email/send', payload);
      return res.data;
    },
    onSuccess: (data) => {
      if (data.success) {
        setEmailSuccessMsg(data.message || 'Email dispatched successfully!');
        setEmailErrorMsg(null);
        queryClient.invalidateQueries({ queryKey: ['leads'] });
        queryClient.invalidateQueries({ queryKey: ['followups-planner'] });
        setTimeout(() => {
          setEmailSuccessMsg(null);
          setActiveActionModal(null);
        }, 1800);
      } else {
        setEmailErrorMsg(data.error || data.message || 'Failed to dispatch email.');
      }
    },
    onError: (err: any) => {
      setEmailErrorMsg(err.response?.data?.message || err.message || 'Error dispatching email.');
    }
  });

  // Update page when mode changes
  useEffect(() => {
    setPage(1);
    setSelectedLeads([]);
  }, [location.pathname, defaultMode]);

  // Listener for global Add Lead events (e.g. from top header button or query params)
  useEffect(() => {
    const handleOpenModal = () => {
      resetNewLeadForm();
      setShowAddModal(true);
    };

    window.addEventListener('open-new-lead-modal', handleOpenModal);

    const params = new URLSearchParams(location.search);
    if (params.get('action') === 'new' || params.get('new') === 'true') {
      handleOpenModal();
    }

    return () => {
      window.removeEventListener('open-new-lead-modal', handleOpenModal);
    };
  }, [location.search]);

  // Non-managers (Sale Executives) do not manage assignments; ensure unassigned filter reset
  useEffect(() => {
    if (!isManager && unassignedOnly) {
      setUnassignedOnly(false);
    }
  }, [isManager, unassignedOnly]);

  // Pre-flight duplicate check on phone/email entry
  const checkDuplicate = async (phoneVal: string, emailVal: string) => {
    if (!phoneVal || phoneVal.length < 7) {
      setDuplicateWarning(null);
      return;
    }
    try {
      const res = await api.post('/leads/check-duplicate', { phone: phoneVal, email: emailVal });
      if (res.data.isDuplicate) {
        setDuplicateWarning(res.data.existingLead);
      } else {
        setDuplicateWarning(null);
      }
    } catch (err) {
      // Ignore
    }
  };

  // 1. Fetch Employees (Master data cached on client)
  const { data: employeesData } = useQuery({
    queryKey: ['employees-master-list'],
    queryFn: async () => {
      const res = await api.get('/assignment/config');
      return res.data.data?.reps || [];
    },
    staleTime: 5 * 60 * 1000 // 5 minutes client cache
  });

  // 2. Fetch Leads List (Paginated, filtered)
  const { data: leadsResponse, isLoading } = useQuery({
    queryKey: ['leads', activeOrganizationId, user?.id, currentMode, sourceFilter, employeeFilter, unassignedOnly, search, page, limit],
    queryFn: async () => {
      const res = await api.get('/leads', {
        params: {
          status: currentMode,
          source: sourceFilter || undefined,
          assignedTo: employeeFilter || undefined,
          unassignedOnly: unassignedOnly ? 'true' : undefined,
          search: search || undefined,
          page,
          limit
        }
      });
      return res.data.data;
    },
    placeholderData: (previousData) => previousData
  });

  const leads = leadsResponse?.leads || [];
  const counts = leadsResponse?.counts || { all: 0, today: 0, open: 0, converted: 0, lost: 0, unassigned: 0 };
  const pagination = leadsResponse?.pagination || { total: 0, page: 1, limit: 25, pages: 1 };

  // Create Lead Mutation
  const createLeadMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await api.post('/leads', payload);
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      setShowAddModal(false);
      resetNewLeadForm();
    },
    onError: (err: any) => {
      if (err.response?.data?.isDuplicate && err.response?.data?.existingLead) {
        setDuplicateWarning(err.response.data.existingLead);
        return;
      }
      alert(err.response?.data?.message || 'Failed to create lead.');
    }
  });

  // Bulk Reassign Mutation
  const bulkAssignMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post('/leads/assign', {
        leadIds: selectedLeads,
        assignedTo: targetRepId,
        reason: 'Bulk reassignment from leads workspace'
      });
      return res.data;
    },
    onSuccess: (data) => {
      alert(data.message || 'Leads reassigned successfully.');
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      setBulkAssignModal(false);
      setSelectedLeads([]);
    }
  });

  // Bulk Action Mutation (Tags, Delete, Status)
  const bulkActionMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await api.post('/leads/bulk', { ...payload, leadIds: selectedLeads });
      return res.data;
    },
    onSuccess: (data) => {
      alert(data.message || 'Bulk operation completed.');
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['followups-badge-summary'] });
      queryClient.invalidateQueries({ queryKey: ['followups-planner'] });
      queryClient.invalidateQueries({ queryKey: ['outreach-followups'] });
      queryClient.invalidateQueries({ queryKey: ['leads-pipeline-counts'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      setSelectedLeads([]);
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || 'Bulk operation failed.');
    }
  });

  // Single Lead Delete Mutation (Admin & Manager)
  const deleteSingleLeadMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.delete(`/leads/${id}`);
      return res.data;
    },
    onSuccess: (data) => {
      alert(data.message || 'Lead deleted successfully.');
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['followups-badge-summary'] });
      queryClient.invalidateQueries({ queryKey: ['followups-planner'] });
      queryClient.invalidateQueries({ queryKey: ['outreach-followups'] });
      queryClient.invalidateQueries({ queryKey: ['leads-pipeline-counts'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      setSelectedLeads([]);
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || 'Failed to delete lead.');
    }
  });

  // Quick Dispatch Mutation for Lead Pipeline Stage from Table
  const quickDispatchMutation = useMutation({
    mutationFn: async ({ leadId, status, subStage, lostReason, transitionNotes, paymentExpected, paymentReceived }: any) => {
      const payload: any = {};
      if (status) payload.status = status;
      if (subStage) {
        payload.leadType = subStage;
        payload.subStage = subStage;
      }
      if (status === 'Lost') {
        payload.lostReason = lostReason || 'Other';
        payload.leadType = null;
        payload.subStage = null;
      }
      if (status === 'Converted') {
        payload.adminOverrideReason = 'Direct Dispatch';
      }
      if (paymentExpected !== undefined && paymentExpected !== null) {
        payload.paymentExpected = Number(paymentExpected);
      }
      if (paymentReceived !== undefined && paymentReceived !== null) {
        payload.paymentReceived = Number(paymentReceived);
      }
      if (transitionNotes) {
        payload.transitionNotes = transitionNotes;
      }
      const res = await api.put(`/leads/${leadId}`, payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || 'Failed to update lead status.');
    }
  });



  const resetNewLeadForm = () => {
    setNewName('');
    setNewCompany('');
    setNewPhone('');
    setNewEmail('');
    setNewSource('Website');
    setNewService('');
    setNewAssignedTo('');
    setNewNotes('');
    setDuplicateWarning(null);
  };

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedLeads(leads.map((l: any) => l._id));
    } else {
      setSelectedLeads([]);
    }
  };

  const handleToggleSelect = (id: string) => {
    setSelectedLeads(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const WA_TEMPLATES: Record<string, { title: string; text: (name: string, service?: string) => string }> = {
    quotation_followup: {
      title: 'Quotation Follow-up & Review',
      text: (name, service) => `Hello ${name}, hope you are doing well. We shared the customized proposal for ${service || 'our services'}. Have you had a chance to review it? Let us know if you need any adjustments or clarification!`
    },
    welcome_intro: {
      title: 'Welcome & Initial Introduction',
      text: (name, service) => `Hi ${name}, thank you for connecting with ArthoVista regarding ${service || 'business solutions'}. When would be a good time for a quick 5-minute discussion today?`
    },
    document_reminder: {
      title: 'Pending Document Collection',
      text: (name, service) => `Dear ${name}, to proceed with your ${service || 'application'}, please share the required documentation at your earliest convenience.`
    }
  };

  const handleOpenWhatsAppModal = (lead: any) => {
    setSelectedLeadForAction(lead);
    setWaTemplate('quotation_followup');
    setWaCustomMessage(WA_TEMPLATES.quotation_followup.text(lead.name, lead.serviceInterested));
    setActiveActionModal('whatsapp');
  };

  const handleOpenEmailModal = (lead: any) => {
    if (!lead.email) {
      alert('This lead does not have an email address specified.');
      return;
    }
    setSelectedLeadForAction(lead);
    setEmailErrorMsg(null);
    setEmailSuccessMsg(null);
    setEmailSubject(`Proposal Follow-up: ArthoVista — ${lead.serviceInterested || 'Services'}`);
    setEmailBody(`Dear ${lead.name},\n\nThank you for your interest in our services. We look forward to working with you.\n\nPlease feel free to contact us with any questions.\n\nWarm regards,\nSales Team\nArthoVista`);
    setActiveActionModal('email');
  };

  const handleLaunchWhatsApp = () => {
    if (!selectedLeadForAction) return;
    const cleanPhone = selectedLeadForAction.phone.replace(/[^0-9]/g, '');
    const encoded = encodeURIComponent(waCustomMessage);
    window.open(`https://wa.me/${cleanPhone}?text=${encoded}`, '_blank');
    setActiveActionModal(null);
  };

  // STAGE THEME DEFINITIONS: Unified Graphite + Orange styling with restrained semantic accents
  const STAGE_THEMES: Record<string, {
    name: string;
    activeCard: string;
    activeBadge: string;
    inactiveBadge: string;
    subActiveCard: string;
    subActiveBadge: string;
    subInactiveHover: string;
    buttonClass: string;
  }> = {
    all: {
      name: 'Leads',
      activeCard: 'bg-[#20252E] text-white border-[#20252E] dark:bg-[#EA580C] dark:border-[#EA580C] shadow-clean',
      activeBadge: 'bg-[#EA580C] text-white dark:bg-white/20 dark:text-white',
      inactiveBadge: 'bg-[#F8F8F7] dark:bg-[#171B22] text-[#667085] dark:text-[#98A2B3] border border-[#E5E5E3] dark:border-[#343B46]',
      subActiveCard: 'bg-[#FFF1E8] text-[#EA580C] border-[#EA580C]/60 dark:bg-[#EA580C]/15 dark:text-[#FB923C] dark:border-[#EA580C]/40',
      subActiveBadge: 'bg-[#EA580C] text-white dark:bg-[#EA580C]/30 dark:text-[#FB923C]',
      subInactiveHover: 'hover:border-[#D0D5DD] dark:hover:border-[#475467] hover:text-[#20252E] dark:hover:text-[#F8F8F7]',
      buttonClass: 'bg-[#EA580C] hover:bg-[#C2410C] text-white shadow-xs'
    },
    followup: {
      name: 'Follow-Up',
      activeCard: 'bg-[#20252E] text-white border-[#20252E] dark:bg-[#EA580C] dark:border-[#EA580C] shadow-clean',
      activeBadge: 'bg-[#EA580C] text-white dark:bg-white/20 dark:text-white',
      inactiveBadge: 'bg-[#F8F8F7] dark:bg-[#171B22] text-[#667085] dark:text-[#98A2B3] border border-[#E5E5E3] dark:border-[#343B46]',
      subActiveCard: 'bg-[#FFF1E8] text-[#EA580C] border-[#EA580C]/60 dark:bg-[#EA580C]/15 dark:text-[#FB923C] dark:border-[#EA580C]/40',
      subActiveBadge: 'bg-[#EA580C] text-white dark:bg-[#EA580C]/30 dark:text-[#FB923C]',
      subInactiveHover: 'hover:border-[#D0D5DD] dark:hover:border-[#475467] hover:text-[#20252E] dark:hover:text-[#F8F8F7]',
      buttonClass: 'bg-[#EA580C] hover:bg-[#C2410C] text-white shadow-xs'
    },
    converted: {
      name: 'Converted',
      activeCard: 'bg-[#20252E] text-white border-[#20252E] dark:bg-[#16A34A] dark:border-[#16A34A] shadow-clean',
      activeBadge: 'bg-[#16A34A] text-white dark:bg-white/20 dark:text-white',
      inactiveBadge: 'bg-[#F8F8F7] dark:bg-[#171B22] text-[#667085] dark:text-[#98A2B3] border border-[#E5E5E3] dark:border-[#343B46]',
      subActiveCard: 'bg-[#ECFDF3] text-[#16A34A] border-[#16A34A]/50 dark:bg-[#16A34A]/15 dark:text-[#4ADE80] dark:border-[#16A34A]/40',
      subActiveBadge: 'bg-[#16A34A] text-white dark:bg-[#16A34A]/30 dark:text-[#4ADE80]',
      subInactiveHover: 'hover:border-[#BBF7D0] dark:hover:border-[#16A34A]/40 hover:text-[#16A34A] dark:hover:text-[#4ADE80]',
      buttonClass: 'bg-[#16A34A] hover:bg-[#15803D] text-white shadow-xs'
    },
    lost: {
      name: 'Lost Leads',
      activeCard: 'bg-[#20252E] text-white border-[#20252E] dark:bg-[#DC2626] dark:border-[#DC2626] shadow-clean',
      activeBadge: 'bg-[#DC2626] text-white dark:bg-white/20 dark:text-white',
      inactiveBadge: 'bg-[#F8F8F7] dark:bg-[#171B22] text-[#667085] dark:text-[#98A2B3] border border-[#E5E5E3] dark:border-[#343B46]',
      subActiveCard: 'bg-[#FEF2F2] text-[#DC2626] border-[#DC2626]/50 dark:bg-[#DC2626]/15 dark:text-[#F87171] dark:border-[#DC2626]/40',
      subActiveBadge: 'bg-[#DC2626] text-white dark:bg-[#DC2626]/30 dark:text-[#F87171]',
      subInactiveHover: 'hover:border-[#FECACA] dark:hover:border-[#DC2626]/40 hover:text-[#DC2626] dark:hover:text-[#F87171]',
      buttonClass: 'bg-[#DC2626] hover:bg-[#B91C1C] text-white shadow-xs'
    }
  };

  // Fetch follow-up stats for tab badge
  const { data: followupsBadgeResponse } = useQuery({
    queryKey: ['followups-badge-summary'],
    queryFn: async () => {
      try {
        const res = await api.get('/outreach/followups');
        return res.data;
      } catch (e) {
        return null;
      }
    },
    staleTime: 60 * 1000
  });

  const followupTotalCount = (followupsBadgeResponse?.stats?.pending ?? 0) + (followupsBadgeResponse?.stats?.upcoming ?? 0) || (followupsBadgeResponse?.stats?.pending ?? followupsBadgeResponse?.data?.filter((f: any) => f.status === 'pending')?.length ?? 0);

  const currentTheme = isLeadsMode ? STAGE_THEMES.all : (STAGE_THEMES[currentMode] || STAGE_THEMES.all);





  const subStageCounts: Record<string, number> = counts.subStages || {
    'In Process': 0,
    'Qualified': 0,
    'Proposal Sent': 0
  };

  const lostReasonCounts: Record<string, number> = counts.lostReasons || {
    'Price': 0,
    'No Response': 0,
    'Competitor': 0,
    'Not Interested': 0,
    'Other': 0
  };

  const convertedStageCounts: Record<string, number> = counts.convertedStages || {
    'Direct Won': 0,
    'Quotation Won': 0,
    'Invoiced': 0
  };

  const filteredLeads = leads.filter((lead: any) => {
    const st = String(lead.status || '').toLowerCase();
    if (isLeadsMode) {
      if (subFilter === 'all') {
        return true;
      }
      // Exclude Converted and Lost leads from specific active Leads pipeline sub-tabs (New, In Process, Qualified, Proposal Sent)
      if (st === 'lost' || st === 'converted') {
        return false;
      }
      if (subFilter === 'new' || subFilter === 'today') {
        const isToday = lead.createdAt && new Date(lead.createdAt).toDateString() === new Date().toDateString();
        return st === 'new' || isToday;
      }
      if (subFilter === 'In Process' || subFilter === 'inprocess') {
        const leadStage = (lead.leadType || (['open', 'contacted'].includes(st) ? 'In Process' : '')).toLowerCase().replace(/[_\s]/g, '');
        return leadStage === 'inprocess';
      }
      if (subFilter === 'Qualified') {
        const leadStage = (lead.leadType || st).toLowerCase().replace(/[_\s]/g, '');
        return leadStage === 'qualified';
      }
      if (subFilter === 'Proposal Sent') {
        const leadStage = (lead.leadType || st).toLowerCase().replace(/[_\s]/g, '');
        return leadStage === 'proposalsent';
      }
    } else if (currentMode === 'lost') {
      if (st !== 'lost') return false;
      if (subFilter !== 'all') {
        const reason = (lead.lostReason || 'Other').toLowerCase();
        if (subFilter.toLowerCase() === 'other') {
          if (!['other', '', 'null', 'undefined'].includes(reason) && lead.lostReason) return false;
        } else if (!reason.includes(subFilter.toLowerCase())) {
          return false;
        }
      }
    } else if (currentMode === 'converted') {
      if (st !== 'converted') return false;
      if (subFilter !== 'all') {
        const hasQuotation = Array.isArray(lead.convertedQuotationId)
          ? lead.convertedQuotationId.length > 0
          : Boolean(lead.convertedQuotationId);
        const hasInvoice = Array.isArray(lead.convertedInvoiceId)
          ? lead.convertedInvoiceId.length > 0
          : Boolean(lead.convertedInvoiceId);

        const lt = (lead.leadType || '').toLowerCase();
        if (subFilter === 'Quotation Won') {
          const match = hasQuotation || lt === 'quotation won' || lt.includes('quotation');
          if (!match) return false;
        } else if (subFilter === 'Invoiced') {
          const match = hasInvoice || lt.includes('invoiced') || lt.includes('billed');
          if (!match) return false;
        } else if (subFilter === 'Direct Won') {
          const isDirect = !hasQuotation && !hasInvoice && (!lead.leadType || lt === 'direct won' || lt.includes('direct') || lt.includes('payment') || lt === 'won');
          if (!isDirect) return false;
        }
      }
    }
    return true;
  });

  return (
    <div className="w-full space-y-5">
      {/* 1. PIPELINE LIFECYCLE FUNNEL & SEGMENTED CONTROLS */}
      <div className="bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl shadow-clean overflow-hidden">
        <div className="p-3.5 sm:p-4 space-y-3">

          {/* Row 1: Pipeline Stage Tabs */}
          <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {/* 1. Leads */}
            <Link
              to="/crm/leads"
              onClick={() => { setSubFilter('all'); setPage(1); }}
              className={`group relative flex items-center justify-between px-3.5 py-2.5 rounded-[10px] text-xs font-semibold transition-colors border cursor-pointer ${isLeadsMode
                ? STAGE_THEMES.all.activeCard
                : 'bg-[#F8F8F7] hover:bg-white dark:bg-[#171B22] dark:hover:bg-[#272D37] text-[#20252E] dark:text-[#E5E5E3] border-[#E5E5E3] dark:border-[#343B46] hover:border-[#EA580C]/50'
                }`}
            >
              <div className="flex items-center space-x-2 truncate">
                <Users className={`h-4 w-4 shrink-0 ${isLeadsMode ? 'text-[#FB923C] dark:text-white' : 'text-[#EA580C]'}`} />
                <span className="truncate">Leads</span>
              </div>
              <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold shrink-0 ml-1.5 tabular-nums ${isLeadsMode ? STAGE_THEMES.all.activeBadge : STAGE_THEMES.all.inactiveBadge
                }`}>
                {counts.all ?? 0}
              </span>
            </Link>

            {/* 2. Follow-Up */}
            <Link
              to="/crm/followups"
              className={`group relative flex items-center justify-between px-3.5 py-2.5 rounded-[10px] text-xs font-semibold transition-colors border cursor-pointer ${currentMode === 'followup'
                ? STAGE_THEMES.followup.activeCard
                : 'bg-[#F8F8F7] hover:bg-white dark:bg-[#171B22] dark:hover:bg-[#272D37] text-[#20252E] dark:text-[#E5E5E3] border-[#E5E5E3] dark:border-[#343B46] hover:border-[#EA580C]/50'
                }`}
            >
              <div className="flex items-center space-x-2 truncate">
                <Clock className={`h-4 w-4 shrink-0 ${currentMode === 'followup' ? 'text-[#FB923C] dark:text-white' : 'text-[#EA580C]'}`} />
                <span className="truncate">Follow-Up</span>
              </div>
              <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold shrink-0 ml-1.5 tabular-nums ${currentMode === 'followup' ? STAGE_THEMES.followup.activeBadge : STAGE_THEMES.followup.inactiveBadge
                }`}>
                {followupTotalCount}
              </span>
            </Link>

            {/* 3. Converted */}
            <Link
              to="/crm/converted-leads"
              className={`group relative flex items-center justify-between px-3.5 py-2.5 rounded-[10px] text-xs font-semibold transition-colors border cursor-pointer ${currentMode === 'converted'
                ? STAGE_THEMES.converted.activeCard
                : 'bg-[#F8F8F7] hover:bg-white dark:bg-[#171B22] dark:hover:bg-[#272D37] text-[#20252E] dark:text-[#E5E5E3] border-[#E5E5E3] dark:border-[#343B46] hover:border-[#16A34A]/50'
                }`}
            >
              <div className="flex items-center space-x-2 truncate">
                <Trophy className={`h-4 w-4 shrink-0 ${currentMode === 'converted' ? 'text-[#4ADE80] dark:text-white' : 'text-[#16A34A]'}`} />
                <span className="truncate">Converted</span>
              </div>
              <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold shrink-0 ml-1.5 tabular-nums ${currentMode === 'converted' ? STAGE_THEMES.converted.activeBadge : STAGE_THEMES.converted.inactiveBadge
                }`}>
                {counts.converted ?? 0}
              </span>
            </Link>

            {/* 4. Lost Leads */}
            <Link
              to="/crm/lost-leads"
              className={`group relative flex items-center justify-between px-3.5 py-2.5 rounded-[10px] text-xs font-semibold transition-colors border cursor-pointer ${currentMode === 'lost'
                ? STAGE_THEMES.lost.activeCard
                : 'bg-[#F8F8F7] hover:bg-white dark:bg-[#171B22] dark:hover:bg-[#272D37] text-[#20252E] dark:text-[#E5E5E3] border-[#E5E5E3] dark:border-[#343B46] hover:border-[#DC2626]/50'
                }`}
            >
              <div className="flex items-center space-x-2 truncate">
                <XCircle className={`h-4 w-4 shrink-0 ${currentMode === 'lost' ? 'text-[#FCA5A5] dark:text-white' : 'text-[#DC2626]'}`} />
                <span className="truncate">Lost Leads</span>
              </div>
              <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold shrink-0 ml-1.5 tabular-nums ${currentMode === 'lost' ? STAGE_THEMES.lost.activeBadge : STAGE_THEMES.lost.inactiveBadge
                }`}>
                {counts.lost ?? 0}
              </span>
            </Link>
          </div>

          {/* Row 2: Sub-Pipeline / Filter Stage Strip */}
          <div className="pt-2 border-t border-slate-100 dark:border-dark-800/80">
            <div className="w-full">
              {isLeadsMode ? (
                <div className="w-full grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                  {/* 1. All Leads */}
                  <button
                    type="button"
                    onClick={() => { setSubFilter('all'); setPage(1); }}
                    className={`flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-bold transition-all border cursor-pointer ${subFilter === 'all'
                      ? currentTheme.subActiveCard
                      : `bg-white dark:bg-dark-800/90 hover:bg-slate-100 dark:hover:bg-dark-750 text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-dark-700 ${currentTheme.subInactiveHover}`
                      }`}
                  >
                    <div className="flex items-center space-x-1.5 truncate">
                      <Users className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">All Leads</span>
                    </div>
                    <span className={`px-1.5 py-0.5 rounded-full text-[11px] font-black shrink-0 ml-1.5 ${subFilter === 'all' ? currentTheme.subActiveBadge : 'bg-slate-100 dark:bg-dark-700 text-slate-600 dark:text-slate-300'
                      }`}>
                      {counts.all ?? 0}
                    </span>
                  </button>

                  {/* 2. New Leads */}
                  <button
                    type="button"
                    onClick={() => { setSubFilter('new'); setPage(1); }}
                    className={`flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-bold transition-all border cursor-pointer ${subFilter === 'new' || subFilter === 'today'
                      ? currentTheme.subActiveCard
                      : `bg-white dark:bg-dark-800/90 hover:bg-slate-100 dark:hover:bg-dark-750 text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-dark-700 ${currentTheme.subInactiveHover}`
                      }`}
                  >
                    <div className="flex items-center space-x-1.5 truncate">
                      <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#fe7c02]" />
                      <span className="truncate">New Leads</span>
                    </div>
                    <span className={`px-1.5 py-0.5 rounded-full text-[11px] font-black shrink-0 ml-1.5 ${subFilter === 'new' || subFilter === 'today' ? currentTheme.subActiveBadge : 'bg-slate-100 dark:bg-dark-700 text-slate-600 dark:text-slate-300'
                      }`}>
                      {counts.today ?? 0}
                    </span>
                  </button>

                  {/* 3. In Process */}
                  <button
                    type="button"
                    onClick={() => { setSubFilter('In Process'); setPage(1); }}
                    className={`flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-bold transition-all border cursor-pointer ${subFilter === 'In Process' || subFilter === 'inprocess'
                      ? currentTheme.subActiveCard
                      : `bg-white dark:bg-dark-800/90 hover:bg-slate-100 dark:hover:bg-dark-750 text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-dark-700 ${currentTheme.subInactiveHover}`
                      }`}
                  >
                    <div className="flex items-center space-x-1.5 truncate">
                      <Zap className="h-3.5 w-3.5 shrink-0 fill-current text-amber-500" />
                      <span className="truncate">In Process</span>
                    </div>
                    <span className={`px-1.5 py-0.5 rounded-full text-[11px] font-black shrink-0 ml-1.5 ${subFilter === 'In Process' || subFilter === 'inprocess' ? currentTheme.subActiveBadge : 'bg-slate-100 dark:bg-dark-700 text-slate-600 dark:text-slate-300'
                      }`}>
                      {subStageCounts['In Process'] ?? 0}
                    </span>
                  </button>

                  {/* 4. Qualified */}
                  <button
                    type="button"
                    onClick={() => { setSubFilter('Qualified'); setPage(1); }}
                    className={`flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-bold transition-all border cursor-pointer ${subFilter === 'Qualified'
                      ? currentTheme.subActiveCard
                      : `bg-white dark:bg-dark-800/90 hover:bg-slate-100 dark:hover:bg-dark-750 text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-dark-700 ${currentTheme.subInactiveHover}`
                      }`}
                  >
                    <div className="flex items-center space-x-1.5 truncate">
                      <Target className="h-3.5 w-3.5 shrink-0 text-blue-500" />
                      <span className="truncate">Qualified</span>
                    </div>
                    <span className={`px-1.5 py-0.5 rounded-full text-[11px] font-black shrink-0 ml-1.5 ${subFilter === 'Qualified' ? currentTheme.subActiveBadge : 'bg-slate-100 dark:bg-dark-700 text-slate-600 dark:text-slate-300'
                      }`}>
                      {subStageCounts['Qualified'] ?? 0}
                    </span>
                  </button>

                  {/* 5. Proposal Sent */}
                  <button
                    type="button"
                    onClick={() => { setSubFilter('Proposal Sent'); setPage(1); }}
                    className={`flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-bold transition-all border cursor-pointer ${subFilter === 'Proposal Sent'
                      ? currentTheme.subActiveCard
                      : `bg-white dark:bg-dark-800/90 hover:bg-slate-100 dark:hover:bg-dark-750 text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-dark-700 ${currentTheme.subInactiveHover}`
                      }`}
                  >
                    <div className="flex items-center space-x-1.5 truncate">
                      <Send className="h-3.5 w-3.5 shrink-0 text-purple-500" />
                      <span className="truncate">Proposal Sent</span>
                    </div>
                    <span className={`px-1.5 py-0.5 rounded-full text-[11px] font-black shrink-0 ml-1.5 ${subFilter === 'Proposal Sent' ? currentTheme.subActiveBadge : 'bg-slate-100 dark:bg-dark-700 text-slate-600 dark:text-slate-300'
                      }`}>
                      {subStageCounts['Proposal Sent'] ?? 0}
                    </span>
                  </button>
                </div>
              ) : currentMode === 'converted' ? (
                <div className="w-full grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 gap-2">
                  {/* 1. All Converted */}
                  <button
                    type="button"
                    onClick={() => { setSubFilter('all'); setPage(1); }}
                    className={`flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-bold transition-all border cursor-pointer ${subFilter === 'all'
                      ? currentTheme.subActiveCard
                      : `bg-white dark:bg-dark-800/90 hover:bg-slate-100 dark:hover:bg-dark-750 text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-dark-700 ${currentTheme.subInactiveHover}`
                      }`}
                  >
                    <div className="flex items-center space-x-1.5 truncate">
                      <Trophy className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">All Converted</span>
                    </div>
                    <span className={`px-1.5 py-0.5 rounded-full text-[11px] font-black shrink-0 ml-1.5 ${subFilter === 'all' ? currentTheme.subActiveBadge : 'bg-slate-100 dark:bg-dark-700 text-slate-600 dark:text-slate-300'
                      }`}>
                      {counts.converted ?? 0}
                    </span>
                  </button>

                  {/* 2. Direct Won */}
                  <button
                    type="button"
                    onClick={() => { setSubFilter('Direct Won'); setPage(1); }}
                    className={`flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-bold transition-all border cursor-pointer ${subFilter === 'Direct Won'
                      ? currentTheme.subActiveCard
                      : `bg-white dark:bg-dark-800/90 hover:bg-slate-100 dark:hover:bg-dark-750 text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-dark-700 ${currentTheme.subInactiveHover}`
                      }`}
                  >
                    <div className="flex items-center space-x-1.5 truncate">
                      <Zap className="h-3.5 w-3.5 shrink-0 fill-current" />
                      <span className="truncate">Direct Won</span>
                    </div>
                    <span className={`px-1.5 py-0.5 rounded-full text-[11px] font-black shrink-0 ml-1.5 ${subFilter === 'Direct Won' ? currentTheme.subActiveBadge : 'bg-slate-100 dark:bg-dark-700 text-slate-600 dark:text-slate-300'
                      }`}>
                      {convertedStageCounts['Direct Won'] ?? 0}
                    </span>
                  </button>

                  {/* 3. Quotation Won */}
                  <button
                    type="button"
                    onClick={() => { setSubFilter('Quotation Won'); setPage(1); }}
                    className={`flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-bold transition-all border cursor-pointer ${subFilter === 'Quotation Won'
                      ? currentTheme.subActiveCard
                      : `bg-white dark:bg-dark-800/90 hover:bg-slate-100 dark:hover:bg-dark-750 text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-dark-700 ${currentTheme.subInactiveHover}`
                      }`}
                  >
                    <div className="flex items-center space-x-1.5 truncate">
                      <FileText className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">Quotation Won</span>
                    </div>
                    <span className={`px-1.5 py-0.5 rounded-full text-[11px] font-black shrink-0 ml-1.5 ${subFilter === 'Quotation Won' ? currentTheme.subActiveBadge : 'bg-slate-100 dark:bg-dark-700 text-slate-600 dark:text-slate-300'
                      }`}>
                      {convertedStageCounts['Quotation Won'] ?? 0}
                    </span>
                  </button>

                  {/* 4. Invoiced */}
                  <button
                    type="button"
                    onClick={() => { setSubFilter('Invoiced'); setPage(1); }}
                    className={`flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-bold transition-all border cursor-pointer ${subFilter === 'Invoiced'
                      ? currentTheme.subActiveCard
                      : `bg-white dark:bg-dark-800/90 hover:bg-slate-100 dark:hover:bg-dark-750 text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-dark-700 ${currentTheme.subInactiveHover}`
                      }`}
                  >
                    <div className="flex items-center space-x-1.5 truncate">
                      <Receipt className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">Invoiced</span>
                    </div>
                    <span className={`px-1.5 py-0.5 rounded-full text-[11px] font-black shrink-0 ml-1.5 ${subFilter === 'Invoiced' ? currentTheme.subActiveBadge : 'bg-slate-100 dark:bg-dark-700 text-slate-600 dark:text-slate-300'
                      }`}>
                      {convertedStageCounts['Invoiced'] ?? 0}
                    </span>
                  </button>
                </div>
              ) : currentMode === 'lost' ? (
                <div className="w-full grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  {/* All Lost */}
                  <button
                    type="button"
                    onClick={() => { setSubFilter('all'); setPage(1); }}
                    className={`flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-bold transition-all border cursor-pointer ${subFilter === 'all'
                      ? currentTheme.subActiveCard
                      : `bg-white dark:bg-dark-800/90 hover:bg-slate-100 dark:hover:bg-dark-750 text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-dark-700 ${currentTheme.subInactiveHover}`
                      }`}
                  >
                    <div className="flex items-center space-x-1.5 truncate">
                      <XCircle className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">All Lost</span>
                    </div>
                    <span className={`px-1.5 py-0.5 rounded-full text-[11px] font-black shrink-0 ml-1.5 ${subFilter === 'all' ? currentTheme.subActiveBadge : 'bg-slate-100 dark:bg-dark-700 text-slate-600 dark:text-slate-300'
                      }`}>
                      {counts.lost ?? 0}
                    </span>
                  </button>

                  {/* Price Constraint */}
                  <button
                    type="button"
                    onClick={() => { setSubFilter('Price'); setPage(1); }}
                    className={`flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-bold transition-all border cursor-pointer ${subFilter === 'Price'
                      ? currentTheme.subActiveCard
                      : `bg-white dark:bg-dark-800/90 hover:bg-slate-100 dark:hover:bg-dark-750 text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-dark-700 ${currentTheme.subInactiveHover}`
                      }`}
                  >
                    <span className="truncate">💰 Price</span>
                    <span className={`px-1.5 py-0.5 rounded-full text-[11px] font-black shrink-0 ml-1.5 ${subFilter === 'Price' ? currentTheme.subActiveBadge : 'bg-slate-100 dark:bg-dark-700 text-slate-600 dark:text-slate-300'
                      }`}>
                      {lostReasonCounts['Price'] ?? 0}
                    </span>
                  </button>

                  {/* No Response */}
                  <button
                    type="button"
                    onClick={() => { setSubFilter('No Response'); setPage(1); }}
                    className={`flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-bold transition-all border cursor-pointer ${subFilter === 'No Response'
                      ? currentTheme.subActiveCard
                      : `bg-white dark:bg-dark-800/90 hover:bg-slate-100 dark:hover:bg-dark-750 text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-dark-700 ${currentTheme.subInactiveHover}`
                      }`}
                  >
                    <span className="truncate">📵 No Response</span>
                    <span className={`px-1.5 py-0.5 rounded-full text-[11px] font-black shrink-0 ml-1.5 ${subFilter === 'No Response' ? currentTheme.subActiveBadge : 'bg-slate-100 dark:bg-dark-700 text-slate-600 dark:text-slate-300'
                      }`}>
                      {lostReasonCounts['No Response'] ?? 0}
                    </span>
                  </button>

                  {/* Competitor */}
                  <button
                    type="button"
                    onClick={() => { setSubFilter('Competitor'); setPage(1); }}
                    className={`flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-bold transition-all border cursor-pointer ${subFilter === 'Competitor'
                      ? currentTheme.subActiveCard
                      : `bg-white dark:bg-dark-800/90 hover:bg-slate-100 dark:hover:bg-dark-750 text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-dark-700 ${currentTheme.subInactiveHover}`
                      }`}
                  >
                    <span className="truncate">⚔️ Competitor</span>
                    <span className={`px-1.5 py-0.5 rounded-full text-[11px] font-black shrink-0 ml-1.5 ${subFilter === 'Competitor' ? currentTheme.subActiveBadge : 'bg-slate-100 dark:bg-dark-700 text-slate-600 dark:text-slate-300'
                      }`}>
                      {lostReasonCounts['Competitor'] ?? 0}
                    </span>
                  </button>

                  {/* Not Interested */}
                  <button
                    type="button"
                    onClick={() => { setSubFilter('Not Interested'); setPage(1); }}
                    className={`flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-bold transition-all border cursor-pointer ${subFilter === 'Not Interested'
                      ? currentTheme.subActiveCard
                      : `bg-white dark:bg-dark-800/90 hover:bg-slate-100 dark:hover:bg-dark-750 text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-dark-700 ${currentTheme.subInactiveHover}`
                      }`}
                  >
                    <span className="truncate">🚫 Not Interested</span>
                    <span className={`px-1.5 py-0.5 rounded-full text-[11px] font-black shrink-0 ml-1.5 ${subFilter === 'Not Interested' ? currentTheme.subActiveBadge : 'bg-slate-100 dark:bg-dark-700 text-slate-600 dark:text-slate-300'
                      }`}>
                      {lostReasonCounts['Not Interested'] ?? 0}
                    </span>
                  </button>

                  {/* Other */}
                  <button
                    type="button"
                    onClick={() => { setSubFilter('Other'); setPage(1); }}
                    className={`flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-bold transition-all border cursor-pointer ${subFilter === 'Other'
                      ? currentTheme.subActiveCard
                      : `bg-white dark:bg-dark-800/90 hover:bg-slate-100 dark:hover:bg-dark-750 text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-dark-700 ${currentTheme.subInactiveHover}`
                      }`}
                  >
                    <span className="truncate">❓ Other</span>
                    <span className={`px-1.5 py-0.5 rounded-full text-[11px] font-black shrink-0 ml-1.5 ${subFilter === 'Other' ? currentTheme.subActiveBadge : 'bg-slate-100 dark:bg-dark-700 text-slate-600 dark:text-slate-300'
                      }`}>
                      {lostReasonCounts['Other'] ?? 0}
                    </span>
                  </button>
                </div>
              ) : null}
            </div>

          </div>
        </div>
      </div>

      {/* 3. Search & Filters Bar */}
      <div className="bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] p-3.5 rounded-xl shadow-clean flex flex-col md:flex-row items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 w-full">
          <Search className="h-4 w-4 absolute left-3 top-2.5 text-[#98A2B3]" />
          <input
            type="text"
            placeholder="Search by name, company, phone, email..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="w-full h-9 pl-9 pr-4 rounded-[8px] border border-[#E5E5E3] dark:border-[#343B46] bg-[#F8F8F7] dark:bg-[#171B22] text-xs text-[#20252E] dark:text-[#F8F8F7] outline-none focus:ring-2 focus:ring-[#EA580C]/20 focus:border-[#EA580C] transition-colors"
          />
        </div>

        {/* Source Filter */}
        <div className="w-full md:w-44">
          <select
            value={sourceFilter}
            onChange={(e) => { setSourceFilter(e.target.value); setPage(1); }}
            className="w-full h-9 px-3 rounded-[8px] border border-[#E5E5E3] dark:border-[#343B46] bg-[#F8F8F7] dark:bg-[#171B22] text-xs font-medium text-[#20252E] dark:text-[#E5E5E3] outline-none focus:border-[#EA580C] cursor-pointer"
          >
            <option value="">All Sources</option>
            <option value="EMI_CALCULATOR">EMI Calculator</option>
            <option value="Website">Website</option>
            <option value="WhatsApp">WhatsApp</option>
            <option value="JustDial">JustDial</option>
            <option value="IndiaMART">IndiaMART</option>
            <option value="Referral">Referral</option>
            <option value="Walk-in">Walk-in</option>
            <option value="Phone">Phone</option>
            <option value="Email">Email</option>
            <option value="Other">Other</option>
          </select>
        </div>

        {/* Assigned Rep Filter */}
        {isPrivileged && (
          <div className="w-full md:w-48">
            <select
              value={employeeFilter}
              onChange={(e) => { setEmployeeFilter(e.target.value); setPage(1); }}
              className="w-full h-9 px-3 rounded-[8px] border border-[#E5E5E3] dark:border-[#343B46] bg-[#F8F8F7] dark:bg-[#171B22] text-xs font-medium text-[#20252E] dark:text-[#E5E5E3] outline-none focus:border-[#EA580C] cursor-pointer"
            >
              <option value="">All Team Members</option>
              {(employeesData || []).map((r: any) => (
                <option key={r.user._id} value={r.user._id}>
                  {r.user.firstName} {r.user.lastName} ({r.role || 'Sale Executive'})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Page Size Selector & Add Lead Action */}
        <div className="flex items-center space-x-2.5 flex-shrink-0">
          <div className="flex items-center space-x-1.5">
            <span className="text-[10px] text-[#667085] dark:text-[#98A2B3] font-semibold uppercase">Rows</span>
            <select
              value={limit}
              onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }}
              className="h-9 px-2.5 rounded-[8px] border border-[#E5E5E3] dark:border-[#343B46] bg-[#F8F8F7] dark:bg-[#171B22] text-xs font-semibold outline-none cursor-pointer"
            >
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
            </select>
          </div>

          {isPrivileged && (
            <button
              type="button"
              onClick={() => {
                resetNewLeadForm();
                setShowAddModal(true);
              }}
              className="inline-flex items-center space-x-1.5 h-9 px-3.5 rounded-[8px] bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold text-xs shadow-xs transition-colors cursor-pointer"
              title="Add New Lead"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Lead</span>
            </button>
          )}
        </div>
      </div>

      {/* 4. Multi-Select Bulk Actions Floating Banner (Admins & Managers only) */}
      {isManager && selectedLeads.length > 0 && (
        <div className="px-4 py-2.5 rounded-xl bg-[#20252E] dark:bg-[#171B22] border border-[#343B46] text-white flex flex-wrap items-center justify-between gap-2 shadow-clean-lg">
          <div className="flex items-center space-x-2.5 text-xs font-semibold">
            <span className="px-2 py-0.5 rounded-md bg-[#EA580C] text-white font-bold tabular-nums">
              {selectedLeads.length}
            </span>
            <span>Lead(s) selected</span>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => setBulkAssignModal(true)}
              className="inline-flex items-center space-x-1.5 h-8 px-3 rounded-[8px] bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold transition-colors"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
              <span>Assign To</span>
            </button>

            <button
              onClick={() => {
                const tag = prompt('Enter tag to add (e.g. "High Intent", "VIP"):');
                if (tag) bulkActionMutation.mutate({ action: 'add_tag', tag });
              }}
              className="inline-flex items-center space-x-1.5 h-8 px-3 rounded-[8px] bg-[#343B46] hover:bg-[#475467] text-xs font-semibold transition-colors"
            >
              <Tag className="h-3.5 w-3.5" />
              <span>Add Tag</span>
            </button>

            <button
              onClick={() => {
                if (confirm(`Delete ${selectedLeads.length} selected lead(s)?`)) {
                  bulkActionMutation.mutate({ action: 'delete' });
                }
              }}
              className="inline-flex items-center space-x-1.5 h-8 px-3 rounded-[8px] bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-semibold transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </button>

            <button
              onClick={() => setSelectedLeads([])}
              className="p-1.5 rounded-[8px] text-[#98A2B3] hover:text-white"
              aria-label="Clear selection"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* 5. Main Leads Table (with Skeleton Loaders) */}
      <div className="bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl p-4 sm:p-5 shadow-clean">
        {isLoading ? (
          <div className="space-y-2.5">
            {[...Array(6)].map((_, idx) => (
              <div key={idx} className="h-12 bg-[#F8F8F7] dark:bg-[#171B22] rounded-[8px] animate-pulse flex items-center justify-between px-4">
                <div className="h-3.5 w-32 bg-[#E5E5E3] dark:bg-[#343B46] rounded"></div>
                <div className="h-3.5 w-24 bg-[#E5E5E3] dark:bg-[#343B46] rounded"></div>
                <div className="h-3.5 w-28 bg-[#E5E5E3] dark:bg-[#343B46] rounded"></div>
                <div className="h-3.5 w-20 bg-[#E5E5E3] dark:bg-[#343B46] rounded"></div>
              </div>
            ))}
          </div>
        ) : filteredLeads.length === 0 ? (
          <div className="py-14 text-center space-y-3">
            <div className="w-11 h-11 rounded-xl bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46] text-[#667085] flex items-center justify-center mx-auto">
              <Users className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-[#20252E] dark:text-[#F8F8F7]">No Leads Found</p>
            <p className="text-xs text-[#667085] dark:text-[#98A2B3] max-w-sm mx-auto">
              No lead records match your active pipeline or filter criteria.
            </p>
            {isManager && (
              <button
                onClick={() => { resetNewLeadForm(); setShowAddModal(true); }}
                className="inline-flex items-center space-x-1.5 h-9 px-4 rounded-[8px] bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold text-xs transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add First Lead</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto border border-[#E5E5E3] dark:border-[#343B46] rounded-[10px]">
            <table className="w-full text-left text-xs text-[#667085] dark:text-[#98A2B3]">
              <thead className="bg-[#F8F8F7] dark:bg-[#171B22] text-[#667085] dark:text-[#98A2B3] font-semibold text-[11px] uppercase tracking-wider border-b border-[#E5E5E3] dark:border-[#343B46]">
                <tr>
                  {isManager && (
                    <th className="px-3 py-3 w-8 whitespace-nowrap">
                      <input
                        type="checkbox"
                        onChange={handleSelectAll}
                        checked={selectedLeads.length === filteredLeads.length && filteredLeads.length > 0}
                        className="rounded border-[#E5E5E3] accent-[#EA580C] outline-none"
                      />
                    </th>
                  )}
                  <th className="px-3 py-3 whitespace-nowrap">Lead ID</th>
                  <th className="px-3 py-3 whitespace-nowrap">Lead Details</th>
                  <th className="px-3 py-3 whitespace-nowrap">Contact</th>
                  <th className="px-3 py-3 whitespace-nowrap">Source</th>
                  <th className="px-3 py-3 whitespace-nowrap">Status</th>
                  {showPaymentColumns && (
                    <>
                      <th className="px-3 py-3 whitespace-nowrap">Expected</th>
                      <th className="px-3 py-3 whitespace-nowrap">Paid</th>
                      <th className="px-3 py-3 whitespace-nowrap">Due</th>
                    </>
                  )}
                  <th className="px-3 py-3 whitespace-nowrap">Next Follow-Up</th>
                  <th className="px-3 py-3 whitespace-nowrap text-center">Eligibility</th>
                  <th className={`px-3 py-3 whitespace-nowrap ${currentMode === 'converted' ? 'text-center w-14' : 'text-right'}`}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E3] dark:divide-[#343B46]">
                {filteredLeads.map((lead: any) => (
                  <tr key={lead._id} className="hover:bg-[#F8F8F7]/80 dark:hover:bg-[#272D37]/50 transition-colors">
                    {isManager && (
                      <td className="px-3 py-3 whitespace-nowrap">
                        <input
                          type="checkbox"
                          checked={selectedLeads.includes(lead._id)}
                          onChange={() => handleToggleSelect(lead._id)}
                          className="rounded border-[#E5E5E3] accent-[#EA580C] outline-none"
                        />
                      </td>
                    )}
                    <td className="px-3 py-3 font-mono font-semibold text-[#EA580C] dark:text-[#FB923C] whitespace-nowrap">
                      <Link to={`/crm/leads/${lead._id}`} className="hover:underline">
                        {lead.leadId}
                      </Link>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center space-x-2.5">
                        <div className="w-7 h-7 rounded-[7px] bg-[#FFF1E8] dark:bg-[#EA580C]/15 text-[#EA580C] dark:text-[#FB923C] font-semibold text-[11px] flex items-center justify-center shrink-0 border border-[#FFC299]/60 dark:border-[#EA580C]/30">
                          {(lead.name || 'L').split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <Link to={`/crm/leads/${lead._id}`} className="font-semibold text-[#20252E] dark:text-[#F8F8F7] hover:text-[#EA580C] block truncate max-w-[160px]">
                            {lead.name}
                          </Link>
                          <span className="text-[11px] text-[#667085] dark:text-[#98A2B3] block truncate max-w-[160px]">{lead.company || '—'}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 space-y-0.5 font-mono whitespace-nowrap">
                      <p className="font-medium text-[#20252E] dark:text-[#E5E5E3] text-xs">{lead.phone}</p>
                      {lead.email && <p className="text-[11px] text-[#667085] dark:text-[#98A2B3] truncate max-w-[140px]">{lead.email}</p>}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-md bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46] font-medium text-[11px] text-[#20252E] dark:text-[#E5E5E3]">
                        {lead.source}
                      </span>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <PipelineStatusDropdown
                        leadId={lead._id}
                        currentStatus={lead.status || 'New'}
                        currentSubStage={lead.leadType || ((Array.isArray(lead.convertedInvoiceId) ? lead.convertedInvoiceId.length > 0 : Boolean(lead.convertedInvoiceId)) ? 'Invoiced' : (Array.isArray(lead.convertedQuotationId) ? lead.convertedQuotationId.length > 0 : Boolean(lead.convertedQuotationId)) ? 'Quotation Won' : undefined)}
                        currentLostReason={lead.lostReason}
                        paymentExpected={lead.paymentExpected}
                        paymentReceived={lead.paymentReceived}
                        paymentDue={lead.paymentDue !== undefined ? Number(lead.paymentDue) : Math.max(0, Number(lead.paymentExpected || 0) - Number(lead.paymentReceived || 0))}
                        disabled={quickDispatchMutation.isPending}
                        onSelectStage={({ leadId: lId, status, subStage, lostReason, transitionNotes, paymentExpected, paymentReceived }) => {
                          quickDispatchMutation.mutate({
                            leadId: lId || lead._id,
                            status,
                            subStage,
                            lostReason,
                            transitionNotes,
                            paymentExpected,
                            paymentReceived
                          });
                        }}
                      />
                    </td>
                    {showPaymentColumns && (
                      <>
                        <td className="px-3 py-3 whitespace-nowrap font-mono font-semibold text-[#20252E] dark:text-[#F8F8F7]">
                          {lead.paymentExpected !== undefined && lead.paymentExpected !== null && Number(lead.paymentExpected) > 0 ? (
                            <span>₹{Number(lead.paymentExpected).toLocaleString('en-IN')}</span>
                          ) : (
                            <span className="text-[#98A2B3]">—</span>
                          )}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap font-mono font-semibold text-[#16A34A] dark:text-[#4ADE80]">
                          {lead.paymentReceived !== undefined && lead.paymentReceived !== null && Number(lead.paymentReceived) > 0 ? (
                            <span>₹{Number(lead.paymentReceived).toLocaleString('en-IN')}</span>
                          ) : (
                            <span className="text-[#98A2B3] font-normal">₹0</span>
                          )}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap font-mono font-semibold">
                          {(() => {
                            const expected = Number(lead.paymentExpected || 0);
                            const received = Number(lead.paymentReceived || 0);
                            const due = lead.paymentDue !== undefined && lead.paymentDue !== null
                              ? Number(lead.paymentDue)
                              : Math.max(0, expected - received);
                            if (due <= 0 && expected > 0) {
                              return <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#ECFDF3] text-[#16A34A] border border-[#BBF7D0] dark:bg-[#16A34A]/15 dark:text-[#4ADE80] dark:border-[#16A34A]/30">Paid in Full</span>;
                            }
                            return due > 0 ? (
                              <span className="text-[#DC2626] dark:text-[#F87171]">₹{due.toLocaleString('en-IN')}</span>
                            ) : (
                              <span className="text-[#98A2B3] font-normal">—</span>
                            );
                          })()}
                        </td>
                      </>
                    )}
                    <td className="px-3 py-3 whitespace-nowrap">
                      {lead.nextFollowUp ? (
                        <button
                          type="button"
                          onClick={() => handleOpenScheduleModal(lead)}
                          title="Click to reschedule Follow-up"
                          className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[#FFF1E8] hover:bg-[#FFE0CC] text-[#EA580C] dark:bg-[#EA580C]/15 dark:text-[#FB923C] dark:hover:bg-[#EA580C]/25 border border-[#FFC299]/70 dark:border-[#EA580C]/30 transition-colors cursor-pointer"
                        >
                          <Clock className="w-3 h-3" />
                          <span>{new Date(lead.nextFollowUp).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}</span>
                        </button>
                      ) : (lead.status === 'Open' || currentMode === 'open') ? (
                        <button
                          type="button"
                          onClick={() => handleOpenScheduleModal(lead)}
                          title="Click to schedule Follow-up date & time"
                          className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-md text-[11px] font-medium text-[#667085] dark:text-[#98A2B3] hover:text-[#EA580C] hover:bg-[#FFF1E8]/60 dark:hover:bg-[#EA580C]/10 border border-dashed border-[#E5E5E3] dark:border-[#343B46] hover:border-[#EA580C]/50 transition-colors cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Set Follow-up</span>
                        </button>
                      ) : (
                        <span className="text-[#98A2B3] text-xs pl-2">—</span>
                      )}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-center">
                      {hasEmiCalculatorData(lead) ? (
                        <button
                          type="button"
                          onClick={() => handleOpenEmiModal(lead)}
                          title="View EMI Calculator & Scheme Details"
                          className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-md bg-[#FFF1E8] hover:bg-[#FFE0CC] text-[#EA580C] dark:bg-[#EA580C]/15 dark:text-[#FB923C] border border-[#FFC299]/70 dark:border-[#EA580C]/30 font-semibold text-[11px] transition-colors cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>EMI</span>
                        </button>
                      ) : hasEligibilityData(lead) ? (
                        <button
                          type="button"
                          onClick={() => handleOpenEligibilityModal(lead)}
                          title="View Eligibility Assessment Details"
                          className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-md bg-[#F8F8F7] hover:bg-[#FFF1E8] text-[#20252E] hover:text-[#EA580C] dark:bg-[#171B22] dark:text-[#E5E5E3] dark:hover:text-[#FB923C] border border-[#E5E5E3] dark:border-[#343B46] font-semibold text-[11px] transition-colors cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>View</span>
                        </button>
                      ) : (
                        <span className="text-[#98A2B3] text-xs">—</span>
                      )}
                    </td>
                    <td className={`px-3 py-3 whitespace-nowrap ${currentMode === 'converted' ? 'text-center' : 'text-right'}`}>
                      <div className={`inline-flex items-center ${currentMode === 'converted' ? 'justify-center' : 'justify-end'} space-x-1`}>
                        {currentMode !== 'converted' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenCallModal(lead)}
                              title="Call Lead & Log Outcome"
                              className="p-1.5 rounded-[7px] bg-[#F8F8F7] text-[#20252E] hover:bg-[#FFF1E8] hover:text-[#EA580C] dark:bg-[#171B22] dark:text-[#E5E5E3] dark:hover:bg-[#EA580C]/15 dark:hover:text-[#FB923C] border border-[#E5E5E3] dark:border-[#343B46] transition-colors"
                            >
                              <Phone className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenWhatsAppModal(lead)}
                              title="Send WhatsApp"
                              className="p-1.5 rounded-[7px] bg-[#F8F8F7] text-[#16A34A] hover:bg-[#ECFDF3] dark:bg-[#171B22] dark:text-[#4ADE80] dark:hover:bg-[#16A34A]/15 border border-[#E5E5E3] dark:border-[#343B46] transition-colors"
                            >
                              <MessageSquare className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEmailModal(lead)}
                              title="Send Email"
                              className="p-1.5 rounded-[7px] bg-[#F8F8F7] text-[#2563EB] hover:bg-[#EFF6FF] dark:bg-[#171B22] dark:text-[#60A5FA] dark:hover:bg-[#2563EB]/15 border border-[#E5E5E3] dark:border-[#343B46] transition-colors"
                            >
                              <Mail className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                        <Link
                          to={`/crm/leads/${lead._id}`}
                          title="View Lead Details"
                          className="p-1.5 rounded-[7px] bg-[#F8F8F7] text-[#667085] hover:text-[#20252E] hover:bg-[#F1F1EF] dark:bg-[#171B22] dark:text-[#98A2B3] dark:hover:text-[#F8F8F7] border border-[#E5E5E3] dark:border-[#343B46] transition-colors"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Link>
                        {isManager && (
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(`Are you sure you want to delete lead "${lead.name}" (${lead.leadId || ''})?`)) {
                                deleteSingleLeadMutation.mutate(lead._id);
                              }
                            }}
                            title="Delete Lead"
                            className="p-1.5 rounded-[7px] bg-[#F8F8F7] text-[#DC2626] hover:bg-[#FEF2F2] dark:bg-[#171B22] dark:text-[#F87171] dark:hover:bg-[#DC2626]/15 border border-[#E5E5E3] dark:border-[#343B46] transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {pagination.pages > 1 && (
          <div className="flex items-center justify-between pt-4 mt-4 border-t border-[#E5E5E3] dark:border-[#343B46] text-xs">
            <p className="text-[#667085] dark:text-[#98A2B3]">
              Page <span className="font-semibold text-[#20252E] dark:text-[#F8F8F7]">{pagination.page}</span> of <span className="font-semibold text-[#20252E] dark:text-[#F8F8F7]">{pagination.pages}</span> ({pagination.total} total leads)
            </p>
            <div className="flex items-center space-x-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage(p => Math.max(1, p - 1))}
                className="h-8 px-3 rounded-[8px] border border-[#E5E5E3] dark:border-[#343B46] bg-white dark:bg-[#171B22] text-[#20252E] dark:text-[#F8F8F7] font-medium hover:bg-[#F8F8F7] disabled:opacity-40"
              >
                Previous
              </button>
              <button
                disabled={page >= pagination.pages}
                onClick={() => setPage(p => Math.min(pagination.pages, p + 1))}
                className="h-8 px-3 rounded-[8px] border border-[#E5E5E3] dark:border-[#343B46] bg-white dark:bg-[#171B22] text-[#20252E] dark:text-[#F8F8F7] font-medium hover:bg-[#F8F8F7] disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 6. Quick-Add Lead Modal (with Duplicate Detection) */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-[#171B22]/60 flex items-center justify-center p-4 backdrop-blur-[2px]">
          <div className="bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl max-w-lg w-full p-6 shadow-clean-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#E5E5E3] dark:border-[#343B46] pb-3">
              <h3 className="text-base font-bold text-[#20252E] dark:text-[#F8F8F7]">Add New Lead</h3>
              <button onClick={() => setShowAddModal(false)} className="p-1 rounded-lg text-[#667085] hover:text-[#20252E] dark:text-[#98A2B3] dark:hover:text-[#F8F8F7]">
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Duplicate Warning Prompt */}
            {duplicateWarning && (
              <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs space-y-2">
                <div className="flex items-center space-x-2 text-amber-800 dark:text-amber-300 font-bold">
                  <AlertCircle className="h-4 w-4" />
                  <span>Existing Lead Match Detected!</span>
                </div>
                <p className="text-amber-700 dark:text-amber-400 text-[11px]">
                  A lead with this phone number already exists: <strong>#{duplicateWarning.leadId} - {duplicateWarning.name}</strong> (Assigned to: {duplicateWarning.assignedTo ? `${duplicateWarning.assignedTo.firstName} ${duplicateWarning.assignedTo.lastName}` : 'Unassigned'}).
                </p>
                <div className="flex space-x-2 pt-1">
                  <Link
                    to={`/crm/leads/${duplicateWarning._id}`}
                    className="px-3 py-1 rounded-lg bg-amber-600 text-white font-bold text-[10px]"
                  >
                    Open Existing Lead
                  </Link>
                  <button
                    onClick={() => {
                      createLeadMutation.mutate({
                        name: newName,
                        company: newCompany,
                        phone: newPhone,
                        email: newEmail,
                        source: newSource,
                        serviceInterested: newService,
                        assignedTo: newAssignedTo || undefined,
                        notes: newNotes,
                        force: true
                      });
                    }}
                    className="px-3 py-1 rounded-lg bg-slate-200 text-slate-800 dark:bg-dark-800 dark:text-dark-200 font-bold text-[10px]"
                  >
                    Create Anyway
                  </button>
                </div>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                createLeadMutation.mutate({
                  name: newName,
                  company: newCompany,
                  phone: newPhone,
                  email: newEmail,
                  source: newSource,
                  serviceInterested: newService,
                  assignedTo: isManager ? (newAssignedTo || undefined) : user?.id,
                  notes: newNotes
                });
              }}
              className="space-y-3 text-xs"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-white mb-1">Lead Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Full name..."
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50 dark:bg-dark-800 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-white mb-1">Company / Organization</label>
                  <input
                    type="text"
                    placeholder="Company name..."
                    value={newCompany}
                    onChange={(e) => setNewCompany(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50 dark:bg-dark-800 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-white mb-1">Phone Number (10 digits) *</label>
                  <input
                    type="tel"
                    required
                    placeholder="9876543210"
                    value={newPhone}
                    onChange={(e) => {
                      setNewPhone(e.target.value);
                      checkDuplicate(e.target.value, newEmail);
                    }}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50 dark:bg-dark-800 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-white mb-1">Email Address</label>
                  <input
                    type="email"
                    placeholder="lead@company.com"
                    value={newEmail}
                    onChange={(e) => {
                      setNewEmail(e.target.value);
                      checkDuplicate(newPhone, e.target.value);
                    }}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50 dark:bg-dark-800 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-white mb-1">Source</label>
                  <select
                    value={newSource}
                    onChange={(e) => setNewSource(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50 dark:bg-dark-800 outline-none"
                  >
                    <option value="Website">Website</option>
                    <option value="EMI_CALCULATOR">EMI Calculator</option>
                    <option value="WhatsApp">WhatsApp</option>
                    <option value="JustDial">JustDial</option>
                    <option value="IndiaMART">IndiaMART</option>
                    <option value="Referral">Referral</option>
                    <option value="Walk-in">Walk-in</option>
                    <option value="Phone">Phone</option>
                    <option value="Email">Email</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-white mb-1">
                    {isPrivileged ? 'Assign To (Optional)' : 'Assigned Agent'}
                  </label>
                  {isPrivileged ? (
                    <select
                      value={newAssignedTo}
                      onChange={(e) => setNewAssignedTo(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50 dark:bg-dark-800 outline-none text-xs font-semibold"
                    >
                      <option value="">-- Leave Unassigned (New) --</option>
                      {(employeesData || []).map((r: any) => (
                        <option key={r.user._id} value={r.user._id}>
                          {r.user.firstName} {r.user.lastName} ({r.role || 'Sale Executive'})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-100 dark:bg-dark-800 text-slate-700 dark:text-dark-300 font-semibold text-xs">
                      You ({user?.firstName} {user?.lastName})
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-white mb-1">Service / Requirement</label>
                <input
                  type="text"
                  placeholder="e.g. Loan inquiry, GST registration..."
                  value={newService}
                  onChange={(e) => setNewService(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50 dark:bg-dark-800 outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-white mb-1">Initial Notes</label>
                <textarea
                  rows={2}
                  placeholder="Additional context from client..."
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50 dark:bg-dark-800 outline-none"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-[#E5E5E3] dark:border-[#343B46]">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="h-9 px-4 rounded-[8px] border border-[#E5E5E3] dark:border-[#343B46] text-[#20252E] dark:text-[#E5E5E3] hover:bg-[#F8F8F7] dark:hover:bg-[#272D37] font-semibold text-xs transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createLeadMutation.isPending}
                  className="h-9 px-5 rounded-[8px] bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold text-xs transition-colors disabled:opacity-50"
                >
                  {createLeadMutation.isPending ? 'Saving...' : 'Create Lead'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. Bulk Reassign Modal */}
      {bulkAssignModal && (
        <div className="fixed inset-0 z-50 bg-[#171B22]/60 flex items-center justify-center p-4 backdrop-blur-[2px]">
          <div className="bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl max-w-md w-full p-6 shadow-clean-xl space-y-4">
            <h3 className="text-base font-bold text-[#20252E] dark:text-[#F8F8F7]">
              Bulk Reassign ({selectedLeads.length} Leads)
            </h3>
            <p className="text-xs text-[#667085] dark:text-[#98A2B3]">Select target sales representative to reallocate selected leads:</p>

            <select
              value={targetRepId}
              onChange={(e) => setTargetRepId(e.target.value)}
              className="w-full h-10 px-3 rounded-[8px] border border-[#E5E5E3] dark:border-[#343B46] bg-[#F8F8F7] dark:bg-[#171B22] text-xs font-medium outline-none focus:border-[#EA580C]"
            >
              <option value="">-- Choose Team Member --</option>
              {(employeesData || []).map((r: any) => (
                <option key={r.user._id} value={r.user._id}>
                  {r.user.firstName} {r.user.lastName} ({r.role || 'Sale Executive'} • {r.workload?.openLeads || 0} active)
                </option>
              ))}
            </select>

            <div className="flex justify-end space-x-2 pt-3 border-t border-[#E5E5E3] dark:border-[#343B46]">
              <button
                onClick={() => setBulkAssignModal(false)}
                className="h-9 px-4 rounded-[8px] border border-[#E5E5E3] dark:border-[#343B46] text-[#20252E] dark:text-[#E5E5E3] font-semibold text-xs"
              >
                Cancel
              </button>
              <button
                disabled={!targetRepId || bulkAssignMutation.isPending}
                onClick={() => bulkAssignMutation.mutate()}
                className="h-9 px-5 rounded-[8px] bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold text-xs disabled:opacity-50"
              >
                {bulkAssignMutation.isPending ? 'Assigning...' : 'Confirm Assignment'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. WhatsApp Launcher Modal */}
      {activeActionModal === 'whatsapp' && selectedLeadForAction && (
        <div className="fixed inset-0 z-50 bg-[#171B22]/60 flex items-center justify-center p-4 backdrop-blur-[2px]">
          <div className="bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl max-w-lg w-full p-6 shadow-clean-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#E5E5E3] dark:border-[#343B46] pb-3">
              <h3 className="text-base font-bold text-[#20252E] dark:text-[#F8F8F7] flex items-center space-x-2">
                <MessageSquare className="h-4 w-4 text-[#16A34A]" />
                <span>WhatsApp Message Launcher</span>
              </h3>
              <button onClick={() => setActiveActionModal(null)} className="p-1 rounded-lg text-[#667085] hover:text-[#20252E] dark:text-[#98A2B3] dark:hover:text-[#F8F8F7]">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-dark-800 text-xs space-y-1">
              <p className="font-bold text-slate-700 dark:text-white">To: {selectedLeadForAction.name} ({selectedLeadForAction.phone})</p>
            </div>

            <div className="space-y-2 text-xs">
              <label className="block font-bold text-slate-700 dark:text-white">Select Pre-Approved Template</label>
              <select
                value={waTemplate}
                onChange={(e) => {
                  setWaTemplate(e.target.value);
                  setWaCustomMessage(WA_TEMPLATES[e.target.value].text(selectedLeadForAction.name, selectedLeadForAction.serviceInterested));
                }}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50 dark:bg-dark-800 outline-none"
              >
                {Object.entries(WA_TEMPLATES).map(([key, val]) => (
                  <option key={key} value={key}>{val.title}</option>
                ))}
              </select>

              <label className="block font-bold text-slate-700 dark:text-white pt-2">Message Text</label>
              <textarea
                rows={4}
                value={waCustomMessage}
                onChange={(e) => setWaCustomMessage(e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50 dark:bg-dark-800 outline-none font-sans leading-relaxed"
              />
            </div>

            <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100 dark:border-dark-800">
              <button onClick={() => setActiveActionModal(null)} className="px-4 py-2 rounded-xl text-slate-600 font-bold text-xs">
                Cancel
              </button>
              <button
                onClick={handleLaunchWhatsApp}
                className="inline-flex items-center space-x-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition shadow-md"
              >
                <MessageSquare className="h-4 w-4" />
                <span>Open WhatsApp Web/App</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 9. Email Composer Modal */}
      {activeActionModal === 'email' && selectedLeadForAction && (
        <div className="fixed inset-0 z-50 bg-[#171B22]/60 flex items-center justify-center p-4 backdrop-blur-[2px]">
          <div className="bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl max-w-lg w-full p-6 shadow-clean-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#E5E5E3] dark:border-[#343B46] pb-3">
              <h3 className="text-base font-bold text-[#20252E] dark:text-[#F8F8F7] flex items-center space-x-2">
                <Mail className="h-4 w-4 text-[#EA580C]" />
                <span>Compose Follow-Up Email</span>
              </h3>
              <button
                onClick={() => { setActiveActionModal(null); setEmailErrorMsg(null); setEmailSuccessMsg(null); }}
                className="p-1 rounded-lg text-[#667085] hover:text-[#20252E] dark:text-[#98A2B3] dark:hover:text-[#F8F8F7] transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {emailSuccessMsg && (
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center space-x-2 animate-fade-in">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{emailSuccessMsg}</span>
              </div>
            )}

            {emailErrorMsg && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-2xl text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center space-x-2 animate-fade-in">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <span>{emailErrorMsg}</span>
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-white mb-1">To</label>
                <input
                  type="text"
                  readOnly
                  value={`${selectedLeadForAction.name} <${selectedLeadForAction.email}>`}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-100 dark:bg-dark-800 text-slate-600 dark:text-slate-300 outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-white mb-1">Subject</label>
                <input
                  type="text"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  placeholder="Subject..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50 dark:bg-dark-800 text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-white mb-1">Email Body</label>
                <textarea
                  rows={6}
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  placeholder="Type email body here..."
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50 dark:bg-dark-800 text-slate-800 dark:text-white outline-none font-sans text-xs leading-relaxed focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-dark-800">
              <a
                href={`mailto:${selectedLeadForAction.email}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 text-[11px] underline"
                target="_blank"
                rel="noreferrer"
              >
                Or open in mail app
              </a>

              <div className="flex space-x-2">
                <button
                  onClick={() => { setActiveActionModal(null); setEmailErrorMsg(null); setEmailSuccessMsg(null); }}
                  className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-800 font-bold text-xs transition"
                >
                  Cancel
                </button>
                <button
                  disabled={sendEmailMutation.isPending || !emailSubject.trim() || !emailBody.trim()}
                  onClick={() => {
                    setEmailErrorMsg(null);
                    sendEmailMutation.mutate({
                      to: selectedLeadForAction.email,
                      subject: emailSubject,
                      text: emailBody,
                      leadId: selectedLeadForAction._id
                    });
                  }}
                  className="inline-flex items-center space-x-1.5 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-xs transition shadow-md shadow-blue-500/20"
                >
                  {sendEmailMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Sending...</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      <span>Send Email</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 10. Quick Call Outcome & Follow-Up Modal */}
      {callModalLead && (
        <div className="fixed inset-0 z-50 bg-[#171B22]/60 flex items-center justify-center p-4 backdrop-blur-[2px]">
          <div className="bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl max-w-lg w-full p-6 shadow-clean-xl space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E5E5E3] dark:border-[#343B46] pb-3">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-[8px] bg-[#FFF1E8] dark:bg-[#EA580C]/15 text-[#EA580C] dark:text-[#FB923C] flex items-center justify-center">
                  <Phone className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7]">Log Call Outcome &amp; Follow-Up</h3>
                  <p className="text-xs text-[#667085] dark:text-[#98A2B3]">
                    {callModalLead.name} · <span className="font-mono font-semibold text-[#20252E] dark:text-[#E5E5E3]">{callModalLead.phone}</span>
                  </p>
                </div>
              </div>
              <button
                onClick={() => setCallModalLead(null)}
                className="p-1 rounded-lg text-[#667085] hover:text-[#20252E] dark:text-[#98A2B3] dark:hover:text-[#F8F8F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {callSuccessFeedback && (
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center space-x-2 animate-fade-in">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{callSuccessFeedback}</span>
              </div>
            )}

            {/* Direct Dial Action Box */}
            <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-dark-800 border border-slate-100 dark:border-dark-700 text-xs">
              <div className="space-y-0.5">
                <p className="font-bold text-slate-700 dark:text-slate-200">Initiate Call on Device</p>
                <p className="text-[11px] text-slate-400">Click to dial from your phone / SIM app</p>
              </div>
              <a
                href={`tel:${callModalLead.phone}`}
                className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition shadow-xs hover:scale-105 active:scale-95"
              >
                <PhoneCall className="h-3.5 w-3.5" />
                <span>Dial Now</span>
              </a>
            </div>

            {/* 1. Call Outcome Tag Selector */}
            <div className="space-y-1.5">
              <label className="block font-black text-xs text-slate-700 dark:text-slate-200 uppercase tracking-wider">
                Call Outcome Tag *
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { tag: 'No Answer', label: '❌ No Answer', desc: 'No pickup, rang full', color: 'border-rose-300 text-rose-700 bg-rose-50 dark:bg-rose-950/40 dark:text-rose-300' },
                  { tag: 'Busy', label: '📵 Busy', desc: 'Line busy / rejected', color: 'border-amber-300 text-amber-700 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-300' },
                  { tag: 'Switched Off', label: '📴 Switched Off', desc: 'Unreachable / off', color: 'border-slate-300 text-slate-700 bg-slate-100 dark:bg-dark-800 dark:text-slate-300' },
                  { tag: 'Call Back Later', label: '⏱️ Call Back Later', desc: 'Client requested callback', color: 'border-blue-300 text-blue-700 bg-blue-50 dark:bg-blue-950/40 dark:text-blue-300' },
                  { tag: 'Interested', label: '👍 Connected & Interested', desc: 'Positive discussion', color: 'border-emerald-300 text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-300' },
                  { tag: 'Not Interested', label: '🚫 Not Interested', desc: 'Dropped requirement', color: 'border-zinc-300 text-zinc-700 bg-zinc-100 dark:bg-dark-800 dark:text-zinc-300' }
                ].map((item) => {
                  const isSelected = callOutcome === item.tag;
                  return (
                    <button
                      type="button"
                      key={item.tag}
                      onClick={() => {
                        setCallOutcome(item.tag);
                        setCallNotes(item.desc);
                      }}
                      className={`p-2 rounded-2xl text-left border transition-all text-xs flex flex-col justify-between ${isSelected
                        ? `${item.color} font-bold ring-2 ring-primary-500/50 shadow-xs scale-[1.02]`
                        : 'border-slate-200 dark:border-dark-700 text-slate-600 dark:text-dark-300 hover:bg-slate-50 dark:hover:bg-dark-800/80 opacity-80 hover:opacity-100'
                        }`}
                    >
                      <span className="font-bold text-[11px] truncate">{item.label}</span>
                      <span className="text-[9px] text-slate-400 dark:text-dark-400 truncate mt-0.5">{item.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Next Follow-Up Schedule Shortcuts */}
            <div className="space-y-2 pt-1">
              <label className="block font-black text-xs text-slate-700 dark:text-slate-200 uppercase tracking-wider">
                Schedule Next Follow-Up (Retry/Callback)
              </label>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setCallFollowUpDate(getTodayDate());
                    setCallFollowUpTime('04:00 PM');
                  }}
                  className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-800 transition cursor-pointer"
                >
                  ⚡ Today 4:00 PM
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCallFollowUpDate(getTomorrowDate());
                    setCallFollowUpTime('11:00 AM');
                  }}
                  className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 border border-blue-200 dark:border-blue-800 transition cursor-pointer"
                >
                  ⚡ Tomorrow 11:00 AM
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCallFollowUpDate(getInDaysDate(2));
                    setCallFollowUpTime('11:00 AM');
                  }}
                  className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-purple-50 hover:bg-purple-100 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300 border border-purple-200 dark:border-purple-800 transition cursor-pointer"
                >
                  ⚡ In 2 Days
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCallFollowUpDate(getInDaysDate(7));
                    setCallFollowUpTime('11:00 AM');
                  }}
                  className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-dark-800 dark:text-slate-300 border border-slate-200 dark:border-dark-700 transition cursor-pointer"
                >
                  ⚡ Next Week
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-slate-400 font-bold mb-0.5">Date</label>
                  <input
                    type="date"
                    value={callFollowUpDate}
                    onChange={(e) => setCallFollowUpDate(e.target.value)}
                    className="w-full p-2 rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50 dark:bg-dark-800 text-slate-800 dark:text-white text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 font-bold mb-0.5">Time</label>
                  <select
                    value={callFollowUpTime}
                    onChange={(e) => setCallFollowUpTime(e.target.value)}
                    className="w-full p-2 rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50 dark:bg-dark-800 text-slate-800 dark:text-white text-xs outline-none"
                  >
                    {['10:00 AM', '11:00 AM', '12:00 PM', '02:00 PM', '03:00 PM', '04:00 PM', '05:00 PM', '06:00 PM'].map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* 3. Notes */}
            <div className="space-y-1">
              <label className="block font-black text-xs text-slate-700 dark:text-slate-200 uppercase tracking-wider">
                Call Notes / Remark
              </label>
              <input
                type="text"
                value={callNotes}
                onChange={(e) => setCallNotes(e.target.value)}
                placeholder="Call notes / key discussion..."
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50 dark:bg-dark-800 text-slate-800 dark:text-white text-xs outline-none focus:ring-2 focus:ring-primary-500/20"
              />
            </div>

            {/* 4. Instant WhatsApp drop checkbox */}
            <label className="flex items-center space-x-2 text-xs text-slate-700 dark:text-slate-300 p-2.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/40 cursor-pointer">
              <input
                type="checkbox"
                checked={autoSendWhatsAppPing}
                onChange={(e) => setAutoSendWhatsAppPing(e.target.checked)}
                className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
              />
              <span className="font-semibold text-emerald-800 dark:text-emerald-300">
                💬 Also send WhatsApp "Sorry I missed you" follow-up message
              </span>
            </label>

            {/* Modal Actions */}
            <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100 dark:border-dark-800">
              <button
                type="button"
                onClick={() => setCallModalLead(null)}
                className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-800 font-bold text-xs transition"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={logCallAndFollowUpMutation.isPending}
                onClick={() => {
                  logCallAndFollowUpMutation.mutate({
                    leadId: callModalLead._id,
                    phoneNumber: callModalLead.phone,
                    outcome: callOutcome,
                    notes: callNotes,
                    nextFollowUpDate: callFollowUpDate,
                    nextFollowUpTime: callFollowUpTime,
                    autoSendWhatsApp: autoSendWhatsAppPing,
                    leadName: callModalLead.name
                  });
                }}
                className="inline-flex items-center space-x-1.5 px-5 py-2.5 rounded-xl btn-tri-45 disabled:opacity-50 text-white font-bold text-xs transition shadow-md active:scale-95"
              >
                {logCallAndFollowUpMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Save Call & Follow-Up</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 11. Quick Direct Schedule Follow-Up Modal */}
      {scheduleModalLead && (
        <div className="fixed inset-0 z-50 bg-[#171B22]/60 flex items-center justify-center p-4 backdrop-blur-[2px]">
          <div className="bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl max-w-md w-full p-6 shadow-clean-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#E5E5E3] dark:border-[#343B46] pb-3">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-[8px] bg-[#FFF1E8] dark:bg-[#EA580C]/15 text-[#EA580C] dark:text-[#FB923C] flex items-center justify-center">
                  <Clock className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7]">Schedule Next Follow-Up</h3>
                  <p className="text-xs text-[#667085] dark:text-[#98A2B3]">{scheduleModalLead.name}</p>
                </div>
              </div>
              <button
                onClick={() => setScheduleModalLead(null)}
                className="p-1 rounded-lg text-[#667085] hover:text-[#20252E] dark:text-[#98A2B3] dark:hover:text-[#F8F8F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {scheduleSuccessFeedback && (
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center space-x-2 animate-fade-in">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{scheduleSuccessFeedback}</span>
              </div>
            )}

            {/* Date Presets */}
            <div className="space-y-2">
              <label className="block font-black text-xs text-slate-700 dark:text-slate-200 uppercase tracking-wider">
                Quick Date Presets
              </label>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setDirectFollowUpDate(getTodayDate());
                    setDirectFollowUpTime('04:00 PM');
                  }}
                  className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-800 transition cursor-pointer"
                >
                  ⚡ Today 4:00 PM
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDirectFollowUpDate(getTomorrowDate());
                    setDirectFollowUpTime('11:00 AM');
                  }}
                  className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 border border-blue-200 dark:border-blue-800 transition cursor-pointer"
                >
                  ⚡ Tomorrow 11:00 AM
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDirectFollowUpDate(getInDaysDate(7));
                    setDirectFollowUpTime('11:00 AM');
                  }}
                  className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-dark-800 dark:text-slate-300 border border-slate-200 dark:border-dark-700 transition cursor-pointer"
                >
                  ⚡ Next Week
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>
                  <label className="block text-[10px] text-slate-400 font-bold mb-0.5">Date</label>
                  <input
                    type="date"
                    value={directFollowUpDate}
                    onChange={(e) => setDirectFollowUpDate(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50 dark:bg-dark-800 text-slate-800 dark:text-white text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 font-bold mb-0.5">Time</label>
                  <select
                    value={directFollowUpTime}
                    onChange={(e) => setDirectFollowUpTime(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50 dark:bg-dark-800 text-slate-800 dark:text-white text-xs outline-none"
                  >
                    {['10:00 AM', '11:00 AM', '12:00 PM', '02:00 PM', '03:00 PM', '04:00 PM', '05:00 PM', '06:00 PM'].map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Channel Selection */}
            <div className="space-y-1">
              <label className="block font-black text-xs text-slate-700 dark:text-slate-200 uppercase tracking-wider">
                Follow-Up Channel
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'phone', label: '📞 Phone Call' },
                  { id: 'whatsapp', label: '💬 WhatsApp' },
                  { id: 'email', label: '✉️ Email' }
                ].map((ch) => (
                  <button
                    type="button"
                    key={ch.id}
                    onClick={() => setDirectFollowUpChannel(ch.id as any)}
                    className={`p-2 rounded-xl text-xs font-bold border transition cursor-pointer ${directFollowUpChannel === ch.id
                      ? 'bg-primary-50 dark:bg-primary-950/40 border-primary-500 text-primary-700 dark:text-primary-300 shadow-xs'
                      : 'border-slate-200 dark:border-dark-700 text-slate-600 dark:text-dark-300'
                      }`}
                  >
                    {ch.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Purpose */}
            <div className="space-y-1">
              <label className="block font-black text-xs text-slate-700 dark:text-slate-200 uppercase tracking-wider">
                Purpose / Agenda
              </label>
              <input
                type="text"
                value={directFollowUpPurpose}
                onChange={(e) => setDirectFollowUpPurpose(e.target.value)}
                placeholder="Follow-up agenda..."
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50 dark:bg-dark-800 text-slate-800 dark:text-white text-xs outline-none"
              />
            </div>

            {/* Actions */}
            <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100 dark:border-dark-800">
              <button
                type="button"
                onClick={() => setScheduleModalLead(null)}
                className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-800 font-bold text-xs transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={directScheduleFollowUpMutation.isPending}
                onClick={() => {
                  directScheduleFollowUpMutation.mutate({
                    leadId: scheduleModalLead._id,
                    date: directFollowUpDate,
                    time: directFollowUpTime,
                    channel: directFollowUpChannel,
                    purpose: directFollowUpPurpose
                  });
                }}
                className="inline-flex items-center space-x-1.5 px-5 py-2.5 rounded-xl btn-tri-45 disabled:opacity-50 text-white font-bold text-xs transition shadow-md active:scale-95 cursor-pointer"
              >
                {directScheduleFollowUpMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Scheduling...</span>
                  </>
                ) : (
                  <>
                    <Clock className="h-4 w-4" />
                    <span>Save Follow-Up</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ELIGIBILITY ASSESSMENT DETAILS MODAL */}
      {eligibilityModalLead && (() => {
        const cf = (eligibilityModalLead.customFields && typeof eligibilityModalLead.customFields === 'object')
          ? eligibilityModalLead.customFields
          : {};
        const matchedSchemes: any[] = Array.isArray(cf.matchedSchemes) ? cf.matchedSchemes : [];
        const summaryCounts = cf.summaryCounts && typeof cf.summaryCounts === 'object' ? cf.summaryCounts : null;
        const fundingCategories: string[] = Array.isArray(cf.fundingCategories) ? cf.fundingCategories : [];

        const getStatusBadgeClass = (status: string) => {
          switch (status) {
            case 'LIKELY_ELIGIBLE':
              return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60';
            case 'POTENTIALLY_ELIGIBLE':
              return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60';
            case 'VERIFICATION_REQUIRED':
              return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/60';
            default:
              return 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-dark-800 dark:text-slate-300 dark:border-dark-700';
          }
        };

        return (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white dark:bg-dark-900 border border-slate-200 dark:border-dark-800 rounded-2xl max-w-2xl w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-bold text-lg text-slate-900 dark:text-white">
                    Assessment Details — {eligibilityModalLead.name}
                  </h3>
                  {eligibilityModalLead.leadId && (
                    <p className="text-[11px] font-mono font-semibold text-blue-600 dark:text-blue-400">
                      {eligibilityModalLead.leadId}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setEligibilityModalLead(null)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-dark-800 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-4 text-xs">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-dark-800/70 border border-slate-200 dark:border-dark-700 grid sm:grid-cols-2 gap-2.5 text-slate-700 dark:text-slate-200">
                  <div><strong>Business:</strong> {cf.businessName || eligibilityModalLead.company || '—'}</div>
                  <div><strong>Mobile:</strong> {eligibilityModalLead.phone || '—'}</div>
                  <div><strong>Sector:</strong> {cf.businessSector || '—'}</div>
                  <div><strong>State:</strong> {cf.state || eligibilityModalLead.location || '—'}</div>
                  <div><strong>Assessment ID:</strong> <span className="font-mono">{cf.assessmentId || 'N/A'}</span></div>
                  <div><strong>Report ID:</strong> <span className="font-mono">{cf.reportId || 'N/A'}</span></div>
                  {fundingCategories.length > 0 && (
                    <div className="sm:col-span-2">
                      <strong>Funding Categories:</strong> {fundingCategories.join(', ')}
                    </div>
                  )}
                  <div>
                    <strong>Consultation Requested:</strong>{' '}
                    <span className={cf.consultationRequested ? 'text-emerald-600 dark:text-emerald-400 font-bold' : ''}>
                      {cf.consultationRequested ? 'Yes' : 'No'}
                    </span>
                  </div>
                </div>

                {summaryCounts && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50 text-center">
                      <div className="text-base font-black text-emerald-700 dark:text-emerald-300">{Number(summaryCounts.likelyEligible || 0)}</div>
                      <div className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">Likely Eligible</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/50 text-center">
                      <div className="text-base font-black text-amber-700 dark:text-amber-300">{Number(summaryCounts.potentiallyEligible || 0)}</div>
                      <div className="text-[10px] font-bold text-amber-600 dark:text-amber-400">Potentially Eligible</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-800/50 text-center">
                      <div className="text-base font-black text-blue-700 dark:text-blue-300">{Number(summaryCounts.verificationRequired || 0)}</div>
                      <div className="text-[10px] font-bold text-blue-600 dark:text-blue-400">Verification Req.</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-dark-800 border border-slate-200 dark:border-dark-700 text-center">
                      <div className="text-base font-black text-slate-700 dark:text-slate-200">{Number(summaryCounts.totalEvaluated || matchedSchemes.length || 0)}</div>
                      <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Total Evaluated</div>
                    </div>
                  </div>
                )}

                <div>
                  <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-2">
                    Matched Schemes ({matchedSchemes.length})
                  </h4>
                  {eligibilityModalLoading && matchedSchemes.length === 0 ? (
                    <div className="p-4 rounded-xl border border-slate-200 dark:border-dark-700 flex items-center justify-center space-x-2 text-slate-500 dark:text-slate-400">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Loading matched schemes...</span>
                    </div>
                  ) : matchedSchemes.length === 0 ? (
                    <div className="p-4 rounded-xl border border-dashed border-slate-200 dark:border-dark-700 text-center text-slate-500 dark:text-slate-400">
                      Scheme-wise breakdown is not attached to this lead yet. Re-sync eligibility leads to populate matched schemes.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {matchedSchemes.map((s: any, idx: number) => (
                        <div
                          key={`${s.schemeCode || s.schemeName || idx}-${idx}`}
                          className="p-3 rounded-xl border border-slate-200 dark:border-dark-700 bg-white dark:bg-dark-800/40 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 dark:text-white">{s.schemeName}</div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2">
                              <span>Rule v{s.ruleVersionUsed || 1}</span>
                              {s.category && <span>• {s.category}</span>}
                              {s.maxBenefitDisplay && <span>• {s.maxBenefitDisplay}</span>}
                            </div>
                          </div>
                          <span className={`px-2.5 py-1 rounded-full border font-bold text-[10px] shrink-0 ${getStatusBadgeClass(s.status)}`}>
                            {s.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* EMI Calculator Lead Details Modal */}
      {emiModalLead && (() => {
        const cf = (emiModalLead.customFields && typeof emiModalLead.customFields === 'object')
          ? emiModalLead.customFields
          : {};
        const emi = (cf.emiCalculator && typeof cf.emiCalculator === 'object') ? cf.emiCalculator : {};
        const schemes = Array.isArray(emi.recommendedSchemes) ? emi.recommendedSchemes : [];
        const lookupStatus = String(emi.phoneValidationStatus || cf.phoneValidationStatus || 'unavailable').toLowerCase();
        const isReachable = lookupStatus === 'valid_reachable';
        const lineInfo = [emi.phoneLineStatus, emi.phoneLineType].filter(Boolean).join(' • ') || 'Not available';
        const lookupAtLabel = emi.phoneLookupAt ? new Date(emi.phoneLookupAt).toLocaleString('en-IN') : '—';
        const fmtINR = (val: any) =>
          val !== undefined && val !== null && Number.isFinite(Number(val))
            ? `₹${Math.round(Number(val)).toLocaleString('en-IN')}`
            : '—';
        const assignedLabel = emiModalLead.assignedTo && typeof emiModalLead.assignedTo === 'object'
          ? `${emiModalLead.assignedTo.firstName || ''} ${emiModalLead.assignedTo.lastName || ''}`.trim() || emiModalLead.assignedTo.email || 'Assigned'
          : 'Unassigned';

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] rounded-2xl shadow-2xl w-full max-w-2xl max-h-[85vh] overflow-y-auto p-6 space-y-5">
              <div className="flex items-start justify-between gap-4 border-b border-[#E5E5E3] dark:border-[#343B46] pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-[#20252E] dark:text-[#F8F8F7]">
                      EMI Calculator Details — {emiModalLead.name}
                    </h3>
                    {emiModalLead.leadId && (
                      <span className="font-mono text-[11px] font-semibold text-[#EA580C] bg-[#FFF1E8] dark:bg-[#EA580C]/15 dark:text-[#FB923C] px-2 py-0.5 rounded-md border border-[#FFC299]/70 dark:border-[#EA580C]/30">
                        {emiModalLead.leadId}
                      </span>
                    )}
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${isReachable
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                      : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                      }`}>
                      Lookup: {lookupStatus.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-[#667085] dark:text-[#98A2B3] mt-1">
                    Source: EMI_CALCULATOR • Assigned: {assignedLabel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEmiModalLead(null)}
                  className="p-1.5 rounded-lg text-[#667085] hover:bg-[#F8F8F7] dark:hover:bg-[#171B22] cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46]">
                  <span className="text-[#667085] dark:text-[#98A2B3] block text-[10px] uppercase font-semibold">Requested Loan</span>
                  <span className="font-mono font-bold text-[#EA580C] dark:text-[#FB923C] text-sm">{fmtINR(emi.requestedLoanAmount ?? emiModalLead.expectedValue)}</span>
                </div>
                <div className="p-3 rounded-xl bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46]">
                  <span className="text-[#667085] dark:text-[#98A2B3] block text-[10px] uppercase font-semibold">Monthly EMI</span>
                  <span className="font-mono font-bold text-[#20252E] dark:text-[#F8F8F7] text-sm">{fmtINR(emi.monthlyEmi)}</span>
                </div>
                <div className="p-3 rounded-xl bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46]">
                  <span className="text-[#667085] dark:text-[#98A2B3] block text-[10px] uppercase font-semibold">Interest Rate</span>
                  <span className="font-mono font-bold text-[#20252E] dark:text-[#F8F8F7] text-sm">
                    {emi.interestRate !== undefined && emi.interestRate !== null ? `${emi.interestRate}% p.a.` : '—'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46]">
                  <span className="text-[#667085] dark:text-[#98A2B3] block text-[10px] uppercase font-semibold">Loan Tenure</span>
                  <span className="font-bold text-[#20252E] dark:text-[#F8F8F7]">
                    {emi.loanTenure ? `${emi.loanTenure} ${emi.tenureUnit || 'years'}` : '—'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46]">
                  <span className="text-[#667085] dark:text-[#98A2B3] block text-[10px] uppercase font-semibold">Total Interest</span>
                  <span className="font-mono font-bold text-[#20252E] dark:text-[#F8F8F7]">{fmtINR(emi.totalInterestPayable)}</span>
                </div>
                <div className="p-3 rounded-xl bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46]">
                  <span className="text-[#667085] dark:text-[#98A2B3] block text-[10px] uppercase font-semibold">Total Repayment</span>
                  <span className="font-mono font-bold text-[#20252E] dark:text-[#F8F8F7]">{fmtINR(emi.totalRepaymentAmount)}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-[#F8F8F7] dark:bg-[#171B22] p-4 rounded-xl border border-[#E5E5E3] dark:border-[#343B46]">
                <div><strong>Business Name:</strong> {emiModalLead.company || '—'}</div>
                <div><strong>Phone:</strong> {emiModalLead.phone || '—'}</div>
                <div><strong>Line Status / Type:</strong> {lineInfo}</div>
                <div><strong>Lookup Checked:</strong> {lookupAtLabel}</div>
                <div><strong>Business Category:</strong> {emi.businessCategory || '—'}</div>
                <div><strong>Business Stage:</strong> {emi.businessStage || '—'}</div>
                <div><strong>Applicant Category:</strong> {emi.applicantCategory || '—'}</div>
                <div><strong>Submitted:</strong> {new Date(emi.submittedAt || emiModalLead.createdAt).toLocaleString('en-IN')}</div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#667085] dark:text-[#98A2B3]">
                  Recommended Government Schemes ({schemes.length})
                </h4>
                {schemes.length === 0 ? (
                  <p className="text-xs text-[#667085] dark:text-[#98A2B3]">No scheme recommendations recorded.</p>
                ) : (
                  <div className="space-y-2">
                    {schemes.map((s: any, idx: number) => (
                      <div key={idx} className="p-3 rounded-xl border border-[#E5E5E3] dark:border-[#343B46] flex items-center justify-between gap-3">
                        <div>
                          <div className="text-xs font-bold text-[#20252E] dark:text-[#F8F8F7]">{s.schemeName}</div>
                          <div className="text-[11px] text-[#667085] dark:text-[#98A2B3]">
                            {[s.category, s.maxBenefitDisplay, s.interestRateRange].filter(Boolean).join(' • ') || s.schemeCode || 'Recommended Scheme'}
                          </div>
                        </div>
                        {typeof s.matchScore === 'number' && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                            {s.matchScore}% match
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E5E3] dark:border-[#343B46]">
                <button
                  type="button"
                  onClick={() => setEmiModalLead(null)}
                  className="h-9 px-4 rounded-[8px] border border-[#E5E5E3] dark:border-[#343B46] text-xs font-semibold text-[#20252E] dark:text-[#E5E5E3] cursor-pointer"
                >
                  Close
                </button>
                <Link
                  to={`/leads/${emiModalLead._id}`}
                  onClick={() => setEmiModalLead(null)}
                  className="inline-flex items-center h-9 px-4 rounded-[8px] bg-[#EA580C] hover:bg-[#C2410C] text-xs font-semibold text-white cursor-pointer"
                >
                  Open Full Lead Record
                </Link>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
