import { DISTRIBUTION_BANDS, projectCategory } from './constants.ts'
import type {
  AcademicGrade,
  ConsistencyIssue,
  Criterion,
  CycleCounters,
  DistributionBucket,
  FeedbackItem,
  ProjectReview,
  Scores,
  Statistics,
} from './types.ts'

/** Converte a nota de um critério para a escala do ciclo. */
const normalizeScore = (value: number, maxScore: number, scale: number): number => (value / maxScore) * scale

/**
 * Nota ponderada de uma avaliação: N = Σ(Cᵢ × Pᵢ) / ΣPᵢ, com Cᵢ normalizado para a escala.
 * Retorna null quando falta algum critério. A precisão é mantida; arredondar só na apresentação.
 */
const weightedScore = (scores: Scores, criteria: Criterion[], scale: number): number | null => {
  let total = 0
  let weights = 0
  for (const criterion of criteria) {
    const value = scores[criterion.id]
    if (typeof value !== 'number' || Number.isNaN(value)) return null
    total += normalizeScore(value, criterion.maxScore, scale) * criterion.weight
    weights += criterion.weight
  }
  return weights > 0 ? total / weights : null
}

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0 ? (sorted[middle - 1]! + sorted[middle]!) / 2 : sorted[middle]!
}

/** Estatísticas descritivas. Desvio padrão populacional. Null quando não há valores (RN32). */
const describe = (values: number[]): Statistics | null => {
  if (values.length === 0) return null
  const average = values.reduce((sum, value) => sum + value, 0) / values.length
  const variance = values.reduce((sum, value) => sum + (value - average) ** 2, 0) / values.length
  return {
    validEvaluations: values.length,
    average,
    median: median(values),
    standardDeviation: Math.sqrt(variance),
    minimum: Math.min(...values),
    maximum: Math.max(...values),
  }
}

/** Distribuição nas faixas da proposta; o último intervalo inclui o limite superior. */
const distribution = (values: number[], scale: number): DistributionBucket[] =>
  DISTRIBUTION_BANDS.map(([min, max], index) => {
    const lower = min * scale
    const upper = max * scale
    const last = index === DISTRIBUTION_BANDS.length - 1
    return {
      min: lower,
      max: upper,
      count: values.filter((value) => value >= lower && (last ? value <= upper : value < upper)).length,
    }
  })

/** Uma avaliação é divergente quando se afasta da média do projeto mais que 2 desvios ou 30% da escala. */
const divergentIds = (items: Array<{ evaluationId: string; score: number }>, stats: Statistics | null, scale: number): string[] => {
  if (!stats || items.length < 3) return []
  const limit = Math.max(2 * stats.standardDeviation, 0.3 * scale)
  return items.filter((item) => Math.abs(item.score - stats.average) > limit).map((item) => item.evaluationId)
}

interface ReviewEvaluation {
  id: string
  projectId: string
  status: 'draft' | 'submitted'
  scores: Scores
  feedback: { strengths: string; improvements: string }
  criteriaVersion: number
  /** Público geral: voto opcional, sem atribuição. Ausente = turma. */
  audience?: 'class' | 'public'
}

interface ReviewAssignment {
  id: string
  projectId: string
  status: 'pending' | 'waived'
}

interface ReviewProject {
  id: string
  title: string
  teamName: string
  category?: string
  memberEmails: string[]
}

interface ReviewInput {
  criteria: Criterion[]
  criteriaVersion: number
  scale: number
  counters: CycleCounters
  requireAllEvaluations: boolean
  projects: ReviewProject[]
  assignments: ReviewAssignment[]
  evaluations: ReviewEvaluation[]
}

interface ReviewOutput {
  projects: ProjectReview[]
  classStatistics: Statistics | null
  classCriterionAverages: Record<string, number | null>
  issues: ConsistencyIssue[]
  /** Avaliações enviadas para atribuições que não existem mais (removidas ao editar o ciclo). */
  ignoredEvaluations: number
  /** Votos válidos do público geral incluídos na apuração. */
  publicEvaluations: number
}

const average = (values: number[]): number | null =>
  values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length

/**
 * Apura o ciclo a partir das avaliações enviadas e confere a consistência com as atribuições
 * e os contadores (RN33). Rascunhos e avaliações de atribuições dispensadas não contam.
 */
const computeReview = (input: ReviewInput): ReviewOutput => {
  const issues: ConsistencyIssue[] = []
  const assignments = new Map(input.assignments.map((assignment) => [assignment.id, assignment]))
  // Avaliações cuja atribuição foi removida ao editar o ciclo (projeto excluído, aluno fora da
  // turma) ficam guardadas, mas não contam: só o servidor remove atribuições, e só em edição.
  const isPublic = (evaluation: ReviewEvaluation) => evaluation.audience === 'public'
  const projectIds = new Set(input.projects.map((project) => project.id))
  const submitted = input.evaluations.filter((evaluation) => evaluation.status === 'submitted' && !isPublic(evaluation) && assignments.has(evaluation.id))
  const ignoredEvaluations = input.evaluations.filter((evaluation) => evaluation.status === 'submitted' && !isPublic(evaluation) && !assignments.has(evaluation.id)).length
  const valid: Array<ReviewEvaluation & { score: number }> = []

  // Votos do público geral: opcionais, sem atribuição e fora dos contadores de participação.
  for (const evaluation of input.evaluations.filter((item) => isPublic(item) && item.status === 'submitted')) {
    if (!projectIds.has(evaluation.projectId) || evaluation.criteriaVersion !== input.criteriaVersion) continue
    const score = weightedScore(evaluation.scores, input.criteria, input.scale)
    if (score !== null) valid.push({ ...evaluation, score })
  }

  for (const evaluation of submitted) {
    const assignment = assignments.get(evaluation.id)!
    if (assignment.projectId !== evaluation.projectId) {
      issues.push({ code: 'project-mismatch', message: `Avaliação ${evaluation.id} aponta para outro projeto.` })
      continue
    }
    if (assignment.status === 'waived') {
      issues.push({ code: 'waived-submitted', message: `Atribuição ${evaluation.id} dispensada possui avaliação enviada.` })
      continue
    }
    if (evaluation.criteriaVersion !== input.criteriaVersion) {
      issues.push({ code: 'criteria-version', message: `Avaliação ${evaluation.id} usa outra versão dos critérios.` })
      continue
    }
    const score = weightedScore(evaluation.scores, input.criteria, input.scale)
    if (score === null) {
      issues.push({ code: 'incomplete-scores', message: `Avaliação ${evaluation.id} enviada sem todas as notas.` })
      continue
    }
    valid.push({ ...evaluation, score })
  }

  const waived = input.assignments.filter((assignment) => assignment.status === 'waived').length
  const submittedIds = new Set(submitted.map((evaluation) => evaluation.id))
  const pending = input.assignments.filter((assignment) => assignment.status === 'pending' && !submittedIds.has(assignment.id)).length
  if (input.assignments.length !== input.counters.expected) {
    issues.push({ code: 'expected-count', message: `O ciclo espera ${input.counters.expected} avaliações, mas existem ${input.assignments.length} atribuições.` })
  }
  if (submitted.length !== input.counters.submitted) {
    issues.push({ code: 'submitted-count', message: `O contador indica ${input.counters.submitted} envios, mas existem ${submitted.length} avaliações enviadas.` })
  }
  if (waived !== input.counters.waived) {
    issues.push({ code: 'waived-count', message: `O contador indica ${input.counters.waived} dispensas, mas existem ${waived}.` })
  }
  if (input.requireAllEvaluations && pending > 0) {
    issues.push({ code: 'pending', message: `Ainda existem ${pending} avaliações obrigatórias pendentes.` })
  }

  const projects: ProjectReview[] = input.projects.map((project) => {
    const own = valid.filter((evaluation) => evaluation.projectId === project.id)
    const scores = own.map((evaluation) => ({ evaluationId: evaluation.id, score: evaluation.score }))
    const statistics = describe(scores.map((item) => item.score))
    const criterionAverages = Object.fromEntries(
      input.criteria.map((criterion) => [
        criterion.id,
        average(own.map((evaluation) => normalizeScore(evaluation.scores[criterion.id]!, criterion.maxScore, input.scale))),
      ]),
    )
    const feedback: FeedbackItem[] = own
      .map((evaluation) => ({
        evaluationId: evaluation.id,
        strengths: evaluation.feedback.strengths.trim(),
        improvements: evaluation.feedback.improvements.trim(),
      }))
      .filter((item) => item.strengths || item.improvements)
    return {
      projectId: project.id,
      title: project.title,
      teamName: project.teamName,
      category: projectCategory(project),
      memberEmails: project.memberEmails,
      statistics,
      criterionAverages,
      distribution: distribution(scores.map((item) => item.score), input.scale),
      weightedScores: scores,
      divergentEvaluationIds: divergentIds(scores, statistics, input.scale),
      feedback,
    }
  })

  const projectAverages = projects.flatMap((project) => (project.statistics ? [project.statistics.average] : []))
  const classCriterionAverages = Object.fromEntries(
    input.criteria.map((criterion) => [
      criterion.id,
      average(projects.flatMap((project) => {
        const value = project.criterionAverages[criterion.id]
        return typeof value === 'number' ? [value] : []
      })),
    ]),
  )
  return {
    projects,
    classStatistics: describe(projectAverages),
    classCriterionAverages,
    issues,
    ignoredEvaluations,
    publicEvaluations: valid.filter(isPublic).length,
  }
}

/** Composição opcional da nota acadêmica (seção 13.1). Distinta da nota entre pares (RN36). */
const academicGrade = (peerScore: number | null, staffScore: number | null, peerWeight: number): AcademicGrade => {
  let finalScore: number | null = null
  if (peerScore !== null && staffScore !== null) finalScore = peerScore * peerWeight + staffScore * (1 - peerWeight)
  else if (peerWeight === 0 && staffScore !== null) finalScore = staffScore
  else if (peerWeight === 1 && peerScore !== null) finalScore = peerScore
  return { peerScore, staffScore, finalScore, peerWeight }
}

/** Classificação da rubrica para uma nota na escala do ciclo. */
const rubricLabel = (value: number, scale: number, bands: Array<{ min: number; max: number; label: string }>): string => {
  const ratio = value / scale
  const sorted = [...bands].sort((a, b) => a.min - b.min)
  const band = sorted.find((item, index) => ratio >= item.min && (index === sorted.length - 1 ? ratio <= item.max : ratio < item.max))
  return band?.label ?? ''
}

const formatScore = (value: number | null | undefined, digits = 2): string =>
  typeof value === 'number' && Number.isFinite(value)
    ? value.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits })
    : '—'

/**
 * Apuração com todas as avaliações e os recortes por público: "class" (alunos da turma) e
 * "public" (público geral). A conferência de consistência vale para a apuração completa.
 */
const computeReviewByAudience = (input: ReviewInput) => {
  const all = computeReview(input)
  const hasPublic = input.evaluations.some((evaluation) => evaluation.audience === 'public' && evaluation.status === 'submitted')
  if (!hasPublic) return { all, audiences: undefined }
  const only = (audience: 'class' | 'public') => computeReview({
    ...input,
    evaluations: input.evaluations.filter((evaluation) => (evaluation.audience ?? 'class') === audience),
  })
  return { all, audiences: { class: only('class'), public: only('public') } }
}

export { computeReviewByAudience, normalizeScore, weightedScore, describe, distribution, computeReview, academicGrade, rubricLabel, formatScore, average }
export type { ReviewInput, ReviewOutput, ReviewEvaluation, ReviewAssignment, ReviewProject }
