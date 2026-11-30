import { useState } from 'react'
import { CheckCircle2, Circle } from 'lucide-react'
import { pendingCount } from '@avaliaif/shared'
import { db } from '../../../config/firebase.ts'
import { useActor } from '../../../contexts/AuthContext.tsx'
import { useAction, useAsync } from '../../../hooks/useAsync.ts'
import {
  archiveCycle,
  calculateReview,
  closeCycle,
  getReview,
  listAuditLogs,
  listPublications,
  publishResults,
  reopenCycle,
  revokePublication,
} from '../../../services/operations.ts'
import { Alert, Badge, Button, Card, Field, Input, Modal, Spinner, Textarea } from '../../../components/ui/index.tsx'
import { formatDateTime, fromLocalInput, toLocalInput } from '../../../utils/format.ts'
import type { CycleContext } from './types.ts'

const actionLabels: Record<string, string> = {
  'cycle.open': 'Ciclo aberto',
  'cycle.extend': 'Prazo prorrogado',
  'cycle.close': 'Ciclo encerrado',
  'cycle.reopen': 'Ciclo reaberto',
  'cycle.publish': 'Resultados publicados',
  'cycle.republish': 'Resultados republicados',
  'cycle.revoke': 'Publicação revogada',
  'cycle.archive': 'Ciclo arquivado',
  'assignment.waive': 'Dispensa registrada',
}

const statusLabels = { preparing: 'Em preparo (não visível)', complete: 'Visível', superseded: 'Substituída', revoked: 'Revogada' }

type Dialog = { kind: 'publish' | 'republish' | 'revoke' | 'reopen' | 'archive'; reason: string; endAt: string } | null

const PublicationTab = ({ context }: { context: CycleContext }) => {
  const actor = useActor()
  const { classId, cycleId, cycle } = context
  const data = useAsync(async () => {
    const [review, publications, audit] = await Promise.all([
      getReview(db, classId, cycleId),
      listPublications(db, classId, cycleId),
      listAuditLogs(db, classId, cycleId),
    ])
    return { review, publications, audit }
  }, [classId, cycleId, cycle.status, cycle.activePublicationId])
  const action = useAction()
  const [dialog, setDialog] = useState<Dialog>(null)
  const pending = pendingCount(cycle.counters)
  const closed = cycle.status !== 'open'
  const review = data.data?.review
  const reviewFresh = review && review.counters.submitted === cycle.counters.submitted && review.counters.waived === cycle.counters.waived
  const requirements = [
    { ok: cycle.criteria.length > 0, label: 'Critérios de avaliação configurados' },
    { ok: cycle.counters.expected > 0, label: 'Projetos e alunos validados na abertura' },
    { ok: !cycle.settings.requireAllEvaluations || pending === 0, label: pending ? `Todas as avaliações obrigatórias recebidas (${pending} pendentes)` : 'Todas as avaliações obrigatórias recebidas' },
    { ok: closed && Boolean(reviewFresh) && review!.issues.length === 0, label: 'Ciclo encerrado e resultados consolidados sem inconsistências' },
  ]
  const ready = requirements.every((item) => item.ok)
  const after = async () => {
    setDialog(null)
    await context.reload()
    await data.reload()
  }

  const confirm = () => {
    if (!dialog) return
    const reason = dialog.reason.trim()
    void action.run(dialog.kind, async () => {
      if (dialog.kind === 'publish' || dialog.kind === 'republish') await publishResults(db, actor, classId, cycleId, { reason })
      if (dialog.kind === 'revoke') await revokePublication(db, actor, classId, cycleId, reason)
      if (dialog.kind === 'reopen') await reopenCycle(db, actor, classId, cycleId, fromLocalInput(dialog.endAt), reason)
      if (dialog.kind === 'archive') await archiveCycle(db, actor, classId, cycleId, reason)
      await after()
    }, {
      publish: 'Resultados publicados simultaneamente para todos os alunos autorizados.',
      republish: 'Nova versão publicada; a anterior foi preservada como substituída.',
      revoke: 'Publicação revogada e preservada para auditoria.',
      reopen: 'Ciclo reaberto para avaliações.',
      archive: 'Ciclo arquivado.',
    }[dialog.kind])
  }

  if (data.loading && !data.data) return <Spinner />
  return (
    <div className="space-y-6">
      {data.error && <Alert tone="danger">{data.error}</Alert>}
      {action.error && <Alert tone="danger">{action.error}</Alert>}
      {action.notice && <Alert tone="success">{action.notice}</Alert>}
      <Card title="Central de publicação" actions={<Badge tone={cycle.status === 'published' ? 'success' : 'neutral'}>{cycle.status === 'published' ? `Publicado (versão ${cycle.publicationVersion})` : 'Não publicado'}</Badge>}>
        <h3 className="mb-2 text-sm font-semibold">Requisitos para publicação</h3>
        <ul className="space-y-1 text-sm">
          {requirements.map((item) => (
            <li key={item.label} className="flex items-center gap-2">
              {item.ok ? <CheckCircle2 className="size-4 text-brand-600" aria-hidden /> : <Circle className="size-4 text-slate-400" aria-hidden />}
              <span>{item.label}</span><span className="sr-only">{item.ok ? '(atendido)' : '(pendente)'}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-slate-500">Encerrar não publica. Mesmo com 100% de participação, a publicação depende da sua confirmação. Não há opção para ignorar pendências: use dispensas justificadas.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {cycle.status === 'open' && (
            <Button busy={action.busy === 'close'} disabled={cycle.settings.requireAllEvaluations && pending > 0} onClick={() => void action.run('close', async () => {
              await closeCycle(db, actor, classId, cycleId)
              await calculateReview(db, actor, classId, cycleId)
              await context.reload()
              await data.reload()
            }, 'Ciclo encerrado e resultados consolidados. Revise antes de publicar.')}>Encerrar e revisar resultados</Button>
          )}
          {closed && cycle.status !== 'archived' && (
            <Button variant="secondary" busy={action.busy === 'calc'} onClick={() => void action.run('calc', async () => { await calculateReview(db, actor, classId, cycleId); await data.reload() }, 'Apuração atualizada.')}>Recalcular apuração</Button>
          )}
          {cycle.status === 'closed' && <Button disabled={!ready} onClick={() => setDialog({ kind: 'publish', reason: '', endAt: '' })}>Publicar resultados…</Button>}
          {cycle.status === 'published' && <Button disabled={!ready} variant="secondary" onClick={() => setDialog({ kind: 'republish', reason: '', endAt: '' })}>Republicar nova versão…</Button>}
          {cycle.status === 'published' && <Button variant="danger" onClick={() => setDialog({ kind: 'revoke', reason: '', endAt: '' })}>Revogar publicação…</Button>}
          {cycle.status === 'closed' && <Button variant="secondary" onClick={() => setDialog({ kind: 'reopen', reason: '', endAt: toLocalInput(new Date(Date.now() + 2 * 86_400_000)) })}>Reabrir avaliações…</Button>}
          {(cycle.status === 'closed' || cycle.status === 'published') && <Button variant="ghost" onClick={() => setDialog({ kind: 'archive', reason: '', endAt: '' })}>Arquivar ciclo…</Button>}
        </div>
        {review && (
          <p className="mt-3 text-xs text-slate-500">Última apuração: {formatDateTime(review.calculatedAt)}{reviewFresh ? '' : ' — desatualizada em relação aos contadores; recalcule.'}{review.issues.length > 0 && ` · ${review.issues.length} inconsistência(s): ${review.issues.map((item) => item.message).join(' ')}`}</p>
        )}
      </Card>

      <Card title="Histórico de publicações">
        {(data.data?.publications ?? []).length === 0 ? <p className="text-sm text-slate-600">Nenhuma versão publicada.</p> : (
          <table className="w-full text-sm">
            <thead><tr className="text-left text-slate-600"><th className="py-1">Versão</th><th>Situação</th><th>Criada</th><th>Encerrada</th><th>Motivo</th></tr></thead>
            <tbody>
              {(data.data?.publications ?? []).map((item) => (
                <tr key={item.id} className="border-t border-slate-100">
                  <td className="py-1">v{item.version}</td>
                  <td><Badge tone={item.status === 'complete' ? 'success' : item.status === 'revoked' ? 'danger' : 'neutral'}>{statusLabels[item.status]}</Badge></td>
                  <td>{formatDateTime(item.createdAt)}</td>
                  <td>{formatDateTime(item.endedAt)}</td>
                  <td className="max-w-xs truncate" title={item.endReason ?? ''}>{item.endReason ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Card title="Auditoria do ciclo">
        <ul className="divide-y divide-slate-100 text-sm">
          {(data.data?.audit ?? []).map((entry) => (
            <li key={entry.id} className="py-2">
              <p><strong>{actionLabels[entry.action] ?? entry.action}</strong> · {formatDateTime(entry.at)} · {entry.actorEmail}</p>
              {entry.reason && <p className="text-xs text-slate-600">{entry.target && entry.action === 'assignment.waive' ? `${entry.target}: ` : ''}{entry.reason}</p>}
            </li>
          ))}
        </ul>
      </Card>

      <Modal title={dialog ? { publish: 'Publicar resultados', republish: 'Republicar resultados', revoke: 'Revogar publicação', reopen: 'Reabrir avaliações', archive: 'Arquivar ciclo' }[dialog.kind] : ''} open={dialog !== null} onClose={() => setDialog(null)} footer={
        <>
          <Button variant="secondary" onClick={() => setDialog(null)}>Cancelar</Button>
          <Button variant={dialog?.kind === 'revoke' ? 'danger' : 'primary'} busy={action.busy === dialog?.kind} disabled={dialog !== null && dialog.kind !== 'publish' && dialog.kind !== 'archive' && dialog.reason.trim().length < 5} onClick={confirm}>Confirmar</Button>
        </>
      }>
        {dialog && (
          <div className="space-y-3 text-sm">
            {dialog.kind === 'publish' && <p>Todos os resultados do ciclo serão liberados de uma só vez, conforme a visibilidade <strong>{cycle.settings.resultsVisibility}</strong>. Os avaliadores nunca são identificados. A versão publicada é imutável.</p>}
            {dialog.kind === 'republish' && <p>Uma nova versão completa será gerada e substituirá a visível numa única troca. A versão atual fica preservada no histórico.</p>}
            {dialog.kind === 'revoke' && <p>Os alunos deixam de ver os resultados. A versão é preservada para auditoria. Depois será possível reabrir ou republicar.</p>}
            {dialog.kind === 'reopen' && (
              <Field label="Novo prazo">{(id) => <Input id={id} type="datetime-local" value={dialog.endAt} onChange={(e) => setDialog({ ...dialog, endAt: e.target.value })} />}</Field>
            )}
            {dialog.kind === 'archive' && <p>O ciclo deixa de aceitar alterações. Resultados publicados continuam disponíveis para consulta.</p>}
            <Field label={dialog.kind === 'publish' || dialog.kind === 'archive' ? 'Observação (opcional)' : 'Justificativa * (registrada na auditoria)'}>
              {(id) => <Textarea id={id} value={dialog.reason} maxLength={1000} onChange={(e) => setDialog({ ...dialog, reason: e.target.value })} />}
            </Field>
            {action.error && <Alert tone="danger">{action.error}</Alert>}
          </div>
        )}
      </Modal>
    </div>
  )
}

export default PublicationTab
