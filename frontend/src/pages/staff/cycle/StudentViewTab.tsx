import { useMemo, useState } from 'react'
import { CheckCircle2, CircleDashed, Eye, MinusCircle, PencilLine } from 'lucide-react'
import { formatScore, planOpening, rubricLabel, weightedScore, withDefaultDescriptions } from '@avaliaif/shared'
import { db } from '../../../config/firebase.ts'
import { useAsync } from '../../../hooks/useAsync.ts'
import { listAssignments, listEvaluations, listParticipants } from '../../../services/operations.ts'
import { Alert, Badge, Button, Card, Field, Modal, ProgressBar, Select, Spinner, type Tone } from '../../../components/ui/index.tsx'
import { formatDateTime } from '../../../utils/format.ts'
import type { CycleContext } from './types.ts'

interface Row {
  assignmentId: string
  projectId: string
  status: 'pending' | 'waived'
}

/**
 * Mostra o painel e o formulário como um aluno os vê, somente para leitura. Antes da abertura,
 * as atribuições vêm do mesmo cálculo usado ao abrir o ciclo; depois, das atribuições gravadas.
 */
const StudentViewTab = ({ context, initialEmail }: { context: CycleContext; initialEmail?: string }) => {
  const { classId, cycleId, cycle, projects, members } = context
  const opened = !['draft', 'opening'].includes(cycle.status)
  const data = useAsync(async () => {
    if (!opened) {
      const plan = planOpening(members.filter((member) => member.status === 'active'), projects, cycle.settings.allowSelfEvaluation)
      return {
        people: plan.participants.map((person) => ({ email: person.email, name: person.name })),
        rows: plan.assignments.map((item) => ({ assignmentId: item.id, projectId: item.projectId, email: item.participantEmail, status: 'pending' as const })),
        evaluations: [],
      }
    }
    const [participants, assignments, evaluations] = await Promise.all([
      listParticipants(db, classId, cycleId),
      listAssignments(db, classId, cycleId),
      listEvaluations(db, classId, cycleId),
    ])
    return {
      people: participants.map((person) => ({ email: person.email, name: person.name })),
      rows: assignments.map((item) => ({ assignmentId: item.id, projectId: item.projectId, email: item.participantEmail, status: item.status })),
      evaluations,
    }
  }, [opened, classId, cycleId, members, projects, cycle.settings.allowSelfEvaluation])
  const [email, setEmail] = useState(initialEmail ?? '')
  const [openProject, setOpenProject] = useState<string | null>(null)

  const person = data.data?.people.find((item) => item.email === email) ?? data.data?.people[0]
  const rows: Row[] = useMemo(() => (data.data && person ? data.data.rows.filter((row) => row.email === person.email) : []), [data.data, person])
  const evaluationOf = new Map((data.data?.evaluations ?? []).map((item) => [item.id, item]))
  if (data.loading && !data.data) return <Spinner />
  if (data.error) return <Alert tone="danger">{data.error}</Alert>
  if (!data.data || data.data.people.length === 0 || !person) return <Alert tone="info">Cadastre alunos ativos e projetos para ver a tela do aluno.</Alert>

  const required = rows.filter((row) => row.status === 'pending')
  const done = required.filter((row) => evaluationOf.get(row.assignmentId)?.status === 'submitted').length
  const project = projects.find((item) => item.id === openProject)
  const openRow = rows.find((row) => row.projectId === openProject)
  const evaluation = openRow ? evaluationOf.get(openRow.assignmentId) : undefined

  return (
    <div className="space-y-6">
      <Alert tone="info" title="Somente leitura">
        Esta é a tela que o aluno escolhido vê{opened ? '' : ' quando o ciclo for aberto'}. Você não consegue avaliar por ele: as regras impedem que o servidor grave avaliações. Para testar o envio, use o ensaio no emulador (README, "Ensaio com a turma real").
      </Alert>
      <Field label="Ver como">{(id) => (
        <Select id={id} value={person.email} onChange={(e) => setEmail(e.target.value)}>
          {data.data!.people.map((item) => <option key={item.email} value={item.email}>{item.name || item.email} — {item.email}</option>)}
        </Select>
      )}</Field>

      <div className="rounded-2xl border-2 border-dashed border-sky-300 p-4">
        <p className="mb-4 flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-sky-800"><Eye className="size-4" aria-hidden /> Visão de {person.name || person.email}</p>
        <Card className="mb-4" title="Seu progresso">
          <div className="flex flex-wrap items-end gap-6">
            <p className="text-3xl font-bold tabular-nums">{done} de {required.length}</p>
            <p className="text-3xl font-bold tabular-nums text-brand-700">{required.length ? Math.round((done / required.length) * 100) : 100}%</p>
          </div>
          <div className="mt-3"><ProgressBar value={required.length ? (done / required.length) * 100 : 100} label="Progresso do aluno" /></div>
          <p className="mt-2 text-sm text-slate-600">Prazo: {formatDateTime(cycle.endAt)}.</p>
        </Card>
        <ul className="space-y-3">
          {projects.map((item) => {
            const row = rows.find((candidate) => candidate.projectId === item.id)
            const own = item.memberEmails.includes(person.email)
            const current = row ? evaluationOf.get(row.assignmentId) : undefined
            let status: { label: string; tone: Tone; icon: typeof MinusCircle } = { label: 'Não atribuído', tone: 'neutral', icon: MinusCircle }
            if (own && !row) status = { label: 'Seu projeto — avaliação dispensada', tone: 'neutral', icon: MinusCircle }
            else if (row?.status === 'waived') status = { label: 'Avaliação dispensada', tone: 'neutral', icon: MinusCircle }
            else if (current?.status === 'submitted') status = { label: 'Avaliação concluída', tone: 'success', icon: CheckCircle2 }
            else if (current) status = { label: 'Rascunho — ainda não conta', tone: 'pending', icon: PencilLine }
            else if (row) status = { label: 'Avaliação pendente', tone: 'pending', icon: CircleDashed }
            const Icon = status.icon
            return (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
                <div className="min-w-0">
                  <p className="font-semibold">{item.title}</p>
                  <p className="text-sm text-slate-600">{item.teamName}</p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge tone={status.tone}><Icon className="size-3.5" aria-hidden />{status.label}</Badge>
                  {row?.status === 'pending' && <Button variant="secondary" className="min-h-9" onClick={() => setOpenProject(item.id)}>Ver formulário<span className="sr-only"> de {item.title}</span></Button>}
                </div>
              </li>
            )
          })}
        </ul>
      </div>

      <Modal title={project ? `Formulário — ${project.title}` : ''} open={project !== undefined} onClose={() => setOpenProject(null)}>
        {project && (
          <div className="space-y-4 text-sm">
            <p className="rounded-lg bg-sky-50 p-2 text-xs text-sky-900">Visualização do servidor: campos desativados{evaluation ? `; respostas atuais do aluno (${evaluation.status === 'submitted' ? 'enviada' : 'rascunho'})` : ''}.</p>
            {project.description && <p className="whitespace-pre-wrap">{project.description}</p>}
            {withDefaultDescriptions(cycle.criteria).map((criterion) => {
              const value = evaluation?.scores[criterion.id]
              return (
                <div key={criterion.id}>
                  <p className="font-medium">{criterion.name} (0 a {criterion.maxScore}) · peso {criterion.weight}</p>
                  {criterion.description && <p className="text-xs text-slate-500">{criterion.description}</p>}
                  <div className="mt-1 flex items-center gap-3">
                    <input type="range" disabled min={0} max={criterion.maxScore} value={value ?? 0} aria-label={criterion.name} className="flex-1 accent-brand-600" />
                    <span className="w-12 text-right tabular-nums">{value ?? '—'}</span>
                    {value !== undefined && <Badge tone="info">{rubricLabel((value / criterion.maxScore) * cycle.settings.scoreScale, cycle.settings.scoreScale, cycle.rubric)}</Badge>}
                  </div>
                </div>
              )
            })}
            {evaluation && <p>Nota ponderada: <strong>{formatScore(weightedScore(evaluation.scores, cycle.criteria, cycle.settings.scoreScale))}</strong></p>}
            {cycle.settings.allowComments && (
              <>
                <div><p className="font-medium">Pontos positivos{cycle.settings.requirePositiveFeedback ? ' *' : ''}</p><textarea disabled rows={2} className="w-full rounded-lg border border-slate-300 bg-slate-100 p-2" value={evaluation?.feedback.strengths ?? ''} /></div>
                <div><p className="font-medium">Sugestões de melhoria{cycle.settings.requireImprovementFeedback ? ' *' : ''}</p><textarea disabled rows={2} className="w-full rounded-lg border border-slate-300 bg-slate-100 p-2" value={evaluation?.feedback.improvements ?? ''} /></div>
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}

export default StudentViewTab
