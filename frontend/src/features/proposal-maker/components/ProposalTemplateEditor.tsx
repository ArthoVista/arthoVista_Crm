import React from 'react';
import { Copy, RotateCcw, Save } from 'lucide-react';
import {
  Badge,
  Button,
  Field,
  inputBaseClass,
  textareaBaseClass,
} from '../../../components/ui';
import {
  renderTemplatePlaceholders,
  TEMPLATE_PLACEHOLDERS,
  type CustomTemplateConfig,
} from '../demo/proposalPhase4DemoStore';

interface ProposalTemplateEditorProps {
  template: CustomTemplateConfig;
  onChange: (updated: CustomTemplateConfig) => void;
  onSaveAsNew: () => void;
  onDuplicate: () => void;
  onRestoreDefault: () => void;
}

const SAMPLE_PLACEHOLDER_VALUES: Record<string, string> = {
  client_name: 'Aarav Mehta',
  company_name: 'NexaTech Precision Pvt. Ltd.',
  proposal_number: 'AV-P4-2026-101',
  proposal_date: '2026-12-19',
  valid_until: '2027-01-15',
  proposal_title: 'MSME Compliance & CGTMSE Loan Package',
  salesperson_name: 'Riya Sharma',
  subtotal: '₹45,000.00',
  tax_amount: '₹7,434.00',
  total_amount: '₹48,734.00',
};

export const ProposalTemplateEditor: React.FC<ProposalTemplateEditorProps> = ({
  template,
  onChange,
  onSaveAsNew,
  onDuplicate,
  onRestoreDefault,
}) => {
  const renderedBody = renderTemplatePlaceholders(
    template.bodyTemplate,
    SAMPLE_PLACEHOLDER_VALUES
  );
  const renderedTerms = renderTemplatePlaceholders(
    template.termsText,
    SAMPLE_PLACEHOLDER_VALUES
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Editor Controls */}
      <div className="space-y-3 p-4 rounded-xl border border-[#E5E5E3] bg-white dark:bg-[#20252E]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-[#20252E] dark:text-[#F8F8F7]">
            Visual Template Builder (Demo)
          </h4>
          <div className="flex flex-wrap gap-1.5">
            <Button variant="secondary" size="sm" icon={<Copy className="h-3.5 w-3.5" />} onClick={onDuplicate}>
              Duplicate
            </Button>
            <Button variant="secondary" size="sm" icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={onRestoreDefault}>
              Restore Default
            </Button>
            <Button variant="primary" size="sm" icon={<Save className="h-3.5 w-3.5" />} onClick={onSaveAsNew}>
              Save as New
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Template Name">
            <input
              type="text"
              value={template.name}
              onChange={(e) => onChange({ ...template, name: e.target.value })}
              className={inputBaseClass}
            />
          </Field>
          <Field label="Company Name">
            <input
              type="text"
              value={template.companyName}
              onChange={(e) => onChange({ ...template, companyName: e.target.value })}
              className={inputBaseClass}
            />
          </Field>
          <Field label="Primary Color">
            <input
              type="color"
              value={template.primaryColor}
              onChange={(e) => onChange({ ...template, primaryColor: e.target.value })}
              className="h-9 w-full rounded-lg border border-[#E5E5E3] px-1 cursor-pointer"
            />
          </Field>
          <Field label="Cover Layout">
            <select
              value={template.coverLayout}
              onChange={(e) =>
                onChange({
                  ...template,
                  coverLayout: e.target.value as CustomTemplateConfig['coverLayout'],
                })
              }
              className={inputBaseClass}
            >
              <option value="corporate_dark">Corporate Dark Hero</option>
              <option value="minimal_light">Minimal Light</option>
              <option value="split_accent">Split Accent Band</option>
            </select>
          </Field>
          <Field label="Typography">
            <select
              value={template.typography}
              onChange={(e) =>
                onChange({
                  ...template,
                  typography: e.target.value as CustomTemplateConfig['typography'],
                })
              }
              className={inputBaseClass}
            >
              <option value="Inter">Inter</option>
              <option value="System Sans">System Sans</option>
              <option value="Classic Serif">Classic Serif</option>
            </select>
          </Field>
          <Field label="GST Presentation">
            <select
              value={template.gstPresentation}
              onChange={(e) =>
                onChange({
                  ...template,
                  gstPresentation: e.target.value as 'summary_box' | 'inline_columns',
                })
              }
              className={inputBaseClass}
            >
              <option value="summary_box">Summary Box</option>
              <option value="inline_columns">Inline Table Columns</option>
            </select>
          </Field>
        </div>

        <div className="space-y-1">
          <p className="text-[11px] font-semibold text-[#667085]">
            Dynamic Placeholders (click to insert into body)
          </p>
          <div className="flex flex-wrap gap-1">
            {TEMPLATE_PLACEHOLDERS.map((ph) => (
              <button
                key={ph}
                type="button"
                onClick={() =>
                  onChange({ ...template, bodyTemplate: `${template.bodyTemplate} ${ph}` })
                }
                className="px-2 py-0.5 rounded bg-[#FFF1E8] text-[#EA580C] font-mono text-[10px] hover:bg-[#FFC299]/50"
              >
                {ph}
              </button>
            ))}
          </div>
        </div>

        <Field label="Body Template">
          <textarea
            rows={4}
            value={template.bodyTemplate}
            onChange={(e) => onChange({ ...template, bodyTemplate: e.target.value })}
            className={textareaBaseClass}
          />
        </Field>

        <Field label="Terms & Conditions Template">
          <textarea
            rows={3}
            value={template.termsText}
            onChange={(e) => onChange({ ...template, termsText: e.target.value })}
            className={textareaBaseClass}
          />
        </Field>

        <div className="flex flex-wrap gap-3 text-xs pt-1">
          {[
            ['showExecutiveSummary', 'Exec Summary'],
            ['showScope', 'Scope'],
            ['showTimeline', 'Timeline'],
            ['showPaymentTerms', 'Payment Terms'],
            ['showSignature', 'Signature'],
          ].map(([key, label]) => (
            <label key={key} className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean((template as any)[key])}
                onChange={(e) => onChange({ ...template, [key]: e.target.checked })}
                className="accent-[#EA580C]"
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Live Preview */}
      <div
        className="rounded-xl border border-[#E5E5E3] overflow-hidden bg-white shadow-clean flex flex-col"
        style={{
          fontFamily:
            template.typography === 'Classic Serif' ? 'Georgia, serif' : 'inherit',
        }}
      >
        <div
          className="p-5 text-white"
          style={{
            backgroundColor:
              template.coverLayout === 'minimal_light'
                ? '#F8F8F7'
                : template.coverLayout === 'split_accent'
                  ? template.primaryColor
                  : template.accentColor,
            color: template.coverLayout === 'minimal_light' ? '#20252E' : '#FFFFFF',
            borderBottom: `4px solid ${template.primaryColor}`,
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <img
              src={template.logoUrl || '/logo.png'}
              alt="Logo"
              className="h-7 bg-white rounded px-1.5 py-0.5 object-contain"
            />
            <Badge tone="warning">Live Preview (Demo)</Badge>
          </div>
          <p className="text-[11px] opacity-80 mt-3">{template.headerText}</p>
          <h4 className="text-lg font-bold mt-1">{template.companyName}</h4>
        </div>

        <div className="p-5 space-y-4 text-xs text-[#343B46] flex-1">
          <p className="whitespace-pre-line leading-relaxed">{renderedBody}</p>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            {template.showExecutiveSummary && (
              <div className="p-2 rounded bg-[#F8F8F7] border border-[#E5E5E3]">Exec Summary Enabled</div>
            )}
            {template.showScope && (
              <div className="p-2 rounded bg-[#F8F8F7] border border-[#E5E5E3]">Scope Section Enabled</div>
            )}
            {template.showTimeline && (
              <div className="p-2 rounded bg-[#F8F8F7] border border-[#E5E5E3]">Timeline Enabled</div>
            )}
            {template.showPaymentTerms && (
              <div className="p-2 rounded bg-[#F8F8F7] border border-[#E5E5E3]">Payment Terms Enabled</div>
            )}
          </div>
          <div className="p-3 rounded-lg bg-[#F8F8F7] border border-[#E5E5E3] text-[11px]">
            <p className="font-bold text-[#20252E] mb-1">Terms &amp; Conditions</p>
            <p className="whitespace-pre-line">{renderedTerms}</p>
          </div>
          {template.showSignature && (
            <div className="pt-2 border-t border-[#E5E5E3] flex justify-between text-[11px] text-[#667085]">
              <span>Authorized Signatory ({template.companyName})</span>
              <span>Client Acceptance</span>
            </div>
          )}
        </div>

        <div className="px-5 py-2.5 bg-[#F8F8F7] border-t border-[#E5E5E3] text-[10px] text-[#667085] flex justify-between">
          <span>{template.footerText}</span>
          <span>GST: {template.gstPresentation.replace('_', ' ')}</span>
        </div>
      </div>
    </div>
  );
};
