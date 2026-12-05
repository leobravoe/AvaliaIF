import { type ReactNode, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Timestamp } from 'firebase/firestore'
import type { CycleDoc, JoinRequestDoc, MemberDoc } from '@avaliaif/shared'
import { db } from '../../config/firebase.ts'
import { useActor } from '../../contexts/AuthContext.tsx'
import { useAction, useAsync } from '../../hooks/useAsync.ts'
import { type WithId, approveJoinRequests, isClassListed, listCycles, listJoinRequests, listMembers, rejectJoinRequests } from '../../services/operations.ts'
import { Alert, Badge, Button, Card, Checkbox, Empty, Spinner } from '../../components/ui/index.tsx'
import { formatDateTime } from '../../utils/format.ts'
import { cyclePath } from '../../utils/routes.ts'

type Request = WithId<JoinRequestDoc<Timestamp>>

const STATUS_LABEL: Record<JoinRequestDoc['status'], string> = {
  pending: 'Pendente',
  approved: 'Aceito',
  rejected: 'Recusado',
  cancelled: 'Cancelado pelo aluno',
}

/** Uma linha de pedido: nome da conta Google, e-mail institucional, data e mensagem. */
const RequestItem = ({ request, member, selectable, selected, onSelect, actions }: {
  request: Request
  member: WithId<MemberDoc<Timestamp>> | undefined
  selectable: boolean
  selected: boolean
  onSelect: (value: boolean) => void
  actions?: ReactNode
}) => (
  <li className="flex flex-wrap items-start justify-between gap-3 py-3">
    <div className="flex min-w-0 items-start gap-3">
      {selectable && <span className="pt-0.5"><Checkbox label={`Selecionar ${request.name || request.email}`} checked={selected} onChange={onSelect} /></span>}
      <div className="min-w-0">
        <p className="text-sm font-medium">{request.name || 'Sem nome na conta Google'}</p>
        <p className="break-all text-xs text-slate-600">{request.email}</p>
        <p className="text-xs text-slate-500">Pedido em {formatDateTime(request.updatedAt)}{request.decidedAt ? ` · decidido em ${formatDateTime(request.decidedAt)} por ${request.decidedByEmail}` : ''}</p>
        {request.message && <p className="mt-1 whitespace-pre-wrap rounded-lg bg-slate-50 px-2 py-1 text-sm text-slate-700">“{request.message}”</p>}
        {member?.status === 'removed' && <p className="mt-1 text-xs font-medium text-amber-800">Já esteve na turma e foi removido{member.name ? ` (cadastro: ${member.name})` : ''}. Aceitar reativa a matrícula.</p>}
        {member?.status === 'active' && <p className="mt-1 text-xs font-medium text-emerald-800">Já está matriculado.</p>}
      </div>
    </div>
    <div className="flex shrink-0 items-center gap-2">
      {!selectable && <Badge tone={request.status === 'approved' ? 'success' : request.status === 'rejected' ? 'danger' : 'neutral'}>{STATUS_LABEL[request.status]}</Badge>}
      {actions}
    </div>
  </li>
)

/**
 * Pedidos de inclusão na turma: o servidor aceita (cria ou reativa a matrícula) ou recusa. Quem já
 * foi recusado pode ser aceito depois, na lista de decididos.
 */
const JoinRequestsTab = ({ classId, onChange }: { classId: string; onChange: () => void }) => {
  const actor = useActor()
  const action = useAction()
  const data = useAsync(async () => {
    const [requests, members, listed, cycles] = await Promise.all([
      listJoinRequests(db, classId),
      listMembers(db, classId),
      isClassListed(db, classId),
      listCycles(db, classId, false),
    ])
    return { requests, members, listed, cycles }
  }, [classId])
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [accepted, setAccepted] = useState<string[]>([])

  if (data.loading && !data.data) return <Spinner />
  if (data.error || !data.data) return <Alert tone="danger">{data.error ?? 'Não foi possível carregar os pedidos.'}</Alert>
  const { requests, members, listed, cycles } = data.data
  const memberOf = new Map(members.map((member) => [member.email, member]))
  const pending = requests.filter((item) => item.status === 'pending')
  const decided = requests.filter((item) => item.status !== 'pending').sort((a, b) => b.updatedAt.toMillis() - a.updatedAt.toMillis())
  const chosen = pending.filter((item) => selected.has(item.email)).map((item) => item.email)
  const openCycles = cycles.filter((cycle: WithId<CycleDoc<Timestamp>>) => cycle.status === 'open')

  const decide = (emails: string[], approve: boolean) => {
    if (!approve && !window.confirm(`Recusar ${emails.length === 1 ? 'este pedido' : `${emails.length} pedidos`}? O aluno não poderá pedir de novo; você ainda pode aceitá-lo depois, na lista de pedidos decididos.`)) return
    void action.run(approve ? 'approve' : 'reject', async () => {
      const done = approve ? await approveJoinRequests(db, actor, classId, emails) : await rejectJoinRequests(db, actor, classId, emails)
      if (approve) setAccepted(done)
      setSelected(new Set())
      await data.reload()
      onChange()
    }, approve ? 'Pedidos aceitos: os alunos já estão na lista de Alunos.' : 'Pedidos recusados.')
  }

  return (
    <div className="space-y-6">
      {!listed && (
        <Alert tone="info" title="Turma escondida dos alunos">
          Nenhum aluno encontra esta turma para pedir inclusão. Para receber pedidos, marque "Visível para os alunos pedirem inclusão" na aba Dados da turma.
        </Alert>
      )}
      {action.error && <Alert tone="danger">{action.error}</Alert>}
      {action.notice && <Alert tone="success">{action.notice}</Alert>}
      {accepted.length > 0 && openCycles.length > 0 && (
        <Alert tone="pending" title="Ciclo já aberto">
          Ciclos em avaliação usam a lista de alunos do momento da abertura. Para incluir quem foi aceito agora, abra o ciclo, use "Pausar avaliações e editar" na Configuração e reabra:{' '}
          {openCycles.map((cycle, index) => <span key={cycle.id}>{index > 0 && ', '}<Link className="font-semibold underline" to={`${cyclePath(classId, cycle.id)}/configuracao`}>{cycle.title}</Link></span>)}.
        </Alert>
      )}
      <Card title={`Pedidos pendentes (${pending.length})`} actions={pending.length > 1 && (
        <Checkbox label="Selecionar todos" checked={chosen.length === pending.length} onChange={(value) => setSelected(value ? new Set(pending.map((item) => item.email)) : new Set())} />
      )}>
        <p className="-mt-2 mb-2 text-sm text-slate-600">Confira o e-mail institucional antes de aceitar: o nome vem da conta Google do aluno.</p>
        {pending.length === 0 ? <Empty title="Nenhum pedido pendente" /> : (
          <>
            <ul className="divide-y divide-slate-100">
              {pending.map((request) => (
                <RequestItem key={request.email} request={request} member={memberOf.get(request.email)} selectable selected={selected.has(request.email)}
                  onSelect={(value) => setSelected((current) => { const next = new Set(current); if (value) next.add(request.email); else next.delete(request.email); return next })}
                  actions={<>
                    <Button className="min-h-8 px-3 text-xs" busy={action.busy === 'approve'} disabled={action.busy !== null} onClick={() => decide([request.email], true)}>Aceitar<span className="sr-only"> {request.email}</span></Button>
                    <Button variant="ghost" className="min-h-8 px-3 text-xs" busy={action.busy === 'reject'} disabled={action.busy !== null} onClick={() => decide([request.email], false)}>Recusar<span className="sr-only"> {request.email}</span></Button>
                  </>}
                />
              ))}
            </ul>
            {chosen.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                <Button busy={action.busy === 'approve'} disabled={action.busy !== null} onClick={() => decide(chosen, true)}>Aceitar {chosen.length} selecionado(s)</Button>
                <Button variant="secondary" busy={action.busy === 'reject'} disabled={action.busy !== null} onClick={() => decide(chosen, false)}>Recusar {chosen.length} selecionado(s)</Button>
              </div>
            )}
          </>
        )}
      </Card>
      {decided.length > 0 && (
        <Card title={`Pedidos decididos (${decided.length})`}>
          <ul className="divide-y divide-slate-100">
            {decided.map((request) => (
              <RequestItem key={request.email} request={request} member={memberOf.get(request.email)} selectable={false} selected={false} onSelect={() => undefined}
                actions={request.status === 'rejected' && (
                  <Button variant="secondary" className="min-h-8 px-3 text-xs" busy={action.busy === 'approve'} disabled={action.busy !== null} onClick={() => decide([request.email], true)}>Aceitar<span className="sr-only"> {request.email}</span></Button>
                )}
              />
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}

export { JoinRequestsTab }
