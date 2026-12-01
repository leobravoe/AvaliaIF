import { useMemo, useState } from 'react'
import { Dices } from 'lucide-react'
import { type CycleSettings, type ReviewEvaluation, buildPreview, formatScore, pickAudience, pickOverview, planOpening, simulateEvaluations, simulatePublicVotes, projectCategory } from '@avaliaif/shared'
import { db } from '../../../config/firebase.ts'
import { useAction, useAsync } from '../../../hooks/useAsync.ts'
import { listAssignments, listModeration, listStaffGrades, loadReviewInput } from '../../../services/operations.ts'
import { ScoreBars } from '../../../components/charts/index.tsx'
import { AUDIENCE_LABELS, type AudienceFilter, PublishedResults } from '../../../components/results/ResultView.tsx'
import { ClassBoard } from '../../../components/results/ClassBoard.tsx'
import { Alert, Button, Card, Field, Select, Spinner, Stat } from '../../../components/ui/index.tsx'
import { exportPdf } from '../../../utils/exporters.ts'
import { projectReportSections } from '../../../utils/projectReport.ts'
import type { CycleContext } from './types.ts'
import { useAudienceParam, useQueryParam } from '../../../utils/routes.ts'

type Source = 'simulated' | 'real'

const visibilityLabels: Record<CycleSettings['resultsVisibility'], string> = {
  private: 'Privado',
  comparative: 'Comparativo',
  shared: 'Compartilhado',
  open: 'Aberto à turma',
}

/**
 * Prévia ilustrativa do resultado final. Calcula apuração e publicação em memória, com o mesmo
 * código da publicação real; nada é gravado no Firestore.
 */
const PreviewTab = ({ context }: { context: CycleContext }) => {
  const { classId, cycleId, cycle, projects, members, turma } = context
  const opened = !['draft', 'opening'].includes(cycle.status)
  const [source, setSource] = useState<Source>('simulated')
  const [seed, setSeed] = useState(1)
  const [completion, setCompletion] = useState(1)
  const [visibility, setVisibility] = useState(cycle.settings.resultsVisibility)
  // Projeto e público escolhidos ficam na URL (?projeto=…&publico=…).
  const [rawProjectId, setRawProjectId] = useQueryParam('projeto')
  const projectId = rawProjectId ?? ''
  const setProjectId = (value: string) => setRawProjectId(value || null)
  const [audience, setAudience] = useAudienceParam()
  const publicVoting = cycle.settings.publicVoting === true
  const action = useAction()

  const data = useAsync(async () => {
    if (source === 'real') {
      const [input, moderation, grades] = await Promise.all([
        loadReviewInput(db, classId, cycleId),
        listModeration(db, classId, cycleId),
        listStaffGrades(db, classId, cycleId),
      ])
      return {
        assignments: input.assignments.map((item) => ({ id: item.id, projectId: item.projectId, participantEmail: item.participantEmail, status: item.status })),
        evaluations: [
          ...input.evaluations.map((item): ReviewEvaluation => ({ id: item.id, projectId: item.projectId, status: item.status, scores: item.scores, feedback: item.feedback, criteriaVersion: item.criteriaVersion, audience: 'class' })),
          ...input.publicEvaluations.map((item): ReviewEvaluation => ({ id: item.id, projectId: item.projectId, status: item.status, scores: item.scores, feedback: item.feedback, criteriaVersion: item.criteriaVersion, audience: 'public' })),
        ],
        moderation,
        grades: Object.fromEntries(Object.entries(grades).map(([id, grade]) => [id, grade.grade])),
      }
    }
    const assignments = opened
      ? (await listAssignments(db, classId, cycleId)).map((item) => ({ id: item.id, projectId: item.projectId, participantEmail: item.participantEmail, status: item.status }))
      : planOpening(members.filter((member) => member.status === 'active'), projects, cycle.settings.allowSelfEvaluation).assignments.map((item) => ({ ...item, status: 'pending' as const }))
    return { assignments, evaluations: null, moderation: {}, grades: {} }
  }, [source, classId, cycleId, opened, members, projects, cycle.settings.allowSelfEvaluation])

  const preview = useMemo(() => {
    if (!data.data) return null
    const evaluations = data.data.evaluations ?? [
      ...simulateEvaluations({
        seed,
        criteria: cycle.criteria,
        criteriaVersion: cycle.criteriaVersion,
        assignments: data.data.assignments.filter((item) => item.status === 'pending'),
        allowComments: cycle.settings.allowComments,
        completion,
      }),
      ...(publicVoting ? simulatePublicVotes({ seed, criteria: cycle.criteria, criteriaVersion: cycle.criteriaVersion, projectIds: projects.map((project) => project.id) }) : []),
    ]
    return buildPreview({
      criteria: cycle.criteria,
      criteriaVersion: cycle.criteriaVersion,
      settings: { ...cycle.settings, resultsVisibility: visibility },
      projects: projects.map((project) => ({ id: project.id, title: project.title, teamName: project.teamName, category: projectCategory(project), memberEmails: project.memberEmails })),
      assignments: data.data.assignments,
      evaluations,
      moderation: data.data.moderation,
      staffGrades: data.data.grades,
    })
  }, [data.data, seed, completion, visibility, cycle, projects, publicVoting])

  const scale = cycle.settings.scoreScale
  const selected = preview?.results.find((result) => result.projectId === (projectId || preview.results[0]?.projectId))
  const shownReview = preview ? (audience !== 'all' && preview.audiences?.[audience]) || preview.review : null
  const ranked = shownReview ? [...shownReview.projects].sort((a, b) => (b.statistics?.average ?? -1) - (a.statistics?.average ?? -1)) : []
  const publicCount = preview?.review.publicEvaluations ?? 0

  return (
    <div className="space-y-6">
      <Alert tone="pending" title={source === 'simulated' ? 'Simulação — dados fictícios' : 'Prévia com as avaliações recebidas até agora'}>
        {source === 'simulated'
          ? 'As notas e comentários abaixo são gerados apenas para ilustrar como ficará o resultado com os seus projetos e critérios. Nada é gravado nem mostrado aos alunos.'
          : 'Calculado em memória com o mesmo código da publicação, aplicando visibilidade, mínimo de avaliações e moderação. Nada é publicado.'}
      </Alert>

      <Card title="Opções da prévia">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Dados">{(id) => (
            <Select id={id} value={source} onChange={(e) => setSource(e.target.value as Source)}>
              <option value="simulated">Simulados</option>
              <option value="real" disabled={!opened}>Reais recebidos{opened ? '' : ' (após abrir o ciclo)'}</option>
            </Select>
          )}</Field>
          {source === 'simulated' && (
            <Field label="Participação simulada">{(id) => (
              <Select id={id} value={completion} onChange={(e) => setCompletion(Number(e.target.value))}>
                <option value={1}>100% das avaliações</option>
                <option value={0.85}>85% das avaliações</option>
                <option value={0.5}>50% das avaliações</option>
              </Select>
            )}</Field>
          )}
          <Field label="Testar visibilidade" hint={visibility === cycle.settings.resultsVisibility ? 'Configuração atual do ciclo.' : 'Apenas nesta prévia.'}>{(id, d) => (
            <Select id={id} aria-describedby={d} value={visibility} onChange={(e) => setVisibility(e.target.value as CycleSettings['resultsVisibility'])}>
              {Object.entries(visibilityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
          )}</Field>
          {source === 'simulated' && (
            <div className="flex items-end"><Button variant="secondary" icon={<Dices className="size-4" aria-hidden />} onClick={() => setSeed(seed + 1)}>Gerar outra simulação</Button></div>
          )}
        </div>
      </Card>

      {data.error && <Alert tone="danger">{data.error}</Alert>}
      {(data.loading && !preview) && <Spinner />}
      {preview && projects.length === 0 && <Alert tone="info">Cadastre projetos para ver a prévia.</Alert>}
      {preview && projects.length > 0 && (
        <>
          {source === 'real' && preview.review.issues.length > 0 && (
            <Alert tone="info" title="Situação da apuração"><ul className="list-disc pl-4">{preview.review.issues.map((issue) => <li key={issue.code + issue.message}>{issue.message}</li>)}</ul></Alert>
          )}
          <section aria-labelledby="visao-servidor" className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 id="visao-servidor" className="text-lg font-semibold">Visão do servidor</h2>
              {preview.audiences && (
                <Field label="Avaliações consideradas">{(id) => (
                  <Select id={id} value={audience} onChange={(e) => setAudience(e.target.value as AudienceFilter)}>
                    {(Object.keys(AUDIENCE_LABELS) as AudienceFilter[]).map((key) => <option key={key} value={key}>{AUDIENCE_LABELS[key]}</option>)}
                  </Select>
                )}</Field>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat label="Nota média geral" value={formatScore(shownReview!.classStatistics?.average)} hint="Média entre projetos" />
              <Stat label="Maior média" value={formatScore(ranked[0]?.statistics?.average)} hint={ranked[0]?.statistics ? ranked[0].title : undefined} />
              <Stat label="Projetos avaliados" value={shownReview!.projects.filter((project) => project.statistics).length} hint={`de ${shownReview!.projects.length}`} />
              <Stat label="Avaliações da turma" value={`${preview.counters.submitted}/${preview.counters.expected}`} hint={[preview.counters.waived ? `${preview.counters.waived} dispensadas` : '', publicCount ? `+ ${publicCount} votos do público geral` : ''].filter(Boolean).join(' · ') || undefined} />
            </div>
            <div className="grid gap-6 lg:grid-cols-2">
              <ScoreBars title="Desempenho dos projetos" description={`Média ponderada de cada projeto, escala 0 a ${scale}.`} max={scale} data={ranked.map((project) => ({ label: project.title, value: project.statistics?.average ?? null }))} />
              <ScoreBars title="Desempenho médio por critério" description="Média da turma em cada critério." max={scale} data={cycle.criteria.map((criterion) => ({ label: criterion.name, value: shownReview!.classCriterionAverages[criterion.id] ?? null }))} />
            </div>
          </section>

          <section aria-labelledby="visao-aluno" className="space-y-4 border-t border-slate-200 pt-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="visao-aluno" className="text-lg font-semibold">Como o aluno vai ver</h2>
                <p className="text-sm text-slate-600">Visibilidade: {visibilityLabels[visibility]}. Avaliadores nunca são identificados.</p>
              </div>
              <Field label="Equipe">{(id) => (
                <Select id={id} value={selected?.projectId ?? ''} onChange={(e) => setProjectId(e.target.value)}>
                  {preview.results.map((result) => <option key={result.projectId} value={result.projectId}>{result.teamName ? `${result.teamName} — ` : ''}{result.projectTitle}</option>)}
                </Select>
              )}</Field>
            </div>
            {selected && (
              <div className="rounded-2xl border-2 border-dashed border-amber-300 p-4">
                <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-amber-800">Prévia — não publicada</p>
                <PublishedResults
                  results={[selected]}
                  overview={preview.overview}
                  criteria={cycle.criteria}
                  scale={scale}
                  downloading={action.busy === 'pdf' ? selected.projectId : null}
                  onDownloadPdf={(result, chosen) => void action.run('pdf', () => exportPdf(
                    `${result.projectTitle} (prévia)`,
                    `${cycle.title} · ${turma.name} · ${source === 'simulated' ? 'SIMULAÇÃO — dados fictícios' : 'prévia não publicada'}${chosen === 'all' ? '' : ` · ${AUDIENCE_LABELS[chosen]}`}`,
                    projectReportSections({ ...result, ...pickAudience(result, chosen) }, pickOverview(preview.overview, chosen), cycle.criteria, scale, projects.find((project) => project.id === result.projectId)?.memberNames ?? []),
                    `previa-${result.projectTitle}`,
                  ))}
                />
              </div>
            )}
          </section>
          {preview.board.length > 0 && (
            <section aria-labelledby="visao-turma" className="space-y-4 border-t border-slate-200 pt-6">
              <div>
                <h2 id="visao-turma" className="text-lg font-semibold">Todos os projetos, como a turma vai ver</h2>
                <p className="text-sm text-slate-600">Aba "Todos os projetos" da página de resultados, do ponto de vista da equipe escolhida acima.</p>
              </div>
              <div className="rounded-2xl border-2 border-dashed border-amber-300 p-4">
                <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-amber-800">Prévia — não publicada</p>
                <ClassBoard
                  entries={preview.board}
                  ownProjectIds={selected ? [selected.projectId] : []}
                  criteria={cycle.criteria}
                  scale={scale}
                  overview={pickOverview(preview.overview, audience)}
                  audience={audience}
                />
              </div>
            </section>
          )}
          {action.error && <Alert tone="danger">{action.error}</Alert>}
        </>
      )}
    </div>
  )
}

export default PreviewTab
