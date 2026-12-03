import { type Criterion, type OverviewAudience, type PublishedProjectResult, formatScore, projectCategory } from '@avaliaif/shared'
import type { PdfSection } from './exporters.ts'

/** Seções do relatório da equipe, montadas apenas com os campos publicados. */
const projectReportSections = <T>(
  result: PublishedProjectResult<T>,
  overview: OverviewAudience | null,
  criteria: Criterion[],
  scale: number,
  memberNames: string[],
): PdfSection[] => {
  const sections: PdfSection[] = [
    { title: 'Identificação', paragraphs: [`Equipe: ${result.teamName || '—'}`, `Categoria: ${projectCategory(result)}`, ...(memberNames.length ? [`Integrantes: ${memberNames.join(', ')}`] : [])] },
    {
      title: 'Nota da avaliação entre pares',
      paragraphs: result.statistics
        ? [
            `Média: ${formatScore(result.statistics.average)} / ${scale} · ${result.statistics.validEvaluations} avaliações válidas`,
            ...(overview?.classAverage != null ? [`Média da turma: ${formatScore(overview.classAverage)} · Diferença: ${formatScore(result.statistics.average - overview.classAverage)}`] : []),
          ]
        : ['Sem avaliações válidas.'],
    },
    { title: 'Desempenho por critério', bars: criteria.map((item) => ({ label: `${item.name} (peso ${item.weight})`, value: result.criterionAverages[item.id] ?? null, max: scale })) },
  ]
  if (result.academic?.finalScore != null) {
    sections.push({ title: 'Nota acadêmica', paragraphs: [`Nota final: ${formatScore(result.academic.finalScore)} (pares ${Math.round(result.academic.peerWeight * 100)}%, servidor ${Math.round((1 - result.academic.peerWeight) * 100)}%)`] })
  }
  if (result.withheld) {
    sections.push({ title: 'Distribuição e comentários', paragraphs: ['Não divulgados: poucas avaliações, neste recorte ou em outro do mesmo projeto, poderiam identificar quem avaliou.'] })
  } else {
    sections.push({ title: 'Distribuição das notas', table: { headers: ['Faixa', 'Avaliações'], rows: result.distribution.map((bucket) => [`${formatScore(bucket.min, 1)} a ${formatScore(bucket.max, 1)}`, bucket.count]) } })
    sections.push({ title: 'Pontos positivos', list: result.strengths.length ? result.strengths : ['—'] })
    sections.push({ title: 'Sugestões de melhoria', list: result.improvements.length ? result.improvements : ['—'] })
  }
  return sections
}

export { projectReportSections }
