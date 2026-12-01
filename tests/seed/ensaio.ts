/**
 * Ensaio com a turma real nos emuladores: carrega dados-locais/alunos.csv e projetos.csv,
 * cria a turma e um ciclo aberto pelas mesmas operações e regras da aplicação e, se pedido,
 * envia avaliações simuladas por todos os alunos, exceto um, que fica para você avaliar.
 * Nada vai para o Firebase real.
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { DEFAULT_CRITERIA, DEFAULT_RUBRIC, DEFAULT_SETTINGS, parseProjects, parseRoster, simulateEvaluations } from '@avaliaif/shared'
import {
  createClass,
  createCycle,
  getCycle,
  importMembers,
  importProjects,
  listAssignments,
  openCycle,
  saveEvaluation,
} from '../../frontend/src/services/operations.ts'
import { asUser, connect, googleAccount, pool } from './emulator.ts'

const root = resolve(import.meta.dirname, '../..')
const file = (name: string, fallback: string) => resolve(root, process.env[name] ?? fallback)

const runRehearsal = async (simulate: boolean) => {
  const rosterPath = file('ENSAIO_ALUNOS', 'dados-locais/alunos.csv')
  const projectsPath = file('ENSAIO_PROJETOS', 'dados-locais/projetos.csv')
  for (const path of [rosterPath, projectsPath]) {
    if (!existsSync(path)) throw new Error(`Arquivo não encontrado: ${path}. Gere os CSVs em dados-locais/ (veja o README).`)
  }
  const roster = parseRoster(readFileSync(rosterPath, 'utf8'))
  if (roster.invalid.length) throw new Error(`alunos.csv com linhas inválidas: ${roster.invalid.map((item) => item.line).join(', ')}`)
  const people = roster.entries.map((entry) => ({ email: entry.email, name: entry.name || entry.email }))
  const parsed = parseProjects(readFileSync(projectsPath, 'utf8'), people)
  const errors = parsed.issues.filter((issue) => issue.severity === 'error')
  if (errors.length) throw new Error(`projetos.csv com erros:\n${errors.map((issue) => `linha ${issue.line}: ${issue.message}`).join('\n')}`)

  const env = await connect()
  const staffEmail = process.env.ENSAIO_SERVIDOR ?? 'prof@ifsc.edu.br'
  const staff = { uid: await googleAccount(staffEmail), email: staffEmail }
  const staffDb = asUser(env, staff.uid, staffEmail)

  const classId = await createClass(staffDb, staff, {
    name: `Ensaio — ${new Date().toLocaleString('pt-BR')}`,
    campus: '', course: '', subject: 'Ensaio com a turma real', year: new Date().getFullYear(), semester: '',
    description: 'Criada por npm run ensaio nos emuladores. Dados locais, não publicados.',
  })
  await importMembers(staffDb, classId, roster.entries)
  const cycleId = await createCycle(staffDb, classId, {
    title: 'Ensaio da avaliação de projetos',
    description: 'Ciclo de ensaio: avalie os projetos como um aluno avaliaria.',
    settings: DEFAULT_SETTINGS,
    criteria: DEFAULT_CRITERIA,
    rubric: DEFAULT_RUBRIC,
    startAt: new Date(Date.now() - 3600_000),
    endAt: new Date(Date.now() + 7 * 86_400_000),
  })
  await importProjects(staffDb, classId, cycleId, parsed.projects)
  const opened = await openCycle(staffDb, staff, classId, cycleId)

  const sortedEmails = people.map((person) => person.email).sort()
  const reserved = process.env.ENSAIO_ALUNO ?? sortedEmails[0]!
  let submitted = 0
  if (simulate) {
    const assignments = await listAssignments(staffDb, classId, cycleId)
    const cycle = await getCycle(staffDb, classId, cycleId)
    const simulated = simulateEvaluations({
      seed: 2026,
      criteria: cycle.criteria,
      criteriaVersion: cycle.criteriaVersion,
      assignments: assignments.filter((item) => item.participantEmail !== reserved),
    })
    const byStudent = new Map<string, typeof simulated>()
    for (const evaluation of simulated) byStudent.set(evaluation.evaluatorEmail, [...(byStudent.get(evaluation.evaluatorEmail) ?? []), evaluation])
    await pool([...byStudent.entries()], 6, async ([email, evaluations]) => {
      const uid = await googleAccount(email)
      const db = asUser(env, uid, email)
      for (const evaluation of evaluations) {
        await saveEvaluation(db, { uid, email }, classId, cycleId, evaluation.id, { scores: evaluation.scores, feedback: evaluation.feedback, submit: true })
        submitted += 1
      }
    })
  }
  await googleAccount(reserved)
  await env.cleanup()

  const lines = [
    '',
    '=== Ensaio pronto nos emuladores ===',
    `Turma: ${people.length} alunos · ${parsed.projects.length} projetos · ${opened.assignments} avaliações obrigatórias`,
    simulate ? `Avaliações simuladas enviadas: ${submitted}. Pendentes: as de ${reserved}.` : 'Nenhuma avaliação enviada ainda.',
    '',
    'Próximos passos:',
    '  1. npm run dev:emulators  (abre http://localhost:5173)',
    `  2. Entre como aluno: ${reserved} (ou qualquer outro e-mail do alunos.csv)`,
    `  3. Entre como servidor: ${staffEmail} para encerrar, revisar e publicar`,
    'Interface dos emuladores: http://localhost:4000',
    '',
  ]
  process.stdout.write(`${lines.join('\n')}\n`)
}

export { runRehearsal }
