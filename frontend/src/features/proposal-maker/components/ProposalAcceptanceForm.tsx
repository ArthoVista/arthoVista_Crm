import React, { useState } from 'react';
import { CheckCircle2, ShieldAlert } from 'lucide-react';
import {
  Button,
  Field,
  inputBaseClass,
  textareaBaseClass,
} from '../../../components/ui';

interface ProposalAcceptanceFormProps {
  defaultClientName?: string;
  defaultCompanyName?: string;
  onConfirm: (payload: {
    clientName: string;
    designation: string;
    companyName: string;
    confirmed: boolean;
    note: string;
  }) => void;
  onCancel: () => void;
}

export const ProposalAcceptanceForm: React.FC<ProposalAcceptanceFormProps> = ({
  defaultClientName = '',
  defaultCompanyName = '',
  onConfirm,
  onCancel,
}) => {
  const [clientName, setClientName] = useState(defaultClientName);
  const [designation, setDesignation] = useState('');
  const [companyName, setCompanyName] = useState(defaultCompanyName);
  const [confirmed, setConfirmed] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || !designation.trim() || !companyName.trim()) {
      setError('Client name, designation, and company name are required.');
      return;
    }
    if (!confirmed) {
      setError('Please confirm acceptance using the checkbox below.');
      return;
    }
    setError(null);
    onConfirm({
      clientName: clientName.trim(),
      designation: designation.trim(),
      companyName: companyName.trim(),
      confirmed,
      note: note.trim(),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="p-3 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[11px] text-[#92400E] flex items-start gap-2">
        <ShieldAlert className="h-4 w-4 flex-shrink-0 text-[#D97706] mt-0.5" />
        <span>
          <strong>Simulated Acceptance (Demo Mode):</strong> Submitting this form records a demo acceptance locally and is <strong>not</strong> a legally binding digital signature.
        </span>
      </div>

      {error && (
        <div className="px-3 py-2 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#DC2626]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Client Name" required>
          <input
            type="text"
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            placeholder="Full name"
            className={inputBaseClass}
          />
        </Field>
        <Field label="Designation" required>
          <input
            type="text"
            value={designation}
            onChange={(e) => setDesignation(e.target.value)}
            placeholder="e.g., Founder / Director"
            className={inputBaseClass}
          />
        </Field>
      </div>

      <Field label="Company Name" required>
        <input
          type="text"
          value={companyName}
          onChange={(e) => setCompanyName(e.target.value)}
          placeholder="Registered entity name"
          className={inputBaseClass}
        />
      </Field>

      <Field label="Acceptance Note (Optional)">
        <textarea
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Add kickoff note, PO reference, or preferred start date..."
          className={textareaBaseClass}
        />
      </Field>

      <label className="flex items-start gap-2.5 text-xs text-[#343B46] cursor-pointer">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
          className="mt-0.5 h-4 w-4 accent-[#16A34A]"
        />
        <span>
          I acknowledge this is a <strong>simulated demo acceptance</strong> of the proposal scope, pricing, and terms shown above.
        </span>
      </label>

      <div className="flex items-center justify-end gap-2 pt-2">
        <Button variant="secondary" size="sm" type="button" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          variant="primary"
          size="sm"
          type="submit"
          icon={<CheckCircle2 className="h-3.5 w-3.5" />}
          className="!bg-[#16A34A] hover:!bg-[#15803D]"
        >
          Confirm Acceptance (Demo)
        </Button>
      </div>
    </form>
  );
};
