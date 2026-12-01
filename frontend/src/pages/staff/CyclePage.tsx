import { useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { PHASE_LABELS, derivePhase, pendingCount } from '@avaliaif/shared'
import { db } from '../../config/firebase.ts'
import { useAsync } from '../../hooks/useAsync.ts'
import { getClass, getCycle, listMembers, listProjects } from '../../services/operations.ts'
import { PageHeader } from '../../components/layout/Shell.tsx'
import { Alert, Badge, Spinner, Stat, Tabs } from '../../components/ui/index.tsx'
import { formatDateTime, formatPercent, phaseTone } from '../../utils/format.ts'
import ConfigTab from './cycle/ConfigTab.tsx'
import ProjectsTab from './cycle/ProjectsTab.tsx'
import ParticipationTab from './cycle/ParticipationTab.tsx'
import EvaluationsTab from './cycle/EvaluationsTab.tsx'
import ResultsTab from './cycle/ResultsTab.tsx'
import PublicationTab from './cycle/PublicationTab.tsx'
import ReportsTab from './cycle/ReportsTab.tsx'
import PreviewTab from './cycle/PreviewTab.tsx'
import StudentViewTab from './cycle/StudentViewTab.tsx'
import type { CycleContext } from './cycle/types.ts'
import { CYCLE_TABS, cyclePath, useRouteTab } from '../../utils/routes.ts'

/** Aluno escolhido na "Visão do aluno", guardado só neste navegador (o e-mail não vai para a URL). */
const viewAsKey = (cycleId: string) => `avaliaif:visao-do-aluno:${cycleId}`
const readViewAs = (cycleId: string) => {
  try {
    return sessionStorage.getItem(viewAsKey(cycleId)) ?? undefined
  } catch {
    return undefined
  }
}
const storeViewAs = (cycleId: string, email: string | undefined) => {
  try {
    if (email) sessionStorage.setItem(viewAsKey(cycleId), email)
    else sessionStorage.removeItem(viewAsKey(cycleId))
  } catch {
    // Sem armazenamento (ex.: janela privada): a escolha vale só até recarregar.
  }
}

const CyclePage = () => {
  const { classId = '', cycleId = '' } = useParams()
  const data = useAsync(async () => {
    const [turma, cycle, projects, members] = await Promise.all([
      getClass(db, classId),
      getCycle(db, classId, cycleId),
      listProjects(db, classId, cycleId),
      listMembers(db, classId),
    ])
    return { turma, cycle, projects, members }
  }, [classId, cycleId])
  const { tab, invalid, pathOf, select } = useRouteTab(CYCLE_TABS, 'config', cyclePath(classId, cycleId))
  const [viewAsEmail, setViewAsEmail] = useState<string | undefined>(() => readViewAs(cycleId))

  if (data.loading && !data.data) return <Spinner />
  if (data.error || !data.data) return <Alert tone="danger">{data.error ?? 'Ciclo não encontrado.'}</Alert>
  const { turma, cycle } = data.data
  const phase = derivePhase(cycle.status, cycle.counters, cycle.startAt.toMillis(), cycle.endAt.toMillis(), Date.now())
  const context: CycleContext = { classId, cycleId, ...data.data, reload: data.reload, viewAs: (email) => { setViewAsEmail(email); storeViewAs(cycleId, email); select('student-view') } }
  const opened = !['draft', 'opening'].includes(cycle.status)
  const done = cycle.counters.submitted + cycle.counters.waived
  const tabs = [
    { id: 'config', label: 'Configuração' },
    { id: 'projects', label: 'Projetos' },
    ...(opened ? [
      { id: 'participation', label: 'Participação' },
      { id: 'evaluations', label: 'Avaliações' },
      { id: 'results', label: 'Resultados' },
      { id: 'publication', label: 'Publicação' },
      { id: 'reports', label: 'Relatórios' },
    ] : []),
    { id: 'student-view', label: 'Visão do aluno' },
    { id: 'preview', label: 'Prévia ilustrativa' },
  ]
  // Aba inexistente ou ainda indisponível (ex.: Resultados no rascunho) volta para Configuração.
  if (invalid || !tabs.some((item) => item.id === tab)) return <Navigate to={pathOf('config')} replace />

  return (
    <>
      <PageHeader
        crumbs={[{ label: 'Minhas turmas', to: '/servidor' }, { label: turma.name, to: `/servidor/turmas/${classId}` }, { label: cycle.title }]}
        title={cycle.title}
        subtitle={<span className="flex flex-wrap items-center gap-2"><Badge tone={phaseTone(phase)}>{PHASE_LABELS[phase]}</Badge> {formatDateTime(cycle.startAt)} → {formatDateTime(cycle.endAt)}</span>}
      />
      {opened && (
        <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Avaliações esperadas" value={cycle.counters.expected} />
          <Stat label="Recebidas" value={cycle.counters.submitted} hint={cycle.counters.waived ? `${cycle.counters.waived} dispensadas` : undefined} tone="success" />
          <Stat label="Pendentes" value={pendingCount(cycle.counters)} tone={pendingCount(cycle.counters) ? 'pending' : 'success'} />
          <Stat label="Conclusão geral" value={formatPercent(cycle.counters.expected ? (done / cycle.counters.expected) * 100 : 0)} />
        </div>
      )}
      <Tabs items={tabs} active={tab} onChange={(id) => select(id as keyof typeof CYCLE_TABS)} />
      <div className="mt-6">
        {tab === 'config' && <ConfigTab context={context} />}
        {tab === 'projects' && <ProjectsTab context={context} />}
        {opened && tab === 'participation' && <ParticipationTab context={context} />}
        {opened && tab === 'evaluations' && <EvaluationsTab context={context} />}
        {opened && tab === 'results' && <ResultsTab context={context} />}
        {opened && tab === 'publication' && <PublicationTab context={context} />}
        {opened && tab === 'reports' && <ReportsTab context={context} />}
        {tab === 'student-view' && <StudentViewTab key={viewAsEmail} context={context} initialEmail={viewAsEmail} onSelect={(email) => storeViewAs(cycleId, email)} />}
        {tab === 'preview' && <PreviewTab context={context} />}
      </div>
    </>
  )
}

export default CyclePage
