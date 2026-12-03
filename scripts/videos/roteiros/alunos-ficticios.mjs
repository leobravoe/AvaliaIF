/**
 * Turma fictícia usada nas partes do AvaliaIF dos vídeos de importação. Nomes, usuários e
 * matrículas são inventados; nenhum dado real de aluno entra no repositório ou nos vídeos.
 */
const ALUNOS = [
  ['ANA PAULA SOUZA', 'ana.ps01', '2026101', 'Grupo A - Agenda Escolar', 'Sistemas'],
  ['BRUNO HENRIQUE LIMA', 'bruno.hl02', '2026102', 'Grupo A - Agenda Escolar', 'Sistemas'],
  ['CARLA MENDES ROCHA', 'carla.mr03', '2026103', 'Grupo A - Agenda Escolar', 'Sistemas'],
  ['DANIEL COSTA PEREIRA', 'daniel.cp04', '2026104', 'Grupo B - Caça ao Tesouro', 'Jogos'],
  ['EDUARDA ALVES MARTINS', 'eduarda.am05', '2026105', 'Grupo B - Caça ao Tesouro', 'Jogos'],
  ['FELIPE NUNES CARVALHO', 'felipe.nc06', '2026106', 'Grupo B - Caça ao Tesouro', 'Jogos'],
  ['GABRIELA RIBEIRO DIAS', 'gabriela.rd07', '2026107', 'Grupo C - Controle de Estoque', 'Sistemas'],
  ['HEITOR GOMES FARIAS', 'heitor.gf08', '2026108', 'Grupo C - Controle de Estoque', 'Sistemas'],
  ['ISABELA MOURA TEIXEIRA', 'isabela.mt09', '2026109', 'Grupo C - Controle de Estoque', 'Sistemas'],
  ['JOÃO VICTOR BARROS', 'joao.vb10', '2026110', 'Grupo D - Quiz de Ciências', 'Jogos'],
  ['LARISSA CAMPOS VIEIRA', 'larissa.cv11', '2026111', 'Grupo D - Quiz de Ciências', 'Jogos'],
  ['MATEUS FREITAS RAMOS', 'mateus.fr12', '2026112', 'Grupo D - Quiz de Ciências', 'Jogos'],
]

const title = (name) => name.toLowerCase().replace(/(^|\s)(\p{L})/gu, (_, space, letter) => space + letter.toUpperCase()).replace(/\b(Da|De|Do|Dos|Das|E)\b/g, (word) => word.toLowerCase())

/** Texto no formato copiado da página Participantes do SIGAA (dois cartões por linha). */
const textoSigaa = () => {
  const card = ([name, user, number]) => [
    `\tUsuário Off-Line no SIGAA ${name}(Ativo)`,
    'Curso: TÉCNICO EM INFORMÁTICA [533]/GAS',
    `Matrícula: ${number}`,
    'Data Matrícula: 23-07-2026',
    `Usuário: ${user}`,
    'E-mail: pessoal@exemplo.com',
  ]
  const lines = ['Professores (1)', '\tUsuário On-Line no SIGAA PROFESSOR EXEMPLO', 'Departamento: COORDENADORIA DE ENSINO', 'Usuário: professor.exemplo', 'Enviar Mensagem', '', `Alunos (${ALUNOS.length})`]
  ALUNOS.forEach((aluno, index) => {
    const lines2 = card(aluno)
    if (index % 2 === 1) lines2[0] = `\tEnviar Mensagem${lines2[0]}`
    lines.push(...lines2)
    if (index % 2 === 1) lines.push('Enviar Mensagem')
  })
  return lines.join('\r\n')
}

/** Colagem da planilha: Grupo, Nome e Categoria, com o grupo e a categoria só na primeira linha. */
const textoPlanilha = () => {
  const lines = ['Grupo\tNome\tCategoria']
  let last = ''
  for (const [name, , , group, category] of ALUNOS) {
    lines.push(group === last ? `\t${title(name)}\t` : `${group}\t${title(name)}\t${category}`)
    last = group
  }
  return lines.join('\n')
}

const membros = () => ALUNOS.map(([name, user, number]) => ({ email: `${user}@aluno.ifsc.edu.br`, name: title(name), studentNumber: number }))

export { ALUNOS, membros, textoPlanilha, textoSigaa }
