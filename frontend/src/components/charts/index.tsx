import type { ReactNode } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatScore } from '@avaliaif/shared'

/** Paleta com contraste e padrões distintos; a tabela alternativa garante leitura sem cor. */
const SERIES = ['#15803d', '#1d4ed8', '#b45309', '#7c3aed', '#be123c', '#0f766e']

/** Figura acessível: descrição textual e tabela equivalente aos dados do gráfico. */
const ChartFigure = ({ title, description, table, children }: {
  title: string
  description: string
  table: { headers: string[]; rows: Array<Array<string | number | null>> }
  children: ReactNode
}) => (
  <figure className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
    <figcaption>
      <h3 className="font-semibold">{title}</h3>
      <p className="text-xs text-slate-600">{description}</p>
    </figcaption>
    <div className="mt-3 h-64" aria-hidden="true">{children}</div>
    <details className="mt-2 text-sm">
      <summary className="cursor-pointer text-brand-700">Ver dados em tabela</summary>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead><tr>{table.headers.map((header) => <th key={header} scope="col" className="border-b border-slate-200 py-1 pr-3">{header}</th>)}</tr></thead>
          <tbody>
            {table.rows.map((row, index) => (
              <tr key={index} className="border-b border-slate-100">
                {row.map((cell, cellIndex) => cellIndex === 0
                  ? <th key={cellIndex} scope="row" className="py-1 pr-3 font-normal">{cell ?? '—'}</th>
                  : <td key={cellIndex} className="py-1 pr-3 tabular-nums">{typeof cell === 'number' ? formatScore(cell) : cell ?? '—'}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  </figure>
)

const truncate = (value: string, size = 18) => (value.length > size ? `${value.slice(0, size - 1)}…` : value)

interface BarDatum {
  label: string
  value: number | null
}

const ScoreBars = ({ title, description, data, max, valueLabel = 'Média', labelChars = 18 }: { title: string; description: string; data: BarDatum[]; max: number; valueLabel?: string; labelChars?: number }) => (
  <ChartFigure title={title} description={description} table={{ headers: ['Item', valueLabel], rows: data.map((item) => [item.label, item.value]) }}>
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data.map((item) => ({ ...item, short: truncate(item.label, labelChars) }))} layout="vertical" margin={{ left: 8, right: 16 }}>
        <CartesianGrid strokeDasharray="3 3" horizontal={false} />
        <XAxis type="number" domain={[0, max]} />
        <YAxis type="category" dataKey="short" width={Math.round(labelChars * 6.6)} tick={{ fontSize: 12 }} />
        <Tooltip formatter={(value) => formatScore(Number(value))} labelFormatter={(_, payload) => payload?.[0]?.payload?.label ?? ''} />
        <Bar dataKey="value" name={valueLabel} fill={SERIES[0]} radius={[0, 4, 4, 0]} />
      </BarChart>
    </ResponsiveContainer>
  </ChartFigure>
)

interface RadarSeries {
  name: string
  values: Record<string, number | null>
}

const CriteriaRadar = ({ title, description, criteria, series, max }: { title: string; description: string; criteria: Array<{ id: string; name: string }>; series: RadarSeries[]; max: number }) => {
  const data = criteria.map((criterion) => ({
    criterion: truncate(criterion.name, 16),
    ...Object.fromEntries(series.map((item) => [item.name, item.values[criterion.id] ?? 0])),
  }))
  return (
    <ChartFigure
      title={title}
      description={description}
      table={{ headers: ['Critério', ...series.map((item) => item.name)], rows: criteria.map((criterion) => [criterion.name, ...series.map((item) => item.values[criterion.id] ?? null)]) }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data} outerRadius="70%">
          <PolarGrid />
          <PolarAngleAxis dataKey="criterion" tick={{ fontSize: 11 }} />
          <PolarRadiusAxis domain={[0, max]} tick={{ fontSize: 10 }} />
          {series.map((item, index) => (
            <Radar key={item.name} name={item.name} dataKey={item.name} stroke={SERIES[index % SERIES.length]} fill={SERIES[index % SERIES.length]} fillOpacity={0.15} strokeDasharray={index % 2 ? '5 3' : undefined} />
          ))}
          <Legend />
          <Tooltip formatter={(value) => formatScore(Number(value))} />
        </RadarChart>
      </ResponsiveContainer>
    </ChartFigure>
  )
}

const DistributionChart = ({ title, description, buckets }: { title: string; description: string; buckets: Array<{ min: number; max: number; count: number }> }) => {
  const data = buckets.map((bucket, index) => ({
    label: `${formatScore(bucket.min, 0)}–${index === buckets.length - 1 ? '' : '<'}${formatScore(bucket.max, 0)}`,
    count: bucket.count,
  }))
  return (
    <ChartFigure title={title} description={description} table={{ headers: ['Faixa', 'Avaliações'], rows: data.map((item) => [item.label, String(item.count)]) }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} />
          <YAxis allowDecimals={false} />
          <Tooltip />
          <Bar dataKey="count" name="Avaliações" fill={SERIES[1]} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </ChartFigure>
  )
}

export { ChartFigure, ScoreBars, CriteriaRadar, DistributionChart, SERIES }
export type { BarDatum, RadarSeries }
