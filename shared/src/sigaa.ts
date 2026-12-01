/**
 * Leitura da página "Participantes" do SIGAA impressa em PDF (Imprimir o selecionado → Salvar como PDF).
 * Cada aluno aparece num cartão com nome em maiúsculas, Curso, Matrícula, Data Matrícula, Usuário e E-mail,
 * em duas colunas por página; um cartão pode continuar na página seguinte, na mesma coluna.
 * O e-mail institucional é derivado do Usuário; o e-mail pessoal do cartão é ignorado.
 */
import { STUDENT_DOMAIN } from './constants.ts'
import type { RosterEntry } from './emails.ts'

/** Trecho de texto posicionado, como o pdf.js entrega (origem no canto inferior esquerdo). */
interface PdfTextItem {
  page: number
  x: number
  y: number
  text: string
  /** Largura da página, para separar as duas colunas. */
  pageWidth: number
}

interface SigaaStudent {
  name: string
  user: string
  studentNumber: string
}

interface SigaaParseResult {
  students: SigaaStudent[]
  /** Quantidade informada no título "Alunos (N)", quando encontrada. */
  declaredCount: number | null
  /** Cartões de aluno sem Usuário, que não podem virar e-mail. */
  withoutUser: string[]
  /** Usuários repetidos no PDF (mantida a primeira ocorrência). */
  duplicates: string[]
}

const LABEL = /^(Curso|Matr[íi]cula|Data Matr[íi]cula|Usu[áa]rio|E-?mail|Departamento|Forma[çc][ãa]o):\s*(.*)$/i
const PAGE_NOISE = [
  /^\d{2}\/\d{2}\/\d{4},? \d{2}:\d{2}/, // data e hora da impressão
  /^SIGAA\b/i,
  /^https?:\/\//i,
  /^\d+\/\d+$/, // número da página
]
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

/** Agrupa os trechos em linhas por coluna; a coluna esquerda de todas as páginas vem antes da direita. */
const columnLines = (items: PdfTextItem[]): string[][] => {
  const columns: Array<Map<string, { page: number; y: number; parts: Array<{ x: number; text: string }> }>> = [new Map(), new Map()]
  for (const item of items) {
    const text = item.text.normalize('NFC').replace(/\s+/g, ' ').trim()
    if (!text) continue
    const column = item.x >= item.pageWidth / 2 ? 1 : 0
    const y = Math.round(item.y)
    const key = `${item.page}:${y}`
    const line = columns[column]!.get(key) ?? { page: item.page, y, parts: [] }
    line.parts.push({ x: item.x, text })
    columns[column]!.set(key, line)
  }
  return columns.map((column) =>
    [...column.values()]
      .sort((a, b) => a.page - b.page || b.y - a.y)
      .map((line) => line.parts.sort((a, b) => a.x - b.x).map((part) => part.text).join(' ').trim())
      .filter((line) => line && !PAGE_NOISE.some((pattern) => pattern.test(line))),
  )
}

const parseSigaaParticipants = (items: PdfTextItem[]): SigaaParseResult => {
  // Linhas de cabeçalho e rodapé que atravessam as colunas (ex.: data à esquerda e título à direita) caem nas duas listas e são filtradas acima.
  const result: SigaaParseResult = { students: [], declaredCount: null, withoutUser: [], duplicates: [] }
  const seen = new Set<string>()

  for (const lines of columnLines(items)) {
    type Card = { nameParts: string[]; kind: 'student' | 'other' | null; user: string; studentNumber: string; field: string | null }
    let card: Card = { nameParts: [], kind: null, user: '', studentNumber: '', field: null }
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
      card = { nameParts: [], kind: null, user: '', studentNumber: '', field: null }
    }

    for (const line of lines) {
      const section = SECTION.exec(line)
      if (section) {
        finish()
        if (/^alunos$/i.test(section[1]!)) result.declaredCount = Number(section[2])
        continue
      }
      const label = LABEL.exec(line)
      if (label) {
        const key = label[1]!.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
        const value = label[2]!.trim()
        if (key === 'curso') card.kind = 'student'
        else if (key === 'departamento' || key === 'formacao') card.kind = card.kind ?? 'other'
        else if (key === 'matricula') { card.kind = 'student'; card.studentNumber = value }
        else if (key === 'usuario') card.user = value
        card.field = value ? null : key
        if (key === 'curso') card.field = 'curso'
        continue
      }
      // Nome em maiúsculas: abre um cartão novo depois de um cartão já identificado, ou continua o nome quebrado em linhas.
      if (isNameLine(line) && card.field !== 'curso') {
        if (card.kind !== null || card.user) finish()
        if (card.field === null) {
          card.nameParts.push(line)
          continue
        }
      }
      // Valor que o SIGAA quebrou para a linha seguinte ao rótulo.
      if (card.field === 'usuario' && !card.user) { card.user = line; card.field = null }
      else if (card.field === 'matricula' && !card.studentNumber) { card.studentNumber = line; card.field = null }
      else if (card.field === 'email') card.field = null
    }
    finish()
  }
  result.students.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  return result
}

/** Converte os alunos lidos do SIGAA em entradas da turma, com e-mail usuário@aluno.ifsc.edu.br. */
const sigaaRosterEntries = (students: SigaaStudent[]): RosterEntry[] =>
  students.map((student) => ({ email: `${student.user}@${STUDENT_DOMAIN}`, name: student.name, studentNumber: student.studentNumber }))

export { parseSigaaParticipants, sigaaRosterEntries, titleCase as sigaaTitleCase }
export type { PdfTextItem, SigaaStudent, SigaaParseResult }
