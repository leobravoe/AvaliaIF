import { describe, expect, it } from 'vitest'
import {
  DEFAULT_CRITERIA,
  DEFAULT_RUBRIC,
  DEFAULT_SETTINGS,
  academicGrade,
  buildPublication,
  chunkByKey,
  computeReview,
  computeReviewByAudience,
  derivePhase,
  describe as describeStats,
  isProjectId,
  isProjectReleased,
  projectReleaseMode,
  distribution,
  parseRoster,
  planOpening,
  roleForEmail,
  rubricLabel,
  validateCycleConfig,
  weightedScore,
} from '@avaliaif/shared'
import type { Criterion } from '@avaliaif/shared'

const team = (n: number) => Array.from({ length: 6 }, (_, i) => `aluno${String(n * 6 + i + 1).padStart(2, '0')}@aluno.ifsc.edu.br`)
const projects = [0, 1, 2, 3, 4].map((n) => ({ id: `p${n + 1}`, memberEmails: team(n) }))
const members = projects.flatMap((project) => project.memberEmails).map((email) => ({ email, name: email, studentNumber: '' }))

describe('identificação por domínio', () => {
  it('aceita apenas domínios exatos e e-mail verificado', () => {
    expect(roleForEmail('prof@ifsc.edu.br', true)).toBe('staff')
    expect(roleForEmail('Ana@Aluno.IFSC.edu.br', true)).toBe('student')
    expect(roleForEmail('prof@ifsc.edu.br', false)).toBeNull()
    expect(roleForEmail('prof@gmail.com', true)).toBeNull()
    expect(roleForEmail('prof@ifsc.edu.br.evil.com', true)).toBeNull()
    expect(roleForEmail('prof@xifsc.edu.br', true)).toBeNull()
    expect(roleForEmail('ana@aluno-ifsc.edu.br', true)).toBeNull()
    expect(roleForEmail('ana@sub.aluno.ifsc.edu.br', true)).toBeNull()
  })
})

describe('importação de alunos', () => {
  it('lê lista colada, remove duplicatas e rejeita domínios externos', () => {
    const result = parseRoster('a@aluno.ifsc.edu.br\nA@aluno.ifsc.edu.br, b@aluno.ifsc.edu.br\nx@gmail.com\n')
    expect(result.entries.map((entry) => entry.email)).toEqual(['a@aluno.ifsc.edu.br', 'b@aluno.ifsc.edu.br'])
    expect(result.duplicates).toEqual(['a@aluno.ifsc.edu.br'])
    expect(result.invalid).toHaveLength(1)
  })

  it('lê CSV com cabeçalho, aspas e ponto e vírgula', () => {
    const csv = '﻿Nome;E-mail;Matrícula\n"Silva; Ana";ana@aluno.ifsc.edu.br;123\nBruno;bruno@aluno.ifsc.edu.br;456\n'
    const result = parseRoster(csv)
    expect(result.entries).toEqual([
      { email: 'ana@aluno.ifsc.edu.br', name: 'Silva; Ana', studentNumber: '123' },
      { email: 'bruno@aluno.ifsc.edu.br', name: 'Bruno', studentNumber: '456' },
    ])
  })

  it('reimportar o mesmo CSV produz as mesmas chaves', () => {
    const csv = 'email,nome\nana@aluno.ifsc.edu.br,Ana\n'
    expect(parseRoster(csv)).toEqual(parseRoster(csv))
  })
})

describe('geração de atribuições', () => {
  it('30 alunos em cinco equipes de seis, sem autoavaliação, geram 120 atribuições', () => {
    const plan = planOpening(members, projects, false)
    expect(plan.errors).toEqual([])
    expect(plan.participants).toHaveLength(30)
    expect(plan.assignments).toHaveLength(120)
    expect(new Set(plan.assignments.map((a) => a.id)).size).toBe(120)
    for (const project of projects) {
      expect(plan.assignments.filter((a) => a.projectId === project.id)).toHaveLength(24)
      for (const email of project.memberEmails) {
        expect(plan.assignments.some((a) => a.projectId === project.id && a.participantEmail === email)).toBe(false)
      }
    }
  })

  it('é determinística e inclui o próprio projeto quando permitido', () => {
    expect(planOpening(members, projects, false)).toEqual(planOpening([...members].reverse(), [...projects].reverse(), false))
    expect(planOpening(members, projects, true).assignments).toHaveLength(150)
  })
})

describe('cálculo das notas', () => {
  it('reproduz o exemplo da proposta: 8,68', () => {
    const scores = { criatividade: 8.4, qualidade: 9, usabilidade: 8.2, apresentacao: 8.7, relevancia: 9.2 }
    expect(weightedScore(scores, DEFAULT_CRITERIA, 10)).toBeCloseTo(8.68, 10)
  })

  it('normaliza critérios com escalas diferentes', () => {
    const criteria: Criterion[] = [
      { id: 'a', name: 'A', description: '', weight: 1, maxScore: 5 },
      { id: 'b', name: 'B', description: '', weight: 3, maxScore: 100 },
    ]
    // a = 4/5 -> 8; b = 60/100 -> 6; (8*1 + 6*3) / 4 = 6.5
    expect(weightedScore({ a: 4, b: 60 }, criteria, 10)).toBeCloseTo(6.5, 10)
    expect(weightedScore({ a: 4 }, criteria, 10)).toBeNull()
  })

  it('calcula estatísticas conferidas à mão', () => {
    const stats = describeStats([6, 8, 10, 8])!
    expect(stats.average).toBe(8)
    expect(stats.median).toBe(8)
    expect(stats.standardDeviation).toBeCloseTo(Math.sqrt(2), 10)
    expect(stats.minimum).toBe(6)
    expect(stats.maximum).toBe(10)
    expect(describeStats([])).toBeNull()
    expect(distribution([1.9, 2, 8.9, 9, 10], 10).map((bucket) => bucket.count)).toEqual([1, 1, 0, 0, 1, 2])
  })

  it('compõe a nota acadêmica separada da nota entre pares', () => {
    expect(academicGrade(8.7, 9.5, 0.4).finalScore).toBeCloseTo(9.18, 10)
    expect(academicGrade(null, 9.5, 0.4).finalScore).toBeNull()
  })

  it('classifica pela rubrica', () => {
    expect(rubricLabel(8, 10, DEFAULT_RUBRIC)).toBe('Excelente')
    expect(rubricLabel(10, 10, DEFAULT_RUBRIC)).toBe('Excelente')
    expect(rubricLabel(1.99, 10, DEFAULT_RUBRIC)).toBe('Insuficiente')
  })
})

describe('apuração e consistência', () => {
  const criteria: Criterion[] = [
    { id: 'a', name: 'A', description: '', weight: 1, maxScore: 10 },
    { id: 'b', name: 'B', description: '', weight: 1, maxScore: 10 },
  ]
  const base = {
    criteria,
    criteriaVersion: 1,
    scale: 10,
    requireAllEvaluations: true,
    projects: [
      { id: 'p1', title: 'P1', teamName: 'E1', memberEmails: ['x@aluno.ifsc.edu.br'] },
      { id: 'p2', title: 'P2', teamName: 'E2', memberEmails: ['y@aluno.ifsc.edu.br'] },
    ],
    assignments: [
      { id: 'p1__y', projectId: 'p1', status: 'pending' as const },
      { id: 'p2__x', projectId: 'p2', status: 'pending' as const },
      { id: 'p1__z', projectId: 'p1', status: 'waived' as const },
    ],
  }
  const evaluation = (id: string, projectId: string, a: number, b: number, status: 'draft' | 'submitted' = 'submitted') => ({
    id, projectId, status, scores: { a, b }, feedback: { strengths: 'bom', improvements: '' }, criteriaVersion: 1,
  })

  it('ignora rascunhos e aponta pendências', () => {
    const review = computeReview({
      ...base,
      counters: { expected: 3, submitted: 1, waived: 1 },
      evaluations: [evaluation('p1__y', 'p1', 8, 6), evaluation('p2__x', 'p2', 10, 10, 'draft')],
    })
    expect(review.projects[0]!.statistics!.average).toBe(7)
    expect(review.projects[1]!.statistics).toBeNull()
    expect(review.issues.map((issue) => issue.code)).toEqual(['pending'])
  })

  it('não aponta inconsistência num ciclo completo', () => {
    const review = computeReview({
      ...base,
      counters: { expected: 3, submitted: 2, waived: 1 },
      evaluations: [evaluation('p1__y', 'p1', 8, 6), evaluation('p2__x', 'p2', 10, 9)],
    })
    expect(review.issues).toEqual([])
    expect(review.classStatistics!.average).toBeCloseTo((7 + 9.5) / 2, 10)
  })

  it('detecta contadores divergentes', () => {
    const review = computeReview({
      ...base,
      counters: { expected: 5, submitted: 3, waived: 0 },
      evaluations: [evaluation('p1__y', 'p1', 8, 6), evaluation('p2__x', 'p2', 10, 9)],
    })
    expect(review.issues.map((issue) => issue.code)).toEqual(['expected-count', 'submitted-count', 'waived-count'])
  })
})

describe('publicação', () => {
  const review = computeReview({
    criteria: DEFAULT_CRITERIA,
    criteriaVersion: 1,
    scale: 10,
    requireAllEvaluations: true,
    counters: { expected: 4, submitted: 4, waived: 0 },
    projects: [
      { id: 'p1', title: 'P1', teamName: 'E1', memberEmails: ['b@aluno.ifsc.edu.br', 'a@aluno.ifsc.edu.br'] },
      { id: 'p2', title: 'P2', teamName: 'E2', memberEmails: ['c@aluno.ifsc.edu.br'] },
    ],
    assignments: ['e1', 'e2', 'e3', 'e4'].map((id, i) => ({ id, projectId: i < 3 ? 'p1' : 'p2', status: 'pending' as const })),
    evaluations: ['e1', 'e2', 'e3', 'e4'].map((id, i) => ({
      id,
      projectId: i < 3 ? 'p1' : 'p2',
      status: 'submitted' as const,
      scores: Object.fromEntries(DEFAULT_CRITERIA.map((c) => [c.id, 6 + i])),
      feedback: { strengths: `ponto ${3 - i}`, improvements: i === 1 ? 'ofensivo' : '' },
      criteriaVersion: 1,
    })),
  })

  const build = (visibility: 'private' | 'comparative' | 'shared') =>
    buildPublication({
      version: 1,
      visibility,
      showRanking: true,
      minEvaluations: 3,
      composition: DEFAULT_SETTINGS.academicComposition,
      projects: review.projects,
      classStatistics: review.classStatistics,
      classCriterionAverages: review.classCriterionAverages,
      moderation: { e2: { hideStrengths: false, hideImprovements: true } },
      staffGrades: {},
    }, 'agora')

  it('não expõe identificadores de avaliação e aplica moderação', () => {
    const { results } = build('comparative')
    const serialized = JSON.stringify(results)
    for (const id of ['e1', 'e2', 'e3', 'e4']) expect(serialized).not.toContain(`"${id}"`)
    expect(serialized).not.toContain('evaluator')
    expect(results[0]!.improvements).toEqual([])
    expect(results[0]!.strengths).toEqual(['ponto 1', 'ponto 2', 'ponto 3'])
    expect(results[0]!.audienceEmails).toEqual(['a@aluno.ifsc.edu.br', 'b@aluno.ifsc.edu.br'])
  })

  it('retém distribuição e comentários de grupos pequenos', () => {
    const { results } = build('comparative')
    expect(results[1]!.withheld).toBe(true)
    expect(results[1]!.strengths).toEqual([])
    expect(results[1]!.distribution).toEqual([])
    expect(results[1]!.statistics!.validEvaluations).toBe(1)
  })

  it('respeita o modo de visibilidade no panorama', () => {
    expect(build('private').overview).toBeNull()
    expect(build('comparative').overview!.projects).toEqual([])
    const shared = build('shared').overview!
    expect(shared.projects.map((p) => p.rank)).toEqual([2, 1])
  })
})

// SEG-07: o recorte retido de um público não pode ser reconstruído subtraindo o outro recorte do
// resultado principal.
describe('recortes por público abaixo do mínimo', () => {
  const evaluation = (id: string, audience: 'class' | 'public', score: number, strengths: string) => ({
    id,
    projectId: 'p1',
    status: 'submitted' as const,
    audience,
    scores: Object.fromEntries(DEFAULT_CRITERIA.map((c) => [c.id, score])),
    feedback: { strengths, improvements: '' },
    criteriaVersion: 1,
  })
  const { all, audiences } = computeReviewByAudience({
    criteria: DEFAULT_CRITERIA,
    criteriaVersion: 1,
    scale: 10,
    requireAllEvaluations: true,
    counters: { expected: 3, submitted: 3, waived: 0 },
    projects: [{ id: 'p1', title: 'P1', teamName: 'E1', memberEmails: ['a@aluno.ifsc.edu.br'] }],
    assignments: ['c1', 'c2', 'c3'].map((id) => ({ id, projectId: 'p1', status: 'pending' as const })),
    evaluations: [
      evaluation('c1', 'class', 7, 'turma um'),
      evaluation('c2', 'class', 8, 'turma dois'),
      evaluation('c3', 'class', 9, 'turma três'),
      evaluation('pub__p1__x', 'public', 2, 'comentário do único voto de fora'),
    ],
  })
  const publish = (visibility: 'private' | 'open') => buildPublication({
    version: 1,
    visibility,
    showRanking: true,
    minEvaluations: 3,
    composition: DEFAULT_SETTINGS.academicComposition,
    projects: all.projects,
    classStatistics: all.classStatistics,
    classCriterionAverages: all.classCriterionAverages,
    audiences,
    moderation: {},
    staffGrades: {},
  }, 'agora')

  // O atacante subtrai os comentários divulgados do recorte da turma dos comentários do resultado principal.
  const recovered = (entry: { strengths: string[]; byAudience?: Record<string, { strengths: string[]; withheld: boolean } | undefined> | null }) => {
    const classSlice = entry.byAudience?.class
    const fromSubtraction = classSlice && !classSlice.withheld ? entry.strengths.filter((text) => !classSlice.strengths.includes(text)) : []
    return { fromSubtraction }
  }

  it('não revela o comentário do recorte retido no resultado do projeto', () => {
    const [result] = publish('private').results
    expect(result!.withheld).toBe(false)
    expect(result!.byAudience!.public!.withheld).toBe(true)
    expect(recovered(result!).fromSubtraction).toEqual([])
    expect(result!.byAudience!.class!.distribution).toEqual([])
  })

  it('não revela o comentário do recorte retido no painel da turma', () => {
    const [entry] = publish('open').board
    expect(recovered(entry! as never).fromSubtraction).toEqual([])
  })

  it('mantém os recortes quando todos atingem o mínimo', () => {
    const { all: full, audiences: split } = computeReviewByAudience({
      criteria: DEFAULT_CRITERIA,
      criteriaVersion: 1,
      scale: 10,
      requireAllEvaluations: true,
      counters: { expected: 3, submitted: 3, waived: 0 },
      projects: [{ id: 'p1', title: 'P1', teamName: 'E1', memberEmails: ['a@aluno.ifsc.edu.br'] }],
      assignments: ['c1', 'c2', 'c3'].map((id) => ({ id, projectId: 'p1', status: 'pending' as const })),
      evaluations: [
        evaluation('c1', 'class', 7, 'turma um'),
        evaluation('c2', 'class', 8, 'turma dois'),
        evaluation('c3', 'class', 9, 'turma três'),
        ...['x', 'y', 'z'].map((who) => evaluation(`pub__p1__${who}`, 'public', 5, `fora ${who}`)),
      ],
    })
    const [result] = buildPublication({
      version: 1, visibility: 'private', showRanking: true, minEvaluations: 3,
      composition: DEFAULT_SETTINGS.academicComposition, projects: full.projects,
      classStatistics: full.classStatistics, classCriterionAverages: full.classCriterionAverages,
      audiences: split, moderation: {}, staffGrades: {},
    }, 'agora').results
    expect(result!.byAudience!.class!.strengths).toEqual(['turma dois', 'turma três', 'turma um'])
    expect(result!.byAudience!.public!.strengths).toEqual(['fora x', 'fora y', 'fora z'])
  })
})

describe('configuração e estado do ciclo', () => {
  it('valida a configuração antes da abertura', () => {
    const ok = validateCycleConfig({
      title: 'Ciclo', criteria: DEFAULT_CRITERIA, rubric: DEFAULT_RUBRIC, settings: DEFAULT_SETTINGS,
      startAt: new Date(1000), endAt: new Date(2000),
    })
    expect(ok).toEqual([])
    const bad = validateCycleConfig({
      title: '', criteria: [{ ...DEFAULT_CRITERIA[0]!, weight: 0 }, DEFAULT_CRITERIA[0]!], rubric: [], settings: DEFAULT_SETTINGS,
      startAt: new Date(2000), endAt: new Date(1000),
    })
    expect(bad.length).toBeGreaterThanOrEqual(4)
  })

  it('deriva o estado calculado', () => {
    const counters = { expected: 4, submitted: 2, waived: 1 }
    expect(derivePhase('open', counters, 100, 200, 50)).toBe('scheduled')
    expect(derivePhase('open', counters, 100, 200, 150)).toBe('evaluating')
    expect(derivePhase('open', counters, 100, 200, 250)).toBe('awaiting')
    expect(derivePhase('open', { expected: 4, submitted: 3, waived: 1 }, 100, 200, 150)).toBe('ready')
  })
  it('liberação por projeto: ciclos antigos e o modo padrão liberam tudo; no manual, só o mapa', () => {
    expect(DEFAULT_SETTINGS.projectRelease).toBe('all')
    const legacy = { settings: { ...DEFAULT_SETTINGS, projectRelease: undefined } }
    expect(projectReleaseMode(legacy.settings)).toBe('all')
    expect(isProjectReleased(legacy, 'p1')).toBe(true)
    const manual = { settings: { ...DEFAULT_SETTINGS, projectRelease: 'manual' as const }, releasedProjects: { p1: 1 } }
    expect(isProjectReleased(manual, 'p1')).toBe(true)
    expect(isProjectReleased(manual, 'p2')).toBe(false)
    // Chaves herdadas de Object não contam como projeto liberado.
    expect(isProjectReleased(manual, 'toString')).toBe(false)
    expect(isProjectReleased({ settings: manual.settings }, 'p1')).toBe(false)
    expect(isProjectId('grupo-a')).toBe(true)
    expect(isProjectId('a@b')).toBe(false)
    expect(isProjectId('p1__x')).toBe(false)
  })
})

describe('reabertura de ciclo editado', () => {
  it('preserva envios e dispensas válidos e separa o que deixou de existir', async () => {
    const { planReopen } = await import('@avaliaif/shared')
    const plan = planOpening(members, projects.slice(0, 4), false)
    const existing = planOpening(members, projects, false).assignments.map((a, i) => ({ id: a.id, status: (i === 0 ? 'waived' : 'pending') as 'pending' | 'waived' }))
    const firstP5 = existing.find((a) => a.id.startsWith('p5__'))!.id
    const evaluations = [
      { id: existing[1]!.id, status: 'submitted' as const },
      { id: existing[2]!.id, status: 'draft' as const },
      { id: firstP5, status: 'submitted' as const },
    ]
    const result = planReopen(existing, evaluations, plan)
    expect(result.counters.expected).toBe(plan.assignments.length)
    expect(result.counters.waived).toBe(existing[0]!.id.startsWith('p5__') ? 0 : 1)
    expect(result.counters.submitted).toBe(1)
    expect(result.ignoredSubmitted).toBe(1)
    expect(result.remove.every((id) => id.startsWith('p5__') || !plan.assignments.some((a) => a.id === id))).toBe(true)
    expect(result.keep.length + result.create.length).toBe(plan.assignments.length)
  })
})

describe('descrições dos critérios padrão', () => {
  it('vêm preenchidas e completam só as vazias, sem sobrescrever texto do servidor', async () => {
    const { DEFAULT_CRITERION_DESCRIPTIONS, withDefaultDescriptions } = await import('@avaliaif/shared')
    for (const criterion of DEFAULT_CRITERIA) expect(criterion.description.length).toBeGreaterThan(40)
    const stored = [
      { ...DEFAULT_CRITERIA[0]!, description: '' },
      { ...DEFAULT_CRITERIA[1]!, description: 'Texto próprio do servidor' },
      { id: 'outro', name: 'Outro', description: '', weight: 1, maxScore: 10 },
    ]
    expect(withDefaultDescriptions(stored).map((c) => c.description)).toEqual([
      DEFAULT_CRITERION_DESCRIPTIONS.criatividade,
      'Texto próprio do servidor',
      '',
    ])
  })
})

describe('lotes por projeto (SEG-04)', () => {
  it('limita as chaves distintas por lote e preserva a ordem', () => {
    const items = ['a', 'a', 'b', 'c', 'd', 'e', 'e', 'f'].map((key, i) => ({ key, i }))
    const parts = chunkByKey(items, (item) => item.key, 2)
    expect(parts.map((part) => part.map((item) => item.key).join(''))).toEqual(['aab', 'cd', 'eef'])
    expect(parts.flat().map((item) => item.i)).toEqual(items.map((item) => item.i))
  })

  it('itens sem chave não contam, e o tamanho máximo continua valendo', () => {
    const items = [null, 'a', null, 'b', null, 'c'].map((key) => ({ key }))
    expect(chunkByKey(items, (item) => item.key, 2).map((part) => part.length)).toEqual([5, 1])
    expect(chunkByKey(items, () => null, 4, 4).map((part) => part.length)).toEqual([4, 2])
  })
})

