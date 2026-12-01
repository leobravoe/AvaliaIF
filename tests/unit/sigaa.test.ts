import { describe, expect, it } from 'vitest'
import { type PdfTextItem, parseRoster, parseSigaaParticipants, sigaaRosterEntries } from '@avaliaif/shared'

/** Monta trechos como o pdf.js entrega: cada linha é [x, texto], descendo 13 pontos por linha. */
const page = (n: number, left: Array<string | [string, string]>, right: Array<string | [string, string]> = [], top = 800): PdfTextItem[] => {
  const items: PdfTextItem[] = [
    { page: n, x: 24, y: 819, text: '01/12/2026, 10:11', pageWidth: 595 },
    { page: n, x: 229, y: 819, text: 'SIGAA - Sistema Integrado de Gestão de Atividades Acadêmicas', pageWidth: 595 },
    { page: n, x: 24, y: 16, text: 'https://sigaa.ifsc.edu.br/sigaa/ava/participantes.jsf', pageWidth: 595 },
    { page: n, x: 560, y: 16, text: `${n}/2`, pageWidth: 595 },
  ]
  const push = (lines: Array<string | [string, string]>, x: number) => lines.forEach((line, index) => {
    const y = top - index * 13
    if (typeof line === 'string') items.push({ page: n, x, y, text: line, pageWidth: 595 })
    else {
      items.push({ page: n, x, y, text: line[0], pageWidth: 595 })
      items.push({ page: n, x: x + 50, y, text: line[1], pageWidth: 595 })
    }
  })
  push(left, 82)
  push(right, 371)
  return items
}

const card = (name: string[], user: string, number: string): Array<string | [string, string]> => [
  ...name,
  ['Curso:', 'TÉCNICO EM'], 'INFORMÁTICA [533]/GAS',
  ['Matrícula:', number],
  ['Data Matrícula:', '23-07-2026'],
  ['Usuário:', user],
  'E-mail:', 'pessoal@exemplo.com',
]

describe('importação do SIGAA', () => {
  it('lê os alunos das duas colunas, ignora professores e e-mails pessoais e continua cartões na página seguinte', () => {
    const items = [
      ...page(1, [
        'Professores (1)',
        'FULANO PROFESSOR', ['Departamento:', 'COORDENADORIA'], ['Formação:', 'MESTRADO'], ['Usuário:', 'fulano.prof'], ['E-Mail:', 'fulano.prof@ifsc.edu.br'],
        'Professor de informática no Instituto Federal.',
        'Alunos (4)',
        ...card(['ANA DA SILVA SOUZA'], 'ana.s01', '2026001'),
        // Cartão que continua na página 2.
        'CARLOS DE OLIVEIRA', ['Curso:', 'TÉCNICO EM INFORMÁTICA'], '[533]/GAS', ['Matrícula:', '2026003'],
      ], [
        // Nome quebrado em duas linhas e usuário na linha seguinte ao rótulo.
        'BRUNO HENRIQUE DOS', 'SANTOS', ['Curso:', 'TÉCNICO EM'], 'INFORMÁTICA [533]/GAS', ['Matrícula:', '2026002'], ['Data Matrícula:', '23-07-2026'], 'Usuário:', 'bruno.hs02', 'E-mail:', 'bruno@exemplo.com',
      ]),
      ...page(2, [
        ['Data Matrícula:', '23-07-2026'], ['Usuário:', 'Carlos.O03'], ['E-mail:', 'carlos@exemplo.com'],
        // Mesmo usuário repetido: entra uma vez.
        ...card(['ANA DA SILVA SOUZA'], 'ana.s01', '2026001'),
      ], [
        ...card(['DÉBORA ÁVILA E CUNHA'], 'debora.ac04', '2026004'),
      ]),
    ]
    const result = parseSigaaParticipants(items)
    expect(result.declaredCount).toBe(4)
    expect(result.students).toEqual([
      { name: 'Ana da Silva Souza', user: 'ana.s01', studentNumber: '2026001' },
      { name: 'Bruno Henrique dos Santos', user: 'bruno.hs02', studentNumber: '2026002' },
      { name: 'Carlos de Oliveira', user: 'carlos.o03', studentNumber: '2026003' },
      { name: 'Débora Ávila e Cunha', user: 'debora.ac04', studentNumber: '2026004' },
    ])
    expect(result.duplicates).toEqual(['ana.s01'])
    expect(result.withoutUser).toEqual([])

    const entries = sigaaRosterEntries(result.students)
    expect(entries.map((entry) => entry.email)).toEqual(['ana.s01@aluno.ifsc.edu.br', 'bruno.hs02@aluno.ifsc.edu.br', 'carlos.o03@aluno.ifsc.edu.br', 'debora.ac04@aluno.ifsc.edu.br'])
    // As entradas passam pela mesma validação da importação por CSV.
    const csv = ['email,nome,matricula', ...entries.map((entry) => `${entry.email},${entry.name},${entry.studentNumber}`)].join('\n')
    expect(parseRoster(csv).entries).toEqual(entries)
  })

  it('aponta cartões sem usuário e PDFs que não são da página de participantes', () => {
    const result = parseSigaaParticipants(page(1, ['Alunos (1)', 'ALUNO SEM USUARIO', ['Curso:', 'TÉCNICO'], ['Matrícula:', '1'], 'Usuário:', 'E-mail:']))
    expect(result.students).toEqual([])
    expect(result.withoutUser).toEqual(['Aluno Sem Usuario'])
    expect(parseSigaaParticipants(page(1, ['Relatório qualquer', 'texto sem cartões'])).declaredCount).toBeNull()
  })
})
