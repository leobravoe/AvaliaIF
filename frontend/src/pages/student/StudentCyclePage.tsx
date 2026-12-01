import { Link, useParams } from 'react-router-dom'
import { CheckCircle2, CircleDashed, MinusCircle, PencilLine } from 'lucide-react'
import { normalizeEmail, projectCategory } from '@avaliaif/shared'
import { db } from '../../config/firebase.ts'
import { useActor } from '../../contexts/AuthContext.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { getClass, getCycle, listMyAssignments, listMyEvaluations, listProjects } from '../../services/operations.ts'
import { PageHeader } from '../../components/layout/Shell.tsx'
import { Alert, Badge, Card, buttonClass, ProgressBar, Spinner, type Tone } from '../../components/ui/index.tsx'
import { formatDateTime } from '../../utils/format.ts'

/** Carrega o necessário para o painel do aluno: ~uma dezena de leituras por visita. */
const useStudentCycle = (classId: string, cycleId: string) => {
  const actor = useActor()
  return useAsync(async () => {
    const [turma, cycle, projects, assignments, evaluations] = await Promise.all([
      getClass(db, classId),
      getCycle(db, classId, cycleId),
      listProjects(db, classId, cycleId),
      listMyAssignments(db, actor, classId, cycleId),
      listMyEvaluations(db, actor, classId, cycleId),
    ])
    return { turma, cycle, projects, assignments, evaluations }
  }, [classId, cycleId, actor.email])
}

const StudentCyclePage = () => {
  const { classId = '', cycleId = '' } = useParams()
  const actor = useActor()
  const data = useStudentCycle(classId, cycleId)
  if (data.loading && !data.data) return <Spinner />
  if (data.error || !data.data) return <Alert tone="danger">{data.error ?? 'Ciclo não encontrado.'}</Alert>
  const { turma, cycle, projects, assignments, evaluations } = data.data
  const me = normalizeEmail(actor.email)
  const byProject = new Map(assignments.map((item) => [item.projectId, item]))
  const evaluationOf = new Map(evaluations.map((item) => [item.id, item]))
  const required = assignments.filter((item) => item.status === 'pending')
  const done = required.filter((item) => evaluationOf.get(item.id)?.status === 'submitted').length
  const remaining = required.length - done
  const now = Date.now()
  const accepting = cycle.status === 'open' && now >= cycle.startAt.toMillis() && now < cycle.endAt.toMillis()

  return (
    <>
      <PageHeader
        crumbs={[{ label: 'Minhas turmas', to: '/aluno' }, { label: turma.name }]}
        title={turma.name}
        subtitle={cycle.title}
      />
      {cycle.description && <Card className="mb-6"><p className="whitespace-pre-wrap text-sm">{cycle.description}</p></Card>}
      <Card className="mb-6" title="Seu progresso">
        <div className="flex flex-wrap items-end gap-6">
          <p className="text-3xl font-bold tabular-nums">{done} de {required.length}</p>
          <p className="text-3xl font-bold tabular-nums text-brand-700">{required.length ? Math.round((done / required.length) * 100) : 100}%</p>
        </div>
        <div className="mt-3"><ProgressBar value={required.length ? (done / required.length) * 100 : 100} label="Progresso das suas avaliações" /></div>
        <p className="mt-2 text-sm text-slate-600">
          {remaining > 0 ? `Falta avaliar ${remaining} projeto${remaining > 1 ? 's' : ''} para concluir sua participação.` : 'Você concluiu todas as avaliações obrigatórias.'}
          {' '}Prazo: {formatDateTime(cycle.endAt)}.
        </p>
        {cycle.status === 'editing' && <div className="mt-3"><Alert tone="pending" title="Avaliações pausadas">O servidor está ajustando este ciclo. O que você já salvou está preservado; as avaliações voltam a ser aceitas quando ele reabrir.</Alert></div>}
        {cycle.status === 'open' && now < cycle.startAt.toMillis() && <div className="mt-3"><Alert tone="info">As avaliações abrem em {formatDateTime(cycle.startAt)}.</Alert></div>}
        {cycle.status === 'open' && now >= cycle.endAt.toMillis() && <div className="mt-3"><Alert tone="pending">O prazo terminou. Converse com o servidor responsável se houver pendências.</Alert></div>}
      </Card>
      <ul className="space-y-3">
        {projects.map((project) => {
          const assignment = byProject.get(project.id)
          const evaluation = assignment ? evaluationOf.get(assignment.id) : undefined
          const own = project.memberEmails.includes(me)
          let status: { label: string; tone: Tone; icon: typeof MinusCircle } = { label: 'Não atribuído', tone: 'neutral', icon: MinusCircle }
          if (own && !assignment) status = { label: 'Seu projeto — avaliação dispensada', tone: 'neutral', icon: MinusCircle }
          else if (assignment?.status === 'waived') status = { label: 'Avaliação dispensada', tone: 'neutral', icon: MinusCircle }
          else if (evaluation?.status === 'submitted') status = { label: 'Avaliação concluída', tone: 'success', icon: CheckCircle2 }
          else if (evaluation) status = { label: 'Rascunho — ainda não conta', tone: 'pending', icon: PencilLine }
          else if (assignment) status = { label: 'Avaliação pendente', tone: 'pending', icon: CircleDashed }
          const Icon = status.icon
          const canOpen = assignment?.status === 'pending'
          return (
            <li key={project.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <div className="min-w-0">
                <p className="font-semibold">{project.title}</p>
                <p className="text-sm text-slate-600">{project.teamName}{' · '}{projectCategory(project)}</p>
              </div>
              <div className="flex items-center gap-3">
                <Badge tone={status.tone}><Icon className="size-3.5" aria-hidden />{status.label}</Badge>
                {canOpen && (
                  <Link to={`/aluno/turmas/${classId}/ciclos/${cycleId}/avaliar/${project.id}`} className={buttonClass(evaluation?.status === 'submitted' ? 'secondary' : 'primary', 'min-h-9')}>
                    {evaluation?.status === 'submitted' ? (accepting && cycle.settings.allowEvaluationEditing ? 'Editar' : 'Ver') : accepting ? 'Avaliar' : 'Ver'}
                    <span className="sr-only"> {project.title}</span>
                  </Link>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      <Card className="mt-6" title="Resultados da avaliação">
        {cycle.status === 'published' || (cycle.status === 'archived' && cycle.activePublicationId) ? (
          <Link to={`/aluno/turmas/${classId}/ciclos/${cycleId}/resultados`} className={buttonClass()}>Ver resultados publicados</Link>
        ) : (
          <p className="text-sm text-slate-600">As notas estarão disponíveis após a conclusão das avaliações e a publicação pelo servidor.</p>
        )}
      </Card>
    </>
  )
}

export default StudentCyclePage
export { useStudentCycle }
