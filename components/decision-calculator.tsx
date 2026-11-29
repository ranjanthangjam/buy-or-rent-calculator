'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, ChevronDown, Home, IndianRupee, RotateCcw, TrendingUp } from 'lucide-react'
import { WealthTrajectoryChart } from '@/components/wealth-trajectory-chart'

type FieldConfig = {
  key: keyof Omit<Values, 'taxRegime'>
  label: string
  min: number
  max: number
  step: number
  unit?: string
  currency?: boolean
  note?: string
}

type TaxRegime = 'old' | 'new'

type Values = {
  horizon: number
  tax: number
  taxRegime: TaxRegime
  rent: number
  rentGrowth: number
  returnRate: number
  propertyCost: number
  downpayment: number
  loanRate: number
  maintenance: number
  appreciation: number
}

const defaults: Values = {
  horizon: 20,
  tax: 30,
  taxRegime: 'old',
  rent: 25000,
  rentGrowth: 7,
  returnRate: 10,
  propertyCost: 5200000,
  downpayment: 20,
  loanRate: 7.2,
  maintenance: 0.5,
  appreciation: 9,
}

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
const compactMoneyFormatter = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', notation: 'compact', maximumFractionDigits: 1 })
const compactMoney = (value: number) => compactMoneyFormatter.format(value).replace(/(Cr|L|K)$/, ' $1')
const percentage = (value: number) => `${Number(value.toFixed(2))}%`
const parseRupees = (value: string) => Number(value.replace(/\D/g, '')) || 0
const formatRupees = (value: number) => new Intl.NumberFormat('en-IN').format(value)
const fv = (rate: number, periods: number, payment: number, presentValue = 0) => {
  if (Math.abs(rate) < 1e-10) return -(presentValue + payment * periods)
  const factor = (Math.pow(1 + rate, periods) - 1) / rate
  return -(presentValue * Math.pow(1 + rate, periods) + payment * factor)
}
const pmt = (rate: number, periods: number, principal: number) => {
  if (periods <= 0) return 0
  if (Math.abs(rate) < 1e-10) return principal / periods
  const growth = Math.pow(1 + rate, periods)
  return principal * rate * growth / (growth - 1)
}

const baselineFields: FieldConfig[] = [
  { key: 'horizon', label: 'Time horizon', min: 5, max: 30, step: 1, unit: 'years' },
  { key: 'tax', label: 'Your tax bracket', min: 0, max: 35, step: 1, unit: '%' },
]

const buyingFields: FieldConfig[] = [
  { key: 'loanRate', label: 'Loan interest rate', min: 0, max: 15, step: 0.1, unit: '%' },
  { key: 'maintenance', label: 'Annual maintenance', min: 0, max: 3, step: 0.1, unit: '%', note: 'Grows at 5% per year' },
  { key: 'appreciation', label: 'Property appreciation', min: -5, max: 20, step: 0.25, unit: '%', note: 'Expected annual rate' },
]

const rentingFields: FieldConfig[] = [
  { key: 'rentGrowth', label: 'Annual rent increment', min: 0, max: 15, step: 0.5, unit: '%' },
  { key: 'returnRate', label: 'Expected investment return', min: 0, max: 20, step: 0.25, unit: '%', note: 'On saved downpayment and EMI difference' },
]

function calculate(v: Values) {
  const months = v.horizon * 12
  const effectiveTaxBenefit = v.taxRegime === 'old' ? v.tax : 0
  const effectiveRent = v.rent * (1 - effectiveTaxBenefit / 100)
  const annualEffectiveRent = effectiveRent * 12
  const totalRent = fv(v.rentGrowth / 100, v.horizon, -annualEffectiveRent)
  const downpaymentAmount = v.propertyCost * v.downpayment / 100
  const loanAmount = v.propertyCost - downpaymentAmount
  const effectiveLoanRate = v.loanRate / 100 * (1 - effectiveTaxBenefit / 100)
  const grossEmi = pmt(v.loanRate / 1200, months, loanAmount)
  const effectiveEmi = pmt(effectiveLoanRate / 12, months, loanAmount)
  const netInterest = effectiveEmi * months - loanAmount
  const monthlyMaintenance = v.propertyCost * v.maintenance / 100 / 12
  const totalMaintenance = fv(0.05 / 12, months, -monthlyMaintenance)
  const totalBuyCost = v.propertyCost + netInterest + totalMaintenance
  const futurePropertyValue = v.propertyCost * Math.pow(1 + v.appreciation / 100, v.horizon)
  const buyBenefit = futurePropertyValue - totalBuyCost
  const downpaymentFuture = fv(v.returnRate / 1200, months, 0, -downpaymentAmount)
  const monthlyEmiSavings = effectiveEmi - effectiveRent
  const monthlySavingsFuture = fv(v.returnRate / 1200, months, -monthlyEmiSavings)
  const rentBenefit = downpaymentFuture + monthlySavingsFuture - totalRent
  return { effectiveTaxBenefit, effectiveRent, annualEffectiveRent, totalRent, downpaymentAmount, loanAmount, effectiveLoanRate, grossEmi, effectiveEmi, netInterest, monthlyMaintenance, totalMaintenance, totalBuyCost, futurePropertyValue, buyBenefit, downpaymentFuture, monthlyEmiSavings, monthlySavingsFuture, rentBenefit }
}

function calculateTrajectory(v: Values) {
  const result = calculate(v)
  const monthlyRate = result.effectiveLoanRate / 12

  return Array.from({ length: v.horizon }, (_, index) => {
    const year = index + 1
    const months = year * 12
    const growthFactor = Math.pow(1 + monthlyRate, months)
    const remainingLoan = Math.abs(monthlyRate) < 1e-10
      ? result.loanAmount - result.effectiveEmi * months
      : result.loanAmount * growthFactor - result.effectiveEmi * ((growthFactor - 1) / monthlyRate)
    const netInterestToDate = result.effectiveEmi * months - (result.loanAmount - remainingLoan)
    const totalMaintenance = fv(0.05 / 12, months, -result.monthlyMaintenance)
    const futurePropertyValue = v.propertyCost * Math.pow(1 + v.appreciation / 100, year)
    const totalRent = fv(v.rentGrowth / 100, year, -result.annualEffectiveRent)
    const downpaymentFuture = fv(v.returnRate / 1200, months, 0, -result.downpaymentAmount)
    const monthlySavingsFuture = fv(v.returnRate / 1200, months, -result.monthlyEmiSavings)

    return {
      year,
      buyBenefit: futurePropertyValue - v.propertyCost - netInterestToDate - totalMaintenance,
      rentBenefit: downpaymentFuture + monthlySavingsFuture - totalRent,
    }
  })
}

function SliderField({ field, value, onChange, valueBadge }: { field: FieldConfig; value: number; onChange: (value: number) => void; valueBadge?: string }) {
  return (
    <div className="field">
      <div className="field-heading">
        <label htmlFor={`${field.key}-number`}>{field.label}</label>
        <div className="field-controls">{valueBadge && <span className="field-live-pill">{valueBadge}</span>}
        <div className="number-wrap">
          {field.currency && <span aria-hidden="true">₹</span>}
          <input
            id={`${field.key}-number`}
            type="number"
            min={field.min}
            max={field.max}
            step={field.step}
            value={value}
            onChange={(event) => {
              const next = Number(event.target.value)
              if (Number.isFinite(next)) onChange(Math.min(field.max, Math.max(field.min, next)))
            }}
            aria-label={`${field.label}${field.currency ? ' in rupees' : ''}`}
          />
          {!field.currency && field.unit && <span>{field.unit}</span>}
        </div>
        </div>
      </div>
      <input
        className="range"
        type="range"
        min={field.min}
        max={field.max}
        step={field.step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-label={`${field.label} slider`}
        style={{ '--range-progress': `${((value - field.min) / (field.max - field.min)) * 100}%` } as React.CSSProperties}
      />
      <div className="range-ends"><span>{field.currency ? compactMoney(field.min) : `${field.min}${field.unit ?? ''}`}</span><span>{field.currency ? compactMoney(field.max) : `${field.max}${field.unit ?? ''}`}</span></div>
      {field.note && <p className="field-note">{field.note}</p>}
    </div>
  )
}

function FormulaLine({ label, formula, value }: { label: string; formula: string; value: string }) {
  return <div className="formula-line"><div><strong>{label}</strong><small>{formula}</small></div><span>{value}</span></div>
}

function Metric({ label, value, detail }: { label: string; value: number; detail?: string }) {
  return <div className="metric"><div><span className="metric-label">{label}</span>{detail && <span className="metric-detail">{detail}</span>}{Math.abs(value) >= 1_000_000 && <span className="metric-compact">≈ {compactMoney(value)}</span>}</div><strong>{money.format(value)}</strong></div>
}

export function DecisionCalculator() {
  const [values, setValues] = useState(defaults)
  const [propertyPriceText, setPropertyPriceText] = useState('')
  const [monthlyRentText, setMonthlyRentText] = useState('')
  const [hasCompared, setHasCompared] = useState(false)
  const [comparedValues, setComparedValues] = useState<Values | null>(null)
  const resultsRef = useRef<HTMLDivElement>(null)
  const liveResult = useMemo(() => calculate(values), [values])
  const resultValues = comparedValues ? { ...comparedValues, taxRegime: values.taxRegime } : values
  const result = useMemo(() => calculate(resultValues), [resultValues])
  const trajectory = useMemo(() => calculateTrajectory(resultValues), [resultValues])
  const buyWins = result.buyBenefit >= result.rentBenefit
  const gap = Math.abs(result.buyBenefit - result.rentBenefit)
  const canCompare = parseRupees(propertyPriceText) > 0 && parseRupees(monthlyRentText) > 0
  const update = (key: keyof Omit<Values, 'taxRegime'>, value: number) => setValues((current) => ({ ...current, [key]: value }))
  const updateTaxRegime = (taxRegime: TaxRegime) => setValues((current) => ({ ...current, taxRegime }))

  useEffect(() => {
    if (comparedValues) resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [comparedValues])

  const updateRupeeInput = (kind: 'propertyCost' | 'rent', raw: string) => {
    const digits = raw.replace(/\D/g, '')
    if (kind === 'propertyCost') setPropertyPriceText(digits)
    else setMonthlyRentText(digits)
    update(kind, Number(digits) || 0)
  }

  const loadSample = () => {
    setPropertyPriceText(String(defaults.propertyCost))
    setMonthlyRentText(String(defaults.rent))
    setValues(defaults)
  }

  const compare = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canCompare) return
    const nextValues = { ...values, propertyCost: parseRupees(propertyPriceText), rent: parseRupees(monthlyRentText) }
    setValues(nextValues)
    setComparedValues(nextValues)
    setHasCompared(true)
  }

  const reset = () => {
    setValues(defaults)
    setPropertyPriceText('')
    setMonthlyRentText('')
    setComparedValues(null)
    setHasCompared(false)
  }

  const inputCurrency = (key: 'propertyCost' | 'rent', id: string, label: string, placeholder: string, help: string, value: string) => (
    <div className="primary-currency-field">
      <label htmlFor={id}>{label}</label>
      <div className="currency-entry"><span aria-hidden="true">₹</span><input id={id} type="text" inputMode="numeric" autoComplete="off" placeholder={placeholder} value={value ? formatRupees(parseRupees(value)) : ''} onFocus={() => key === 'propertyCost' ? setPropertyPriceText(String(parseRupees(value)) || '') : setMonthlyRentText(String(parseRupees(value)) || '')} onChange={(event) => updateRupeeInput(key, event.target.value)} onBlur={() => key === 'propertyCost' ? setPropertyPriceText((current) => current ? formatRupees(parseRupees(current)) : '') : setMonthlyRentText((current) => current ? formatRupees(parseRupees(current)) : '')} aria-describedby={`${id}-help`} /></div>
      <span className="input-help" id={`${id}-help`}>{help}</span>
    </div>
  )

  return (
    <main className="app-shell">
      <header className="topbar"><a className="brand" href="#top" aria-label="Homewise home"><span className="brand-mark"><Home size={19} strokeWidth={2.2} /></span><span>homewise<span className="brand-dot">.</span></span></a><span className="byline">A smarter way to find your home</span></header>
      <div className="page-content" id="top">
        <section className="entry-intro"><span className="eyebrow green-eyebrow">A CLEARER WAY TO DECIDE</span><h1>Buy vs. Rent House <span>Decision Maker</span></h1><p>Start with your numbers. Enter the basics first, then compare what buying or renting could mean for your long-term wealth.</p></section>
        <form className="entry-card" onSubmit={compare}>
          <section className="baseline-card" aria-labelledby="baseline-title">
            <div className="baseline-heading"><div><span className="eyebrow green-eyebrow">STEP 1 · SHARED BASELINE</span><h2 id="baseline-title">Set your decision horizon</h2></div><button className="sample-link" type="button" onClick={loadSample}>Load sample scenario</button></div>
            <div className="baseline-fields">{baselineFields.map((field) => <SliderField key={field.key} field={field} value={values[field.key]} onChange={(next) => update(field.key, next)} />)}</div>
            <fieldset className="tax-regime-control">
              <legend>Tax regime</legend>
              <div className="tax-regime-options" role="radiogroup" aria-label="Tax regime">
                <label className="tax-regime-option">
                  <input className="sr-only" type="radio" name="tax-regime" value="old" aria-label="Old Tax Regime (with deductions)" checked={values.taxRegime === 'old'} onChange={() => updateTaxRegime('old')} />
                  <span>Old Tax Regime <small>with deductions</small></span>
                </label>
                <label className="tax-regime-option">
                  <input className="sr-only" type="radio" name="tax-regime" value="new" aria-label="New Tax Regime (0% tax shield)" checked={values.taxRegime === 'new'} onChange={() => updateTaxRegime('new')} />
                  <span>New Tax Regime <small>0% tax shield</small></span>
                </label>
              </div>
              <p id="tax-regime-description">The selected tax shield applies to both rent and loan interest.</p>
            </fieldset>
          </section>
          <div className="options-grid">
            <section className="option-input-card buying-input-card" aria-labelledby="buying-title">
              <div className="option-heading"><span className="option-index">OPTION A</span><h2 id="buying-title">Buying a Property</h2><p>Purchase a home and build equity over time.</p></div>
              <div className="option-primary-fields">
                {inputCurrency('propertyCost', 'property-price', 'Property price', '52,00,000', 'Enter the purchase price in rupees.', propertyPriceText)}
                <SliderField field={{ key: 'downpayment', label: 'Downpayment', min: 5, max: 80, step: 1, unit: '%' }} value={values.downpayment} onChange={(next) => update('downpayment', next)} valueBadge={`${values.downpayment}% = ${compactMoney(liveResult.downpaymentAmount)}`} />
              </div>
              <div className="loan-snapshot" aria-live="polite"><div><span>Downpayment amount</span><strong>{money.format(liveResult.downpaymentAmount)}</strong></div><div><span>Loan amount</span><strong>{money.format(liveResult.loanAmount)}</strong></div></div>
              <details className="assumptions-disclosure option-disclosure">
                <summary><span className="summary-icon"><ChevronDown size={16} /></span><span className="summary-copy"><strong>Buying Assumptions</strong><small>Loan and property growth estimates</small></span><span className="summary-state">Optional</span></summary>
                <div className="assumptions-content"><div className="option-assumptions-grid">{buyingFields.map((field) => <SliderField key={field.key} field={field} value={values[field.key]} onChange={(next) => update(field.key, next)} />)}</div></div>
              </details>
            </section>
            <section className="option-input-card renting-input-card" aria-labelledby="renting-title">
              <div className="option-heading"><span className="option-index">OPTION B</span><h2 id="renting-title">Renting Instead</h2><p>Rent and invest the money you keep available.</p></div>
              <div className="option-primary-fields rent-primary-fields">
                {inputCurrency('rent', 'monthly-rent', 'Current or expected monthly rent', '25,000', 'Enter the monthly rent in rupees.', monthlyRentText)}
              </div>
              <details className="assumptions-disclosure option-disclosure">
                <summary><span className="summary-icon"><ChevronDown size={16} /></span><span className="summary-copy"><strong>Renting &amp; Investing Assumptions</strong><small>Rent increases and investment returns</small></span><span className="summary-state">Optional</span></summary>
                <div className="assumptions-content"><div className="option-assumptions-grid">{rentingFields.map((field) => <SliderField key={field.key} field={field} value={values[field.key]} onChange={(next) => update(field.key, next)} />)}</div></div>
              </details>
            </section>
          </div>
          <button className="compare-button" type="submit" disabled={!canCompare}>{hasCompared ? 'Update Verdict' : 'See Which Makes More Sense'} <ArrowUpRight size={17} /></button>
          {!canCompare && <p className="cta-hint">Enter both the property price and monthly rent to compare.</p>}
        </form>

        {hasCompared && <div className="results-view" ref={resultsRef}>
          <section className={`verdict ${buyWins ? 'verdict-buy' : 'verdict-rent'}`} aria-live="polite">
            <div className="verdict-copy"><span className="eyebrow"><span className="live-dot" /> YOUR {resultValues.horizon}-YEAR OUTLOOK</span><h2>{buyWins ? 'Option A: Buying' : 'Option B: Renting'} comes out ahead.</h2><p>After {resultValues.horizon} years, your projected net wealth advantage is</p><strong className="verdict-gap">{money.format(gap)}</strong><span className="verdict-gap-compact">≈ {compactMoney(gap)} more by {buyWins ? 'buying' : 'renting'}</span></div>
            <div className="verdict-mark"><div className="verdict-icon">{buyWins ? <Home size={26} /> : <IndianRupee size={26} />}</div><span>VERDICT</span><strong>{buyWins ? 'BUY' : 'RENT'}</strong></div>
            <div className="verdict-decoration" aria-hidden="true" />
          </section>
          <div className="section-intro"><div><span className="eyebrow green-eyebrow">THE BIG PICTURE</span><h2>Two paths. One clearer choice.</h2><p>Adjust the inputs, then select Update Verdict to refresh the comparison.</p></div><button className="reset-button" type="button" onClick={reset}><RotateCcw size={15} /> Start over</button></div>
          <section className="results-column" aria-label="Financial comparison">
            <div className="compare-cards">
              <article className={`result-card rent-card${!buyWins ? ' winner-card' : ''}`}>
                <div className="result-card-top"><div className="option-icon rent-icon"><TrendingUp size={18} /></div><span className="option-tag">OPTION B · RENT</span>{!buyWins && <span className="winner-label">AHEAD</span>}</div>
                <h3>Renting Instead</h3><p className="result-description">Invest your downpayment and monthly EMI savings.</p>
                <div className="net-value"><span>Net benefit</span><strong>{money.format(result.rentBenefit)}</strong><small>≈ {compactMoney(result.rentBenefit)}</small></div>
                <div className="metric-list"><Metric label="Downpayment invested" value={result.downpaymentFuture} detail="Future value" /><Metric label="Monthly savings invested" value={result.monthlySavingsFuture} detail={result.monthlyEmiSavings < 0 ? 'Rent exceeds EMI' : 'Future value'} /><Metric label="Total rent paid" value={-result.totalRent} detail="After tax adjustment" /></div>
                <div className="monthly-pill"><span>Effective monthly rent</span><strong>{money.format(result.effectiveRent)}</strong></div>
              </article>
              <article className={`result-card buy-card${buyWins ? ' winner-card' : ''}`}>
                <div className="result-card-top"><div className="option-icon buy-icon"><Home size={18} /></div><span className="option-tag">OPTION A · BUY</span>{buyWins && <span className="winner-label">AHEAD</span>}</div>
                <h3>Buying a Property</h3><p className="result-description">Build equity as your property appreciates.</p>
                <div className="net-value"><span>Net benefit</span><strong>{money.format(result.buyBenefit)}</strong><small>≈ {compactMoney(result.buyBenefit)}</small></div>
                <div className="metric-list"><Metric label="Future property value" value={result.futurePropertyValue} /><Metric label="Total cost of buying" value={-result.totalBuyCost} detail="Home + interest + upkeep" /><Metric label="Loan amount" value={result.loanAmount} detail={`${money.format(result.effectiveEmi)} effective monthly EMI`} /></div>
                <div className="monthly-pill"><span>Monthly maintenance</span><strong>{money.format(result.monthlyMaintenance)}</strong></div>
              </article>
            </div>
            <div className={`insight-strip ${buyWins ? 'insight-buy' : 'insight-rent'}`}><div className="insight-icon">{buyWins ? <ArrowUpRight size={18} /> : <ArrowDownRight size={18} />}</div><p><strong>{money.format(gap)} net wealth difference</strong><span>Estimated advantage for {buyWins ? 'Option A · Buying' : 'Option B · Renting'} after {resultValues.horizon} years.</span></p><span className="insight-verdict">{buyWins ? 'BUY' : 'RENT'} WINS</span></div>
            <WealthTrajectoryChart data={trajectory} horizon={resultValues.horizon} />
            <details className="formula-breakdown">
              <summary><span className="summary-icon"><ChevronDown size={16} /></span><span className="summary-copy"><strong>Side-by-side formula breakdown</strong><small>See how each option&apos;s net benefit is calculated</small></span></summary>
              <div className="formula-breakdown-grid">
                <section className="formula-option" aria-labelledby="buy-formula-title"><h3 id="buy-formula-title">Option A · Buying</h3>
                  <FormulaLine label="Downpayment" formula={`${money.format(resultValues.propertyCost)} × ${percentage(resultValues.downpayment)}`} value={money.format(result.downpaymentAmount)} />
                  <FormulaLine label="Loan amount" formula="Property price − downpayment" value={money.format(result.loanAmount)} />
                  <FormulaLine label="Effective loan rate" formula={`${percentage(resultValues.loanRate)} × (1 − ${percentage(result.effectiveTaxBenefit)})`} value={percentage(result.effectiveLoanRate * 100)} />
                  <FormulaLine label="Gross / effective monthly EMI" formula="PMT(monthly rate, years × 12, −loan)" value={`${money.format(result.grossEmi)} / ${money.format(result.effectiveEmi)}`} />
                  <FormulaLine label="Total net interest" formula="Effective EMI × months − loan amount" value={money.format(result.netInterest)} />
                  <FormulaLine label="Total maintenance" formula={`FV(5% / 12, ${resultValues.horizon} × 12, −initial monthly maintenance)`} value={money.format(result.totalMaintenance)} />
                  <FormulaLine label="Total buying cost" formula="Property price + net interest + maintenance" value={money.format(result.totalBuyCost)} />
                  <FormulaLine label="Future property value" formula={`Property price × (1 + ${percentage(resultValues.appreciation)})^${resultValues.horizon}`} value={money.format(result.futurePropertyValue)} />
                  <FormulaLine label="Net benefit · Buying" formula="Future property value − total buying cost" value={money.format(result.buyBenefit)} />
                </section>
                <section className="formula-option" aria-labelledby="rent-formula-title"><h3 id="rent-formula-title">Option B · Renting Instead</h3>
                  <FormulaLine label="Effective monthly rent" formula={`${money.format(resultValues.rent)} × (1 − ${percentage(result.effectiveTaxBenefit)})`} value={money.format(result.effectiveRent)} />
                  <FormulaLine label="Total rent paid" formula={`FV(${percentage(resultValues.rentGrowth)} / year, ${resultValues.horizon} years, −effective annual rent)`} value={money.format(result.totalRent)} />
                  <FormulaLine label="Downpayment invested" formula={`FV(${percentage(resultValues.returnRate)} / 12, ${resultValues.horizon} × 12, 0, −downpayment)`} value={money.format(result.downpaymentFuture)} />
                  <FormulaLine label="Monthly EMI savings" formula="Effective EMI − effective monthly rent" value={money.format(result.monthlyEmiSavings)} />
                  <FormulaLine label="Monthly savings invested" formula={`FV(${percentage(resultValues.returnRate)} / 12, ${resultValues.horizon} × 12, −monthly EMI savings)`} value={money.format(result.monthlySavingsFuture)} />
                  <FormulaLine label="Net benefit · Renting" formula="Downpayment future value + savings future value − total rent" value={money.format(result.rentBenefit)} />
                </section>
              </div>
            </details>
            <p className="disclaimer">Illustrative estimates only. Tax treatment, financing terms, and actual returns can vary. This calculator is for comparison and is not financial advice.</p>
          </section>
        </div>}
        <footer className="footer">
          <p className="footer-credit">Financial decision framework based on CA Rachana Phadke Ranade&apos;s video <a href="https://www.youtube.com/watch?v=hPTrtp098vg" target="_blank" rel="noreferrer">&ldquo;BUY or RENT a House in 2021&rdquo;</a>.</p>
          <div className="footer-meta"><span>Made by <strong>Ranjan Thangjam</strong></span><span>Plan with confidence <span className="footer-dot">●</span></span></div>
        </footer>
      </div>
    </main>
  )
}
