import { describe, expect, it } from 'vitest'
import { DEFAULT_CRITERIA, DEFAULT_SETTINGS, buildPublication, computeReview } from '@avaliaif/shared'
import { buildPdf } from '../../frontend/src/utils/exporters.ts'
import { projectReportSections } from '../../frontend/src/utils/projectReport.ts'

describe('relatório PDF da equipe', () => {
  const review = computeReview({
    criteria: DEFAULT_CRITERIA,
    criteriaVersion: 1,
    scale: 10,
    requireAllEvaluations: true,
    counters: { expected: 3, submitted: 3, waived: 0 },
    projects: [{ id: 'p1', title: 'Portal de notícias', teamName: 'Equipe 04', memberEmails: ['a@aluno.ifsc.edu.br'] }],
    assignments: ['e1', 'e2', 'e3'].map((id) => ({ id, projectId: 'p1', status: 'pending' as const })),
    evaluations: ['e1', 'e2', 'e3'].map((id, i) => ({
      id, projectId: 'p1', status: 'submitted' as const, criteriaVersion: 1,
      scores: Object.fromEntries(DEFAULT_CRITERIA.map((c) => [c.id, 7 + i])),
      feedback: { strengths: `Ponto forte ${i}`, improvements: i ? `Melhoria ${i}` : '' },
    })),
  })
  const { results, overview } = buildPublication({
    version: 1, visibility: 'comparative', showRanking: false, minEvaluations: 3,
    composition: DEFAULT_SETTINGS.academicComposition, projects: review.projects,
    classStatistics: review.classStatistics, classCriterionAverages: review.classCriterionAverages,
    moderation: {}, staffGrades: {},
  }, null)

  it('contém somente campos publicados e gera um PDF válido', async () => {
    const sections = projectReportSections(results[0]!, overview, DEFAULT_CRITERIA, 10, ['Ana'])
    const text = JSON.stringify(sections)
    expect(text).toContain('Ponto forte 2')
    expect(text).not.toContain('e1')
    const pdf = await buildPdf('Portal de notícias', 'Teste', sections)
    const bytes = new Uint8Array(pdf.output('arraybuffer'))
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-')
    expect(pdf.getNumberOfPages()).toBeGreaterThanOrEqual(1)
  })
})
