import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CLIENT_OBJECTIONS,
  SALES_CALLING_STEPS,
  formatAllObjectionsForCopy,
  formatFullScriptForCopy,
  formatStepForCopy,
  getStepSearchableText,
} from '../features/loanscheme/data/salesCallingScript.ts';

test('Sales Calling Script preserves all 5 required stages and exact Hinglish key lines', () => {
  assert.strictEqual(SALES_CALLING_STEPS.length, 5);
  assert.deepStrictEqual(
    SALES_CALLING_STEPS.map((s) => s.checklistLabel),
    ['Introduction', 'Service Explanation', 'Interest Creation', 'Lead Qualification', 'Closing']
  );

  const step1 = SALES_CALLING_STEPS[0];
  assert.ok(step1.paragraphs?.includes('Hello Sir, Good Morning!'));
  assert.ok(step1.paragraphs?.includes('Main [Your Name] baat kar raha hoon Artho Vista se.'));
  assert.deepStrictEqual(step1.possibleClientResponses, ['Haan, requirement hai.', 'Abhi nahi hai.']);

  const step2 = SALES_CALLING_STEPS[1];
  assert.strictEqual(step2.pillars?.length, 3);
  assert.deepStrictEqual(
    step2.pillars?.map((p) => p.title),
    ['Government Funding & Subsidy', 'Private Funding', 'Government Grants']
  );

  const step4 = SALES_CALLING_STEPS[3];
  assert.strictEqual(step4.qualificationQuestions?.length, 5);
  assert.strictEqual(
    step4.afterClientAnswers,
    'Thank you Sir. In details ke basis par hum aapki company ke liye suitable funding options explore kar sakte hain.'
  );

  const step5 = SALES_CALLING_STEPS[4];
  assert.ok(
    step5.paragraphs?.includes('Can I share our company details on your WhatsApp, Sir?')
  );
});

test('Client Objection Handling includes all 7 exact objections and responses', () => {
  assert.strictEqual(CLIENT_OBJECTIONS.length, 7);
  assert.strictEqual(CLIENT_OBJECTIONS[0].clientQuestion, 'Client: Mujhe loan nahi chahiye.');
  assert.strictEqual(
    CLIENT_OBJECTIONS[6].clientQuestion,
    'Client: Pehle funding dilwao, phir fees dunga.'
  );
  CLIENT_OBJECTIONS.forEach((item, index) => {
    assert.strictEqual(item.order, index + 1);
    assert.ok(item.salesResponse.length > 20);
  });
});

test('Script search and clipboard formatting helpers return complete structured text', () => {
  assert.ok(getStepSearchableText(SALES_CALLING_STEPS[1]).includes('capital subsidy'));
  assert.ok(getStepSearchableText(SALES_CALLING_STEPS[4]).includes('whatsapp'));

  const step4Copy = formatStepForCopy(SALES_CALLING_STEPS[3]);
  assert.ok(step4Copy.includes('1. Aapki company kis industry mein kaam karti hai?'));
  assert.ok(step4Copy.includes('After Client Answers:'));

  const fullCopy = formatFullScriptForCopy();
  assert.ok(fullCopy.includes('STEP 1: Opening – Introduction'));
  assert.ok(fullCopy.includes('STEP 5: Closing – Move Towards Next Step'));

  const objectionsCopy = formatAllObjectionsForCopy();
  assert.ok(objectionsCopy.includes('1. Client: Mujhe loan nahi chahiye.'));
  assert.ok(objectionsCopy.includes('7. Client: Pehle funding dilwao, phir fees dunga.'));
});
