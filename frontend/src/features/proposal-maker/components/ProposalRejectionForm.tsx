import React, { useState } from 'react';
import { XCircle } from 'lucide-react';
import {
  Button,
  Field,
  inputBaseClass,
  textareaBaseClass,
} from '../../../components/ui';

interface ProposalRejectionFormProps {
  defaultClientName?: string;
  onSubmit: (payload: {
    clientName: string;
    reason: string;
    comments: string;
  }) => void;
  onCancel: () => void;
}

const REJECTION_REASONS = [
  'Budget constraints',
  'Deferred to next quarter',
  'Scope mismatch',
  'Selected another vendor',
  'Internal priorities changed',
];

export const ProposalRejectionForm: React.FC<ProposalRejectionFormProps> = ({
  defaultClientName = '',
  onSubmit,
  onCancel,
}) => {
  const [clientName, setClientName] = useState(defaultClientName);
  const [reason, setReason] = useState(REJECTION_REASONS[0]);
  const [comments, setComments] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || !reason.trim()) {
      setError('Client name and rejection reason are required.');
      return;
    }
    setError(null);
    onSubmit({
      clientName: clientName.trim(),
      reason: reason.trim(),
      comments: comments.trim(),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="px-3 py-2 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#DC2626]">
          {error}
        </div>
      )}

      <Field label="Client Name" required>
        <input
          type="text"
          value={clientName}
          onChange={(e) => setClientName(e.target.value)}
          placeholder="Your full name"
          className={inputBaseClass}
        />
      </Field>

      <Field label="Rejection Reason" required>
        <select
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className={inputBaseClass}
        >
          {REJECTION_REASONS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </Field>

      <Field label="Additional Comments (Optional)">
        <textarea
          rows={3}
          value={comments}
          onChange={(e) => setComments(e.target.value)}
          placeholder="Share any feedback to help us serve you better..."
          className={textareaBaseClass}
        />
      </Field>

      <div className="flex items-center justify-end gap-2 pt-2">
        <Button variant="secondary" size="sm" type="button" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          variant="danger"
          size="sm"
          type="submit"
          icon={<XCircle className="h-3.5 w-3.5" />}
        >
          Submit Rejection (Demo)
        </Button>
      </div>
    </form>
  );
};
