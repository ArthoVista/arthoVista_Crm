import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEmiScheduleCsv,
  calculateEmi,
  formatEmiSummaryText,
  validateEmiInput,
} from '../features/loanscheme/utils/emiCalculator.ts';
import {
  buildGstSummaryCsv,
  calculateGst,
  formatGstSummaryText,
  validateGstInput,
} from '../features/loanscheme/utils/gstCalculator.ts';
import { formatINR } from '../features/loanscheme/utils/formatters.ts';

test('EMI Case 1: ₹10,00,000 at 12% for 5 years', () => {
  const res = calculateEmi({
    principal: 1000000,
    annualRate: 12,
    tenure: 5,
    tenureUnit: 'years',
  });

  assert.strictEqual(res.totalMonths, 60);
  assert.strictEqual(res.monthlyEmi, 22244.45);
  assert.strictEqual(res.schedule.length, 60);
  assert.strictEqual(res.schedule[0].openingBalance, 1000000);
  assert.strictEqual(res.schedule[0].interest, 10000);
  assert.strictEqual(res.schedule[0].principal, 12244.45);
  assert.strictEqual(res.schedule[59].closingBalance, 0);

  const sumPrincipal = res.schedule.reduce((acc, row) => acc + row.principal, 0);
  assert.strictEqual(Math.round(sumPrincipal * 100) / 100, 1000000);
  assert.strictEqual(
    Math.round((res.principal + res.totalInterest) * 100) / 100,
    res.totalAmountPayable
  );
  assert.ok(res.interestPercentage > 24 && res.interestPercentage < 26);
});

test('EMI Case 2: ₹5,00,000 at 10% for 3 years', () => {
  const res = calculateEmi({
    principal: 500000,
    annualRate: 10,
    tenure: 3,
    tenureUnit: 'years',
  });

  assert.strictEqual(res.totalMonths, 36);
  assert.strictEqual(res.monthlyEmi, 16133.59);
  assert.strictEqual(res.schedule[35].closingBalance, 0);

  const sumPrincipal = res.schedule.reduce((acc, row) => acc + row.principal, 0);
  assert.strictEqual(Math.round(sumPrincipal * 100) / 100, 500000);
});

test('EMI Case 3: ₹1,00,000 at 0% interest for 12 months with final instalment rounding', () => {
  const res = calculateEmi({
    principal: 100000,
    annualRate: 0,
    tenure: 12,
    tenureUnit: 'months',
    startDate: '2026-12-01',
  });

  assert.strictEqual(res.monthlyEmi, 8333.33);
  assert.strictEqual(res.totalInterest, 0);
  assert.strictEqual(res.totalAmountPayable, 100000);
  assert.strictEqual(res.interestPercentage, 0);
  assert.strictEqual(res.principalPercentage, 100);
  assert.strictEqual(res.schedule[0].dateLabel, 'Dec 2026');
  assert.strictEqual(res.schedule[11].dateLabel, 'Nov 2027');
  assert.strictEqual(res.schedule[11].emi, 8333.37);
  assert.strictEqual(res.schedule[11].closingBalance, 0);

  const csv = buildEmiScheduleCsv(res, true);
  assert.ok(csv.includes('Month,Schedule Month,Opening Balance (INR)'));
  assert.ok(csv.includes('12,Nov 2027'));

  const summary = formatEmiSummaryText(
    { principal: 100000, annualRate: 0, tenure: 12, tenureUnit: 'months', startDate: '2026-12-01' },
    res
  );
  assert.ok(summary.includes('₹1,00,000'));
});

test('EMI Case 4: Different tenure units (1.5 years === 18 months) and validation guards', () => {
  const inYears = calculateEmi({
    principal: 300000,
    annualRate: 11.5,
    tenure: 1.5,
    tenureUnit: 'years',
  });
  const inMonths = calculateEmi({
    principal: 300000,
    annualRate: 11.5,
    tenure: 18,
    tenureUnit: 'months',
  });

  assert.strictEqual(inYears.totalMonths, 18);
  assert.strictEqual(inYears.monthlyEmi, inMonths.monthlyEmi);
  assert.strictEqual(inYears.totalInterest, inMonths.totalInterest);

  const invalidNeg = validateEmiInput({
    principal: -5000,
    annualRate: -1,
    tenure: 0,
    tenureUnit: 'months',
  });
  assert.strictEqual(invalidNeg.valid, false);
  assert.ok(invalidNeg.errors.principal);
  assert.ok(invalidNeg.errors.annualRate);
  assert.ok(invalidNeg.errors.tenure);
});

test('GST Case 1 & 2: ₹1,00,000 + 18% Exclusive and ₹1,18,000 Inclusive', () => {
  const excl = calculateGst({
    amount: 100000,
    gstRate: 18,
    mode: 'exclusive',
    supplyType: 'intra_state',
  });
  assert.strictEqual(excl.taxableAmount, 100000);
  assert.strictEqual(excl.totalGstAmount, 18000);
  assert.strictEqual(excl.cgst, 9000);
  assert.strictEqual(excl.sgst, 9000);
  assert.strictEqual(excl.igst, 0);
  assert.strictEqual(excl.finalAmount, 118000);

  const incl = calculateGst({
    amount: 118000,
    gstRate: 18,
    mode: 'inclusive',
    supplyType: 'intra_state',
  });
  assert.strictEqual(incl.taxableAmount, 100000);
  assert.strictEqual(incl.totalGstAmount, 18000);
  assert.strictEqual(incl.cgst, 9000);
  assert.strictEqual(incl.sgst, 9000);
  assert.strictEqual(incl.igst, 0);
  assert.strictEqual(incl.finalAmount, 118000);
});

test('GST Case 3, 4 & 5: ₹50,000 + 5%, Intra-State split, and Inter-State IGST', () => {
  const intra = calculateGst({
    amount: 50000,
    gstRate: 5,
    mode: 'exclusive',
    supplyType: 'intra_state',
  });
  assert.strictEqual(intra.taxableAmount, 50000);
  assert.strictEqual(intra.totalGstAmount, 2500);
  assert.strictEqual(intra.cgst, 1250);
  assert.strictEqual(intra.sgst, 1250);
  assert.strictEqual(intra.igst, 0);
  assert.strictEqual(intra.finalAmount, 52500);

  const inter = calculateGst({
    amount: 50000,
    gstRate: 5,
    mode: 'exclusive',
    supplyType: 'inter_state',
  });
  assert.strictEqual(inter.cgst, 0);
  assert.strictEqual(inter.sgst, 0);
  assert.strictEqual(inter.igst, 2500);
  assert.strictEqual(inter.finalAmount, 52500);
});

test('GST Case 6 & 7: 0% GST, Custom GST rate (3%), formatting, CSV and validation', () => {
  const zeroGst = calculateGst({
    amount: 75000,
    gstRate: 0,
    mode: 'inclusive',
    supplyType: 'intra_state',
  });
  assert.strictEqual(zeroGst.taxableAmount, 75000);
  assert.strictEqual(zeroGst.totalGstAmount, 0);
  assert.strictEqual(zeroGst.finalAmount, 75000);

  const customGst = calculateGst({
    amount: 100000,
    gstRate: 3,
    mode: 'exclusive',
    supplyType: 'intra_state',
  });
  assert.strictEqual(customGst.totalGstAmount, 3000);
  assert.strictEqual(customGst.cgstRate, 1.5);
  assert.strictEqual(customGst.sgstRate, 1.5);
  assert.strictEqual(customGst.cgst, 1500);
  assert.strictEqual(customGst.sgst, 1500);
  assert.strictEqual(customGst.finalAmount, 103000);

  assert.strictEqual(formatINR(1000000), '₹10,00,000');
  assert.strictEqual(formatINR(22244.45), '₹22,244.45');

  const csv = buildGstSummaryCsv(customGst);
  assert.ok(csv.includes('Taxable Value,,100000.00'));
  assert.ok(csv.includes('Grand Total,,103000.00'));

  const summary = formatGstSummaryText(customGst);
  assert.ok(summary.includes('CGST (1.5%): ₹1,500'));

  const invalid = validateGstInput({
    amount: -100,
    gstRate: 120,
    mode: 'exclusive',
    supplyType: 'intra_state',
  });
  assert.strictEqual(invalid.valid, false);
  assert.ok(invalid.errors.amount);
  assert.ok(invalid.errors.gstRate);
});
