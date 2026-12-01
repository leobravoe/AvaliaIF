import { MAX_CATEGORY_LENGTH, MAX_PROJECT_MEMBERS, projectCategory } from './constants.ts'
import { slugify } from './cycle.ts'
import { normalizeEmail } from './emails.ts'

interface RosterPerson {
  email: string
  name: string
}

interface ImportedMember {
  email: string
  name: string
  /** Texto original da planilha. */
  source: string
  /** Verdadeiro quando o nome foi associado por semelhança, não por igualdade. */
  approximate: boolean
}

interface ImportedProject {
  line: number
  id: string
  title: string
  teamName: string
  /** Categoria informada na planilha; vazia vira "Projetos". */
  category: string
  order: number
  description: string
  repositoryUrl: string
  applicationUrl: string
  videoUrl: string
  members: ImportedMember[]
}

interface ProjectImportIssue {
  line: number
  severity: 'error' | 'warning'
  message: string
}

interface ProjectImportResult {
  projects: ImportedProject[]
  issues: ProjectImportIssue[]
}

/**
 * Lê texto delimitado (vírgula, ponto e vírgula ou tabulação) com campos entre aspas que podem
 * conter quebras de linha — o formato copiado de planilhas do Google, Excel ou LibreOffice.
 */
const parseDelimited = (text: string): Array<{ line: number; cells: string[] }> => {
  const clean = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n')
  const firstLine = clean.split('\n').find((line) => line.trim() !== '') ?? ''
  const separator = firstLine.includes('\t') ? '\t' : firstLine.includes(';') ? ';' : ','
  const rows: Array<{ line: number; cells: string[] }> = []
  let cells: string[] = []
  let cell = ''
  let quoted = false
  let line = 1
  let rowLine = 1
  const endRow = () => {
    cells.push(cell)
    if (cells.some((value) => value.trim() !== '')) rows.push({ line: rowLine, cells: cells.map((value) => value.trim()) })
    cells = []
    cell = ''
    rowLine = line
  }
  for (let i = 0; i < clean.length; i += 1) {
    const char = clean[i]!
    if (quoted) {
      if (char === '"' && clean[i + 1] === '"') {
        cell += '"'
        i += 1
      } else if (char === '"') {
        quoted = false
      } else {
        if (char === '\n') line += 1
        cell += char
      }
    } else if (char === '"' && cell.trim() === '') {
      quoted = true
      cell = ''
    } else if (char === separator) {
      cells.push(cell)
      cell = ''
    } else if (char === '\n') {
      line += 1
      endRow()
    } else {
      cell += char
    }
  }
  endRow()
  return rows
}

const simplify = (value: string): string =>
  value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()

const CONNECTORS = new Set(['de', 'da', 'do', 'das', 'dos', 'e'])

const tokens = (value: string): string[] => simplify(value).split(' ').filter((token) => token && !CONNECTORS.has(token))

const distance = (a: string, b: string): number => {
  const previous = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i += 1) {
    let diagonal = previous[0]!
    previous[0] = i
    for (let j = 1; j <= b.length; j += 1) {
      const above = previous[j]!
      previous[j] = Math.min(previous[j]! + 1, previous[j - 1]! + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1))
      diagonal = above
    }
  }
  return previous[b.length]!
}

/** Tolera erros de digitação: até 1 letra em palavras curtas e 2 nas longas. */
const similarToken = (a: string, b: string): boolean =>
  a === b || (Math.min(a.length, b.length) >= 4 && distance(a, b) <= (Math.min(a.length, b.length) >= 7 ? 2 : 1))

/**
 * Procura o aluno que a pessoa provavelmente quis digitar, para sugerir a correção. Exige o mesmo
 * primeiro nome (com tolerância a erro de digitação) e que as demais palavras existam no nome
 * cadastrado. A importação só aceita nomes iguais ao cadastro; esta busca serve apenas de dica.
 */
const matchByName = (typed: string, roster: RosterPerson[]): { person: RosterPerson; exact: boolean } | null => {
  const wanted = tokens(typed)
  if (wanted.length === 0) return null
  const exact = roster.filter((person) => simplify(person.name) === simplify(typed))
  if (exact.length === 1) return { person: exact[0]!, exact: true }
  const scored = roster
    .map((person) => {
      const have = tokens(person.name)
      if (!have[0] || !similarToken(wanted[0]!, have[0])) return { person, score: 0 }
      const rest = wanted.slice(1)
      const found = rest.filter((token) => have.slice(1).some((candidate) => similarToken(token, candidate))).length
      return { person, score: rest.length === 0 ? 0.5 : (1 + found) / wanted.length }
    })
    .filter((item) => item.score >= 0.6)
    .sort((a, b) => b.score - a.score)
  if (scored.length === 0) return null
  if (scored.length > 1 && scored[1]!.score === scored[0]!.score) return null
  return { person: scored[0]!.person, exact: false }
}

const HEADERS: Record<string, string[]> = {
  title: ['titulo', 'projeto', 'nome do projeto', 'title'],
  teamName: ['equipe', 'grupo', 'time', 'team', 'equipes', 'grupos'],
  category: ['categoria', 'categorias', 'category', 'tipo', 'area', 'modalidade'],
  order: ['ordem', 'order'],
  members: ['integrantes', 'membros', 'alunos', 'members', 'nome', 'nomes', 'participantes', 'componentes'],
  description: ['descricao', 'description'],
  repositoryUrl: ['repositorio', 'link do repositorio', 'github'],
  applicationUrl: ['aplicacao', 'link da aplicacao', 'app'],
  videoUrl: ['video', 'link do video'],
}

/** "Grupo A - Old Kiri" vira equipe "Grupo A" e título "Old Kiri". */
const splitGroupTitle = (value: string): { teamName: string; title: string } => {
  const match = value.match(/^\s*((?:grupo|equipe|time)\s+\S+)\s*[-–—:]\s*(.+)$/i)
  return match ? { teamName: match[1]!.trim(), title: match[2]!.trim() } : { teamName: '', title: value.trim() }
}

/** Títulos de coluna comuns em planilhas de grupos; uma linha só com eles é cabeçalho, não projeto. */
const PASTE_HEADER_WORDS = new Set([
  'grupo', 'grupos', 'equipe', 'equipes', 'time', 'times', 'projeto', 'projetos', 'trabalho', 'trabalhos',
  'nome do trabalho', 'nome dos trabalhos', 'nome do projeto', 'nome dos projetos', 'grupos e nome dos trabalhos',
  'titulo', 'tema', 'integrantes', 'membros', 'alunos', 'nome', 'nomes', 'participantes', 'componentes',
  'categoria', 'categorias',
])

const RESERVED_GROUP = /^(grupo|equipe|time)\s+\S+$/i

/**
 * Linhas de planilha com cabeçalho reconhecido: as linhas cuja célula do grupo está vazia (célula
 * mesclada copiada) completam os integrantes do grupo anterior, e linhas reservadas ("Grupo I" sem
 * título nem nomes) são descartadas.
 */
const headerRows = (rows: Array<{ line: number; cells: string[] }>, groupColumn: number, membersColumn: number): Array<{ line: number; cells: string[] }> => {
  const result: Array<{ line: number; cells: string[] }> = []
  for (const row of rows) {
    const group = row.cells[groupColumn]?.trim() ?? ''
    const names = membersColumn >= 0 ? row.cells[membersColumn]?.trim() ?? '' : ''
    const previous = result[result.length - 1]
    if (!group && previous && membersColumn >= 0) {
      if (names) previous.cells[membersColumn] = [previous.cells[membersColumn], names].filter(Boolean).join('\n')
      continue
    }
    result.push({ line: row.line, cells: [...row.cells] })
  }
  return result.filter((row) => (membersColumn >= 0 && row.cells[membersColumn]?.trim()) || !RESERVED_GROUP.test(row.cells[groupColumn]?.trim() ?? ''))
}

/**
 * Normaliza linhas coladas de planilha sem cabeçalho reconhecido para [grupo/título, integrantes]:
 * descarta as linhas de título no início, junta nomes em células vizinhas da mesma linha e anexa
 * ao grupo anterior as linhas com a primeira célula vazia (células mescladas copiadas).
 */
const pastedRows = (rows: Array<{ line: number; cells: string[] }>): Array<{ line: number; cells: string[] }> => {
  let start = 0
  while (start < rows.length && rows[start]!.cells.filter(Boolean).every((cell) => PASTE_HEADER_WORDS.has(simplify(cell)))) start += 1
  const result: Array<{ line: number; cells: string[] }> = []
  for (const row of rows.slice(start)) {
    const [first = '', ...rest] = row.cells
    const names = rest.filter(Boolean).join('\n')
    const previous = result[result.length - 1]
    if (!first && previous) {
      if (names) previous.cells[1] = [previous.cells[1], names].filter(Boolean).join('\n')
      continue
    }
    result.push({ line: row.line, cells: [first, names] })
  }
  // "Grupo I" sem título nem nomes é uma linha reservada da planilha, não um projeto.
  return result.filter((row) => row.cells[1] || !RESERVED_GROUP.test(row.cells[0]!.trim()))
}

const uniqueId = (title: string, used: Set<string>): string => {
  const base = slugify(title).slice(0, 36) || 'projeto'
  let id = base
  for (let n = 2; used.has(id); n += 1) id = `${base}-${n}`
  used.add(id)
  return id
}

/**
 * Lê projetos de um CSV com cabeçalho (titulo, equipe, ordem, integrantes, …) ou de duas colunas
 * coladas de uma planilha ("Grupo A - Título" e a lista de nomes). Integrantes podem ser e-mails
 * ou nomes, separados por quebra de linha, ponto e vírgula ou barra vertical.
 */
const parseProjects = (text: string, roster: RosterPerson[], existingIds: Iterable<string> = []): ProjectImportResult => {
  const rows = parseDelimited(text)
  const issues: ProjectImportIssue[] = []
  const projects: ImportedProject[] = []
  if (rows.length === 0) return { projects, issues }

  const header = rows[0]!.cells.map(simplify)
  const column = (key: string) => header.findIndex((cell) => HEADERS[key]!.includes(cell))
  // Cabeçalho reconhecido: coluna de título, ou de grupo com a de integrantes ("Grupo | Nome | Categoria").
  const hasHeader = column('title') >= 0 || (column('teamName') >= 0 && column('members') >= 0)
  const columns: Record<string, number> = hasHeader
    ? Object.fromEntries(Object.keys(HEADERS).map((key) => [key, column(key)]))
    : { title: 0, members: 1, teamName: -1, category: -1, order: -1, description: -1, repositoryUrl: -1, applicationUrl: -1, videoUrl: -1 }
  const dataRows = hasHeader
    ? headerRows(rows.slice(1), columns.title! >= 0 ? columns.title! : columns.teamName!, columns.members!)
    : pastedRows(rows)
  const byEmail = new Map(roster.map((person) => [normalizeEmail(person.email), person]))
  const usedIds = new Set(existingIds)
  const memberOf = new Map<string, string>()

  for (const [index, row] of dataRows.entries()) {
    const get = (key: string) => (columns[key]! >= 0 ? row.cells[columns[key]!] ?? '' : '')
    let title = get('title')
    let teamName = get('teamName')
    if (!title) ({ teamName, title } = splitGroupTitle(teamName))
    else if (!teamName) ({ teamName, title } = splitGroupTitle(title))
    if (!title) {
      issues.push({ line: row.line, severity: 'error', message: 'Linha sem título de projeto.' })
      continue
    }
    const members: ImportedMember[] = []
    for (const raw of get('members').split(/[\n;|]+/).map((value) => value.trim()).filter(Boolean)) {
      if (raw.includes('@')) {
        const person = byEmail.get(normalizeEmail(raw))
        if (person) members.push({ email: normalizeEmail(person.email), name: person.name, source: raw, approximate: false })
        else issues.push({ line: row.line, severity: 'error', message: `${raw} não está entre os alunos ativos da turma.` })
        continue
      }
      // O nome precisa ser igual ao cadastro; só acentos, maiúsculas, pontuação e espaços são desconsiderados.
      const same = roster.filter((person) => simplify(person.name) === simplify(raw))
      if (same.length === 1) {
        members.push({ email: normalizeEmail(same[0]!.email), name: same[0]!.name, source: raw, approximate: false })
        continue
      }
      if (same.length > 1) {
        issues.push({ line: row.line, severity: 'error', message: `"${raw}": há mais de um aluno com esse nome na turma. Use o e-mail institucional no lugar do nome.` })
        continue
      }
      const suggestion = matchByName(raw, roster)
      issues.push({
        line: row.line,
        severity: 'error',
        message: suggestion
          ? `"${raw}" não está na turma com esse nome. No cadastro: "${suggestion.person.name}". Corrija a planilha.`
          : `"${raw}" não está entre os alunos ativos da turma.`,
      })
    }
    if (!get('members').trim()) issues.push({ line: row.line, severity: 'warning', message: `"${title}" está sem integrantes.` })
    const unique = members.filter((member, i) => members.findIndex((other) => other.email === member.email) === i)
    for (const member of unique) {
      const other = memberOf.get(member.email)
      if (other) issues.push({ line: row.line, severity: 'warning', message: `${member.name} também integra "${other}".` })
      else memberOf.set(member.email, title)
    }
    if (unique.length > MAX_PROJECT_MEMBERS) issues.push({ line: row.line, severity: 'error', message: `Mais de ${MAX_PROJECT_MEMBERS} integrantes.` })
    const order = Number.parseInt(get('order'), 10)
    projects.push({
      line: row.line,
      id: uniqueId(title, usedIds),
      title,
      teamName,
      category: get('category').trim().slice(0, MAX_CATEGORY_LENGTH),
      order: Number.isFinite(order) ? order : index + 1,
      description: get('description'),
      repositoryUrl: get('repositoryUrl'),
      applicationUrl: get('applicationUrl'),
      videoUrl: get('videoUrl'),
      members: unique,
    })
  }
  for (const project of projects) {
    for (const key of ['repositoryUrl', 'applicationUrl', 'videoUrl'] as const) {
      if (project[key] && !/^https:\/\/\S+$/.test(project[key])) {
        issues.push({ line: project.line, severity: 'error', message: `${project.title}: link "${project[key]}" deve começar com https://.` })
      }
    }
  }
  return { projects, issues }
}

interface ExistingProject {
  id: string
  title: string
  teamName: string
}

interface ProjectSyncPlan {
  /** Para cada projeto importado (na mesma ordem), o id do projeto existente que ele substitui. */
  targets: Array<{ id: string; existing: boolean }>
  /** Projetos cadastrados que não estão na lista. */
  missing: ExistingProject[]
}

const key = (value: string) => simplify(value)

/**
 * Decide o que a reimportação faz: cada linha atualiza o projeto de mesmo título ou, se o título
 * mudou, o de mesma equipe; o que sobrar no ciclo e não estiver na lista é listado em `missing`.
 * Assim, reimportar a planilha corrigida deixa o ciclo exatamente igual a ela.
 */
const planProjectSync = (existing: ExistingProject[], imported: Array<{ id: string; title: string; teamName: string }>): ProjectSyncPlan => {
  const free = new Map(existing.map((project) => [project.id, project]))
  const take = (predicate: (project: ExistingProject) => boolean) => {
    const found = [...free.values()].filter(predicate)
    if (found.length !== 1) return null
    free.delete(found[0]!.id)
    return found[0]!
  }
  const targets: Array<{ id: string; existing: boolean } | null> = imported.map(() => null)
  imported.forEach((item, i) => {
    const match = take((project) => key(project.title) === key(item.title))
    if (match) targets[i] = { id: match.id, existing: true }
  })
  imported.forEach((item, i) => {
    if (targets[i] || !item.teamName) return
    const match = take((project) => project.teamName !== '' && key(project.teamName) === key(item.teamName))
    if (match) targets[i] = { id: match.id, existing: true }
  })
  const used = new Set([...existing.map((project) => project.id)])
  const result = targets.map((target, i) => {
    if (target) return target
    let id = imported[i]!.id
    for (let n = 2; used.has(id); n += 1) id = `${imported[i]!.id}-${n}`
    used.add(id)
    return { id, existing: false }
  })
  return { targets: result, missing: [...free.values()] }
}

/** CSV de projetos no formato aceito pela importação, com integrantes por e-mail. */
const projectsToCsv = (projects: Array<{ title: string; teamName: string; category?: string; order: number; memberEmails: string[] }>): string => {
  const quote = (value: string) => (/[",\n;]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value)
  const lines = projects.map((project) => [quote(project.title), quote(project.teamName), quote(projectCategory(project)), String(project.order), quote(project.memberEmails.join(';'))].join(','))
  return ['titulo,equipe,categoria,ordem,integrantes', ...lines].join('\r\n') + '\r\n'
}

export { parseDelimited, parseProjects, matchByName, projectsToCsv, splitGroupTitle, planProjectSync }
export type { ExistingProject, ProjectSyncPlan, RosterPerson, ImportedMember, ImportedProject, ProjectImportIssue, ProjectImportResult }
