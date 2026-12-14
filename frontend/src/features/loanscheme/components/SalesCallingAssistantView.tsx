import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  Circle,
  Copy,
  ListChecks,
  MessageSquareQuote,
  PhoneCall,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CLIENT_OBJECTIONS,
  SALES_CALLING_STEPS,
  type ClientObjectionItem,
  type SalesScriptStep,
  formatAllObjectionsForCopy,
  formatFullScriptForCopy,
  formatStepForCopy,
  getStepSearchableText,
} from '../data/salesCallingScript';

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below when clipboard API is blocked by browser context
    }
  }

  if (typeof document === 'undefined') return false;

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  textarea.style.pointerEvents = 'none';
  document.body.appendChild(textarea);
  textarea.select();

  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  }
  document.body.removeChild(textarea);
  return copied;
}

function renderInlinePlaceholders(text: string): React.ReactNode {
  const parts = text.split(/(\[Your Name\]|\[Client Name\])/g);
  if (parts.length === 1) return text;

  return parts.map((part, idx) => {
    if (part === '[Your Name]' || part === '[Client Name]') {
      return (
        <span
          key={`${part}-${idx}`}
          className="inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded bg-[#FFF1E8] dark:bg-[#EA580C]/20 text-[#EA580C] dark:text-[#FB923C] border border-[#EA580C]/30 font-semibold text-[0.92em]"
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const SalesCallingAssistantView: React.FC = () => {
  const [scriptSearch, setScriptSearch] = useState('');
  const [objectionSearch, setObjectionSearch] = useState('');
  const [objectionFilter, setObjectionFilter] = useState<'all' | 'frequent'>('all');

  const [expandedSteps, setExpandedSteps] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(SALES_CALLING_STEPS.map((s) => [s.id, true]))
  );
  const [completedSteps, setCompletedSteps] = useState<Record<string, boolean>>({});
  const [activeStepId, setActiveStepId] = useState<string>(SALES_CALLING_STEPS[0].id);

  const [openObjections, setOpenObjections] = useState<Record<string, boolean>>({
    [CLIENT_OBJECTIONS[0].id]: true,
  });

  // Mobile/tablet (<1024px) panel switching + quick collapsible objection bar
  const [mobileTab, setMobileTab] = useState<'script' | 'objections'>('script');
  const [mobileObjectionsDrawerOpen, setMobileObjectionsDrawerOpen] = useState(false);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const stepRefs = useRef<Record<string, HTMLElement | null>>({});

  const triggerCopy = async (key: string, text: string) => {
    const ok = await copyTextToClipboard(text);
    if (!ok) return;

    setCopiedKey(key);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedKey((current) => (current === key ? null : current));
    }, 1800);
  };

  const filteredSteps = useMemo(() => {
    const query = scriptSearch.trim().toLowerCase();
    if (!query) return SALES_CALLING_STEPS;
    return SALES_CALLING_STEPS.filter((step) => getStepSearchableText(step).includes(query));
  }, [scriptSearch]);

  const filteredObjections = useMemo(() => {
    const query = objectionSearch.trim().toLowerCase();
    return CLIENT_OBJECTIONS.filter((item) => {
      if (objectionFilter === 'frequent' && !item.isFrequent) return false;
      if (!query) return true;
      const haystack = `${item.clientQuestion} ${item.salesResponse} ${item.keywords.join(' ')}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [objectionSearch, objectionFilter]);

  const completedCount = useMemo(
    () => SALES_CALLING_STEPS.filter((step) => Boolean(completedSteps[step.id])).length,
    [completedSteps]
  );

  const allStepsExpanded = useMemo(
    () => filteredSteps.length > 0 && filteredSteps.every((step) => expandedSteps[step.id] !== false),
    [filteredSteps, expandedSteps]
  );

  const allObjectionsOpen = useMemo(
    () => filteredObjections.length > 0 && filteredObjections.every((item) => Boolean(openObjections[item.id])),
    [filteredObjections, openObjections]
  );

  const frequentCount = useMemo(
    () => CLIENT_OBJECTIONS.filter((item) => item.isFrequent).length,
    []
  );

  const toggleStepExpanded = (stepId: string) => {
    setExpandedSteps((prev) => ({ ...prev, [stepId]: !(prev[stepId] !== false) }));
  };

  const toggleAllSteps = () => {
    const nextValue = !allStepsExpanded;
    setExpandedSteps((prev) => {
      const updated = { ...prev };
      filteredSteps.forEach((step) => {
        updated[step.id] = nextValue;
      });
      return updated;
    });
  };

  const toggleStepCompleted = (stepId: string) => {
    setCompletedSteps((prev) => ({ ...prev, [stepId]: !prev[stepId] }));
  };

  const jumpToStep = (stepId: string) => {
    setActiveStepId(stepId);
    setMobileTab('script');
    setScriptSearch('');
    setExpandedSteps((prev) => ({ ...prev, [stepId]: true }));
    window.requestAnimationFrame(() => {
      const target = stepRefs.current[stepId];
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  };

  const toggleObjection = (id: string) => {
    setOpenObjections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleAllObjections = () => {
    const nextValue = !allObjectionsOpen;
    setOpenObjections((prev) => {
      const updated = { ...prev };
      filteredObjections.forEach((item) => {
        updated[item.id] = nextValue;
      });
      return updated;
    });
  };

  const renderObjectionsSidebarBody = () => (
    <div className="bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl shadow-xs overflow-hidden flex flex-col">
      {/* Sidebar Header */}
      <div className="px-4 py-3.5 bg-[#171B22] text-white border-b border-[#343B46]">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-md bg-[#EA580C] text-white flex items-center justify-center shrink-0">
                <ShieldAlert className="w-3.5 h-3.5" />
              </span>
              <h2 className="text-sm font-bold tracking-tight text-white m-0">
                Client Objection Handling
              </h2>
            </div>
            <p className="text-[11.5px] text-[#98A2B3] mt-1 mb-0 leading-snug">
              Common client questions and recommended responses.
            </p>
          </div>
          <button
            type="button"
            onClick={() => triggerCopy('all-objections', formatAllObjectionsForCopy(CLIENT_OBJECTIONS))}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors shrink-0 border ${
              copiedKey === 'all-objections'
                ? 'bg-[#16A34A]/20 text-[#4ADE80] border-[#16A34A]/40'
                : 'bg-[#20252E] hover:bg-[#343B46] text-white border-[#343B46]'
            }`}
            title="Copy all objections and responses"
          >
            {copiedKey === 'all-objections' ? (
              <>
                <Check className="w-3 h-3" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3 text-[#FB923C]" />
                <span>Copy All</span>
              </>
            )}
          </button>
        </div>

        {/* Objection Search */}
        <div className="relative mt-3">
          <Search className="w-3.5 h-3.5 text-[#98A2B3] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={objectionSearch}
            onChange={(e) => setObjectionSearch(e.target.value)}
            placeholder="Search objections by keyword..."
            aria-label="Search objections by keyword"
            className="w-full h-8 pl-8 pr-7 rounded-lg bg-[#20252E] border border-[#343B46] text-xs text-white placeholder-[#98A2B3] focus:outline-none focus:border-[#EA580C]"
          />
          {objectionSearch && (
            <button
              type="button"
              onClick={() => setObjectionSearch('')}
              aria-label="Clear objection search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#98A2B3] hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Quick Filter Chips + Expand/Collapse */}
        <div className="mt-2.5 flex items-center justify-between gap-2 flex-wrap">
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setObjectionFilter('all')}
              className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                objectionFilter === 'all'
                  ? 'bg-[#EA580C] text-white'
                  : 'bg-[#20252E] text-[#CBD5E1] hover:text-white border border-[#343B46]'
              }`}
            >
              All ({CLIENT_OBJECTIONS.length})
            </button>
            <button
              type="button"
              onClick={() => setObjectionFilter('frequent')}
              className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                objectionFilter === 'frequent'
                  ? 'bg-[#EA580C] text-white'
                  : 'bg-[#20252E] text-[#CBD5E1] hover:text-white border border-[#343B46]'
              }`}
            >
              Frequent ({frequentCount})
            </button>
          </div>
          <button
            type="button"
            onClick={toggleAllObjections}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#CBD5E1] hover:text-white transition-colors"
          >
            <ChevronsUpDown className="w-3 h-3" />
            <span>{allObjectionsOpen ? 'Collapse all' : 'Expand all'}</span>
          </button>
        </div>
      </div>

      {/* Accordion Items */}
      <section
        aria-label="Client Objection Handling"
        className="p-3 space-y-2.5 lg:max-h-[calc(100vh-250px)] lg:overflow-y-auto overscroll-contain [scrollbar-gutter:stable]"
      >
        {filteredObjections.length === 0 ? (
          <div className="py-8 px-4 text-center rounded-lg border border-dashed border-[#E5E5E3] dark:border-[#343B46] bg-[#F8F8F7] dark:bg-[#171B22]">
            <p className="text-xs font-semibold text-[#20252E] dark:text-white m-0">
              No matching objections found
            </p>
            <p className="text-[11px] text-[#667085] dark:text-[#98A2B3] mt-1 mb-3">
              Try another keyword or reset the filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setObjectionSearch('');
                setObjectionFilter('all');
              }}
              className="px-3 py-1.5 rounded-lg bg-[#20252E] text-white text-xs font-semibold hover:bg-[#343B46]"
            >
              Reset Filter
            </button>
          </div>
        ) : (
          filteredObjections.map((item: ClientObjectionItem) => {
            const isOpen = Boolean(openObjections[item.id]);
            const copyId = `obj-${item.id}`;
            const isCopied = copiedKey === copyId;

            return (
              <details
                key={item.id}
                open={isOpen}
                className={`group rounded-lg border transition-colors ${
                  isOpen
                    ? 'border-[#EA580C]/45 bg-[#FFF1E8]/35 dark:bg-[#171B22]'
                    : 'border-[#E5E5E3] dark:border-[#343B46] bg-white dark:bg-[#20252E] hover:border-[#D0D5DD] dark:hover:border-[#475569]'
                }`}
              >
                <summary
                  onClick={(e) => {
                    e.preventDefault();
                    toggleObjection(item.id);
                  }}
                  aria-expanded={isOpen}
                  className="list-none cursor-pointer select-none px-3 py-2.5 flex items-start gap-2 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]/40"
                >
                  <span className="mt-0.5 text-[#EA580C] shrink-0">
                    {isOpen ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-[#667085] dark:text-[#98A2B3]" />
                    )}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#667085] dark:text-[#98A2B3]">
                        <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-[#20252E] dark:bg-[#343B46] text-white text-[10px]">
                          {item.order}
                        </span>
                        <span>Objection</span>
                      </span>
                      {item.isFrequent && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#FFF1E8] dark:bg-[#EA580C]/20 text-[#EA580C] dark:text-[#FB923C] text-[10px] font-semibold">
                          Frequent
                        </span>
                      )}
                    </div>
                    <span className="block text-[12.5px] font-semibold text-[#20252E] dark:text-white leading-snug">
                      {item.clientQuestion}
                    </span>
                  </div>
                </summary>

                <div className="px-3 pb-3 pt-1">
                  <div className="rounded-lg bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] border-l-[3px] border-l-[#EA580C] p-2.5">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#EA580C] dark:text-[#FB923C]">
                        Sales Person
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          triggerCopy(
                            copyId,
                            `${item.clientQuestion}\nSales Person:\n${item.salesResponse}`
                          )
                        }
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold transition-colors border ${
                          isCopied
                            ? 'bg-[#DCFCE7] text-[#16A34A] border-[#16A34A]/30 dark:bg-[#16A34A]/20 dark:text-[#4ADE80]'
                            : 'bg-[#F8F8F7] hover:bg-[#FFF1E8] text-[#20252E] hover:text-[#EA580C] border-[#E5E5E3] dark:bg-[#171B22] dark:text-[#CBD5E1] dark:border-[#343B46]'
                        }`}
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3 h-3" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                    <p className="text-[12.5px] text-[#343B46] dark:text-[#E2E8F0] leading-relaxed m-0">
                      {item.salesResponse}
                    </p>
                  </div>
                </div>
              </details>
            );
          })
        )}
      </section>
    </div>
  );

  return (
    <div className="w-full space-y-4">
      {/* Top Hero & Call Toolbar */}
      <div className="bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-[#FFF1E8] dark:bg-[#EA580C]/15 text-[#EA580C] dark:text-[#FB923C] text-[11px] font-semibold border border-[#EA580C]/20 mb-2">
              <PhoneCall className="w-3.5 h-3.5" />
              <span>Sales Calling Assistant • Live Call Playbook</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-[#20252E] dark:text-white tracking-tight m-0">
              ArthoVista Sales Calling Script &amp; Objection Guide
            </h2>
            <p className="text-xs sm:text-[13px] text-[#667085] dark:text-[#98A2B3] mt-1 mb-0">
              Follow the 5-step Hinglish conversation flow to pitch Government &amp; Private Funding, qualify leads, and handle live objections.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              type="button"
              onClick={toggleAllSteps}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#F8F8F7] hover:bg-[#EFEFED] dark:bg-[#171B22] dark:hover:bg-[#343B46] text-[#20252E] dark:text-[#E2E8F0] border border-[#E5E5E3] dark:border-[#343B46] transition-colors"
            >
              <ChevronsUpDown className="w-3.5 h-3.5 text-[#667085]" />
              <span>{allStepsExpanded ? 'Collapse Steps' : 'Expand Steps'}</span>
            </button>

            <button
              type="button"
              onClick={() => triggerCopy('full-script', formatFullScriptForCopy())}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors shadow-xs ${
                copiedKey === 'full-script'
                  ? 'bg-[#16A34A] text-white'
                  : 'bg-[#EA580C] hover:bg-[#DC4E07] text-white'
              }`}
            >
              {copiedKey === 'full-script' ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Copied Full Script</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Entire Script</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Script Search + Session Call Checklist */}
        <div className="mt-4 pt-4 border-t border-[#E5E5E3] dark:border-[#343B46] space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Search within script */}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#98A2B3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={scriptSearch}
                onChange={(e) => setScriptSearch(e.target.value)}
                placeholder="Search within calling script (e.g. subsidy, WhatsApp, turnover)..."
                aria-label="Search within calling script"
                className="w-full h-9 pl-9 pr-8 rounded-lg bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46] text-xs text-[#20252E] dark:text-white placeholder-[#98A2B3] focus:outline-none focus:border-[#EA580C] focus:ring-2 focus:ring-[#EA580C]/15"
              />
              {scriptSearch && (
                <button
                  type="button"
                  onClick={() => setScriptSearch('')}
                  aria-label="Clear script search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#98A2B3] hover:text-[#20252E] dark:hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Session Checklist Status */}
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#20252E] dark:text-[#E2E8F0]">
                <ListChecks className="w-4 h-4 text-[#EA580C]" />
                <span>Call Checklist:</span>
                <span className="px-2 py-0.5 rounded-md bg-[#FFF1E8] dark:bg-[#EA580C]/20 text-[#EA580C] dark:text-[#FB923C] font-bold">
                  {completedCount}/{SALES_CALLING_STEPS.length}
                </span>
              </div>
              {completedCount > 0 && (
                <button
                  type="button"
                  onClick={() => setCompletedSteps({})}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-[#667085] hover:text-[#20252E] dark:text-[#98A2B3] dark:hover:text-white bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46]"
                  title="Reset current call checklist"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {/* 5-Stage Quick Navigation + Completion Checklist */}
          <div
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2"
            role="navigation"
            aria-label="Calling script stage checklist"
          >
            {SALES_CALLING_STEPS.map((step) => {
              const isDone = Boolean(completedSteps[step.id]);
              const isCurrent = activeStepId === step.id;

              return (
                <div
                  key={step.id}
                  className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border transition-all ${
                    isDone
                      ? 'bg-[#DCFCE7]/50 dark:bg-[#16A34A]/15 border-[#16A34A]/35'
                      : isCurrent
                        ? 'bg-[#FFF1E8]/75 dark:bg-[#EA580C]/15 border-[#EA580C]/45'
                        : 'bg-[#F8F8F7] dark:bg-[#171B22] border-[#E5E5E3] dark:border-[#343B46] hover:border-[#D0D5DD]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => jumpToStep(step.id)}
                    className="flex items-center gap-2 min-w-0 flex-1 text-left"
                    title={`Jump to ${step.title}`}
                  >
                    <span
                      className={`w-5 h-5 rounded-md text-[11px] font-bold flex items-center justify-center shrink-0 ${
                        isDone
                          ? 'bg-[#16A34A] text-white'
                          : isCurrent
                            ? 'bg-[#EA580C] text-white'
                            : 'bg-[#20252E] dark:bg-[#343B46] text-white'
                      }`}
                    >
                      {step.stepNumber}
                    </span>
                    <span className="text-xs font-semibold text-[#20252E] dark:text-white truncate">
                      {step.checklistLabel}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleStepCompleted(step.id)}
                    aria-label={
                      isDone
                        ? `Mark ${step.checklistLabel} incomplete`
                        : `Mark ${step.checklistLabel} completed`
                    }
                    className={`p-0.5 rounded transition-colors shrink-0 ${
                      isDone
                        ? 'text-[#16A34A]'
                        : 'text-[#98A2B3] hover:text-[#EA580C]'
                    }`}
                    title={isDone ? 'Completed' : 'Mark stage completed'}
                  >
                    {isDone ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <Circle className="w-4 h-4" />
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Responsive Switcher + Collapsible Quick Panel (<1024px) */}
      <div className="lg:hidden space-y-2.5">
        <div className="flex items-center justify-between gap-2 bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl p-1.5">
          <button
            type="button"
            onClick={() => setMobileTab('script')}
            className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
              mobileTab === 'script'
                ? 'bg-[#20252E] text-white dark:bg-[#EA580C]'
                : 'text-[#667085] dark:text-[#98A2B3]'
            }`}
          >
            Calling Script ({filteredSteps.length})
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('objections')}
            className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
              mobileTab === 'objections'
                ? 'bg-[#EA580C] text-white'
                : 'text-[#667085] dark:text-[#98A2B3]'
            }`}
          >
            Client Objections ({CLIENT_OBJECTIONS.length})
          </button>
        </div>

        {mobileTab === 'script' && (
          <div className="bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setMobileObjectionsDrawerOpen((v) => !v)}
              aria-expanded={mobileObjectionsDrawerOpen}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-[#20252E] dark:text-white bg-[#FFF1E8]/60 dark:bg-[#171B22]"
            >
              <span className="inline-flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[#EA580C]" />
                <span>Quick Objection Reference ({CLIENT_OBJECTIONS.length})</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[#EA580C] transition-transform ${
                  mobileObjectionsDrawerOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
            {mobileObjectionsDrawerOpen && (
              <div className="p-2 border-t border-[#E5E5E3] dark:border-[#343B46]">
                {renderObjectionsSidebarBody()}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Two-Column Interface (70% Script / 30% Objection Sidebar on Desktop) */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,7fr)_minmax(310px,3fr)] gap-5 items-start">
        {/* Left / Main Column (70%) */}
        <div className={`space-y-4 min-w-0 ${mobileTab === 'objections' ? 'hidden lg:block' : 'block'}`}>
          {filteredSteps.length === 0 ? (
            <div className="bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl p-10 text-center">
              <p className="text-sm font-semibold text-[#20252E] dark:text-white m-0">
                No calling script sections matched "{scriptSearch}"
              </p>
              <p className="text-xs text-[#667085] dark:text-[#98A2B3] mt-1 mb-4">
                Clear the search box to view all 5 calling stages.
              </p>
              <button
                type="button"
                onClick={() => setScriptSearch('')}
                className="px-4 py-2 rounded-lg bg-[#EA580C] hover:bg-[#DC4E07] text-white text-xs font-semibold"
              >
                Show Full Calling Script
              </button>
            </div>
          ) : (
            filteredSteps.map((step: SalesScriptStep) => {
              const isExpanded = expandedSteps[step.id] !== false;
              const isDone = Boolean(completedSteps[step.id]);
              const copyId = `step-${step.id}`;
              const isCopied = copiedKey === copyId;

              return (
                <article
                  key={step.id}
                  ref={(el) => {
                    stepRefs.current[step.id] = el;
                  }}
                  onClick={() => setActiveStepId(step.id)}
                  className={`scroll-mt-24 bg-white dark:bg-[#20252E] border rounded-xl shadow-xs overflow-hidden transition-colors ${
                    activeStepId === step.id
                      ? 'border-[#EA580C]/50'
                      : 'border-[#E5E5E3] dark:border-[#343B46]'
                  }`}
                >
                  {/* Step Card Header */}
                  <div className="px-4 sm:px-5 py-3.5 bg-[#F8F8F7] dark:bg-[#171B22] border-b border-[#E5E5E3] dark:border-[#343B46] flex flex-wrap items-center justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => toggleStepExpanded(step.id)}
                      aria-expanded={isExpanded}
                      className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                    >
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#EA580C] text-white text-[11px] font-bold tracking-wide shrink-0">
                        STEP {step.stepNumber}
                      </span>
                      <h3 className="text-sm sm:text-[15px] font-bold text-[#20252E] dark:text-white m-0 truncate">
                        {step.title.replace(/^STEP \d+:\s*/, '')}
                      </h3>
                      <ChevronDown
                        className={`w-4 h-4 text-[#667085] dark:text-[#98A2B3] shrink-0 transition-transform ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleStepCompleted(step.id);
                        }}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11.5px] font-semibold border transition-colors ${
                          isDone
                            ? 'bg-[#DCFCE7] text-[#16A34A] border-[#16A34A]/30 dark:bg-[#16A34A]/20 dark:text-[#4ADE80]'
                            : 'bg-white hover:bg-[#FFF1E8] text-[#667085] hover:text-[#EA580C] border-[#E5E5E3] dark:bg-[#20252E] dark:text-[#CBD5E1] dark:border-[#343B46]'
                        }`}
                      >
                        {isDone ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Completed</span>
                          </>
                        ) : (
                          <>
                            <Circle className="w-3.5 h-3.5" />
                            <span>Mark Done</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          triggerCopy(copyId, formatStepForCopy(step));
                        }}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11.5px] font-semibold border transition-colors ${
                          isCopied
                            ? 'bg-[#16A34A] text-white border-[#16A34A]'
                            : 'bg-[#20252E] hover:bg-[#343B46] text-white border-[#20252E] dark:bg-[#343B46] dark:hover:bg-[#475569] dark:border-[#343B46]'
                        }`}
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-[#FB923C]" />
                            <span>Copy Section</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Step Card Content */}
                  {isExpanded && (
                    <div className="p-4 sm:p-5 space-y-4">
                      {/* Sales Person Spoken Dialogue Block */}
                      <div className="rounded-xl bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46] border-l-[3px] border-l-[#EA580C] p-4 space-y-2.5">
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#EA580C] dark:text-[#FB923C]">
                          <MessageSquareQuote className="w-3.5 h-3.5" />
                          <span>{step.speakerLabel}</span>
                        </div>

                        {step.paragraphs && (
                          <div className="space-y-2.5">
                            {step.paragraphs.map((line, lineIdx) => {
                              const isFinalQuestion =
                                step.stepNumber === 5 &&
                                lineIdx === step.paragraphs!.length - 1;
                              return (
                                <p
                                  key={lineIdx}
                                  className={`text-[13.5px] leading-relaxed m-0 ${
                                    isFinalQuestion
                                      ? 'font-semibold text-[#20252E] dark:text-white pt-1.5 border-t border-[#E5E5E3] dark:border-[#343B46]'
                                      : 'text-[#20252E] dark:text-[#E2E8F0]'
                                  }`}
                                >
                                  {renderInlinePlaceholders(line)}
                                </p>
                              );
                            })}
                          </div>
                        )}

                        {/* Step 4 Qualification Questions */}
                        {step.qualificationLeadIn && (
                          <p className="text-[13.5px] font-medium text-[#20252E] dark:text-[#E2E8F0] m-0">
                            {step.qualificationLeadIn}
                          </p>
                        )}

                        {step.qualificationQuestions && (
                          <ol className="space-y-2 mt-2 mb-0 pl-0 list-none">
                            {step.qualificationQuestions.map((question, qIdx) => (
                              <li
                                key={qIdx}
                                className="flex items-start gap-2.5 p-2.5 rounded-lg bg-white dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46]"
                              >
                                <span className="w-5 h-5 rounded-md bg-[#20252E] dark:bg-[#EA580C] text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                                  {qIdx + 1}
                                </span>
                                <span className="text-[13.5px] font-medium text-[#20252E] dark:text-white leading-snug">
                                  {question}
                                </span>
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>

                      {/* Step 1 Possible Client Responses */}
                      {step.possibleClientResponses && (
                        <div className="rounded-lg bg-white dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46] p-3.5">
                          <div className="text-[11px] font-bold uppercase tracking-wider text-[#667085] dark:text-[#98A2B3] mb-2">
                            Possible Client Responses:
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {step.possibleClientResponses.map((resp, rIdx) => (
                              <span
                                key={resp}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                                  rIdx === 0
                                    ? 'bg-[#DCFCE7]/60 text-[#16A34A] border-[#16A34A]/30 dark:bg-[#16A34A]/15 dark:text-[#4ADE80]'
                                    : 'bg-[#FFF1E8] text-[#EA580C] border-[#EA580C]/25 dark:bg-[#EA580C]/15 dark:text-[#FB923C]'
                                }`}
                              >
                                <span>• {resp}</span>
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Step 2 Three Funding Service Pillars */}
                      {step.pillars && (
                        <div className="grid grid-cols-1 gap-3">
                          {step.pillars.map((pillar) => (
                            <div
                              key={pillar.id}
                              className="rounded-xl bg-white dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46] p-4 space-y-2.5"
                            >
                              <div className="flex items-center gap-2">
                                <span className="w-6 h-6 rounded-md bg-[#FFF1E8] dark:bg-[#EA580C]/20 text-[#EA580C] dark:text-[#FB923C] text-xs font-bold flex items-center justify-center border border-[#EA580C]/25 shrink-0">
                                  {pillar.number}
                                </span>
                                <h4 className="text-[13.5px] font-bold text-[#20252E] dark:text-white m-0">
                                  {pillar.number}. {pillar.title}
                                </h4>
                              </div>

                              <p className="text-[13px] text-[#343B46] dark:text-[#CBD5E1] leading-relaxed m-0">
                                {pillar.leadIn}
                              </p>

                              {pillar.listIntro && (
                                <p className="text-[12.5px] font-medium text-[#20252E] dark:text-[#E2E8F0] m-0">
                                  {pillar.listIntro}
                                </p>
                              )}

                              {pillar.bullets && (
                                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 my-1 pl-0 list-none">
                                  {pillar.bullets.map((bullet) => (
                                    <li
                                      key={bullet}
                                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-[#F8F8F7] dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] text-xs font-medium text-[#20252E] dark:text-[#E2E8F0]"
                                    >
                                      <span className="w-1.5 h-1.5 rounded-full bg-[#EA580C] shrink-0" />
                                      <span>{bullet}</span>
                                    </li>
                                  ))}
                                </ul>
                              )}

                              {pillar.listOutro && (
                                <p className="text-[13px] text-[#343B46] dark:text-[#CBD5E1] m-0">
                                  {pillar.listOutro}
                                </p>
                              )}

                              {pillar.closingLine && (
                                <p className="text-[13px] text-[#20252E] dark:text-[#E2E8F0] font-medium pt-1.5 border-t border-[#E5E5E3] dark:border-[#343B46] m-0">
                                  {pillar.closingLine}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Step 4 After Client Answers */}
                      {step.afterClientAnswersLabel && step.afterClientAnswers && (
                        <div className="rounded-lg bg-[#FFF1E8]/70 dark:bg-[#EA580C]/15 border border-[#EA580C]/25 p-3.5">
                          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#EA580C] dark:text-[#FB923C] mb-1">
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>{step.afterClientAnswersLabel}</span>
                          </div>
                          <p className="text-[13px] font-medium text-[#20252E] dark:text-white leading-relaxed m-0">
                            {step.afterClientAnswers}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>

        {/* Right Sticky Sidebar (30%) */}
        <aside
          className={`min-w-0 lg:sticky lg:top-[84px] ${
            mobileTab === 'objections' ? 'block' : 'hidden lg:block'
          }`}
          aria-label="Objection handling quick reference"
        >
          {renderObjectionsSidebarBody()}
        </aside>
      </div>
    </div>
  );
};

export default SalesCallingAssistantView;
