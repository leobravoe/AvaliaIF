import { STAFF_DOMAIN, STUDENT_DOMAIN } from './constants.ts'
import type { Role } from './types.ts'

const EMAIL_PATTERN = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/

const normalizeEmail = (value: string): string => value.trim().toLowerCase()

const domainOf = (email: string): string => normalizeEmail(email).split('@')[1] ?? ''

/**
 * Perfil derivado do domínio exato de um e-mail verificado. Um domínio parecido
 * (ex.: ifsc.edu.br.exemplo.com ou aluno-ifsc.edu.br) não recebe perfil.
 */
const roleForEmail = (email: string | null | undefined, verified: boolean): Role | null => {
  if (!email || !verified) return null
  const normalized = normalizeEmail(email)
  if (!EMAIL_PATTERN.test(normalized)) return null
  const domain = domainOf(normalized)
  if (domain === STAFF_DOMAIN) return 'staff'
  if (domain === STUDENT_DOMAIN) return 'student'
  return null
}

const isStaffEmail = (email: string): boolean => {
  const normalized = normalizeEmail(email)
  return EMAIL_PATTERN.test(normalized) && domainOf(normalized) === STAFF_DOMAIN
}

const isStudentEmail = (email: string): boolean => {
  const normalized = normalizeEmail(email)
  return EMAIL_PATTERN.test(normalized) && domainOf(normalized) === STUDENT_DOMAIN
}

interface RosterEntry {
  email: string
  name: string
  studentNumber: string
}

interface RosterParseResult {
  entries: RosterEntry[]
  invalid: Array<{ line: number; value: string; reason: string }>
  duplicates: string[]
}

/** Divide uma linha CSV respeitando aspas e o separador detectado (vírgula ou ponto e vírgula). */
const splitCsvLine = (line: string, separator: string): string[] => {
  const cells: string[] = []
  let current = ''
  let quoted = false
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i]
    if (quoted) {
      if (char === '"' && line[i + 1] === '"') {
        current += '"'
        i += 1
      } else if (char === '"') {
        quoted = false
      } else {
        current += char
      }
    } else if (char === '"') {
      quoted = true
    } else if (char === separator) {
      cells.push(current.trim())
      current = ''
    } else {
      current += char
    }
  }
  cells.push(current.trim())
  return cells
}

const HEADER_ALIASES: Record<keyof RosterEntry, string[]> = {
  email: ['email', 'e-mail', 'mail', 'correio'],
  name: ['nome', 'name', 'aluno', 'estudante'],
  studentNumber: ['matricula', 'matrícula', 'registro', 'ra', 'id'],
}

const simplify = (value: string): string =>
  value.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()

/**
 * Lê uma lista colada (um e-mail por linha, ou separados por vírgula/ponto e vírgula/espaço)
 * ou um CSV com cabeçalho. Retorna entradas únicas por e-mail normalizado.
 */
const parseRoster = (text: string): RosterParseResult => {
  const clean = text.replace(/^﻿/, '')
  const lines = clean.split(/\r?\n/).map((line) => line.trim())
  const nonEmpty = lines.map((value, index) => ({ value, line: index + 1 })).filter((item) => item.value !== '')
  const result: RosterParseResult = { entries: [], invalid: [], duplicates: [] }
  if (nonEmpty.length === 0) return result

  const first = nonEmpty[0]!.value
  const separator = first.includes(';') ? ';' : ','
  const headerCells = splitCsvLine(first, separator).map(simplify)
  const findColumn = (key: keyof RosterEntry): number =>
    headerCells.findIndex((cell) => HEADER_ALIASES[key].includes(cell))
  const emailColumn = findColumn('email')
  const hasHeader = emailColumn >= 0
  const seen = new Set<string>()

  const pushEntry = (entry: RosterEntry, line: number, raw: string): void => {
    const email = normalizeEmail(entry.email)
    if (!isStudentEmail(email)) {
      result.invalid.push({ line, value: raw, reason: `Use um e-mail @${STUDENT_DOMAIN} válido.` })
      return
    }
    if (seen.has(email)) {
      result.duplicates.push(email)
      return
    }
    seen.add(email)
    result.entries.push({ email, name: entry.name.trim(), studentNumber: entry.studentNumber.trim() })
  }

  if (hasHeader) {
    const nameColumn = findColumn('name')
    const numberColumn = findColumn('studentNumber')
    for (const { value, line } of nonEmpty.slice(1)) {
      const cells = splitCsvLine(value, separator)
      pushEntry(
        {
          email: cells[emailColumn] ?? '',
          name: nameColumn >= 0 ? (cells[nameColumn] ?? '') : '',
          studentNumber: numberColumn >= 0 ? (cells[numberColumn] ?? '') : '',
        },
        line,
        value,
      )
    }
    return result
  }

  for (const { value, line } of nonEmpty) {
    const tokens = value.split(/[\s,;]+/).filter(Boolean)
    const emails = tokens.filter((token) => token.includes('@'))
    if (emails.length === 0) {
      result.invalid.push({ line, value, reason: 'Nenhum e-mail encontrado.' })
      continue
    }
    if (emails.length === 1 && tokens.length > 1) {
      const name = tokens.filter((token) => !token.includes('@')).join(' ')
      pushEntry({ email: emails[0]!, name, studentNumber: '' }, line, value)
      continue
    }
    for (const email of emails) pushEntry({ email, name: '', studentNumber: '' }, line, value)
  }
  return result
}

interface ExistingMember {
  email: string
  name: string
  studentNumber: string
  status: 'active' | 'removed'
}

interface RosterSyncPlan {
  added: RosterEntry[]
  updated: RosterEntry[]
  reactivated: RosterEntry[]
  unchanged: RosterEntry[]
  /** Alunos ativos que não estão na lista; só são removidos quando a sincronização é pedida. */
  missing: ExistingMember[]
}

/** Compara a lista importada com a turma. Mantém nome e matrícula atuais quando a lista vem sem eles. */
const planRosterSync = (existing: ExistingMember[], entries: RosterEntry[]): RosterSyncPlan => {
  const current = new Map(existing.map((member) => [normalizeEmail(member.email), member]))
  const plan: RosterSyncPlan = { added: [], updated: [], reactivated: [], unchanged: [], missing: [] }
  const listed = new Set<string>()
  for (const raw of entries) {
    const email = normalizeEmail(raw.email)
    listed.add(email)
    const member = current.get(email)
    const entry = { email, name: raw.name || member?.name || '', studentNumber: raw.studentNumber || member?.studentNumber || '' }
    if (!member) plan.added.push(entry)
    else if (member.status === 'removed') plan.reactivated.push(entry)
    else if (member.name !== entry.name || member.studentNumber !== entry.studentNumber) plan.updated.push(entry)
    else plan.unchanged.push(entry)
  }
  plan.missing = existing.filter((member) => member.status === 'active' && !listed.has(normalizeEmail(member.email)))
  return plan
}

export { isStaffEmail, planRosterSync, normalizeEmail, domainOf, roleForEmail, isStudentEmail, parseRoster, splitCsvLine }
export type { RosterEntry, RosterParseResult, ExistingMember, RosterSyncPlan }
