import type { Timestamp } from 'firebase/firestore'
import type { ClassDoc, CycleDoc, MemberDoc, ProjectDoc } from '@avaliaif/shared'
import type { WithId } from '../../../services/operations.ts'

interface CycleContext {
  classId: string
  cycleId: string
  turma: WithId<ClassDoc<Timestamp>>
  cycle: WithId<CycleDoc<Timestamp>>
  projects: Array<WithId<ProjectDoc<Timestamp>>>
  members: Array<WithId<MemberDoc<Timestamp>>>
  reload: () => Promise<void>
  /** Abre a aba Visão do aluno com o aluno indicado. */
  viewAs: (email: string) => void
}

export type { CycleContext }
