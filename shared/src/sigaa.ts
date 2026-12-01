/**
 * Leitura da lista de participantes do SIGAA copiada da página (selecionar a lista → Ctrl+C) e
 * colada no AvaliaIF. Cada aluno aparece num cartão com nome em maiúsculas, Curso, Matrícula,
 * Data Matrícula, Usuário e E-mail; o SIGAA mostra dois cartões por linha, que chegam no texto
 * copiado separados por tabulação. O e-mail institucional é derivado do Usuário; o e-mail pessoal
 * do cartão é ignorado.
 */
import { STUDENT_DOMAIN } from './constants.ts'
import type { RosterEntry } from './emails.ts'

interface SigaaStudent {
  name: string
  user: string
  studentNumber: string
}

interface SigaaParseResult {
  students: SigaaStudent[]
  /** Quantidade informada no título "Alunos (N)", quando ele foi copiado. */
  declaredCount: number | null
  /** Cartões de aluno sem Usuário, que não podem virar e-mail. */
  withoutUser: string[]
  /** Usuários repetidos no texto (mantida a primeira ocorrência). */
  duplicates: string[]
}

const LABEL = /^(Curso|Matr[íi]cula|Data Matr[íi]cula|Usu[áa]rio|E-?mail|Departamento|Forma[çc][ãa]o):\s*(.*)$/i
const SECTION = /^(Alunos|Professores|Docentes|Monitores|Tutores)\s*\((\d+)\)\s*$/i
const LOWER_WORDS = new Set(['da', 'das', 'de', 'do', 'dos', 'e'])

/** "MARIA DA SILVA" → "Maria da Silva". */
const titleCase = (value: string): string =>
  value
    .toLocaleLowerCase('pt-BR')
    .split(/\s+/)
    .filter(Boolean)
    .map((word, index) => (index > 0 && LOWER_WORDS.has(word) ? word : word.charAt(0).toLocaleUpperCase('pt-BR') + word.slice(1)))
    .join(' ')

const isNameLine = (line: string): boolean =>
  /\p{Lu}/u.test(line) && line === line.toLocaleUpperCase('pt-BR') && !/[:@\d[\]/]/.test(line)

const labelKey = (label: string) => label.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace('-', '')

/** Texto copiado do SIGAA → linhas sem espaços extras; tabulações (cartões lado a lado) viram quebras. */
const sigaaLines = (text: string): string[] =>
  text
    .normalize('NFC')
    .replace(/ /g, ' ')
    .split(/\r?\n|\t/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    // A foto do cartão copia o texto "Usuário On-Line/Off-Line no SIGAA" antes do nome, e o nome
    // termina com a situação entre parênteses; nenhum dos dois faz parte do nome.
    .map((line) => line.replace(/^Usu[áa]rio\s+(On|Off)[- ]?Line\s+no\s+SIGAA\s*/i, ''))
    .map((line) => (line.includes(':') || SECTION.test(line) ? line : line.replace(/\s*\([^)]*\)\s*$/, '')))
    .filter((line) => line && !/^Enviar mensagem$/i.test(line))

/** Reconhece um texto copiado da página Participantes (tem cartões com Matrícula e Usuário). */
const looksLikeSigaa = (text: string): boolean => /Matr[íi]cula:/i.test(text) && /Usu[áa]rio:/i.test(text)

const parseSigaaText = (text: string): SigaaParseResult => {
  const result: SigaaParseResult = { students: [], declaredCount: null, withoutUser: [], duplicates: [] }
  const seen = new Set<string>()
  type Card = { nameParts: string[]; kind: 'student' | 'other' | null; user: string; studentNumber: string; awaiting: string | null }
  const empty = (): Card => ({ nameParts: [], kind: null, user: '', studentNumber: '', awaiting: null })
  let card = empty()
  const finish = () => {
    if (card.kind === 'student') {
      const name = titleCase(card.nameParts.join(' '))
      const user = card.user.trim().toLowerCase()
      if (!user) result.withoutUser.push(name || '(sem nome)')
      else if (seen.has(user)) result.duplicates.push(user)
      else {
        seen.add(user)
        result.students.push({ name, user, studentNumber: card.studentNumber.trim() })
      }
    }
    card = empty()
  }
  const assign = (key: string, value: string) => {
    if (key === 'curso') card.kind = 'student'
    else if (key === 'departamento' || key === 'formacao') card.kind = card.kind ?? 'other'
    else if (key === 'matricula') { card.kind = 'student'; card.studentNumber = value }
    else if (key === 'usuario') card.user = value
  }

  for (const line of sigaaLines(text)) {
    const section = SECTION.exec(line)
    if (section) {
      finish()
      if (/^alunos$/i.test(section[1]!)) result.declaredCount = Number(section[2])
      continue
    }
    const label = LABEL.exec(line)
    if (label) {
      const key = labelKey(label[1]!)
      const value = label[2]!.trim()
      assign(key, value)
      // Sem valor na mesma linha, o valor vem na próxima (rótulo e valor em células separadas).
      card.awaiting = value ? null : key
      continue
    }
    if (card.awaiting) {
      if (card.awaiting === 'matricula') card.studentNumber = line
      else if (card.awaiting === 'usuario') card.user = line
      // O curso pode ocupar mais de uma linha; os demais valores, uma.
      if (card.awaiting !== 'curso') card.awaiting = null
      continue
    }
    // Nome em maiúsculas: abre um cartão novo depois de um cartão já identificado, ou continua o nome quebrado.
    if (isNameLine(line)) {
      if (card.kind !== null || card.user) finish()
      card.nameParts.push(line)
    }
  }
  finish()
  result.students.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  return result
}

/** Converte os alunos lidos do SIGAA em entradas da turma, com e-mail usuário@aluno.ifsc.edu.br. */
const sigaaRosterEntries = (students: SigaaStudent[]): RosterEntry[] =>
  students.map((student) => ({ email: `${student.user}@${STUDENT_DOMAIN}`, name: student.name, studentNumber: student.studentNumber }))

export { parseSigaaText, looksLikeSigaa, sigaaRosterEntries, titleCase as sigaaTitleCase }
export type { SigaaStudent, SigaaParseResult }
