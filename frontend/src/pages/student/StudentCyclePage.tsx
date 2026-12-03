import { useParams } from 'react-router-dom'
import { db } from '../../config/firebase.ts'
import { useActor } from '../../contexts/AuthContext.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { getClass, getCycle, listMyAssignments, listMyEvaluations, listStudentProjects } from '../../services/operations.ts'
import { Alert, Spinner } from '../../components/ui/index.tsx'
import { StudentCycleView } from '../../components/student/StudentCycleView.tsx'
import { studentRoutes } from '../../components/student/nav.tsx'

/** Carrega o necessário para o painel do aluno: ~uma dezena de leituras por visita. */
const useStudentCycle = (classId: string, cycleId: string) => {
  const actor = useActor()
  return useAsync(async () => {
    const [turma, cycle, { projects, ownProjectIds }, assignments, evaluations] = await Promise.all([
      getClass(db, classId),
      getCycle(db, classId, cycleId),
      listStudentProjects(db, actor, classId, cycleId),
      listMyAssignments(db, actor, classId, cycleId),
      listMyEvaluations(db, actor, classId, cycleId),
    ])
    return { turma, cycle, projects, ownProjectIds, assignments, evaluations }
  }, [classId, cycleId, actor.email])
}

const StudentCyclePage = () => {
  const { classId = '', cycleId = '' } = useParams()
  const data = useStudentCycle(classId, cycleId)
  if (data.loading && !data.data) return <Spinner />
  if (data.error || !data.data) return <Alert tone="danger">{data.error ?? 'Ciclo não encontrado.'}</Alert>
  const { turma, cycle, projects, ownProjectIds, assignments, evaluations } = data.data
  return <StudentCycleView turma={turma} cycle={cycle} projects={projects} ownProjectIds={ownProjectIds} assignments={assignments} evaluations={evaluations} nav={studentRoutes(classId, cycleId)} />
}

export default StudentCyclePage
export { useStudentCycle }
