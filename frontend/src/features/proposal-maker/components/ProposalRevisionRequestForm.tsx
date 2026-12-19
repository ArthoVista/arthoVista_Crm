import React, { useState } from 'react';
import { MessageSquarePlus } from 'lucide-react';
import {
  Button,
  Field,
  inputBaseClass,
  textareaBaseClass,
} from '../../../components/ui';

interface ProposalRevisionRequestFormProps {
  defaultClientName?: string;
  onSubmit: (payload: {
    clientName: string;
    category: 'pricing' | 'scope' | 'timeline' | 'other';
    comments: string;
  }) => void;
  onCancel: () => void;
}

export const ProposalRevisionRequestForm: React.FC<
  ProposalRevisionRequestFormProps
> = ({ defaultClientName = '', onSubmit, onCancel }) => {
  const [clientName, setClientName] = useState(defaultClientName);
  const [category, setCategory] = useState<'pricing' | 'scope' | 'timeline' | 'other'>(
    'pricing'
  );
  const [comments, setComments] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!comments.trim()) {
      setError('Please describe the changes you would like requested.');
      return;
    }
    setError(null);
    onSubmit({
      clientName: clientName.trim() || 'Client',
      category,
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

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Client Name">
          <input
            type="text"
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            placeholder="Your full name"
            className={inputBaseClass}
          />
        </Field>
        <Field label="Change Category" required>
          <select
            value={category}
            onChange={(e) =>
              setCategory(e.target.value as 'pricing' | 'scope' | 'timeline' | 'other')
            }
            className={inputBaseClass}
          >
            <option value="pricing">Pricing / Payment Terms</option>
            <option value="scope">Scope of Work / Deliverables</option>
            <option value="timeline">Timeline / Schedule</option>
            <option value="other">Other</option>
          </select>
        </Field>
      </div>

      <Field label="Requested Changes" required>
        <textarea
          rows={3}
          value={comments}
          onChange={(e) => setComments(e.target.value)}
          placeholder="Specify requested pricing adjustments, scope additions, or timeline updates..."
          className={textareaBaseClass}
        />
      </Field>

      <div className="flex items-center justify-end gap-2 pt-2">
        <Button variant="secondary" size="sm" type="button" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          variant="primary"
          size="sm"
          type="submit"
          icon={<MessageSquarePlus className="h-3.5 w-3.5" />}
        >
          Submit Change Request (Demo)
        </Button>
      </div>
    </form>
  );
};
