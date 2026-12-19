import {
  getTodayYmd,
  type FollowUpPriority,
  type Phase4DemoState,
  type ProposalFollowUp,
} from './proposalPhase4DemoStore.ts';

export interface FollowUpBuckets {
  today: ProposalFollowUp[];
  upcoming: ProposalFollowUp[];
  overdue: ProposalFollowUp[];
  completed: ProposalFollowUp[];
}

export function bucketFollowUps(
  followUps: ProposalFollowUp[],
  todayYmd = getTodayYmd(0)
): FollowUpBuckets {
  const buckets: FollowUpBuckets = {
    today: [],
    upcoming: [],
    overdue: [],
    completed: [],
  };

  for (const fu of followUps) {
    if (fu.completed) {
      buckets.completed.push(fu);
    } else if (fu.dueDate < todayYmd) {
      buckets.overdue.push(fu);
    } else if (fu.dueDate === todayYmd) {
      buckets.today.push(fu);
    } else {
      buckets.upcoming.push(fu);
    }
  }

  buckets.overdue.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  buckets.upcoming.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  return buckets;
}

export function createFollowUpOp(
  state: Phase4DemoState,
  input: {
    proposalId: string;
    dueDate: string;
    assignedTo: string;
    priority: FollowUpPriority;
    notes: string;
  }
): Phase4DemoState {
  const prop = state.proposals.find((p) => p.id === input.proposalId);
  if (!prop) throw new Error('Proposal not found.');
  if (!input.dueDate || !input.notes.trim()) {
    throw new Error('Follow-up date and notes are required.');
  }

  const fu: ProposalFollowUp = {
    id: `fu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    proposalId: prop.id,
    proposalNumber: prop.proposalNumber,
    clientName: prop.companyName,
    dueDate: input.dueDate,
    assignedTo: input.assignedTo.trim() || prop.salespersonName,
    priority: input.priority,
    notes: input.notes.trim(),
    completed: false,
    createdAt: new Date().toISOString(),
  };

  return {
    ...state,
    followUps: [fu, ...state.followUps],
    proposals: state.proposals.map((p) =>
      p.id === prop.id ? { ...p, followUpDate: input.dueDate } : p
    ),
  };
}

export function rescheduleFollowUpOp(
  state: Phase4DemoState,
  followUpId: string,
  newDueDate: string,
  note?: string
): Phase4DemoState {
  if (!newDueDate) throw new Error('New due date is required.');
  return {
    ...state,
    followUps: state.followUps.map((f) =>
      f.id === followUpId
        ? {
            ...f,
            dueDate: newDueDate,
            completed: false,
            completedAt: undefined,
            notes: note?.trim() ? `${f.notes} [Rescheduled: ${note.trim()}]` : f.notes,
          }
        : f
    ),
  };
}

export function completeFollowUpOp(
  state: Phase4DemoState,
  followUpId: string
): Phase4DemoState {
  const now = new Date().toISOString();
  return {
    ...state,
    followUps: state.followUps.map((f) =>
      f.id === followUpId ? { ...f, completed: true, completedAt: now } : f
    ),
  };
}
