import { describe, expect, it } from 'vitest'
import { parseDelimited, parseProjects, projectsToCsv } from '@avaliaif/shared'

// Nomes fictícios com os mesmos tipos de divergência encontrados em planilhas reais.
const roster = [
  { email: 'ana.s@aluno.ifsc.edu.br', name: 'Ana Paula Souza' },
  { email: 'bruno.k@aluno.ifsc.edu.br', name: 'Bruno Kuminek' },
  { email: 'carla.g@aluno.ifsc.edu.br', name: 'Carla Goncalves Prado' },
  { email: 'joao.v@aluno.ifsc.edu.br', name: 'João Vitor Ramos' },
  { email: 'joao.m@aluno.ifsc.edu.br', name: 'João Marcelo Thaines Lima' },
  { email: 'maria.s@aluno.ifsc.edu.br', name: 'Maria Eduarda dos Santos Schäfer' },
  { email: 'lia.m@aluno.ifsc.edu.br', name: 'Lia Mafra Reis' },
  { email: 'pedro.k@aluno.ifsc.edu.br', name: 'Pedro Knebel Canabarro' },
  { email: 'sem.grupo@aluno.ifsc.edu.br', name: 'Sem Grupo' },
]

describe('importação de projetos', () => {
  it('lê colunas coladas de planilha com nomes iguais ao cadastro, sem considerar acentos e maiúsculas', () => {
    const pasted = [
      'Grupo A - Old Kiri\t"Ana Paula Souza',
      'BRUNO KUMINEK',
      'Carla Gonçalves Prado"',
      'Grupo B - Nextage\t"Joao Vitor Ramos',
      'Maria Eduarda dos Santos Schafer ',
      'Pedro Knebel Canabarro"',
      'Grupo C - Capas Vivas\t"lia mafra reis',
      'João  Marcelo Thaines Lima"',
    ].join('\n')
    const result = parseProjects(pasted, roster)
    expect(result.issues).toEqual([])
    expect(result.projects.map((p) => [p.teamName, p.title, p.order])).toEqual([
      ['Grupo A', 'Old Kiri', 1],
      ['Grupo B', 'Nextage', 2],
      ['Grupo C', 'Capas Vivas', 3],
    ])
    expect(result.projects.map((p) => p.members.map((m) => m.email))).toEqual([
      ['ana.s@aluno.ifsc.edu.br', 'bruno.k@aluno.ifsc.edu.br', 'carla.g@aluno.ifsc.edu.br'],
      ['joao.v@aluno.ifsc.edu.br', 'maria.s@aluno.ifsc.edu.br', 'pedro.k@aluno.ifsc.edu.br'],
      ['lia.m@aluno.ifsc.edu.br', 'joao.m@aluno.ifsc.edu.br'],
    ])
  })

  it('recusa nome diferente do cadastro e mostra o nome cadastrado para corrigir', () => {
    const pasted = ['Grupo A - Old Kiri\t"Bruno Kumineck', 'Pedro Knebel', 'Lia Mara Reis', 'Fulano Inexistente"'].join('\n')
    const errors = parseProjects(pasted, roster).issues.filter((issue) => issue.severity === 'error').map((issue) => issue.message)
    expect(errors).toEqual([
      '"Bruno Kumineck" não está na turma com esse nome. No cadastro: "Bruno Kuminek". Corrija a planilha.',
      '"Pedro Knebel" não está na turma com esse nome. No cadastro: "Pedro Knebel Canabarro". Corrija a planilha.',
      '"Lia Mara Reis" não está na turma com esse nome. No cadastro: "Lia Mafra Reis". Corrija a planilha.',
      '"Fulano Inexistente" não está entre os alunos ativos da turma.',
    ])
  })

  it('ignora a linha de título copiada da planilha e aceita nomes em células ou linhas separadas', () => {
    const expected = [
      ['ana.s@aluno.ifsc.edu.br', 'bruno.k@aluno.ifsc.edu.br'],
      ['joao.v@aluno.ifsc.edu.br', 'pedro.k@aluno.ifsc.edu.br'],
    ]
    const read = (pasted: string) => {
      const result = parseProjects(pasted, roster)
      expect(result.issues.filter((issue) => issue.severity === 'error')).toEqual([])
      expect(result.projects.map((p) => [p.teamName, p.title, p.order])).toEqual([['Grupo A', 'Old Kiri', 1], ['Grupo B', 'Nextage', 2]])
      expect(result.projects.map((p) => p.members.map((m) => m.email))).toEqual(expected)
    }
    // Google Planilhas: título "Grupos" com a segunda célula vazia e nomes numa célula com quebras de linha.
    read(['Grupos\t', 'Grupo A - Old Kiri\t"Ana Paula Souza', 'Bruno Kuminek"', 'Grupo B - Nextage\t"João Vitor Ramos', 'Pedro Knebel Canabarro"'].join('\n'))
    // Cabeçalho com duas colunas e um nome por célula na mesma linha.
    read(['Grupos e nome dos trabalhos\tIntegrantes', 'Grupo A - Old Kiri\tAna Paula Souza\tBruno Kuminek', 'Grupo B - Nextage\tJoão Vitor Ramos\t\tPedro Knebel Canabarro'].join('\n'))
    // Célula do grupo mesclada: as linhas seguintes chegam com a primeira célula vazia.
    read(['Grupo A - Old Kiri\tAna Paula Souza', '\tBruno Kuminek', 'Grupo B - Nextage\tJoão Vitor Ramos', '\tPedro Knebel Canabarro', '\t'].join('\r\n'))
    // Linhas reservadas ("Grupo I", "Grupo J") sem título nem nomes são ignoradas.
    read(['Grupos\t', 'Grupo A - Old Kiri\t"Ana Paula Souza', 'Bruno Kuminek"', 'Grupo B - Nextage\t"João Vitor Ramos', 'Pedro Knebel Canabarro"', 'Grupo I\t', 'Grupo J\t'].join('\n'))
  })

  it('lê a coluna Categoria da planilha "Grupo | Nome | Categoria", inclusive com grupo mesclado', () => {
    const pasted = [
      'Grupo\tNome\tCategoria',
      'Grupo A - Old Kiri\t"Ana Paula Souza',
      'Bruno Kuminek"\tJogos',
      'Grupo B - Nextage\tJoão Vitor Ramos\tSistemas',
      '\tPedro Knebel Canabarro\t',
      'Grupo C - Sem categoria\tLia Mafra Reis\t',
      'Grupo I\t\t',
    ].join('\n')
    const result = parseProjects(pasted, roster)
    expect(result.issues).toEqual([])
    expect(result.projects.map((p) => [p.teamName, p.title, p.category, p.members.map((m) => m.email)])).toEqual([
      ['Grupo A', 'Old Kiri', 'Jogos', ['ana.s@aluno.ifsc.edu.br', 'bruno.k@aluno.ifsc.edu.br']],
      ['Grupo B', 'Nextage', 'Sistemas', ['joao.v@aluno.ifsc.edu.br', 'pedro.k@aluno.ifsc.edu.br']],
      ['Grupo C', 'Sem categoria', '', ['lia.m@aluno.ifsc.edu.br']],
    ])
    // O CSV exportado traz a categoria e é relido igual; sem categoria, vale "Projetos".
    const csv = projectsToCsv(result.projects.map((p) => ({ ...p, memberEmails: p.members.map((m) => m.email) })))
    expect(csv.split('\r\n')[0]).toBe('titulo,equipe,categoria,ordem,integrantes')
    expect(parseProjects(csv, roster).projects.map((p) => p.category)).toEqual(['Jogos', 'Sistemas', 'Projetos'])
  })

  it('avisa grupo colado sem integrantes', () => {
    const result = parseProjects(['Grupo A - Old Kiri\tAna Paula Souza', 'Grupo B - Nextage\t'].join('\n'), roster)
    expect(result.projects).toHaveLength(2)
    expect(result.issues).toContainEqual({ line: 2, severity: 'warning', message: '"Nextage" está sem integrantes.' })
  })

  it('lê CSV com cabeçalho e e-mails, e o CSV exportado é relido igual', () => {
    const csv = 'titulo,equipe,ordem,integrantes,repositorio\nOld Kiri,Grupo A,2,ana.s@aluno.ifsc.edu.br;BRUNO.K@aluno.ifsc.edu.br,https://github.com/x\n'
    const result = parseProjects(csv, roster)
    expect(result.issues).toEqual([])
    expect(result.projects[0]).toMatchObject({ id: 'old-kiri', title: 'Old Kiri', teamName: 'Grupo A', order: 2, repositoryUrl: 'https://github.com/x' })
    const again = parseProjects(projectsToCsv([{ title: 'Old Kiri', teamName: 'Grupo A', order: 2, memberEmails: ['ana.s@aluno.ifsc.edu.br', 'bruno.k@aluno.ifsc.edu.br'] }]), roster)
    expect(again.projects[0]!.members.map((m) => m.email)).toEqual(['ana.s@aluno.ifsc.edu.br', 'bruno.k@aluno.ifsc.edu.br'])
  })

  it('recusa aluno inexistente, nome ambíguo e link inválido; avisa integrante repetido', () => {
    const csv = [
      'titulo,integrantes,video',
      'P1,fora@aluno.ifsc.edu.br,',
      'P2,João,http://inseguro',
      'P3,Ana Paula Souza,',
      'P4,Ana Paula Souza,',
    ].join('\n')
    const result = parseProjects(csv, roster, ['p3'])
    const messages = result.issues.map((issue) => `${issue.severity}:${issue.line}`)
    expect(messages).toEqual(expect.arrayContaining(['error:2', 'error:3', 'warning:5']))
    expect(result.projects.find((p) => p.title === 'P3')!.id).toBe('p3-2')
  })

  it('mantém campos com vírgulas e aspas', () => {
    expect(parseDelimited('a,"b, ""c""",d')[0]!.cells).toEqual(['a', 'b, "c"', 'd'])
  })
})

describe('reimportação sincronizada', () => {
  it('casa por título, depois por equipe, e lista o que sobrou', async () => {
    const { planProjectSync } = await import('@avaliaif/shared')
    const existing = [
      { id: 'old-kiri', title: 'Old Kiri', teamName: 'Grupo A' },
      { id: 'velho', title: 'Nome antigo', teamName: 'Grupo B' },
      { id: 'sobra', title: 'Projeto de teste', teamName: '' },
    ]
    const plan = planProjectSync(existing, [
      { id: 'old-kiri', title: 'old kiri', teamName: 'Grupo A' },
      { id: 'nextage', title: 'Nextage', teamName: 'Grupo B' },
      { id: 'old-kiri', title: 'Outro', teamName: 'Grupo Z' },
    ])
    expect(plan.targets).toEqual([{ id: 'old-kiri', existing: true }, { id: 'velho', existing: true }, { id: 'old-kiri-2', existing: false }])
    expect(plan.missing.map((p) => p.id)).toEqual(['sobra'])
  })

  it('classifica a lista de alunos e aponta quem saiu', async () => {
    const { planRosterSync } = await import('@avaliaif/shared')
    const plan = planRosterSync([
      { email: 'a@aluno.ifsc.edu.br', name: 'A', studentNumber: '1', status: 'active' },
      { email: 'b@aluno.ifsc.edu.br', name: 'B', studentNumber: '', status: 'removed' },
      { email: 'c@aluno.ifsc.edu.br', name: 'C', studentNumber: '', status: 'active' },
      { email: 'd@aluno.ifsc.edu.br', name: 'D', studentNumber: '', status: 'active' },
    ], [
      { email: 'A@aluno.ifsc.edu.br', name: '', studentNumber: '' },
      { email: 'b@aluno.ifsc.edu.br', name: 'B', studentNumber: '' },
      { email: 'c@aluno.ifsc.edu.br', name: 'Carla', studentNumber: '' },
      { email: 'e@aluno.ifsc.edu.br', name: 'E', studentNumber: '' },
    ])
    expect([plan.unchanged, plan.reactivated, plan.updated, plan.added].map((list) => list.map((e) => e.email[0]))).toEqual([['a'], ['b'], ['c'], ['e']])
    expect(plan.missing.map((m) => m.email)).toEqual(['d@aluno.ifsc.edu.br'])
  })
})
