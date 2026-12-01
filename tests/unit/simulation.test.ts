import { describe, expect, it } from 'vitest'
import { DEFAULT_CRITERIA, DEFAULT_SETTINGS, buildPreview, planOpening, simulateEvaluations } from '@avaliaif/shared'
import type { Criterion } from '@avaliaif/shared'

const team = (n: number, size: number) => Array.from({ length: size }, (_, i) => `t${n}a${i}@aluno.ifsc.edu.br`)
const projects = [4, 3, 4, 4].map((size, n) => ({ id: `p${n + 1}`, title: `Projeto ${n + 1}`, teamName: `Grupo ${n + 1}`, memberEmails: team(n, size) }))
const members = projects.flatMap((project) => project.memberEmails).map((email) => ({ email, name: email, studentNumber: '' }))
const plan = planOpening(members, projects, false)

describe('simulação de avaliações', () => {
  it('é determinística, completa e respeita a escala de cada critério', () => {
    const criteria: Criterion[] = [...DEFAULT_CRITERIA.slice(0, 4), { id: 'extra', name: 'Extra', description: '', weight: 10, maxScore: 100 }]
    const input = { seed: 7, criteria, criteriaVersion: 1, assignments: plan.assignments }
    const first = simulateEvaluations(input)
    expect(simulateEvaluations(input)).toEqual(first)
    expect(simulateEvaluations({ ...input, seed: 8 })).not.toEqual(first)
    expect(first).toHaveLength(plan.assignments.length)
    for (const evaluation of first) {
      for (const criterion of criteria) {
        const value = evaluation.scores[criterion.id]!
        expect(value).toBeGreaterThanOrEqual(0)
        expect(value).toBeLessThanOrEqual(criterion.maxScore)
        expect(Number.isInteger(value * 2)).toBe(true)
      }
    }
    expect(simulateEvaluations({ ...input, completion: 0.5 }).length).toBeLessThan(first.length)
  })
})

describe('prévia em memória', () => {
  const base = {
    criteria: DEFAULT_CRITERIA,
    criteriaVersion: 1,
    projects,
    assignments: plan.assignments.map((item) => ({ id: item.id, projectId: item.projectId, status: 'pending' as const })),
  }

  it('com simulação completa, apura sem inconsistências e sem identificar avaliadores', () => {
    const evaluations = simulateEvaluations({ seed: 1, criteria: DEFAULT_CRITERIA, criteriaVersion: 1, assignments: plan.assignments })
    const preview = buildPreview({ ...base, settings: DEFAULT_SETTINGS, evaluations })
    expect(preview.review.issues).toEqual([])
    expect(preview.counters).toEqual({ expected: 45, submitted: 45, waived: 0 })
    expect(preview.results).toHaveLength(4)
    const serialized = JSON.stringify(preview.results)
    for (const evaluation of evaluations) expect(serialized).not.toContain(evaluation.id)
    expect(serialized).not.toContain('evaluator')
    expect(preview.overview?.classAverage).toBeTypeOf('number')
  })

  it('aplica visibilidade e aponta pendências na participação parcial', () => {
    const evaluations = simulateEvaluations({ seed: 1, criteria: DEFAULT_CRITERIA, criteriaVersion: 1, assignments: plan.assignments, completion: 0.5 })
    const privateMode = buildPreview({ ...base, settings: { ...DEFAULT_SETTINGS, resultsVisibility: 'private' }, evaluations })
    expect(privateMode.overview).toBeNull()
    expect(privateMode.review.issues.map((issue) => issue.code)).toContain('pending')
    const shared = buildPreview({ ...base, settings: { ...DEFAULT_SETTINGS, resultsVisibility: 'shared', showRanking: true }, evaluations })
    expect(shared.overview!.projects).toHaveLength(4)
  })
})
