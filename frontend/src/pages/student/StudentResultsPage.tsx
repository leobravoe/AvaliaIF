import { Navigate, useParams } from 'react-router-dom'
import { pickAudience, pickOverview } from '@avaliaif/shared'
import { db } from '../../config/firebase.ts'
import { useActor } from '../../contexts/AuthContext.tsx'
import { useAction, useAsync } from '../../hooks/useAsync.ts'
import { getClass, getCycle, loadPublishedResults } from '../../services/operations.ts'
import { PageHeader } from '../../components/layout/Shell.tsx'
import { AUDIENCE_LABELS, AudienceSelect, PublishedResults } from '../../components/results/ResultView.tsx'
import { RESULT_TABS, studentResultsPath, useAudienceParam, useRouteTab } from '../../utils/routes.ts'
import { ClassBoard } from '../../components/results/ClassBoard.tsx'
import { Alert, Badge, Empty, Spinner, Tabs } from '../../components/ui/index.tsx'
import { exportPdf } from '../../utils/exporters.ts'
import { projectReportSections } from '../../utils/projectReport.ts'

const StudentResultsPage = () => {
  const { classId = '', cycleId = '' } = useParams()
  const actor = useActor()
  const action = useAction()
  // Aba e público ficam na URL: o F5 mantém a mesma visão.
  const [audience, setAudience] = useAudienceParam()
  const { tab, invalid, pathOf, select } = useRouteTab(RESULT_TABS, 'mine', studentResultsPath(classId, cycleId), true)
  const data = useAsync(async () => {
    const [turma, cycle] = await Promise.all([getClass(db, classId), getCycle(db, classId, cycleId)])
    if (!cycle.activePublicationId) return { turma, cycle, published: null }
    return { turma, cycle, published: await loadPublishedResults(db, actor, classId, cycleId, cycle.activePublicationId) }
  }, [classId, cycleId, actor.email])

  if (invalid) return <Navigate to={pathOf('mine')} replace />
  if (data.loading && !data.data) return <Spinner />
  if (data.error || !data.data) return <Alert tone="danger">{data.error}</Alert>
  const { turma, cycle, published } = data.data
  const crumbs = [{ label: 'Minhas turmas', to: '/aluno' }, { label: cycle.title, to: `/aluno/turmas/${classId}/ciclos/${cycleId}` }, { label: 'Resultados' }]
  if (!published) return <><PageHeader crumbs={crumbs} title="Resultados" /><Empty title="Resultados ainda não publicados">As notas estarão disponíveis após a publicação pelo servidor.</Empty></>
  const { publication, results, overview, board } = published
  const hasBoard = board.length > 0
  const hasAudiences = results.some((result) => result.byAudience) || board.some((entry) => entry.byAudience) || Boolean(overview?.byAudience)
  const activeTab = hasBoard ? tab : 'mine'

  return (
    <>
      <PageHeader crumbs={crumbs} title={hasBoard ? 'Resultados da turma' : 'Meus resultados'} subtitle={<>{cycle.title} — {turma.name} <Badge tone="success">Publicado · versão {publication.version}</Badge></>} />
      {hasBoard && (
        <div className="mb-4">
          <Alert tone="info">Neste ciclo, os resultados de todos os projetos estão abertos à turma. Quem avaliou nunca é identificado.</Alert>
        </div>
      )}
      <div className="space-y-6">
        {hasAudiences && <AudienceSelect value={audience} onChange={setAudience} />}
        {hasBoard && <Tabs items={[{ id: 'mine', label: 'Meu projeto' }, { id: 'all', label: 'Todos os projetos' }]} active={activeTab} onChange={(id) => select(id as keyof typeof RESULT_TABS)} />}
        {activeTab === 'mine' && (
          <>
            {results.length === 0 && <Empty title="Nenhum resultado para você">Você não integra nenhum projeto avaliado neste ciclo.{hasBoard ? ' Veja os resultados da turma em "Todos os projetos".' : ''}</Empty>}
            <PublishedResults
              results={results}
              overview={overview}
              criteria={publication.criteria}
              scale={publication.scoreScale}
              audience={audience}
              onAudienceChange={setAudience}
              downloading={action.busy}
              onDownloadPdf={(result, chosen) => void action.run(result.projectId, () =>
                exportPdf(
                  result.projectTitle,
                  `${cycle.title} · ${turma.name} · publicação v${publication.version}${chosen === 'all' ? '' : ` · ${AUDIENCE_LABELS[chosen]}`}`,
                  projectReportSections({ ...result, ...pickAudience(result, chosen) }, pickOverview(overview, chosen), publication.criteria, publication.scoreScale, []),
                  `${result.projectTitle}-resultado`,
                ))}
            />
          </>
        )}
        {activeTab === 'all' && (
          <ClassBoard
            entries={board}
            ownProjectIds={results.map((result) => result.projectId)}
            criteria={publication.criteria}
            scale={publication.scoreScale}
            overview={pickOverview(overview, audience)}
            audience={audience}
          />
        )}
      </div>
      {action.error && <div className="mt-4"><Alert tone="danger">{action.error}</Alert></div>}
    </>
  )
}

export default StudentResultsPage
