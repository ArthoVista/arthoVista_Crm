export interface FundingServicePillar {
  id: string;
  number: number;
  title: string;
  leadIn: string;
  listIntro?: string;
  bullets?: string[];
  listOutro?: string;
  closingLine?: string;
}

export interface SalesScriptStep {
  id: string;
  stepNumber: number;
  checklistLabel: string;
  title: string;
  speakerLabel: string;
  paragraphs?: string[];
  possibleClientResponses?: string[];
  pillars?: FundingServicePillar[];
  qualificationLeadIn?: string;
  qualificationQuestions?: string[];
  afterClientAnswersLabel?: string;
  afterClientAnswers?: string;
}

export interface ClientObjectionItem {
  id: string;
  order: number;
  clientQuestion: string;
  salesResponse: string;
  isFrequent?: boolean;
  keywords: string[];
}

export const SALES_CALLING_STEPS: SalesScriptStep[] = [
  {
    id: 'step-1',
    stepNumber: 1,
    checklistLabel: 'Introduction',
    title: 'STEP 1: Opening – Introduction',
    speakerLabel: 'Sales Person:',
    paragraphs: [
      'Hello Sir, Good Morning!',
      'Main [Your Name] baat kar raha hoon Artho Vista se.',
      'Sir, kya main [Client Name] se baat kar raha hoon?',
      'Actually Sir, hum business consultancy services provide karte hain aur businesses ko different funding opportunities explore karne mein help karte hain.',
      'Sir, kya aapki company mein currently business expansion, working capital ya kisi new project ke liye funding ki requirement hai?',
    ],
    possibleClientResponses: ['Haan, requirement hai.', 'Abhi nahi hai.'],
  },
  {
    id: 'step-2',
    stepNumber: 2,
    checklistLabel: 'Service Explanation',
    title: 'STEP 2: Explain Your Funding Services',
    speakerLabel: 'Sales Person:',
    paragraphs: [
      'Sir, basically Artho Vista mein hum businesses ke liye 3 major funding options par kaam karte hain:',
    ],
    pillars: [
      {
        id: 'gov-funding-subsidy',
        number: 1,
        title: 'Government Funding & Subsidy',
        leadIn:
          'Sir, Government of India aur different state governments ki taraf se businesses ke liye multiple schemes available hoti hain.',
        listIntro: 'In schemes mein eligibility ke according:',
        bullets: [
          'Capital subsidy',
          'Interest subsidy',
          'Government-supported business loans',
          'Machinery aur infrastructure-related assistance',
        ],
        listOutro: 'available ho sakti hai.',
        closingLine:
          'Hum aapki company ki profile aur project requirement check karke suitable government schemes identify karne mein help karte hain.',
      },
      {
        id: 'private-funding',
        number: 2,
        title: 'Private Funding',
        leadIn:
          'Sir, agar aapko business expansion ya large-scale project ke liye capital chahiye, toh hum suitable private funding opportunities explore karne mein bhi assist karte hain.',
        listIntro: 'Ismein:',
        bullets: [
          'Private investors',
          'Venture capital',
          'Angel investors',
          'Strategic investors',
          'Debt funding',
        ],
        listOutro: 'jaise options ho sakte hain, depending on your business profile.',
      },
      {
        id: 'government-grants',
        number: 3,
        title: 'Government Grants',
        leadIn:
          'Sir, agar aapka business startup, manufacturing, innovation, technology, healthcare ya kisi eligible sector mein hai, toh kuch government grant programmes bhi available ho sakte hain.',
        closingLine:
          'Grants mein eligible projects ko financial assistance mil sakti hai, jisme repayment ya equity dilution ki requirement scheme ke terms par depend karti hai.',
      },
    ],
  },
  {
    id: 'step-3',
    stepNumber: 3,
    checklistLabel: 'Interest Creation',
    title: 'STEP 3: Convince the Client – Create Interest',
    speakerLabel: 'Sales Person:',
    paragraphs: [
      'Sir, main aapko ek suggestion dena chahunga.',
      'Bahut saari companies funding ke liye directly bank approach karti hain, lekin unhe pata nahi hota ki unke business ke liye government subsidy, grant ya private funding ka kaunsa option suitable hai.',
      'Humara kaam sirf loan dilwana nahi hai. Hum aapki company ki eligibility assess karke different funding avenues explore karte hain, documentation aur proposal preparation mein assist karte hain aur application process ko manage karne mein support dete hain.',
      'Isse aapko apne business ke liye available opportunities samajhne mein help milti hai.',
    ],
  },
  {
    id: 'step-4',
    stepNumber: 4,
    checklistLabel: 'Lead Qualification',
    title: 'STEP 4: Ask Client Questions – Lead Qualification',
    speakerLabel: 'Sales Person:',
    qualificationLeadIn: 'Sir, mujhe bas aapki company ke baare mein kuch basic details chahiye:',
    qualificationQuestions: [
      'Aapki company kis industry mein kaam karti hai?',
      'Company kitne saal purani hai?',
      'Approximate annual turnover kitna hai?',
      'Aapko kitni funding required hai?',
      'Funding business expansion, machinery, working capital ya kisi new project ke liye chahiye?',
    ],
    afterClientAnswersLabel: 'After Client Answers:',
    afterClientAnswers:
      'Thank you Sir. In details ke basis par hum aapki company ke liye suitable funding options explore kar sakte hain.',
  },
  {
    id: 'step-5',
    stepNumber: 5,
    checklistLabel: 'Closing',
    title: 'STEP 5: Closing – Move Towards Next Step',
    speakerLabel: 'Sales Person:',
    paragraphs: [
      'Sir, main suggest karunga ki hum aapki company ka initial assessment karein.',
      'Uske baad hum check karenge ki aapki company Government Funding, Subsidy, Grants ya Private Funding mein se kin options ke liye potentially eligible ho sakti hai.',
      'Aap mujhe apni company ka basic profile aur available financial details WhatsApp kar dijiye.',
      'Hamari advisory team usko review karke aapko next steps explain karegi.',
      'Can I share our company details on your WhatsApp, Sir?',
    ],
  },
];

export const CLIENT_OBJECTIONS: ClientObjectionItem[] = [
  {
    id: 'obj-no-loan',
    order: 1,
    clientQuestion: 'Client: Mujhe loan nahi chahiye.',
    salesResponse:
      'Sir, hum sirf loans nahi, government grants, subsidies aur private funding opportunities bhi explore karte hain.',
    isFrequent: true,
    keywords: ['loan', 'grants', 'subsidies', 'private funding'],
  },
  {
    id: 'obj-free-funding',
    order: 2,
    clientQuestion: 'Client: Government se free funding chahiye.',
    salesResponse:
      'Sir, kuch eligible schemes mein grants ya subsidies hoti hain. Lekin har scheme ki eligibility aur conditions different hoti hain.',
    isFrequent: true,
    keywords: ['free', 'government', 'grants', 'subsidy', 'eligibility'],
  },
  {
    id: 'obj-how-much',
    order: 3,
    clientQuestion: 'Client: Kitna funding milega?',
    salesResponse:
      'Sir, funding amount aapke turnover, project cost, industry aur scheme eligibility par depend karega.',
    isFrequent: true,
    keywords: ['kitna', 'amount', 'turnover', 'project cost'],
  },
  {
    id: 'obj-guarantee',
    order: 4,
    clientQuestion: 'Client: Aap guarantee dete ho?',
    salesResponse:
      'Sir, hum documentation, eligibility assessment aur application process mein support karte hain. Final approval funding agency ka hota hai.',
    isFrequent: false,
    keywords: ['guarantee', 'approval', 'documentation', 'agency'],
  },
  {
    id: 'obj-fees',
    order: 5,
    clientQuestion: 'Client: Consultancy fees kitni hai?',
    salesResponse:
      'Sir, fees service aur funding requirement ke according decide hoti hai. Initial discussion ke baad transparent proposal share kiya jaata hai.',
    isFrequent: true,
    keywords: ['fees', 'charges', 'cost', 'proposal', 'consultancy'],
  },
  {
    id: 'obj-not-now',
    order: 6,
    clientQuestion: 'Client: Mujhe abhi requirement nahi hai.',
    salesResponse:
      'No problem Sir. Main aapko apni company details share kar deta hoon, future mein requirement ho toh hum discuss kar sakte hain.',
    isFrequent: false,
    keywords: ['requirement', 'abhi nahi', 'later', 'future', 'details'],
  },
  {
    id: 'obj-pay-later',
    order: 7,
    clientQuestion: 'Client: Pehle funding dilwao, phir fees dunga.',
    salesResponse:
      'Sir, hamari services mein professional assessment, documentation aur application-related work bhi include hota hai. Fees aur payment milestones work start hone se pehle clearly explain kiye jaate hain.',
    isFrequent: false,
    keywords: ['pehle funding', 'success fee', 'payment', 'milestones', 'fees'],
  },
];

export function getStepSearchableText(step: SalesScriptStep): string {
  const parts: string[] = [
    step.title,
    step.checklistLabel,
    ...(step.paragraphs || []),
    ...(step.possibleClientResponses || []),
    step.qualificationLeadIn || '',
    ...(step.qualificationQuestions || []),
    step.afterClientAnswers || '',
  ];

  if (step.pillars) {
    for (const pillar of step.pillars) {
      parts.push(
        pillar.title,
        pillar.leadIn,
        pillar.listIntro || '',
        ...(pillar.bullets || []),
        pillar.listOutro || '',
        pillar.closingLine || ''
      );
    }
  }

  return parts.join(' ').toLowerCase();
}

export function formatStepForCopy(step: SalesScriptStep): string {
  const lines: string[] = [step.title, '', step.speakerLabel];

  if (step.paragraphs && step.paragraphs.length > 0) {
    lines.push(...step.paragraphs);
  }

  if (step.possibleClientResponses && step.possibleClientResponses.length > 0) {
    lines.push('', 'Possible Client Responses:');
    step.possibleClientResponses.forEach((resp) => lines.push(`- ${resp}`));
  }

  if (step.pillars && step.pillars.length > 0) {
    step.pillars.forEach((pillar) => {
      lines.push('', `${pillar.number}. ${pillar.title}`, pillar.leadIn);
      if (pillar.listIntro) lines.push(pillar.listIntro);
      if (pillar.bullets) {
        pillar.bullets.forEach((bullet) => lines.push(`- ${bullet}`));
      }
      if (pillar.listOutro) lines.push(pillar.listOutro);
      if (pillar.closingLine) lines.push(pillar.closingLine);
    });
  }

  if (step.qualificationLeadIn) {
    lines.push(step.qualificationLeadIn);
  }

  if (step.qualificationQuestions && step.qualificationQuestions.length > 0) {
    step.qualificationQuestions.forEach((q, idx) => lines.push(`${idx + 1}. ${q}`));
  }

  if (step.afterClientAnswersLabel && step.afterClientAnswers) {
    lines.push('', step.afterClientAnswersLabel, step.afterClientAnswers);
  }

  return lines.join('\n');
}

export function formatFullScriptForCopy(steps: SalesScriptStep[] = SALES_CALLING_STEPS): string {
  return steps.map(formatStepForCopy).join('\n\n----------------------------------------\n\n');
}

export function formatAllObjectionsForCopy(
  objections: ClientObjectionItem[] = CLIENT_OBJECTIONS
): string {
  return objections
    .map(
      (item) =>
        `${item.order}. ${item.clientQuestion}\nSales Person:\n${item.salesResponse}`
    )
    .join('\n\n');
}
