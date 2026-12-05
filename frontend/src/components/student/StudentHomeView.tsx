import { Link } from 'react-router-dom'
import { Search } from 'lucide-react'
import { PHASE_LABELS, type ClassDoc, type CycleDoc, derivePhase } from '@avaliaif/shared'
import type { Timestamp } from 'firebase/firestore'
import { PageHeader } from '../layout/Shell.tsx'
import { Badge, Card, Empty, buttonClass } from '../ui/index.tsx'
import { formatDateTime, phaseTone } from '../../utils/format.ts'
import { StudentLink, type StudentNav } from './nav.tsx'

interface StudentHomeViewProps {
  email: string
  classes: Array<{ turma: ClassDoc<Timestamp> & { id: string }; cycles: Array<CycleDoc<Timestamp> & { id: string }>; nav: (cycleId: string) => StudentNav }>
  /** Endereço de "Encontrar turmas" (só no site do aluno; a visão do servidor não o mostra). */
  findClassesTo?: string
}

/** "Minhas turmas" do aluno: turmas e ciclos visíveis a ele, com a fase de cada ciclo. */
const StudentHomeView = ({ email, classes, findClassesTo }: StudentHomeViewProps) => {
  const now = Date.now()
  return (
    <>
      <PageHeader
        title="Minhas turmas"
        subtitle="Turmas em que você está matriculado pelo servidor responsável."
        actions={findClassesTo && <Link to={findClassesTo} className={buttonClass('secondary')}><Search className="size-4" aria-hidden />Encontrar turmas</Link>}
      />
      {classes.length === 0 ? (
        <Empty title="Nenhuma turma encontrada">
          {findClassesTo
            ? <>Procure sua turma em <Link className="font-semibold text-brand-700 underline" to={findClassesTo}>Encontrar turmas</Link> e peça para entrar, ou peça ao servidor que inclua seu e-mail institucional ({email}).</>
            : <>Se você deveria participar de uma avaliação, peça ao servidor que inclua seu e-mail institucional ({email}) na turma.</>}
        </Empty>
      ) : (
        <div className="space-y-6">
          {classes.map(({ turma, cycles, nav }) => (
            <Card key={turma.id} title={turma.name}>
              <p className="-mt-3 mb-3 text-sm text-slate-600">{[turma.subject, turma.course, turma.campus].filter(Boolean).join(' · ')} {turma.year}</p>
              {cycles.length === 0 ? <p className="text-sm text-slate-600">Nenhuma avaliação aberta nesta turma.</p> : (
                <ul className="divide-y divide-slate-100">
                  {cycles.map((cycle) => {
                    const phase = derivePhase(cycle.status, cycle.counters, cycle.startAt.toMillis(), cycle.endAt.toMillis(), now)
                    return (
                      <li key={cycle.id}>
                        <StudentLink nav={nav(cycle.id)} target={{ screen: 'cycle' }} className="flex w-full flex-wrap items-center justify-between gap-2 py-3 text-left hover:text-brand-700">
                          <span>
                            <span className="block font-medium">{cycle.title}</span>
                            <span className="block text-xs text-slate-500">Prazo: {formatDateTime(cycle.endAt)}</span>
                          </span>
                          <Badge tone={phaseTone(phase)}>{phase === 'ready' ? 'Em avaliação' : PHASE_LABELS[phase]}</Badge>
                        </StudentLink>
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

export { StudentHomeView }
