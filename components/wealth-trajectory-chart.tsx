'use client'

import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  XAxis,
  YAxis,
} from 'recharts'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'

type TrajectoryPoint = {
  year: number
  buyBenefit: number
  rentBenefit: number
}

type WealthTrajectoryChartProps = {
  data: TrajectoryPoint[]
  horizon: number
}

const chartConfig = {
  buyBenefit: {
    label: 'Buying',
    color: 'var(--chart-1)',
  },
  rentBenefit: {
    label: 'Renting',
    color: 'var(--chart-2)',
  },
} satisfies ChartConfig

const money = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

const compactMoney = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  notation: 'compact',
  maximumFractionDigits: 1,
})

function getCrossoverSummary(data: TrajectoryPoint[]) {
  const buyingOvertakes = data.find((point, index) =>
    index > 0 &&
    data[index - 1].buyBenefit < data[index - 1].rentBenefit &&
    point.buyBenefit >= point.rentBenefit
  )

  if (buyingOvertakes) return `Buying overtakes in Year ${buyingOvertakes.year}`

  const buyingStaysAhead = data.every((point) => point.buyBenefit >= point.rentBenefit)
  if (buyingStaysAhead) return 'Buying stays ahead throughout'

  const rentingStaysAhead = data.every((point) => point.rentBenefit >= point.buyBenefit)
  if (rentingStaysAhead) return 'Renting stays ahead throughout'

  const rentingOvertakes = data.find((point, index) =>
    index > 0 &&
    data[index - 1].rentBenefit < data[index - 1].buyBenefit &&
    point.rentBenefit >= point.buyBenefit
  )

  if (rentingOvertakes) return `Renting overtakes in Year ${rentingOvertakes.year}`
  return 'The lead changes during this horizon'
}

export function WealthTrajectoryChart({ data, horizon }: WealthTrajectoryChartProps) {
  const crossoverSummary = getCrossoverSummary(data)
  const buyingLeads = data[data.length - 1]?.buyBenefit >= data[data.length - 1]?.rentBenefit

  return (
    <section className="trajectory-card" aria-labelledby="trajectory-title">
      <div className="trajectory-heading">
        <div>
          <span className="eyebrow green-eyebrow">YEAR BY YEAR</span>
          <h3 id="trajectory-title">Net wealth trajectory</h3>
          <p>Cumulative net benefit from Year 1 through Year {horizon}.</p>
        </div>
        <p className={`crossover-badge ${buyingLeads ? 'crossover-buy' : 'crossover-rent'}`} role="status">
          <span>Crossover year</span>
          <strong>{crossoverSummary}</strong>
        </p>
      </div>
      <ChartContainer config={chartConfig} className="trajectory-chart" aria-label="Line chart comparing buying and renting net benefits by year">
        <LineChart accessibilityLayer data={data} margin={{ top: 12, right: 14, left: 8, bottom: 4 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis
            dataKey="year"
            type="category"
            tickLine={false}
            axisLine={false}
            tickMargin={9}
            interval="preserveStartEnd"
            tickFormatter={(value) => `Y${value}`}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={64}
            tickMargin={8}
            tickFormatter={(value) => compactMoney.format(Number(value)).replace(/(Cr|L|K)$/, ' $1')}
          />
          <ReferenceLine y={0} stroke="var(--border)" />
          <ChartTooltip
            content={
              <ChartTooltipContent
                labelFormatter={(label) => `Year ${label}`}
                formatter={(value, name) => (
                  <span>
                    {name === 'buyBenefit' ? 'Buying' : 'Renting'}: {typeof value === 'number' ? money.format(value) : String(value)}
                  </span>
                )}
              />
            }
          />
          <ChartLegend content={<ChartLegendContent />} />
          <Line
            type="monotone"
            dataKey="buyBenefit"
            stroke="var(--color-buyBenefit)"
            strokeWidth={2.5}
            dot={false}
            activeDot={{ r: 4 }}
          />
          <Line
            type="monotone"
            dataKey="rentBenefit"
            stroke="var(--color-rentBenefit)"
            strokeWidth={2.5}
            dot={false}
            activeDot={{ r: 4 }}
          />
        </LineChart>
      </ChartContainer>
    </section>
  )
}
