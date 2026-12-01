import { type Criterion, type PublishedOverview, type PublishedProjectResult, formatScore } from '@avaliaif/shared'
import { CriteriaRadar, DistributionChart, ScoreBars } from '../charts/index.tsx'
import { Alert, Button, Card, Stat } from '../ui/index.tsx'

interface ResultViewProps {
  result: PublishedProjectResult<unknown>
  overview: PublishedOverview<unknown> | null
  criteria: Criterion[]
  scale: number
  onDownloadPdf?: () => void
  downloading?: boolean
}

/** Resultado de um projeto como o aluno o vê. Usado na página do aluno e na prévia do servidor. */
const ResultView = ({ result, overview, criteria, scale, onDownloadPdf, downloading }: ResultViewProps) => {
  const stats = result.statistics
  const sorted = criteria
    .map((item) => ({ item, value: result.criterionAverages[item.id] }))
    .filter((entry): entry is { item: Criterion; value: number } => typeof entry.value === 'number')
    .sort((a, b) => b.value - a.value)
  const strengths = sorted.slice(0, 2)
  const weakest = sorted.length > 2 ? sorted[sorted.length - 1] : undefined
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold">{result.projectTitle}</h2>
          <p className="text-sm text-slate-600">{result.teamName}</p>
        </div>
        {onDownloadPdf && <Button variant="secondary" busy={downloading} onClick={onDownloadPdf}>Baixar relatório (PDF)</Button>}
      </div>
      {!stats ? <Alert tone="info">Este projeto não recebeu avaliações válidas.</Alert> : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Nota da avaliação entre pares" value={formatScore(stats.average)} hint={`${stats.validEvaluations} avaliações válidas`} tone="success" />
          {overview && <Stat label="Média da turma" value={formatScore(overview.classAverage)} />}
          {overview?.classAverage != null && <Stat label="Seu desempenho" value={`${stats.average - overview.classAverage >= 0 ? '+' : ''}${formatScore(stats.average - overview.classAverage)}`} hint="Em relação à média" />}
          {result.academic?.finalScore != null && <Stat label="Nota acadêmica" value={formatScore(result.academic.finalScore)} hint={`Pares ${Math.round(result.academic.peerWeight * 100)}% · servidor ${Math.round((1 - result.academic.peerWeight) * 100)}%`} />}
        </div>
      )}
      {stats && (
        <div className="grid gap-6 lg:grid-cols-2">
          {overview ? (
            <CriteriaRadar title="Desempenho por critério" description="Seu projeto comparado à média da turma." max={scale} criteria={criteria}
              series={[{ name: 'Seu projeto', values: result.criterionAverages }, { name: 'Média da turma', values: overview.classCriterionAverages }]} />
          ) : (
            <ScoreBars title="Desempenho por critério" description="Média recebida em cada critério." max={scale} data={criteria.map((item) => ({ label: item.name, value: result.criterionAverages[item.id] ?? null }))} />
          )}
          {result.withheld
            ? <Card title="Distribuição das notas"><p className="text-sm text-slate-600">Não divulgada: o número de avaliações é pequeno e poderia identificar avaliadores.</p></Card>
            : <DistributionChart title="Distribuição das notas recebidas" description="Quantidade de avaliações por faixa." buckets={result.distribution} />}
        </div>
      )}
      {sorted.length > 0 && (
        <div className="grid gap-6 md:grid-cols-2">
          <Card title="Pontos fortes">
            <ul className="space-y-2">{strengths.map(({ item, value }, index) => <li key={item.id} className="flex justify-between gap-2 text-sm"><span><strong>{item.name}</strong><span className="block text-xs text-slate-500">{index === 0 ? 'Maior média entre os critérios.' : 'Segundo critério com melhor desempenho.'}</span></span><span className="font-bold tabular-nums">{formatScore(value, 1)}</span></li>)}</ul>
          </Card>
          {weakest && (
            <Card title="Oportunidade de melhoria">
              <p className="flex justify-between gap-2 text-sm"><span><strong>{weakest.item.name}</strong><span className="block text-xs text-slate-500">Critério com menor média no projeto.</span></span><span className="font-bold tabular-nums">{formatScore(weakest.value, 1)}</span></p>
            </Card>
          )}
        </div>
      )}
      {!result.withheld && (
        <div className="grid gap-6 md:grid-cols-2">
          <Card title="Pontos positivos recebidos">
            {result.strengths.length === 0 ? <p className="text-sm text-slate-600">Nenhum comentário.</p> : <ul className="space-y-2">{result.strengths.map((text, index) => <li key={index} className="rounded-lg bg-brand-50 p-3 text-sm"><span className="block text-xs text-slate-500">Avaliação anônima</span>{text}</li>)}</ul>}
          </Card>
          <Card title="Sugestões de melhoria">
            {result.improvements.length === 0 ? <p className="text-sm text-slate-600">Nenhuma sugestão.</p> : <ul className="space-y-2">{result.improvements.map((text, index) => <li key={index} className="rounded-lg bg-amber-50 p-3 text-sm"><span className="block text-xs text-slate-500">Avaliação anônima</span>{text}</li>)}</ul>}
          </Card>
        </div>
      )}
    </div>
  )
}

/** Tabela das notas dos projetos, presente só no modo compartilhado. */
const OverviewTable = ({ overview }: { overview: PublishedOverview<unknown> }) => {
  if (overview.projects.length === 0) return null
  const ranked = overview.projects.some((project) => project.rank)
  return (
    <Card className="mt-6" title="Projetos da turma">
      <table className="w-full text-sm">
        <thead><tr className="text-left text-slate-600">{ranked && <th className="py-1">Posição</th>}<th>Projeto</th><th>Equipe</th><th className="text-right">Média</th></tr></thead>
        <tbody>
          {[...overview.projects].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99)).map((item) => (
            <tr key={item.projectId} className="border-t border-slate-100">
              {ranked && <td className="py-1">{item.rank ? `${item.rank}º` : '—'}</td>}
              <td className="py-1">{item.title}</td><td>{item.teamName}</td><td className="text-right tabular-nums">{formatScore(item.average)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}

export { ResultView, OverviewTable }
