import { academicGrade } from './calc.ts'
import type {
  AcademicComposition,
  ProjectReview,
  PublishedOverview,
  PublishedProjectResult,
  ResultsVisibility,
  Statistics,
} from './types.ts'

interface ModerationEntry {
  hideStrengths: boolean
  hideImprovements: boolean
}

interface BuildPublicationInput {
  version: number
  visibility: ResultsVisibility
  showRanking: boolean
  minEvaluations: number
  composition: AcademicComposition
  projects: ProjectReview[]
  classStatistics: Statistics | null
  classCriterionAverages: Record<string, number | null>
  moderation: Record<string, ModerationEntry>
  staffGrades: Record<string, number | null>
}

/** Campos permitidos nos documentos publicados. As regras do Firestore repetem esta lista. */
const PUBLISHED_RESULT_FIELDS = [
  'projectId',
  'projectTitle',
  'teamName',
  'audienceEmails',
  'version',
  'statistics',
  'criterionAverages',
  'distribution',
  'strengths',
  'improvements',
  'withheld',
  'academic',
  'createdAt',
] as const

const sortedTexts = (values: string[]): string[] =>
  values.filter((value) => value.trim() !== '').sort((a, b) => a.localeCompare(b, 'pt-BR'))

/**
 * Prepara os documentos de divulgação. Remove identificadores de avaliação, aplica a moderação,
 * ordena os comentários alfabeticamente (desfazendo a ordem de envio) e retém distribuição e
 * comentários de projetos com menos avaliações que o mínimo configurado.
 */
const buildPublication = <T>(input: BuildPublicationInput, createdAt: T) => {
  const results: Array<PublishedProjectResult<T>> = input.projects.map((project) => {
    const count = project.statistics?.validEvaluations ?? 0
    const withheld = count < input.minEvaluations
    const visible = project.feedback.map((item) => ({
      strengths: input.moderation[item.evaluationId]?.hideStrengths ? '' : item.strengths,
      improvements: input.moderation[item.evaluationId]?.hideImprovements ? '' : item.improvements,
    }))
    const academic = input.composition.enabled && input.composition.publishToStudents
      ? academicGrade(project.statistics?.average ?? null, input.staffGrades[project.projectId] ?? null, input.composition.peerWeight)
      : null
    return {
      projectId: project.projectId,
      projectTitle: project.title,
      teamName: project.teamName,
      audienceEmails: [...project.memberEmails].sort(),
      version: input.version,
      statistics: project.statistics,
      criterionAverages: project.criterionAverages,
      distribution: withheld ? [] : project.distribution,
      strengths: withheld ? [] : sortedTexts(visible.map((item) => item.strengths)),
      improvements: withheld ? [] : sortedTexts(visible.map((item) => item.improvements)),
      withheld,
      academic,
      createdAt,
    }
  })

  const ranked = [...input.projects]
    .filter((project) => project.statistics)
    .sort((a, b) => b.statistics!.average - a.statistics!.average)
  const overview: PublishedOverview<T> | null = input.visibility === 'private'
    ? null
    : {
        version: input.version,
        visibility: input.visibility,
        classAverage: input.classStatistics?.average ?? null,
        classCriterionAverages: input.classCriterionAverages,
        projectsEvaluated: ranked.length,
        projects: input.visibility === 'shared'
          ? input.projects.map((project) => ({
              projectId: project.projectId,
              title: project.title,
              teamName: project.teamName,
              average: project.statistics?.average ?? null,
              rank: input.showRanking && project.statistics
                ? ranked.findIndex((item) => item.projectId === project.projectId) + 1
                : null,
            }))
          : [],
        createdAt,
      }
  return { results, overview }
}

export { buildPublication, PUBLISHED_RESULT_FIELDS }
export type { BuildPublicationInput, ModerationEntry }
