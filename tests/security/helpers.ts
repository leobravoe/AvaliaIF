import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  type RulesTestContext,
  type RulesTestEnvironment,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing'
import type { Firestore } from 'firebase/firestore'
import { DEFAULT_CRITERIA, DEFAULT_RUBRIC, DEFAULT_SETTINGS } from '@avaliaif/shared'
import type { CycleSettings } from '@avaliaif/shared'
import {
  type Actor,
  createClass,
  createCycle,
  importMembers,
  openCycle,
  saveProject,
} from '../../frontend/src/services/operations.ts'

const PROJECT_ID = 'demo-avaliaif'

const setupEnvironment = (): Promise<RulesTestEnvironment> => {
  const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080').split(':')
  return initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: readFileSync(resolve(import.meta.dirname, '../../firestore.rules'), 'utf8'),
      host: host!,
      port: Number(port),
    },
  })
}

interface Person extends Actor {
  context: RulesTestContext
  db: Firestore
}

const person = (env: RulesTestEnvironment, uid: string, email: string, claims: Record<string, unknown> = {}): Person => {
  const context = env.authenticatedContext(uid, {
    email,
    email_verified: true,
    firebase: { sign_in_provider: 'google.com', identities: {} },
    ...claims,
  } as never)
  return { uid, email, context, db: context.firestore() as unknown as Firestore }
}

const studentEmail = (n: number) => `aluno${String(n).padStart(2, '0')}@aluno.ifsc.edu.br`

/** Turma fictícia da seção 10: 30 alunos, cinco equipes de seis. */
const teams = [0, 1, 2, 3, 4].map((team) => Array.from({ length: 6 }, (_, i) => studentEmail(team * 6 + i + 1)))

const hour = 3600 * 1000

interface SeedOptions {
  settings?: Partial<CycleSettings>
  open?: boolean
  startAt?: Date
  endAt?: Date
}

const seedClass = async (staff: Person, options: SeedOptions = {}) => {
  const classId = await createClass(staff.db, staff, {
    name: 'Programação II',
    campus: 'Campus fictício',
    course: 'Informática',
    subject: 'Programação II',
    year: 2026,
    semester: '2',
    description: '',
  })
  await importMembers(staff.db, classId, teams.flat().map((email, i) => ({ email, name: `Aluno ${i + 1}`, studentNumber: String(1000 + i) })))
  const cycleId = await createCycle(staff.db, classId, {
    title: 'Projetos finais',
    description: 'Ciclo de teste',
    settings: { ...DEFAULT_SETTINGS, ...options.settings },
    criteria: DEFAULT_CRITERIA,
    rubric: DEFAULT_RUBRIC,
    startAt: options.startAt ?? new Date(Date.now() - hour),
    endAt: options.endAt ?? new Date(Date.now() + 24 * hour),
  })
  for (const [index, members] of teams.entries()) {
    await saveProject(staff.db, classId, cycleId, `p${index + 1}`, {
      title: `Projeto ${index + 1}`,
      description: '',
      teamName: `Equipe 0${index + 1}`,
      category: index < 2 ? 'Jogos' : 'Sistemas',
      memberEmails: members,
      memberNames: members.map((email) => email.split('@')[0]!),
      imageUrl: '',
      repositoryUrl: '',
      applicationUrl: '',
      videoUrl: '',
      instructions: '',
      order: index + 1,
    })
  }
  if (options.open !== false) await openCycle(staff.db, staff, classId, cycleId)
  return { classId, cycleId }
}

const fullScores = (value = 8) => Object.fromEntries(DEFAULT_CRITERIA.map((criterion) => [criterion.id, value]))

export { setupEnvironment, person, seedClass, studentEmail, teams, fullScores, hour, PROJECT_ID }
export type { Person }
