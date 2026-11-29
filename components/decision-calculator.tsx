'use client'

import { useMemo, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, Home, IndianRupee, RotateCcw, TrendingUp } from 'lucide-react'

type FieldConfig = {
  key: keyof Values
  label: string
  min: number
  max: number
  step: number
  unit?: string
  currency?: boolean
  note?: string
}

type Values = {
  horizon: number
  tax: number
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
const compactMoney = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', notation: 'compact', maximumFractionDigits: 1 })
const pct = (value: number) => `${Number(value.toFixed(2))}%`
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

const sections: { title: string; icon: typeof Home; fields: FieldConfig[] }[] = [
  { title: 'Your timeline', icon: TrendingUp, fields: [
    { key: 'horizon', label: 'Investment horizon', min: 5, max: 30, step: 1, unit: 'years' },
    { key: 'tax', label: 'Tax bracket', min: 0, max: 35, step: 1, unit: '%' },
  ] },
  { title: 'If you rent', icon: ArrowDownRight, fields: [
    { key: 'rent', label: 'Monthly rent', min: 5000, max: 200000, step: 1000, currency: true },
    { key: 'rentGrowth', label: 'Annual rent increment', min: 0, max: 15, step: 0.5, unit: '%' },
    { key: 'returnRate', label: 'Investment return', min: 0, max: 20, step: 0.25, unit: '%' },
  ] },
  { title: 'If you buy', icon: Home, fields: [
    { key: 'propertyCost', label: 'Cost of property', min: 1000000, max: 30000000, step: 100000, currency: true },
    { key: 'downpayment', label: 'Downpayment', min: 5, max: 80, step: 1, unit: '%' },
    { key: 'loanRate', label: 'Loan interest rate', min: 0, max: 15, step: 0.1, unit: '%' },
    { key: 'maintenance', label: 'Annual maintenance', min: 0, max: 3, step: 0.1, unit: '%', note: 'Grows at 5% per year' },
    { key: 'appreciation', label: 'Property appreciation', min: -5, max: 20, step: 0.25, unit: '%', note: 'Expected annual rate' },
  ] },
]

function calculate(v: Values) {
  const months = v.horizon * 12
  const effectiveRent = v.rent * (1 - v.tax / 100)
  const annualEffectiveRent = effectiveRent * 12
  const totalRent = fv(v.rentGrowth / 100, v.horizon, -annualEffectiveRent)
  const downpaymentAmount = v.propertyCost * v.downpayment / 100
  const loanAmount = v.propertyCost - downpaymentAmount
  const effectiveLoanRate = v.loanRate / 100 * (1 - v.tax / 100)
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
  return { effectiveRent, annualEffectiveRent, totalRent, downpaymentAmount, loanAmount, grossEmi, effectiveEmi, netInterest, monthlyMaintenance, totalMaintenance, totalBuyCost, futurePropertyValue, buyBenefit, downpaymentFuture, monthlyEmiSavings, monthlySavingsFuture, rentBenefit }
}

function SliderField({ field, value, onChange }: { field: FieldConfig; value: number; onChange: (value: number) => void }) {
  const shown = field.currency ? money.format(value) : `${value}${field.unit ?? ''}`
  return (
    <div className="field">
      <div className="field-heading">
        <label htmlFor={`${field.key}-number`}>{field.label}</label>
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
      <div className="range-ends"><span>{field.currency ? compactMoney.format(field.min) : `${field.min}${field.unit ?? ''}`}</span><span>{field.currency ? compactMoney.format(field.max) : `${field.max}${field.unit ?? ''}`}</span></div>
      {field.note && <p className="field-note">{field.note}</p>}
      <span className="sr-only">Current value: {shown}</span>
    </div>
  )
}

function Metric({ label, value, detail, emphasis = false }: { label: string; value: number; detail?: string; emphasis?: boolean }) {
  return <div className={`metric${emphasis ? ' metric-emphasis' : ''}`}><div><span className="metric-label">{label}</span>{detail && <span className="metric-detail">{detail}</span>}</div><strong>{money.format(value)}</strong></div>
}

export function DecisionCalculator() {
  const [values, setValues] = useState(defaults)
  const result = useMemo(() => calculate(values), [values])
  const buyWins = result.buyBenefit >= result.rentBenefit
  const gap = Math.abs(result.buyBenefit - result.rentBenefit)
  const update = (key: keyof Values, value: number) => setValues((current) => ({ ...current, [key]: value }))

  return (
    <main className="app-shell">
      <header className="topbar"><a className="brand" href="#top" aria-label="Homewise home"><span className="brand-mark"><Home size={19} strokeWidth={2.2} /></span><span>homewise<span className="brand-dot">.</span></span></a><span className="byline">A smarter way to find your home</span></header>
      <div className="page-content" id="top">
        <section className={`verdict ${buyWins ? 'verdict-buy' : 'verdict-rent'}`} aria-live="polite">
          <div className="verdict-copy"><span className="eyebrow"><span className="live-dot" /> YOUR {values.horizon}-YEAR OUTLOOK</span><h1>Looks like <span>{buyWins ? 'buying' : 'renting'}</span> comes out ahead.</h1><p>At the end of {values.horizon} years, you could be <strong>{money.format(gap)}</strong> better off by choosing to {buyWins ? 'buy' : 'rent'}.</p></div>
          <div className="verdict-mark"><div className="verdict-icon">{buyWins ? <Home size={26} /> : <IndianRupee size={26} />}</div><span>VERDICT</span><strong>{buyWins ? 'BUY' : 'RENT'}</strong></div>
          <div className="verdict-decoration" aria-hidden="true" />
        </section>
        <div className="section-intro"><div><span className="eyebrow green-eyebrow">THE BIG PICTURE</span><h2>Two paths. One clearer choice.</h2><p>Adjust the assumptions to see how your future wealth could change.</p></div><button className="reset-button" type="button" onClick={() => setValues(defaults)}><RotateCcw size={15} /> Reset assumptions</button></div>
        <div className="dashboard-grid">
          <section className="inputs-card" aria-labelledby="inputs-title">
            <div className="card-heading"><div><span className="eyebrow green-eyebrow">YOUR ASSUMPTIONS</span><h2 id="inputs-title">Fine-tune the numbers</h2></div><span className="edit-chip">LIVE CALCULATOR</span></div>
            {sections.map(({ title, icon: Icon, fields }) => <fieldset className="input-section" key={title}><legend><Icon size={16} /><span>{title}</span></legend><div className="fields-grid">{fields.map((field) => <SliderField key={field.key} field={field} value={values[field.key]} onChange={(next) => update(field.key, next)} />)}</div></fieldset>)}
          </section>
          <section className="results-column" aria-label="Financial comparison">
            <div className="compare-cards">
              <article className={`result-card rent-card${!buyWins ? ' winner-card' : ''}`}>
                <div className="result-card-top"><div className="option-icon rent-icon"><TrendingUp size={18} /></div><span className="option-tag">THE INVESTOR</span>{!buyWins && <span className="winner-label">AHEAD</span>}</div>
                <h3>Rent &amp; invest</h3><p className="result-description">Invest your downpayment and monthly savings.</p>
                <div className="net-value"><span>Net benefit</span><strong>{money.format(result.rentBenefit)}</strong></div>
                <div className="metric-list"><Metric label="Downpayment invested" value={result.downpaymentFuture} detail="Future value" /><Metric label="Monthly savings invested" value={result.monthlySavingsFuture} detail={result.monthlyEmiSavings < 0 ? 'Rent exceeds EMI' : 'Future value'} /><Metric label="Total rent paid" value={-result.totalRent} detail="After tax adjustment" /></div>
                <div className="monthly-pill"><span>Effective monthly rent</span><strong>{money.format(result.effectiveRent)}</strong></div>
              </article>
              <article className={`result-card buy-card${buyWins ? ' winner-card' : ''}`}>
                <div className="result-card-top"><div className="option-icon buy-icon"><Home size={18} /></div><span className="option-tag">THE HOMEOWNER</span>{buyWins && <span className="winner-label">AHEAD</span>}</div>
                <h3>Buy a home</h3><p className="result-description">Build equity as your property appreciates.</p>
                <div className="net-value"><span>Net benefit</span><strong>{money.format(result.buyBenefit)}</strong></div>
                <div className="metric-list"><Metric label="Future property value" value={result.futurePropertyValue} /><Metric label="Total cost of buying" value={-result.totalBuyCost} detail="Home + interest + upkeep" /><Metric label="Loan amount" value={result.loanAmount} detail={`${money.format(result.effectiveEmi)} effective monthly EMI`} /></div>
                <div className="monthly-pill"><span>Monthly maintenance</span><strong>{money.format(result.monthlyMaintenance)}</strong></div>
              </article>
            </div>
            <div className="insight-strip"><div className="insight-icon">{buyWins ? <ArrowUpRight size={18} /> : <ArrowDownRight size={18} />}</div><p><strong>{money.format(gap)} wealth difference</strong><span>Estimated net benefit after {values.horizon} years, using your assumptions.</span></p><span className="insight-verdict">{buyWins ? 'BUY' : 'RENT'} WINS</span></div>
            <p className="disclaimer">Illustrative estimates only. Tax treatment, financing terms, and actual returns can vary. This calculator is for comparison and is not financial advice.</p>
          </section>
        </div>
        <footer className="footer"><span>Made by <strong>Ranjan Thangjam</strong></span><span>Plan with confidence <span className="footer-dot">●</span></span></footer>
      </div>
    </main>
  )
}
