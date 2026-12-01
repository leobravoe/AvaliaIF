import { Fragment, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronDown } from 'lucide-react'
import { type AudienceResult, type Criterion, type EvaluationAudience, type OverviewAudience, formatScore, pickAudience, projectCategory } from '@avaliaif/shared'
import { CriteriaRadar, DistributionChart, ScoreBars } from '../charts/index.tsx'
import { Badge, Card, Checkbox, cx } from '../ui/index.tsx'
import { CategoryFilter, categoriesOf, inCategory, positionsBy } from './CategoryFilter.tsx'
import { useCategoryParam } from '../../utils/routes.ts'

interface BoardEntry extends AudienceResult {
  projectId: string
  projectTitle: string
  teamName: string
  category?: string
  rank: number | null
  categoryRank?: number | null
  byAudience?: Partial<Record<EvaluationAudience, AudienceResult>> | null
}

interface ClassBoardProps {
  entries: BoardEntry[]
  /** Projetos do aluno, destacados nas comparações. */
  ownProjectIds: string[]
  criteria: Criterion[]
  scale: number
  overview: OverviewAudience | null
  audience: EvaluationAudience | 'all'
}

type SortKey = 'title' | 'average' | string

/**
 * Painel "Todos os projetos" (modo aberto à turma): média de cada projeto, tabela por critério,
 * comparação em radar e o detalhamento de cada trabalho, sem identificar avaliadores.
 */
const ClassBoard = ({ entries, ownProjectIds, criteria, scale, overview, audience }: ClassBoardProps) => {
  const own = new Set(ownProjectIds)
  const allRows = useMemo(() => entries.map((entry) => ({ ...entry, ...pickAudience(entry, audience) })), [entries, audience])
  const categories = categoriesOf(allRows)
  const [category, setCategory] = useCategoryParam(categories)
  const rows = inCategory(allRows, category)
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: 'average', desc: true })
  const [compare, setCompare] = useState<string[]>([])
  const [open, setOpen] = useState<string | null>(null)
  const showRank = rows.some((row) => row.rank !== null)
  // Posição publicada na categoria; com outro público, recalculada pela média desse público.
  const localPositions = positionsBy(rows, (row) => row.statistics?.average)
  const positionOf = (row: (typeof rows)[number]) => {
    if (row.rank === null) return null
    if (category === null) return audience === 'all' ? row.rank : positionsBy(allRows, (item) => item.statistics?.average).get(row.projectId) ?? null
    return audience === 'all' && row.categoryRank != null ? row.categoryRank : localPositions.get(row.projectId) ?? null
  }
  const showCategoryColumn = category === null && categories.length > 1
  const categoryCriteria = category === null ? null : Object.fromEntries(criteria.map((criterion) => {
    const values = rows.map((row) => row.criterionAverages[criterion.id]).filter((value): value is number => typeof value === 'number')
    return [criterion.id, values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null]
  }))

  const valueOf = (row: (typeof rows)[number], key: SortKey): number | string => {
    if (key === 'title') return row.projectTitle
    if (key === 'average') return row.statistics?.average ?? -1
    return row.criterionAverages[key] ?? -1
  }
  const sorted = [...rows].sort((a, b) => {
    const va = valueOf(a, sort.key)
    const vb = valueOf(b, sort.key)
    const order = typeof va === 'string' ? va.localeCompare(String(vb), 'pt-BR') : (va as number) - (vb as number)
    return sort.desc ? -order : order
  })
  const header = (key: SortKey, label: string, className = '') => (
    <th scope="col" className={cx('px-2 py-2', className)} aria-sort={sort.key === key ? (sort.desc ? 'descending' : 'ascending') : 'none'}>
      <button type="button" className="inline-flex items-center gap-1 font-semibold hover:text-brand-700" onClick={() => setSort({ key, desc: sort.key === key ? !sort.desc : key !== 'title' })}>
        {label}
        {sort.key === key && (sort.desc ? <ArrowDown className="size-3" aria-hidden /> : <ArrowUp className="size-3" aria-hidden />)}
      </button>
    </th>
  )
  const mine = rows.find((row) => own.has(row.projectId))
  const compared = rows.filter((row) => compare.includes(row.projectId))

  return (
    <div className="space-y-6">
      <CategoryFilter categories={categories} value={category} onChange={(value) => { setCategory(value); setCompare([]); setOpen(null) }} />
      <ScoreBars
        title={category === null ? 'Média de cada projeto' : `Média de cada projeto — ${category}`}
        description={`Nota ponderada média, escala 0 a ${scale}. Seu projeto aparece marcado.`}
        max={scale}
        labelChars={30}
        data={[...rows].sort((a, b) => (b.statistics?.average ?? -1) - (a.statistics?.average ?? -1)).map((row) => ({
          label: own.has(row.projectId) ? `★ ${row.projectTitle} (seu)` : row.projectTitle,
          value: row.statistics?.average ?? null,
        }))}
      />

      <Card title="Comparação por critério">
        <p className="-mt-2 mb-3 text-sm text-slate-600">Clique no título de uma coluna para ordenar. Médias na escala de 0 a {scale}.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <caption className="sr-only">Médias de cada projeto por critério</caption>
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                {showRank && <th scope="col" className="px-2 py-2">{category === null ? 'Posição' : 'Posição na categoria'}</th>}
                {header('title', 'Projeto')}
                {showCategoryColumn && <th scope="col" className="px-2 py-2">Categoria</th>}
                {header('average', 'Média', 'text-right')}
                {criteria.map((criterion) => <Fragment key={criterion.id}>{header(criterion.id, criterion.name, 'text-right')}</Fragment>)}
              </tr>
            </thead>
            <tbody>
              {sorted.map((row) => (
                <tr key={row.projectId} className={cx('border-t border-slate-100', own.has(row.projectId) && 'bg-brand-50 font-semibold')}>
                  {showRank && <td className="px-2 py-1.5 tabular-nums">{positionOf(row) ? `${positionOf(row)}º` : '—'}</td>}
                  <th scope="row" className="px-2 py-1.5 text-left font-normal">
                    <span className={cx(own.has(row.projectId) && 'font-semibold')}>{row.projectTitle}</span>
                    <span className="block text-xs text-slate-500">{row.teamName}{own.has(row.projectId) ? ' · seu projeto' : ''}</span>
                  </th>
                  {showCategoryColumn && <td className="px-2 py-1.5">{projectCategory(row)}</td>}
                  <td className="px-2 py-1.5 text-right tabular-nums">{formatScore(row.statistics?.average)}</td>
                  {criteria.map((criterion) => <td key={criterion.id} className="px-2 py-1.5 text-right tabular-nums">{formatScore(row.criterionAverages[criterion.id])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Comparar com outros projetos">
        <p className="-mt-2 mb-3 text-sm text-slate-600">Escolha até dois projetos para comparar com {mine ? 'o seu' : 'a média da turma'} critério a critério.</p>
        <div className="mb-3 flex flex-wrap gap-x-4 gap-y-2">
          {rows.filter((row) => !own.has(row.projectId)).map((row) => (
            <Checkbox key={row.projectId} label={row.projectTitle} checked={compare.includes(row.projectId)}
              onChange={(value) => setCompare(value ? [...compare, row.projectId].slice(-2) : compare.filter((id) => id !== row.projectId))} />
          ))}
        </div>
        {(compared.length > 0 || mine) && (
          <CriteriaRadar
            title="Critérios lado a lado"
            description="Médias por critério dos projetos escolhidos e da turma."
            max={scale}
            criteria={criteria}
            series={[
              ...(mine ? [{ name: `${mine.projectTitle} (seu)`, values: mine.criterionAverages }] : []),
              ...compared.map((row) => ({ name: row.projectTitle, values: row.criterionAverages })),
              ...(categoryCriteria ? [{ name: `Média — ${category}`, values: categoryCriteria }] : overview ? [{ name: 'Média da turma', values: overview.classCriterionAverages }] : []),
            ]}
          />
        )}
      </Card>

      <section aria-labelledby="todos-detalhes" className="space-y-3">
        <h3 id="todos-detalhes" className="text-lg font-semibold">Detalhes de cada projeto</h3>
        {sorted.map((row) => {
          const expanded = open === row.projectId
          const sortedCriteria = criteria
            .map((criterion) => ({ criterion, value: row.criterionAverages[criterion.id] }))
            .filter((item): item is { criterion: Criterion; value: number } => typeof item.value === 'number')
            .sort((a, b) => b.value - a.value)
          return (
            <div key={row.projectId} className={cx('rounded-xl bg-white shadow-sm ring-1', own.has(row.projectId) ? 'ring-brand-600' : 'ring-slate-200')}>
              <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : row.projectId)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left">
                <span className="min-w-0">
                  <span className="block font-semibold">{row.projectTitle} {own.has(row.projectId) && <Badge tone="success">Seu projeto</Badge>} {categories.length > 1 && <Badge tone="neutral">{projectCategory(row)}</Badge>}</span>
                  <span className="block text-xs text-slate-500">{row.teamName} · {row.statistics ? `${row.statistics.validEvaluations} avaliações` : 'sem avaliações válidas'}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="text-xl font-bold tabular-nums">{formatScore(row.statistics?.average)}</span>
                  <ChevronDown className={cx('size-5 text-slate-500 transition-transform', expanded && 'rotate-180')} aria-hidden />
                </span>
              </button>
              {expanded && (
                <div className="space-y-4 border-t border-slate-100 p-4">
                  {row.statistics && (
                    <dl className="grid grid-cols-3 gap-3 text-sm sm:grid-cols-5">
                      {([['Média', row.statistics.average], ['Mediana', row.statistics.median], ['Mínima', row.statistics.minimum], ['Máxima', row.statistics.maximum]] as const).map(([label, value]) => (
                        <div key={label}><dt className="text-xs text-slate-500">{label}</dt><dd className="font-semibold tabular-nums">{formatScore(value)}</dd></div>
                      ))}
                      <div><dt className="text-xs text-slate-500">Avaliações</dt><dd className="font-semibold">{row.statistics.validEvaluations}</dd></div>
                    </dl>
                  )}
                  {sortedCriteria.length > 1 && (
                    <p className="text-sm">
                      <strong>Ponto forte:</strong> {sortedCriteria[0]!.criterion.name} ({formatScore(sortedCriteria[0]!.value, 1)}) ·{' '}
                      <strong>A melhorar:</strong> {sortedCriteria[sortedCriteria.length - 1]!.criterion.name} ({formatScore(sortedCriteria[sortedCriteria.length - 1]!.value, 1)})
                    </p>
                  )}
                  {row.withheld
                    ? <p className="text-sm text-slate-600">Distribuição e comentários não divulgados: poucas avaliações poderiam identificar quem avaliou.</p>
                    : <DistributionChart title="Distribuição das notas" description="Quantidade de avaliações por faixa." buckets={row.distribution} />}
                  {!row.withheld && (row.strengths.length > 0 || row.improvements.length > 0) && (
                    <div className="grid gap-4 md:grid-cols-2">
                      <div>
                        <h4 className="mb-2 text-sm font-semibold">Pontos positivos</h4>
                        <ul className="space-y-2">{row.strengths.map((text, index) => <li key={index} className="rounded-lg bg-brand-50 p-3 text-sm">{text}</li>)}</ul>
                      </div>
                      <div>
                        <h4 className="mb-2 text-sm font-semibold">Sugestões de melhoria</h4>
                        <ul className="space-y-2">{row.improvements.map((text, index) => <li key={index} className="rounded-lg bg-amber-50 p-3 text-sm">{text}</li>)}</ul>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </section>
    </div>
  )
}

export { ClassBoard }
export type { BoardEntry }
