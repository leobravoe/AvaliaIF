import { describe, expect, it } from 'vitest'
import { DEFAULT_CRITERIA, DEFAULT_SETTINGS, buildPreview, planOpening, resultsForStudent, simulateEvaluations } from '@avaliaif/shared'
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

describe('votos do público geral', () => {
  it('entram na apuração completa, não nos contadores, e geram recortes por público', async () => {
    const { simulatePublicVotes, pickAudience } = await import('@avaliaif/shared')
    const classVotes = simulateEvaluations({ seed: 3, criteria: DEFAULT_CRITERIA, criteriaVersion: 1, assignments: plan.assignments })
    const publicVotes = simulatePublicVotes({ seed: 3, criteria: DEFAULT_CRITERIA, criteriaVersion: 1, projectIds: projects.map((p) => p.id), visitors: 10 })
    expect(publicVotes.length).toBeGreaterThan(0)
    const preview = buildPreview({
      criteria: DEFAULT_CRITERIA,
      criteriaVersion: 1,
      projects,
      assignments: plan.assignments.map((item) => ({ id: item.id, projectId: item.projectId, status: 'pending' as const })),
      settings: { ...DEFAULT_SETTINGS, minEvaluationsForDisclosure: 1 },
      evaluations: [...classVotes, ...publicVotes],
    })
    expect(preview.review.issues).toEqual([])
    expect(preview.counters.submitted).toBe(classVotes.length)
    expect(preview.review.publicEvaluations).toBe(publicVotes.length)
    const result = preview.results[0]!
    const all = result.statistics!.validEvaluations
    const cls = pickAudience(result, 'class').statistics!.validEvaluations
    const pub = pickAudience(result, 'public').statistics?.validEvaluations ?? 0
    expect(cls + pub).toBe(all)
    expect(JSON.stringify(preview.results)).not.toMatch(/visitante|pub__/)
    expect(preview.overview!.byAudience!.public!.projectsEvaluated).toBeGreaterThan(0)
  })

  it('sem votos do público geral, não há recortes', () => {
    const classVotes = simulateEvaluations({ seed: 3, criteria: DEFAULT_CRITERIA, criteriaVersion: 1, assignments: plan.assignments })
    const preview = buildPreview({
      criteria: DEFAULT_CRITERIA, criteriaVersion: 1, projects,
      assignments: plan.assignments.map((item) => ({ id: item.id, projectId: item.projectId, status: 'pending' as const })),
      settings: DEFAULT_SETTINGS, evaluations: classVotes,
    })
    expect(preview.audiences).toBeUndefined()
    expect(preview.results[0]!.byAudience).toBeNull()
  })
})

describe('painel da turma (aberto à turma)', () => {
  const build = (settings: Partial<typeof DEFAULT_SETTINGS>) => buildPreview({
    criteria: DEFAULT_CRITERIA,
    criteriaVersion: 1,
    projects,
    assignments: plan.assignments.map((item) => ({ id: item.id, projectId: item.projectId, status: 'pending' as const })),
    settings: { ...DEFAULT_SETTINGS, minEvaluationsForDisclosure: 3, academicComposition: { enabled: true, peerWeight: 0.5, publishToStudents: true }, ...settings },
    evaluations: simulateEvaluations({ seed: 5, criteria: DEFAULT_CRITERIA, criteriaVersion: 1, assignments: plan.assignments }),
    staffGrades: { p1: 9 },
  })

  it('classifica também dentro de cada categoria; projeto sem categoria fica em "Projetos"', () => {
    const categorized = buildPreview({
      criteria: DEFAULT_CRITERIA,
      criteriaVersion: 1,
      projects: projects.map((project, n) => ({ ...project, category: n === 3 ? undefined : n < 2 ? 'Jogos' : 'Sistemas' })),
      assignments: plan.assignments.map((item) => ({ id: item.id, projectId: item.projectId, status: 'pending' as const })),
      settings: { ...DEFAULT_SETTINGS, minEvaluationsForDisclosure: 3, resultsVisibility: 'open', showRanking: true },
      evaluations: simulateEvaluations({ seed: 5, criteria: DEFAULT_CRITERIA, criteriaVersion: 1, assignments: plan.assignments }),
      staffGrades: {},
    })
    const byId = new Map(categorized.board.map((entry) => [entry.projectId, entry]))
    expect(['p1', 'p2', 'p3', 'p4'].map((id) => byId.get(id)!.category)).toEqual(['Jogos', 'Jogos', 'Sistemas', 'Projetos'])
    const jogos = ['p1', 'p2'].map((id) => byId.get(id)!)
    expect(jogos.map((entry) => entry.categoryRank).sort()).toEqual([1, 2])
    expect(byId.get('p3')!.categoryRank).toBe(1)
    expect(byId.get('p4')!.categoryRank).toBe(1)
    expect(categorized.overview!.projects.find((item) => item.projectId === 'p3')!.categoryRank).toBe(1)
    expect(categorized.results.find((result) => result.projectId === 'p4')!.category).toBe('Projetos')
  })

  it('só existe no modo aberto e traz todos os projetos sem nota acadêmica nem e-mails', () => {
    expect(build({ resultsVisibility: 'shared' }).board).toEqual([])
    const open = build({ resultsVisibility: 'open', showRanking: true })
    expect(open.board.map((entry) => entry.projectId)).toEqual(['p1', 'p2', 'p3', 'p4'])
    const serialized = JSON.stringify(open.board)
    expect(serialized).not.toMatch(/academic|audienceEmails|@aluno|evaluator/)
    expect(open.board.every((entry) => entry.rank !== null)).toBe(true)
    expect(open.results[0]!.academic?.staffScore).toBe(9)
    expect(open.overview!.projects).toHaveLength(4)
  })

  it('respeita a opção de comentários e a classificação', () => {
    const withComments = build({ resultsVisibility: 'open' })
    expect(withComments.board.some((entry) => entry.strengths.length > 0)).toBe(true)
    expect(withComments.board.every((entry) => entry.rank === null)).toBe(true)
    const without = build({ resultsVisibility: 'open', showOtherComments: false })
    expect(without.board.every((entry) => entry.strengths.length === 0 && entry.improvements.length === 0)).toBe(true)
    expect(without.results.some((result) => result.strengths.length > 0)).toBe(true)
  })
})

describe('o que cada aluno vê da publicação', () => {
  const build = (resultsVisibility: 'private' | 'comparative' | 'open') => buildPreview({
    criteria: DEFAULT_CRITERIA,
    criteriaVersion: 1,
    projects,
    assignments: plan.assignments.map((item) => ({ id: item.id, projectId: item.projectId, status: 'pending' as const })),
    settings: { ...DEFAULT_SETTINGS, minEvaluationsForDisclosure: 3, resultsVisibility, showRanking: true },
    evaluations: simulateEvaluations({ seed: 9, criteria: DEFAULT_CRITERIA, criteriaVersion: 1, assignments: plan.assignments }),
    staffGrades: {},
  })

  it('autor vê só o próprio projeto, sem diferenciar maiúsculas; quem não integra projeto não vê nenhum', () => {
    const preview = build('comparative')
    const author = projects[1]!.memberEmails[0]!
    expect(resultsForStudent(preview.results, author).map((result) => result.projectId)).toEqual(['p2'])
    expect(resultsForStudent(preview.results, author.toUpperCase()).map((result) => result.projectId)).toEqual(['p2'])
    expect(resultsForStudent(preview.results, 'fora@aluno.ifsc.edu.br')).toEqual([])
  })

  it('aluno em dois projetos vê os dois; o painel da turma só existe no modo aberto', () => {
    const preview = build('open')
    const shared = projects[0]!.memberEmails[0]!
    const twice = preview.results.map((result) => (result.projectId === 'p3' ? { ...result, audienceEmails: [...result.audienceEmails, shared] } : result))
    expect(resultsForStudent(twice, shared).map((result) => result.projectId).sort()).toEqual(['p1', 'p3'])
    expect(preview.board).toHaveLength(4)
    expect(build('private').board).toEqual([])
    expect(build('private').overview).toBeNull()
  })
})

