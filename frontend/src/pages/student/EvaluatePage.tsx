import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ExternalLink } from 'lucide-react'
import type { Timestamp } from 'firebase/firestore'
import { type CycleDoc, type Feedback, type Scores, MAX_FEEDBACK_LENGTH, assignmentIdFor, formatScore, rubricLabel, weightedScore, withDefaultDescriptions } from '@avaliaif/shared'
import { db } from '../../config/firebase.ts'
import { useActor } from '../../contexts/AuthContext.tsx'
import { useAction, useAsync } from '../../hooks/useAsync.ts'
import { loadPublicCycle, publicEvaluationId, saveEvaluation, savePublicEvaluation } from '../../services/operations.ts'
import { type Crumb, PageHeader } from '../../components/layout/Shell.tsx'
import { Alert, Badge, Button, Card, Field, Spinner, Textarea } from '../../components/ui/index.tsx'
import { formatDateTime } from '../../utils/format.ts'
import { useStudentCycle } from './StudentCyclePage.tsx'

interface LocalDraft {
  scores: Record<string, string>
  strengths: string
  improvements: string
  savedAt: number
}

const storageKey = (id: string) => `avaliaif:rascunho:${id}`

const readLocal = (id: string): LocalDraft | null => {
  try {
    const raw = localStorage.getItem(storageKey(id))
    return raw ? (JSON.parse(raw) as LocalDraft) : null
  } catch {
    return null
  }
}

const writeLocal = (id: string, draft: LocalDraft | null) => {
  try {
    if (draft) localStorage.setItem(storageKey(id), JSON.stringify(draft))
    else localStorage.removeItem(storageKey(id))
  } catch {
    // Armazenamento indisponível (janela privada): o formulário continua funcionando.
  }
}

interface ProjectInfo {
  title: string
  teamName: string
  description: string
  imageUrl: string
  repositoryUrl: string
  applicationUrl: string
  videoUrl: string
  instructions: string
}

interface SavedEvaluation {
  status: 'draft' | 'submitted'
  scores: Scores
  feedback: Feedback
  revision: number
  updatedAt: Timestamp
}

interface EvaluationScreenProps {
  storageId: string
  cycle: CycleDoc<Timestamp>
  project: ProjectInfo
  evaluation: SavedEvaluation | undefined
  crumbs: Crumb[]
  /** Público geral: voto sempre enviado, sem rascunho no servidor. */
  allowDraft: boolean
  note?: string
  save: (input: { scores: Scores; feedback: Feedback; submit: boolean }) => Promise<void>
  afterSubmit: () => void
  reload: () => Promise<void>
}

/** Formulário de avaliação comum à turma (atribuições) e ao público geral (votos opcionais). */
const EvaluationScreen = ({ storageId, cycle, project, evaluation, crumbs, allowDraft, note, save, afterSubmit, reload }: EvaluationScreenProps) => {
  const action = useAction()
  const [form, setForm] = useState<LocalDraft | null>(null)
  const [dirty, setDirty] = useState(false)
  const [serverSavedAt, setServerSavedAt] = useState<number | null>(null)

  useEffect(() => {
    if (form) return
    const local = readLocal(storageId)
    const serverTime = evaluation?.updatedAt?.toMillis() ?? 0
    if (local && local.savedAt > serverTime) {
      setForm(local)
      setDirty(true)
    } else {
      setForm({
        scores: Object.fromEntries(Object.entries(evaluation?.scores ?? {}).map(([key, value]) => [key, String(value)])),
        strengths: evaluation?.feedback.strengths ?? '',
        improvements: evaluation?.feedback.improvements ?? '',
        savedAt: serverTime,
      })
    }
    setServerSavedAt(serverTime || null)
  }, [evaluation, storageId, form])

  useEffect(() => {
    if (form && dirty) writeLocal(storageId, { ...form, savedAt: Date.now() })
  }, [form, dirty, storageId])

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (dirty) event.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const parsed = useMemo(() => {
    if (!form) return { scores: {} as Record<string, number>, errors: {} as Record<string, string> }
    const scores: Record<string, number> = {}
    const errors: Record<string, string> = {}
    for (const criterion of cycle.criteria) {
      const raw = (form.scores[criterion.id] ?? '').replace(',', '.').trim()
      if (raw === '') continue
      const value = Number(raw)
      if (!Number.isFinite(value) || value < 0 || value > criterion.maxScore) errors[criterion.id] = `Informe um valor entre 0 e ${criterion.maxScore}.`
      else scores[criterion.id] = value
    }
    return { scores, errors }
  }, [form, cycle])

  if (!form) return <Spinner />

  const now = Date.now()
  const windowOpen = cycle.status === 'open' && now >= cycle.startAt.toMillis() && now < cycle.endAt.toMillis()
  const submitted = evaluation?.status === 'submitted'
  const editable = windowOpen && (!submitted || cycle.settings.allowEvaluationEditing)
  const complete = cycle.criteria.every((criterion) => criterion.id in parsed.scores)
  const hasErrors = Object.keys(parsed.errors).length > 0
  const feedbackMissing = (cycle.settings.requirePositiveFeedback && !form.strengths.trim()) || (cycle.settings.requireImprovementFeedback && !form.improvements.trim())
  const preview = complete ? weightedScore(parsed.scores, cycle.criteria, cycle.settings.scoreScale) : null
  const update = (patch: Partial<LocalDraft>) => { setForm({ ...form, ...patch }); setDirty(true) }

  const persist = (submit: boolean) => action.run(submit ? 'submit' : 'draft', async () => {
    await save({
      scores: parsed.scores,
      feedback: { strengths: cycle.settings.allowComments ? form.strengths : '', improvements: cycle.settings.allowComments ? form.improvements : '' },
      submit,
    })
    writeLocal(storageId, null)
    setDirty(false)
    setServerSavedAt(Date.now())
    await reload()
    if (submit) afterSubmit()
  }, submit ? 'Avaliação enviada.' : 'Rascunho salvo no servidor. Ele ainda não conta como avaliação concluída.')

  return (
    <>
      <PageHeader
        crumbs={crumbs}
        title={project.title}
        subtitle={<span className="flex flex-wrap items-center gap-2">{project.teamName} <Badge tone={submitted ? 'success' : evaluation ? 'pending' : 'neutral'}>{submitted ? `Enviada (revisão ${evaluation!.revision})` : evaluation ? 'Rascunho' : 'Não iniciada'}</Badge></span>}
      />
      {note && <div className="mb-6"><Alert tone="info">{note}</Alert></div>}
      <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
        <Card title="Sobre o projeto">
          {project.imageUrl && <img src={project.imageUrl} alt="" className="mb-3 max-h-48 w-full rounded-lg object-cover" referrerPolicy="no-referrer" />}
          {project.description && <p className="whitespace-pre-wrap text-sm">{project.description}</p>}
          {project.instructions && <><h3 className="mt-3 text-sm font-semibold">Instruções</h3><p className="whitespace-pre-wrap text-sm">{project.instructions}</p></>}
          <div className="mt-3 flex flex-col gap-1 text-sm">
            {([['Repositório', project.repositoryUrl], ['Aplicação', project.applicationUrl], ['Vídeo de apresentação', project.videoUrl]] as const).filter(([, url]) => url).map(([label, url]) => (
              <a key={label} className="inline-flex items-center gap-1 text-brand-700 hover:underline" href={url} target="_blank" rel="noreferrer">{label} <ExternalLink className="size-3" aria-hidden /></a>
            ))}
          </div>
        </Card>
        <form onSubmit={(event) => { event.preventDefault(); void persist(true) }} className="space-y-6">
          {!windowOpen && <Alert tone="info">{cycle.status === 'editing' ? 'As avaliações estão pausadas enquanto o servidor ajusta o ciclo. O que você salvou está preservado; volte quando ele reabrir.' : cycle.status === 'open' && now < cycle.startAt.toMillis() ? `As avaliações abrem em ${formatDateTime(cycle.startAt)}.` : 'O período de avaliação está fechado. Você pode apenas consultar sua resposta.'}</Alert>}
          {windowOpen && submitted && !cycle.settings.allowEvaluationEditing && <Alert tone="info">Este ciclo não permite editar avaliações enviadas.</Alert>}
          {dirty && <Alert tone="pending">Há alterações ainda não salvas no servidor. Elas estão guardadas neste navegador.</Alert>}
          <Card title="Notas por critério">
            <fieldset disabled={!editable} className="space-y-5">
              <legend className="sr-only">Notas por critério</legend>
              {withDefaultDescriptions(cycle.criteria).map((criterion) => {
                const raw = form.scores[criterion.id] ?? ''
                const value = parsed.scores[criterion.id]
                const label = value !== undefined ? rubricLabel((value / criterion.maxScore) * cycle.settings.scoreScale, cycle.settings.scoreScale, cycle.rubric) : ''
                return (
                  <Field key={criterion.id} label={`${criterion.name} (0 a ${criterion.maxScore}) · peso ${criterion.weight}`} hint={criterion.description || undefined} error={parsed.errors[criterion.id]}>
                    {(id, describedBy) => (
                      <div className="flex flex-wrap items-center gap-3">
                        <input type="range" min={0} max={criterion.maxScore} step={criterion.maxScore <= 10 ? 0.5 : 1} value={value ?? 0} aria-label={`${criterion.name} — controle deslizante`}
                          onChange={(e) => update({ scores: { ...form.scores, [criterion.id]: e.target.value } })} className="min-w-40 flex-1 accent-brand-600" />
                        <input id={id} aria-describedby={describedBy} inputMode="decimal" className="w-20 rounded-lg border border-slate-300 px-2 py-1.5 text-right tabular-nums" value={raw}
                          onChange={(e) => update({ scores: { ...form.scores, [criterion.id]: e.target.value } })} />
                        {label && <Badge tone="info">{label}</Badge>}
                      </div>
                    )}
                  </Field>
                )
              })}
            </fieldset>
            <p className="mt-4 text-sm text-slate-600">Nota ponderada estimada: <strong className="tabular-nums">{formatScore(preview)}</strong> / {cycle.settings.scoreScale}. A nota oficial é apurada pelo servidor.</p>
          </Card>
          {cycle.settings.allowComments && (
            <Card title="Feedback para a equipe">
              <p className="mb-3 text-sm text-slate-600">Os comentários são divulgados sem identificar você. Seja respeitoso e específico.</p>
              <fieldset disabled={!editable} className="space-y-4">
                <Field label={`Pontos positivos${cycle.settings.requirePositiveFeedback ? ' *' : ''}`} hint={`${form.strengths.length}/${MAX_FEEDBACK_LENGTH}`}>
                  {(id, d) => <Textarea id={id} aria-describedby={d} rows={4} maxLength={MAX_FEEDBACK_LENGTH} value={form.strengths} onChange={(e) => update({ strengths: e.target.value })} placeholder="O que foi bem desenvolvido no projeto?" />}
                </Field>
                <Field label={`Sugestões de melhoria${cycle.settings.requireImprovementFeedback ? ' *' : ''}`} hint={`${form.improvements.length}/${MAX_FEEDBACK_LENGTH}`}>
                  {(id, d) => <Textarea id={id} aria-describedby={d} rows={4} maxLength={MAX_FEEDBACK_LENGTH} value={form.improvements} onChange={(e) => update({ improvements: e.target.value })} placeholder="O que poderia ser aperfeiçoado?" />}
                </Field>
              </fieldset>
            </Card>
          )}
          {action.error && <Alert tone="danger" title="Não foi salvo">{action.error} Suas respostas continuam neste formulário e neste navegador.</Alert>}
          {action.notice && <Alert tone="success">{action.notice}</Alert>}
          {editable && (
            <div className="flex flex-wrap items-center gap-2">
              {allowDraft && !submitted && <Button variant="secondary" busy={action.busy === 'draft'} disabled={hasErrors} onClick={() => void persist(false)}>Salvar rascunho</Button>}
              <Button type="submit" busy={action.busy === 'submit'} disabled={!complete || hasErrors || feedbackMissing}>{submitted ? 'Salvar alterações' : 'Enviar avaliação'}</Button>
              <span className="text-xs text-slate-500">
                {hasErrors ? 'Corrija as notas fora do intervalo.' : !complete ? 'Preencha todos os critérios para enviar.' : feedbackMissing ? 'Preencha os comentários obrigatórios.' : serverSavedAt ? `Última gravação no servidor: ${new Date(serverSavedAt).toLocaleString('pt-BR')}` : 'Ainda não salvo no servidor.'}
              </span>
            </div>
          )}
        </form>
      </div>
    </>
  )
}

/** Avaliação obrigatória de um aluno da turma. */
const EvaluatePage = () => {
  const { classId = '', cycleId = '', projectId = '' } = useParams()
  const actor = useActor()
  const navigate = useNavigate()
  const data = useStudentCycle(classId, cycleId)
  const assignmentId = assignmentIdFor(projectId, actor.email)

  if (data.loading && !data.data) return <Spinner />
  if (data.error || !data.data) return <Alert tone="danger">{data.error ?? 'Ciclo não encontrado.'}</Alert>
  const { cycle } = data.data
  const assignment = data.data.assignments.find((item) => item.id === assignmentId)
  const evaluation = data.data.evaluations.find((item) => item.id === assignmentId)
  const project = data.data.projects.find((item) => item.id === projectId)
  if (!project || !assignment || assignment.status !== 'pending') {
    return <Alert tone="danger" title="Avaliação indisponível">Este projeto não está entre as suas avaliações obrigatórias neste ciclo (ou a avaliação foi dispensada). <Link className="underline" to={`/aluno/turmas/${classId}/ciclos/${cycleId}`}>Voltar ao painel</Link></Alert>
  }
  return (
    <EvaluationScreen
      storageId={assignmentId}
      cycle={cycle}
      project={project}
      evaluation={evaluation}
      crumbs={[{ label: 'Minhas turmas', to: '/aluno' }, { label: cycle.title, to: `/aluno/turmas/${classId}/ciclos/${cycleId}` }, { label: project.title }]}
      allowDraft
      save={(input) => saveEvaluation(db, actor, classId, cycleId, assignmentId, input)}
      afterSubmit={() => navigate(`/aluno/turmas/${classId}/ciclos/${cycleId}`)}
      reload={data.reload}
    />
  )
}

/** Voto opcional do público geral. Alunos da turma são levados à avaliação obrigatória. */
const PublicEvaluatePage = () => {
  const { classId = '', cycleId = '', projectId = '' } = useParams()
  const actor = useActor()
  const navigate = useNavigate()
  const data = useAsync(() => loadPublicCycle(db, actor, classId, cycleId), [classId, cycleId, actor.email])
  const backTo = `/aluno/publico/${classId}/${cycleId}`

  if (data.loading && !data.data) return <Spinner />
  if (data.error || !data.data) return <Alert tone="danger" title="Ciclo indisponível">{data.error ?? 'Ciclo não encontrado.'} Este link só funciona quando o servidor libera a votação para o público geral.</Alert>
  if (data.data.member) return <Navigate to={`/aluno/turmas/${classId}/ciclos/${cycleId}/avaliar/${projectId}`} replace />
  const { cycle } = data.data
  const project = data.data.projects.find((item) => item.id === projectId)
  const id = publicEvaluationId(projectId, actor.email)
  const evaluation = data.data.evaluations.find((item) => item.id === id)
  if (!project) return <Alert tone="danger" title="Projeto não encontrado">Este projeto não está disponível para votação. <Link className="underline" to={backTo}>Ver os projetos</Link></Alert>
  return (
    <EvaluationScreen
      storageId={id}
      cycle={cycle}
      project={project}
      evaluation={evaluation}
      crumbs={[{ label: cycle.title, to: backTo }, { label: project.title }]}
      allowDraft={false}
      note="Você está avaliando como público geral. Seu voto é opcional e anônimo para a equipe. Integrantes do projeto não podem votar nele."
      save={(input) => savePublicEvaluation(db, actor, classId, cycleId, projectId, input)}
      afterSubmit={() => navigate(backTo)}
      reload={data.reload}
    />
  )
}

export default EvaluatePage
export { PublicEvaluatePage }
