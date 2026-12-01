import { useParams } from 'react-router-dom'
import { db } from '../../config/firebase.ts'
import { useActor } from '../../contexts/AuthContext.tsx'
import { useAction, useAsync } from '../../hooks/useAsync.ts'
import { getClass, getCycle, loadPublishedResults } from '../../services/operations.ts'
import { PageHeader } from '../../components/layout/Shell.tsx'
import { AUDIENCE_LABELS, PublishedResults } from '../../components/results/ResultView.tsx'
import { pickAudience, pickOverview } from '@avaliaif/shared'
import { Alert, Badge, Empty, Spinner } from '../../components/ui/index.tsx'
import { exportPdf } from '../../utils/exporters.ts'
import { projectReportSections } from '../../utils/projectReport.ts'

const StudentResultsPage = () => {
  const { classId = '', cycleId = '' } = useParams()
  const actor = useActor()
  const action = useAction()
  const data = useAsync(async () => {
    const [turma, cycle] = await Promise.all([getClass(db, classId), getCycle(db, classId, cycleId)])
    if (!cycle.activePublicationId) return { turma, cycle, published: null }
    return { turma, cycle, published: await loadPublishedResults(db, actor, classId, cycleId, cycle.activePublicationId) }
  }, [classId, cycleId, actor.email])

  if (data.loading && !data.data) return <Spinner />
  if (data.error || !data.data) return <Alert tone="danger">{data.error}</Alert>
  const { turma, cycle, published } = data.data
  const crumbs = [{ label: 'Minhas turmas', to: '/aluno' }, { label: cycle.title, to: `/aluno/turmas/${classId}/ciclos/${cycleId}` }, { label: 'Resultados' }]
  if (!published) return <><PageHeader crumbs={crumbs} title="Resultados" /><Empty title="Resultados ainda não publicados">As notas estarão disponíveis após a publicação pelo servidor.</Empty></>
  const { publication, results, overview } = published

  return (
    <>
      <PageHeader crumbs={crumbs} title="Meus resultados" subtitle={<>{cycle.title} — {turma.name} <Badge tone="success">Publicado · versão {publication.version}</Badge></>} />
      {results.length === 0 && <Empty title="Nenhum resultado para você">Você não integra nenhum projeto avaliado neste ciclo.</Empty>}
      <PublishedResults
        results={results}
        overview={overview}
        criteria={publication.criteria}
        scale={publication.scoreScale}
        downloading={action.busy}
        onDownloadPdf={(result, audience) => void action.run(result.projectId, () =>
          exportPdf(
            result.projectTitle,
            `${cycle.title} · ${turma.name} · publicação v${publication.version}${audience === 'all' ? '' : ` · ${AUDIENCE_LABELS[audience]}`}`,
            projectReportSections({ ...result, ...pickAudience(result, audience) }, pickOverview(overview, audience), publication.criteria, publication.scoreScale, []),
            `${result.projectTitle}-resultado`,
          ))}
      />
      {action.error && <div className="mt-4"><Alert tone="danger">{action.error}</Alert></div>}
    </>
  )
}

export default StudentResultsPage
