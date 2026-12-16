import React, { useMemo, useRef, useState } from 'react';
import {
  Calculator,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  IndianRupee,
  Percent,
  RotateCcw,
  Table2,
} from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import {
  EMI_DEFAULT_INPUT,
  EMI_LOAN_PRESETS,
  EMI_RATE_PRESETS,
  EMI_TENURE_PRESETS,
  buildEmiScheduleCsv,
  calculateEmi,
  formatEmiSummaryText,
  validateEmiInput,
  type TenureUnit,
} from '../utils/emiCalculator';
import {
  copyTextToClipboard,
  downloadCsvFile,
  formatINR,
} from '../utils/formatters';

export const EmiCalculatorView: React.FC = () => {
  const [principalText, setPrincipalText] = useState<string>(String(EMI_DEFAULT_INPUT.principal));
  const [rateText, setRateText] = useState<string>(String(EMI_DEFAULT_INPUT.annualRate));
  const [tenureText, setTenureText] = useState<string>(String(EMI_DEFAULT_INPUT.tenure));
  const [tenureUnit, setTenureUnit] = useState<TenureUnit>(EMI_DEFAULT_INPUT.tenureUnit);
  const [startDate, setStartDate] = useState<string>('');
  const [showSchedule, setShowSchedule] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const copyTimerRef = useRef<number | null>(null);

  const parsedInput = useMemo(() => {
    const principal = principalText.trim() === '' ? NaN : Number(principalText);
    const annualRate = rateText.trim() === '' ? NaN : Number(rateText);
    const tenure = tenureText.trim() === '' ? NaN : Number(tenureText);
    return {
      principal,
      annualRate,
      tenure,
      tenureUnit,
      startDate: startDate.trim(),
    };
  }, [principalText, rateText, tenureText, tenureUnit, startDate]);

  const validation = useMemo(() => validateEmiInput(parsedInput), [parsedInput]);

  const result = useMemo(() => {
    if (!validation.valid) return null;
    try {
      return calculateEmi(parsedInput);
    } catch {
      return null;
    }
  }, [parsedInput, validation.valid]);

  const chartData = useMemo(() => {
    if (!result) return [];
    return [
      { name: 'Principal Amount', value: result.principal, color: '#20252E' },
      { name: 'Total Interest', value: result.totalInterest, color: '#EA580C' },
    ];
  }, [result]);

  const handleReset = () => {
    setPrincipalText(String(EMI_DEFAULT_INPUT.principal));
    setRateText(String(EMI_DEFAULT_INPUT.annualRate));
    setTenureText(String(EMI_DEFAULT_INPUT.tenure));
    setTenureUnit(EMI_DEFAULT_INPUT.tenureUnit);
    setStartDate('');
    setCopied(false);
  };

  const handleUnitChange = (nextUnit: TenureUnit) => {
    if (nextUnit === tenureUnit) return;
    const currentVal = Number(tenureText);
    if (Number.isFinite(currentVal) && currentVal > 0) {
      if (nextUnit === 'months') {
        const months = Math.round(currentVal * 12);
        setTenureText(String(months));
      } else {
        const years = currentVal / 12;
        const formatted = Number.isInteger(years) ? String(years) : String(Number(years.toFixed(2)));
        setTenureText(formatted);
      }
    }
    setTenureUnit(nextUnit);
  };

  const handleCopySummary = async () => {
    if (!result) return;
    const ok = await copyTextToClipboard(formatEmiSummaryText(parsedInput, result));
    if (!ok) return;
    setCopied(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadCsv = () => {
    if (!result) return;
    const hasDates = Boolean(startDate.trim());
    const csv = buildEmiScheduleCsv(result, hasDates);
    downloadCsvFile(`arthovista-emi-schedule-${result.totalMonths}m.csv`, csv);
  };

  const principalSliderMax = 20000000;
  const principalSliderVal = Number.isFinite(parsedInput.principal)
    ? Math.min(Math.max(parsedInput.principal, 50000), principalSliderMax)
    : 1000000;

  const rateSliderVal = Number.isFinite(parsedInput.annualRate)
    ? Math.min(Math.max(parsedInput.annualRate, 0), 30)
    : 12;

  const tenureSliderMax = tenureUnit === 'years' ? 30 : 360;
  const tenureSliderVal = Number.isFinite(parsedInput.tenure)
    ? Math.min(Math.max(parsedInput.tenure, 1), tenureSliderMax)
    : tenureUnit === 'years'
      ? 5
      : 60;

  const hasStartDate = Boolean(startDate.trim() && !validation.errors.startDate);

  return (
    <div className="space-y-5 text-[#20252E] dark:text-slate-100">
      {/* Header Card */}
      <div className="bg-white dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl p-5 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-[#EA580C]/10 border border-[#EA580C]/25 flex items-center justify-center text-[#EA580C] shrink-0">
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#20252E] dark:text-white tracking-tight">
              Business Loan EMI Calculator
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Reducing-balance monthly EMI, interest-to-principal breakdown, and full repayment amortization schedule for client discussions.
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
          {/* Loan Amount */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="emi-principal" className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                Loan Amount (₹)
              </label>
              <span className="text-xs font-semibold text-[#EA580C] tabular-nums">
                {Number.isFinite(parsedInput.principal) && parsedInput.principal > 0
                  ? formatINR(parsedInput.principal)
                  : '—'}
              </span>
            </div>
            <div className="relative">
              <IndianRupee className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="emi-principal"
                type="number"
                min={1}
                step={10000}
                value={principalText}
                onChange={(e) => setPrincipalText(e.target.value)}
                placeholder="e.g. 1000000"
                className={`w-full pl-9 pr-3 py-2.5 text-sm font-semibold rounded-lg border bg-[#F8F8F7] dark:bg-[#20252E] text-[#20252E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#EA580C]/25 transition ${
                  validation.errors.principal
                    ? 'border-rose-500 focus:border-rose-500'
                    : 'border-[#E5E5E3] dark:border-[#343B46] focus:border-[#EA580C]'
                }`}
              />
            </div>
            <input
              type="range"
              aria-label="Loan Amount Slider"
              min={50000}
              max={principalSliderMax}
              step={50000}
              value={principalSliderVal}
              onChange={(e) => setPrincipalText(e.target.value)}
              className="w-full mt-2.5 accent-[#EA580C] cursor-pointer"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {EMI_LOAN_PRESETS.map((preset) => {
                const isSelected = Number(principalText) === preset.value;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setPrincipalText(String(preset.value))}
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
            {validation.errors.principal && (
              <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                {validation.errors.principal}
              </p>
            )}
          </div>

          {/* Annual Interest Rate */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="emi-rate" className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                Annual Interest Rate (%)
              </label>
              <span className="text-xs font-semibold text-[#EA580C] tabular-nums">
                {Number.isFinite(parsedInput.annualRate) && parsedInput.annualRate >= 0
                  ? `${parsedInput.annualRate}% p.a.`
                  : '—'}
              </span>
            </div>
            <div className="relative">
              <Percent className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="emi-rate"
                type="number"
                min={0}
                max={100}
                step={0.1}
                value={rateText}
                onChange={(e) => setRateText(e.target.value)}
                placeholder="e.g. 12"
                className={`w-full pl-9 pr-3 py-2.5 text-sm font-semibold rounded-lg border bg-[#F8F8F7] dark:bg-[#20252E] text-[#20252E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#EA580C]/25 transition ${
                  validation.errors.annualRate
                    ? 'border-rose-500 focus:border-rose-500'
                    : 'border-[#E5E5E3] dark:border-[#343B46] focus:border-[#EA580C]'
                }`}
              />
            </div>
            <input
              type="range"
              aria-label="Interest Rate Slider"
              min={0}
              max={30}
              step={0.25}
              value={rateSliderVal}
              onChange={(e) => setRateText(e.target.value)}
              className="w-full mt-2.5 accent-[#EA580C] cursor-pointer"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {EMI_RATE_PRESETS.map((rate) => {
                const isSelected = Number(rateText) === rate;
                return (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setRateText(String(rate))}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                      isSelected
                        ? 'bg-[#EA580C] border-[#EA580C] text-white'
                        : 'bg-[#F8F8F7] dark:bg-[#20252E] border-[#E5E5E3] dark:border-[#343B46] text-slate-700 dark:text-slate-300 hover:border-[#EA580C]/60'
                    }`}
                  >
                    {rate}%
                  </button>
                );
              })}
            </div>
            {validation.errors.annualRate && (
              <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                {validation.errors.annualRate}
              </p>
            )}
          </div>

          {/* Loan Tenure + Unit */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="emi-tenure" className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                Loan Tenure
              </label>
              <div className="inline-flex rounded-lg border border-[#E5E5E3] dark:border-[#343B46] bg-[#F8F8F7] dark:bg-[#20252E] p-0.5">
                <button
                  type="button"
                  onClick={() => handleUnitChange('years')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                    tenureUnit === 'years'
                      ? 'bg-[#20252E] text-white dark:bg-[#EA580C]'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#20252E]'
                  }`}
                >
                  Years
                </button>
                <button
                  type="button"
                  onClick={() => handleUnitChange('months')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                    tenureUnit === 'months'
                      ? 'bg-[#20252E] text-white dark:bg-[#EA580C]'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#20252E]'
                  }`}
                >
                  Months
                </button>
              </div>
            </div>
            <input
              id="emi-tenure"
              type="number"
              min={1}
              step={tenureUnit === 'years' ? 0.5 : 1}
              value={tenureText}
              onChange={(e) => setTenureText(e.target.value)}
              placeholder={tenureUnit === 'years' ? 'e.g. 5' : 'e.g. 60'}
              className={`w-full px-3 py-2.5 text-sm font-semibold rounded-lg border bg-[#F8F8F7] dark:bg-[#20252E] text-[#20252E] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#EA580C]/25 transition ${
                validation.errors.tenure
                  ? 'border-rose-500 focus:border-rose-500'
                  : 'border-[#E5E5E3] dark:border-[#343B46] focus:border-[#EA580C]'
              }`}
            />
            <input
              type="range"
              aria-label="Loan Tenure Slider"
              min={1}
              max={tenureSliderMax}
              step={1}
              value={tenureSliderVal}
              onChange={(e) => setTenureText(e.target.value)}
              className="w-full mt-2.5 accent-[#EA580C] cursor-pointer"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {EMI_TENURE_PRESETS.map((preset) => {
                const isSelected =
                  tenureUnit === preset.unit && Number(tenureText) === preset.tenure;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setTenureUnit(preset.unit);
                      setTenureText(String(preset.tenure));
                    }}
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
            {validation.errors.tenure && (
              <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                {validation.errors.tenure}
              </p>
            )}
          </div>

          {/* Optional EMI Start Date */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="emi-start-date" className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                EMI Start Date <span className="font-normal normal-case text-slate-400">(Optional)</span>
              </label>
              {startDate && (
                <button
                  type="button"
                  onClick={() => setStartDate('')}
                  className="text-[11px] font-medium text-[#EA580C] hover:underline"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="relative">
              <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="emi-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-[#E5E5E3] dark:border-[#343B46] bg-[#F8F8F7] dark:bg-[#20252E] text-[#20252E] dark:text-white focus:outline-none focus:border-[#EA580C] focus:ring-2 focus:ring-[#EA580C]/25 transition"
              />
            </div>
            {validation.errors.startDate && (
              <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                {validation.errors.startDate}
              </p>
            )}
          </div>
        </div>

        {/* Right: Results + Doughnut Chart */}
        <div className="lg:col-span-7 space-y-5">
          {!result ? (
            <div className="bg-white dark:bg-[#171B22] border border-rose-300 dark:border-rose-800 rounded-xl p-6 text-center">
              <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">
                Fix the highlighted inputs on the left to view EMI calculation results.
              </p>
            </div>
          ) : (
            <>
              {/* Hero Monthly EMI Card */}
              <div className="bg-[#20252E] text-white rounded-xl p-5 border border-[#343B46] shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                    Monthly EMI Payable
                  </span>
                  <div className="text-3xl sm:text-4xl font-extrabold text-[#FB923C] tabular-nums mt-1">
                    {formatINR(result.monthlyEmi)}
                  </div>
                  <p className="text-xs text-slate-300 mt-1">
                    For {result.totalMonths} monthly instalment{result.totalMonths === 1 ? '' : 's'} at {result.annualRate}% p.a.
                  </p>
                </div>
                <div className="bg-[#171B22] border border-[#343B46] rounded-lg px-4 py-3 text-left sm:text-right">
                  <div className="text-[11px] font-medium text-slate-400">Interest Share of Repayment</div>
                  <div className="text-xl font-bold text-white tabular-nums mt-0.5">
                    {result.interestPercentage}%
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Principal {result.principalPercentage}%
                  </div>
                </div>
              </div>

              {/* Metric Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="bg-white dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl p-4 shadow-sm">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Principal Amount
                  </div>
                  <div className="text-lg font-bold text-[#20252E] dark:text-white tabular-nums mt-1">
                    {formatINR(result.principal)}
                  </div>
                </div>

                <div className="bg-white dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl p-4 shadow-sm">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Total Interest Payable
                  </div>
                  <div className="text-lg font-bold text-[#EA580C] tabular-nums mt-1">
                    {formatINR(result.totalInterest)}
                  </div>
                </div>

                <div className="bg-white dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl p-4 shadow-sm">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Total Amount Payable
                  </div>
                  <div className="text-lg font-bold text-[#20252E] dark:text-white tabular-nums mt-1">
                    {formatINR(result.totalAmountPayable)}
                  </div>
                </div>
              </div>

              {/* Doughnut Chart Breakdown */}
              <div className="bg-white dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl p-5 shadow-sm">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#20252E] dark:text-white">
                      Repayment Breakdown
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Principal vs. total interest component over {result.totalMonths} months
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={chartData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={56}
                          outerRadius={82}
                          paddingAngle={result.totalInterest > 0 ? 2 : 0}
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

                  <div className="space-y-3">
                    <div className="p-3 rounded-lg bg-[#F8F8F7] dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="w-3 h-3 rounded-sm bg-[#20252E] dark:bg-slate-200 shrink-0" />
                        <div>
                          <div className="text-xs font-semibold text-[#20252E] dark:text-white">Principal Amount</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{result.principalPercentage}% of total</div>
                        </div>
                      </div>
                      <span className="text-sm font-bold tabular-nums text-[#20252E] dark:text-white">
                        {formatINR(result.principal)}
                      </span>
                    </div>

                    <div className="p-3 rounded-lg bg-[#F8F8F7] dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="w-3 h-3 rounded-sm bg-[#EA580C] shrink-0" />
                        <div>
                          <div className="text-xs font-semibold text-[#20252E] dark:text-white">Total Interest</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{result.interestPercentage}% of total</div>
                        </div>
                      </div>
                      <span className="text-sm font-bold tabular-nums text-[#EA580C]">
                        {formatINR(result.totalInterest)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Expandable Amortization Schedule */}
      {result && (
        <div className="bg-white dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46] rounded-xl shadow-sm overflow-hidden">
          <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#E5E5E3] dark:border-[#343B46]">
            <button
              type="button"
              onClick={() => setShowSchedule((prev) => !prev)}
              className="flex items-center gap-2.5 text-left group"
            >
              <div className="w-8 h-8 rounded-lg bg-[#F8F8F7] dark:bg-[#20252E] border border-[#E5E5E3] dark:border-[#343B46] flex items-center justify-center text-[#EA580C]">
                <Table2 className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-[#20252E] dark:text-white group-hover:text-[#EA580C] transition-colors">
                    View Amortization Schedule
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#EA580C]/10 text-[#EA580C]">
                    {result.schedule.length} Months
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Month-wise opening balance, EMI, principal, interest, and closing balance
                </p>
              </div>
              <span className="ml-1 text-slate-500">
                {showSchedule ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#E5E5E3] dark:border-[#343B46] bg-[#F8F8F7] dark:bg-[#20252E] hover:border-[#EA580C] hover:text-[#EA580C] transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Summary'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#EA580C] text-white hover:bg-[#d14d09] transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download CSV</span>
              </button>
            </div>
          </div>

          {showSchedule && (
            <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-[#20252E] text-white">
                  <tr>
                    <th className="px-4 py-3 font-semibold whitespace-nowrap">Month</th>
                    {hasStartDate && (
                      <th className="px-4 py-3 font-semibold whitespace-nowrap">Date</th>
                    )}
                    <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">Opening Balance</th>
                    <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">EMI</th>
                    <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">Principal</th>
                    <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">Interest</th>
                    <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">Closing Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E3] dark:divide-[#343B46]">
                  {result.schedule.map((row) => (
                    <tr
                      key={row.month}
                      className="hover:bg-[#F8F8F7] dark:hover:bg-[#20252E]/60 transition-colors"
                    >
                      <td className="px-4 py-2.5 font-semibold text-[#20252E] dark:text-white tabular-nums">
                        {row.month}
                      </td>
                      {hasStartDate && (
                        <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {row.dateLabel || '—'}
                        </td>
                      )}
                      <td className="px-4 py-2.5 text-right tabular-nums text-slate-700 dark:text-slate-300">
                        {formatINR(row.openingBalance, { alwaysDecimals: true })}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-[#20252E] dark:text-white">
                        {formatINR(row.emi, { alwaysDecimals: true })}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-emerald-700 dark:text-emerald-400 font-medium">
                        {formatINR(row.principal, { alwaysDecimals: true })}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-[#EA580C] font-medium">
                        {formatINR(row.interest, { alwaysDecimals: true })}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-[#20252E] dark:text-white">
                        {formatINR(row.closingBalance, { alwaysDecimals: true })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default EmiCalculatorView;
