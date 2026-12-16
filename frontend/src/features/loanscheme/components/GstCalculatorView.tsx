import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  IndianRupee,
  Percent,
  ReceiptIndianRupee,
  RotateCcw,
} from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import {
  GST_AMOUNT_PRESETS,
  GST_DEFAULT_INPUT,
  GST_RATE_PRESETS,
  buildGstSummaryCsv,
  calculateGst,
  formatGstSummaryText,
  validateGstInput,
  type GstMode,
  type GstSupplyType,
} from '../utils/gstCalculator';
import {
  copyTextToClipboard,
  downloadCsvFile,
  formatINR,
} from '../utils/formatters';

export const GstCalculatorView: React.FC = () => {
  const [amountText, setAmountText] = useState<string>(String(GST_DEFAULT_INPUT.amount));
  const [rateText, setRateText] = useState<string>(String(GST_DEFAULT_INPUT.gstRate));
  const [mode, setMode] = useState<GstMode>(GST_DEFAULT_INPUT.mode);
  const [supplyType, setSupplyType] = useState<GstSupplyType>(GST_DEFAULT_INPUT.supplyType);
  const [copied, setCopied] = useState<boolean>(false);
  const copyTimerRef = useRef<number | null>(null);

  const parsedInput = useMemo(() => {
    const amount = amountText.trim() === '' ? NaN : Number(amountText);
    const gstRate = rateText.trim() === '' ? NaN : Number(rateText);
    return {
      amount,
      gstRate,
      mode,
      supplyType,
    };
  }, [amountText, rateText, mode, supplyType]);

  const validation = useMemo(() => validateGstInput(parsedInput), [parsedInput]);

  const result = useMemo(() => {
    if (!validation.valid) return null;
    try {
      return calculateGst(parsedInput);
    } catch {
      return null;
    }
  }, [parsedInput, validation.valid]);

  const chartData = useMemo(() => {
    if (!result) return [];
    return [
      { name: 'Taxable Value', value: result.taxableAmount, color: '#20252E' },
      { name: 'Total GST', value: result.totalGstAmount, color: '#EA580C' },
    ];
  }, [result]);

  const handleReset = () => {
    setAmountText(String(GST_DEFAULT_INPUT.amount));
    setRateText(String(GST_DEFAULT_INPUT.gstRate));
    setMode(GST_DEFAULT_INPUT.mode);
    setSupplyType(GST_DEFAULT_INPUT.supplyType);
    setCopied(false);
  };

  const handleCopySummary = async () => {
    if (!result) return;
    const ok = await copyTextToClipboard(formatGstSummaryText(result));
    if (!ok) return;
    setCopied(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadCsv = () => {
    if (!result) return;
    const csv = buildGstSummaryCsv(result);
    downloadCsvFile(`arthovista-gst-${result.gstRate}pct-${result.mode}.csv`, csv);
  };

  return (
    <div className="space-y-5 text-[#20252E] dark:text-slate-100">
      {/* Header Card */}
      <div className="bg-white dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl p-5 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-[#EA580C]/10 border border-[#EA580C]/25 flex items-center justify-center text-[#EA580C] shrink-0">
            <ReceiptIndianRupee className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#20252E] dark:text-white tracking-tight">
              Indian Business GST Calculator
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Switch seamlessly between GST Exclusive &amp; Inclusive billing with Intra-State (CGST/SGST) and Inter-State (IGST) invoice breakdowns.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopySummary}
            disabled={!result}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-[#E5E5E3] dark:border-[#343B46] bg-[#F8F8F7] dark:bg-[#20252E] text-[#20252E] dark:text-slate-200 hover:border-[#EA580C] hover:text-[#EA580C] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Summary Copied' : 'Copy Summary'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={!result}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-[#E5E5E3] dark:border-[#343B46] bg-[#F8F8F7] dark:bg-[#20252E] text-[#20252E] dark:text-slate-200 hover:border-[#EA580C] hover:text-[#EA580C] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#20252E] dark:bg-[#2B313D] text-white hover:bg-[#171B22] transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Inputs Panel */}
        <div className="lg:col-span-5 bg-white dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl p-5 shadow-sm space-y-5">
          {/* Calculation Mode */}
          <div>
            <span className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-2">
              Calculation Mode
            </span>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-[#F8F8F7] dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46]">
              <button
                type="button"
                onClick={() => setMode('exclusive')}
                className={`px-3 py-2 rounded-md text-xs font-semibold transition-colors ${
                  mode === 'exclusive'
                    ? 'bg-[#EA580C] text-white shadow-sm'
                    : 'text-slate-700 dark:text-slate-300 hover:text-[#20252E] dark:hover:text-white'
                }`}
              >
                Add GST (Exclusive)
              </button>
              <button
                type="button"
                onClick={() => setMode('inclusive')}
                className={`px-3 py-2 rounded-md text-xs font-semibold transition-colors ${
                  mode === 'inclusive'
                    ? 'bg-[#EA580C] text-white shadow-sm'
                    : 'text-slate-700 dark:text-slate-300 hover:text-[#20252E] dark:hover:text-white'
                }`}
              >
                Remove GST (Inclusive)
              </button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
              {mode === 'exclusive'
                ? 'Enter base amount before GST to compute tax and grand total.'
                : 'Enter GST-inclusive amount to extract taxable value and tax.'}
            </p>
          </div>

          {/* Supply Type */}
          <div>
            <span className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-2">
              Supply Type
            </span>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-[#F8F8F7] dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46]">
              <button
                type="button"
                onClick={() => setSupplyType('intra_state')}
                className={`px-3 py-2 rounded-md text-xs font-semibold transition-colors ${
                  supplyType === 'intra_state'
                    ? 'bg-[#20252E] text-white dark:bg-slate-100 dark:text-[#171B22]'
                    : 'text-slate-700 dark:text-slate-300 hover:text-[#20252E] dark:hover:text-white'
                }`}
              >
                Intra-State (CGST + SGST)
              </button>
              <button
                type="button"
                onClick={() => setSupplyType('inter_state')}
                className={`px-3 py-2 rounded-md text-xs font-semibold transition-colors ${
                  supplyType === 'inter_state'
                    ? 'bg-[#20252E] text-white dark:bg-slate-100 dark:text-[#171B22]'
                    : 'text-slate-700 dark:text-slate-300 hover:text-[#20252E] dark:hover:text-white'
                }`}
              >
                Inter-State (IGST)
              </button>
            </div>
          </div>

          {/* Amount */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="gst-amount" className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                {mode === 'exclusive' ? 'Base Amount (₹)' : 'Final Amount Incl. GST (₹)'}
              </label>
              <span className="text-xs font-semibold text-[#EA580C] tabular-nums">
                {Number.isFinite(parsedInput.amount) && parsedInput.amount > 0
                  ? formatINR(parsedInput.amount)
                  : '—'}
              </span>
            </div>
            <div className="relative">
              <IndianRupee className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="gst-amount"
                type="number"
                min={1}
                step={1000}
                value={amountText}
                onChange={(e) => setAmountText(e.target.value)}
                placeholder="e.g. 100000"
                className={`w-full pl-9 pr-3 py-2.5 text-sm font-semibold rounded-lg border bg-[#F8F8F7] dark:bg-[#20252E] text-[#20252E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#EA580C]/25 transition ${
                  validation.errors.amount
                    ? 'border-rose-500 focus:border-rose-500'
                    : 'border-[#E5E5E3] dark:border-[#343B46] focus:border-[#EA580C]'
                }`}
              />
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {GST_AMOUNT_PRESETS.map((preset) => {
                const isSelected = Number(amountText) === preset.value;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setAmountText(String(preset.value))}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                      isSelected
                        ? 'bg-[#EA580C] border-[#EA580C] text-white'
                        : 'bg-[#F8F8F7] dark:bg-[#20252E] border-[#E5E5E3] dark:border-[#343B46] text-slate-700 dark:text-slate-300 hover:border-[#EA580C]/60'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
            {validation.errors.amount && (
              <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                {validation.errors.amount}
              </p>
            )}
          </div>

          {/* GST Rate */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="gst-rate" className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                GST Rate (%)
              </label>
              <span className="text-xs font-semibold text-[#EA580C] tabular-nums">
                {Number.isFinite(parsedInput.gstRate) && parsedInput.gstRate >= 0
                  ? `${parsedInput.gstRate}%`
                  : '—'}
              </span>
            </div>

            <div className="grid grid-cols-5 gap-1.5 mb-2.5">
              {GST_RATE_PRESETS.map((rate) => {
                const isSelected = Number(rateText) === rate && rateText.trim() !== '';
                return (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setRateText(String(rate))}
                    className={`py-2 rounded-lg text-xs font-bold border transition-colors ${
                      isSelected
                        ? 'bg-[#EA580C] border-[#EA580C] text-white'
                        : 'bg-[#F8F8F7] dark:bg-[#20252E] border-[#E5E5E3] dark:border-[#343B46] text-[#20252E] dark:text-slate-200 hover:border-[#EA580C]/60'
                    }`}
                  >
                    {rate}%
                  </button>
                );
              })}
            </div>

            <div className="relative">
              <Percent className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="gst-rate"
                type="number"
                min={0}
                max={100}
                step={0.5}
                value={rateText}
                onChange={(e) => setRateText(e.target.value)}
                placeholder="Custom GST %"
                className={`w-full pl-9 pr-3 py-2 text-sm font-semibold rounded-lg border bg-[#F8F8F7] dark:bg-[#20252E] text-[#20252E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#EA580C]/25 transition ${
                  validation.errors.gstRate
                    ? 'border-rose-500 focus:border-rose-500'
                    : 'border-[#E5E5E3] dark:border-[#343B46] focus:border-[#EA580C]'
                }`}
              />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Select a standard GST slab or enter any custom GST percentage (0%–100%).
            </p>
            {validation.errors.gstRate && (
              <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                {validation.errors.gstRate}
              </p>
            )}
          </div>
        </div>

        {/* Right: Results, Tax Split & Visual Invoice Summary */}
        <div className="lg:col-span-7 space-y-5">
          {!result ? (
            <div className="bg-white dark:bg-[#171B22] border border-rose-300 dark:border-rose-800 rounded-xl p-6 text-center">
              <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">
                Fix the highlighted inputs on the left to view GST breakdown and invoice summary.
              </p>
            </div>
          ) : (
            <>
              {/* Hero Summary Card */}
              <div className="bg-[#20252E] text-white rounded-xl p-5 border border-[#343B46] shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                    Final Invoice Amount
                  </span>
                  <div className="text-3xl sm:text-4xl font-extrabold text-[#FB923C] tabular-nums mt-1">
                    {formatINR(result.finalAmount)}
                  </div>
                  <p className="text-xs text-slate-300 mt-1">
                    {result.mode === 'exclusive' ? 'GST Exclusive' : 'GST Inclusive'} • {result.gstRate}% GST •{' '}
                    {result.supplyType === 'intra_state' ? 'Intra-State' : 'Inter-State'}
                  </p>
                </div>

                <div className="bg-[#171B22] border border-[#343B46] rounded-lg px-4 py-3 text-left sm:text-right">
                  <div className="text-[11px] font-medium text-slate-400">Total GST Amount</div>
                  <div className="text-xl font-bold text-white tabular-nums mt-0.5">
                    {formatINR(result.totalGstAmount)}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Taxable: {formatINR(result.taxableAmount)}
                  </div>
                </div>
              </div>

              {/* Tax Breakdown Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                <div className="bg-white dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl p-4 shadow-sm">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Taxable Amount
                  </div>
                  <div className="text-lg font-bold text-[#20252E] dark:text-white tabular-nums mt-1">
                    {formatINR(result.taxableAmount)}
                  </div>
                </div>

                <div className="bg-white dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl p-4 shadow-sm">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Total GST ({result.gstRate}%)
                  </div>
                  <div className="text-lg font-bold text-[#EA580C] tabular-nums mt-1">
                    {formatINR(result.totalGstAmount)}
                  </div>
                </div>

                <div className="col-span-2 sm:col-span-1 bg-white dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl p-4 shadow-sm">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    {result.supplyType === 'intra_state' ? 'CGST / SGST Split' : 'IGST'}
                  </div>
                  {result.supplyType === 'intra_state' ? (
                    <div className="text-xs font-semibold text-[#20252E] dark:text-white tabular-nums mt-1.5 space-y-0.5">
                      <div>CGST ({result.cgstRate}%): {formatINR(result.cgst)}</div>
                      <div>SGST ({result.sgstRate}%): {formatINR(result.sgst)}</div>
                    </div>
                  ) : (
                    <div className="text-lg font-bold text-[#20252E] dark:text-white tabular-nums mt-1">
                      {formatINR(result.igst)}
                    </div>
                  )}
                </div>
              </div>

              {/* All Tax Components Row (CGST / SGST / IGST Explicit Display) */}
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-[#F8F8F7] dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] rounded-lg px-3.5 py-2.5">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">CGST ({result.cgstRate}%)</div>
                  <div className="text-sm font-bold tabular-nums text-[#20252E] dark:text-white mt-0.5">
                    {formatINR(result.cgst)}
                  </div>
                </div>
                <div className="bg-[#F8F8F7] dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] rounded-lg px-3.5 py-2.5">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">SGST ({result.sgstRate}%)</div>
                  <div className="text-sm font-bold tabular-nums text-[#20252E] dark:text-white mt-0.5">
                    {formatINR(result.sgst)}
                  </div>
                </div>
                <div className="bg-[#F8F8F7] dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] rounded-lg px-3.5 py-2.5">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">IGST ({result.igstRate}%)</div>
                  <div className="text-sm font-bold tabular-nums text-[#20252E] dark:text-white mt-0.5">
                    {formatINR(result.igst)}
                  </div>
                </div>
              </div>

              {/* Visual Invoice Breakdown + Chart */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 bg-white dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl p-5 shadow-sm items-center">
                <div className="md:col-span-7">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <FileSpreadsheet className="w-4 h-4 text-[#EA580C]" />
                      <h3 className="text-sm font-bold text-[#20252E] dark:text-white">
                        GST Invoice Breakdown
                      </h3>
                    </div>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#F8F8F7] dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] text-slate-600 dark:text-slate-300">
                      {result.supplyType === 'intra_state' ? 'Intra-State' : 'Inter-State'}
                    </span>
                  </div>

                  <div className="border border-[#E5E5E3] dark:border-[#343B46] rounded-lg overflow-hidden">
                    <table className="w-full text-xs border-collapse">
                      <thead className="bg-[#20252E] text-white">
                        <tr>
                          <th className="px-3.5 py-2.5 text-left font-semibold">Description</th>
                          <th className="px-3.5 py-2.5 text-right font-semibold">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E5E3] dark:divide-[#343B46]">
                        <tr>
                          <td className="px-3.5 py-2.5 font-medium text-slate-700 dark:text-slate-200">
                            Taxable Value
                          </td>
                          <td className="px-3.5 py-2.5 text-right tabular-nums font-semibold">
                            {formatINR(result.taxableAmount)}
                          </td>
                        </tr>
                        {result.supplyType === 'intra_state' ? (
                          <>
                            <tr>
                              <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-300">
                                CGST ({result.cgstRate}%)
                              </td>
                              <td className="px-3.5 py-2.5 text-right tabular-nums font-medium">
                                {formatINR(result.cgst)}
                              </td>
                            </tr>
                            <tr>
                              <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-300">
                                SGST ({result.sgstRate}%)
                              </td>
                              <td className="px-3.5 py-2.5 text-right tabular-nums font-medium">
                                {formatINR(result.sgst)}
                              </td>
                            </tr>
                          </>
                        ) : (
                          <tr>
                            <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-300">
                              IGST ({result.igstRate}%)
                            </td>
                            <td className="px-3.5 py-2.5 text-right tabular-nums font-medium">
                              {formatINR(result.igst)}
                            </td>
                          </tr>
                        )}
                        <tr className="bg-[#F8F8F7] dark:bg-[#20252E]/60">
                          <td className="px-3.5 py-2.5 font-semibold text-[#20252E] dark:text-white">
                            Total GST ({result.gstRate}%)
                          </td>
                          <td className="px-3.5 py-2.5 text-right tabular-nums font-bold text-[#EA580C]">
                            {formatINR(result.totalGstAmount)}
                          </td>
                        </tr>
                        <tr className="bg-[#FFF1E8]/70 dark:bg-[#EA580C]/15">
                          <td className="px-3.5 py-3 font-bold text-[#20252E] dark:text-white">
                            Grand Total
                          </td>
                          <td className="px-3.5 py-3 text-right tabular-nums font-extrabold text-[#EA580C] text-sm">
                            {formatINR(result.finalAmount)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="md:col-span-5 flex flex-col items-center">
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={chartData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={44}
                          outerRadius={68}
                          paddingAngle={result.totalGstAmount > 0 ? 2 : 0}
                          stroke="none"
                        >
                          {chartData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(val: number) => formatINR(Number(val))}
                          contentStyle={{
                            borderRadius: '8px',
                            border: '1px solid #E5E5E3',
                            fontSize: '12px',
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="w-full space-y-1.5 text-[11px]">
                    <div className="flex items-center justify-between px-2">
                      <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                        <span className="w-2.5 h-2.5 rounded-sm bg-[#20252E] dark:bg-slate-200" />
                        Taxable Value
                      </span>
                      <span className="font-semibold tabular-nums">{formatINR(result.taxableAmount)}</span>
                    </div>
                    <div className="flex items-center justify-between px-2">
                      <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                        <span className="w-2.5 h-2.5 rounded-sm bg-[#EA580C]" />
                        Total GST
                      </span>
                      <span className="font-semibold tabular-nums text-[#EA580C]">{formatINR(result.totalGstAmount)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default GstCalculatorView;
