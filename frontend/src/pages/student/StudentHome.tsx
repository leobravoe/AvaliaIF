import { Link } from 'react-router-dom'
import { PHASE_LABELS, derivePhase } from '@avaliaif/shared'
import { db } from '../../config/firebase.ts'
import { useActor } from '../../contexts/AuthContext.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { listCycles, listMyClasses } from '../../services/operations.ts'
import { PageHeader } from '../../components/layout/Shell.tsx'
import { Alert, Badge, Card, Empty, Spinner } from '../../components/ui/index.tsx'
import { formatDateTime, phaseTone } from '../../utils/format.ts'

const StudentHome = () => {
  const actor = useActor()
  const data = useAsync(async () => {
    const classes = await listMyClasses(db, actor)
    return Promise.all(classes.map(async (turma) => ({ turma, cycles: await listCycles(db, turma.id, true) })))
  }, [actor.email])
  const now = Date.now()

  return (
    <>
      <PageHeader title="Minhas turmas" subtitle="Turmas em que você está matriculado pelo servidor responsável." />
      {data.error && <Alert tone="danger">{data.error}</Alert>}
      {data.loading ? <Spinner /> : (data.data ?? []).length === 0 ? (
        <Empty title="Nenhuma turma encontrada">Se você deveria participar de uma avaliação, peça ao servidor que inclua seu e-mail institucional ({actor.email}) na turma.</Empty>
      ) : (
        <div className="space-y-6">
          {(data.data ?? []).map(({ turma, cycles }) => (
            <Card key={turma.id} title={turma.name}>
              <p className="-mt-3 mb-3 text-sm text-slate-600">{[turma.subject, turma.course, turma.campus].filter(Boolean).join(' · ')} {turma.year}</p>
              {cycles.length === 0 ? <p className="text-sm text-slate-600">Nenhuma avaliação aberta nesta turma.</p> : (
                <ul className="divide-y divide-slate-100">
                  {cycles.map((cycle) => {
                    const phase = derivePhase(cycle.status, cycle.counters, cycle.startAt.toMillis(), cycle.endAt.toMillis(), now)
                    return (
                      <li key={cycle.id}>
                        <Link to={`/aluno/turmas/${turma.id}/ciclos/${cycle.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3 hover:text-brand-700">
                          <span>
                            <span className="block font-medium">{cycle.title}</span>
                            <span className="block text-xs text-slate-500">Prazo: {formatDateTime(cycle.endAt)}</span>
                          </span>
                          <Badge tone={phaseTone(phase)}>{phase === 'ready' ? 'Em avaliação' : PHASE_LABELS[phase]}</Badge>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>
          ))}
        </div>
      )}
    </>
  )
}

export default StudentHome
