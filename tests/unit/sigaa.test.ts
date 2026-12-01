import { describe, expect, it } from 'vitest'
import { looksLikeSigaa, parseRoster, parseSigaaText, sigaaRosterEntries } from '@avaliaif/shared'

/**
 * Texto no formato copiado da página Participantes do SIGAA (nomes fictícios): o nome vem depois
 * do texto da foto ("Usuário Off-Line no SIGAA") e com a situação entre parênteses; dois cartões
 * por linha chegam separados por tabulação; cada cartão termina com "Enviar Mensagem".
 */
const card = (name: string, user: string, number: string, separateCells = false) => [
  `\tUsuário Off-Line no SIGAA ${name}(Ativo)`,
  'Curso: TÉCNICO EM INFORMÁTICA [533]/GAS',
  separateCells ? `Matrícula:\t${number}` : `Matrícula: ${number}`,
  'Data Matrícula: 23-07-2026',
  separateCells ? `Usuário:\t${user}` : `Usuário: ${user}`,
  'E-mail: pessoal@exemplo.com',
]

const copied = [
  'Professores (1)',
  '\tUsuário On-Line no SIGAA FULANO PROFESSOR',
  'Departamento: COORDENADORIA DE ENSINO - GAS',
  'Formação: MESTRADO',
  'Usuário: fulano.prof',
  'E-Mail: fulano.prof@ifsc.edu.br',
  'Enviar Mensagem',
  'Professor de informática no Instituto Federal (IFSC).\tEnviar Mensagem',
  '',
  'Alunos (4)',
  ...card('ANA DA SILVA SOUZA', 'ana.s01', '2026001'),
  // Segundo cartão da mesma linha, depois de "Enviar Mensagem" e de uma célula vazia.
  ...card('BRUNO HENRIQUE DOS SANTOS', 'bruno.hs02', '2026002', true).map((line, i) => (i === 0 ? `\tEnviar Mensagem\t${line}` : line)),
  'Enviar Mensagem',
  ...card('CARLOS DE OLIVEIRA', 'Carlos.O03', '2026003'),
  'Enviar Mensagem',
  ...card('DÉBORA ÁVILA E CUNHA', 'debora.ac04', '2026004'),
  'Enviar Mensagem',
  // Mesmo aluno colado duas vezes: entra uma vez.
  ...card('ANA DA SILVA SOUZA', 'ana.s01', '2026001'),
  '',
  'Lista de E-mail dos alunos da turma',
].join('\r\n')

describe('lista colada do SIGAA', () => {
  it('lê os alunos dos cartões, ignora professores, textos da foto e e-mails pessoais', () => {
    expect(looksLikeSigaa(copied)).toBe(true)
    const result = parseSigaaText(copied)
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

  it('aponta cartão sem usuário e não confunde outro texto com a lista', () => {
    const result = parseSigaaText(['Alunos (1)', 'ALUNO SEM USUARIO', 'Curso: TÉCNICO', 'Matrícula: 1', 'Usuário:', 'E-mail:'].join('\n'))
    expect(result.students).toEqual([])
    expect(result.withoutUser).toEqual(['Aluno Sem Usuario'])
    expect(looksLikeSigaa('ana@aluno.ifsc.edu.br\nbruno@aluno.ifsc.edu.br')).toBe(false)
    expect(parseSigaaText('Relatório qualquer\ntexto sem cartões').students).toEqual([])
  })
})
