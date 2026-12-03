/**
 * Como o aluno confere os resultados. O servidor do seed encerra e publica o ciclo (sem gravar
 * nada na tela) e o aluno01 abre os resultados, no modo "Aberto à turma".
 */
const preparar = async ({ signIn, operation, go, state }) => {
  await signIn('prof@ifsc.edu.br')
  state.resultados = await operation(`
    const turma = (await ops.listOwnClasses(db, actor)).find((item) => item.name === 'Programação II')
    const ciclo = (await ops.listCycles(db, turma.id, false)).find((item) => item.title === 'Apresentação dos projetos finais')
    if (ciclo.status === 'open') {
      await ops.waiveStudents(db, actor, turma.id, ciclo.id, ['aluno29@aluno.ifsc.edu.br', 'aluno30@aluno.ifsc.edu.br'], 'Ausente na apresentação')
      await ops.closeCycle(db, actor, turma.id, ciclo.id)
    }
    if (ciclo.status !== 'published') await ops.publishResults(db, actor, turma.id, ciclo.id, { reason: '' })
    return { classId: turma.id, cycleId: ciclo.id }
  `)
  await signIn('aluno01@aluno.ifsc.edu.br')
  await go(`/aluno/turmas/${state.resultados.classId}/ciclos/${state.resultados.cycleId}`)
}

const gravar = async (rec) => {
  const { page } = rec
  await rec.settle(1200)
  rec.caption('1', 'Depois da publicação, o ciclo mostra o botão Ver resultados publicados.')
  const card = page.getByRole('heading', { name: 'Resultados da avaliação' })
  await rec.scrollTo(card, 'start', -16)
  rec.hold(0.6)
  await rec.move(page.getByRole('heading', { name: 'Como conferir os resultados' }), 0.9)
  rec.hold(1.4)
  await rec.click(page.getByRole('link', { name: 'Ver resultados publicados' }), { wait: 1600 })

  rec.caption('2', 'Em Meu projeto, veja a nota do seu projeto e compare com a turma e a categoria.')
  rec.hold(0.5)
  await rec.move(page.getByText('Nota da avaliação entre pares').first(), 1)
  rec.hold(1.0)
  await rec.move(page.getByText(/^Média da categoria/).first(), 1)
  rec.hold(1.0)
  rec.caption('3', 'Baixar relatório (PDF) gera uma cópia dos seus resultados.')
  await rec.move(page.getByRole('button', { name: /Baixar relatório/ }), 0.9)
  rec.hold(1.4)

  rec.caption('4', 'Os gráficos mostram cada critério e como as notas recebidas se distribuem.')
  await rec.scrollTo(page.getByRole('heading', { name: 'Desempenho por critério' }), 'start', -24)
  await rec.move(page.getByRole('heading', { name: 'Desempenho por critério' }), 0.9)
  rec.hold(1.2)
  await rec.move(page.getByRole('heading', { name: 'Distribuição das notas recebidas' }), 0.9)
  rec.hold(1.2)

  rec.caption('5', 'Leia os pontos fortes e os comentários. Quem avaliou nunca é identificado.')
  await rec.scrollTo(page.getByRole('heading', { name: 'Pontos fortes' }), 'start', -24)
  await rec.move(page.getByRole('heading', { name: 'Pontos positivos recebidos' }), 0.9)
  rec.hold(1.4)
  await rec.move(page.getByRole('heading', { name: 'Sugestões de melhoria' }), 0.9)
  rec.hold(1.4)

  rec.caption('6', 'Quando a turma pode ver todos os projetos, abra Todos os projetos.')
  await rec.scrollTo(page.getByRole('heading', { name: 'Resultados da turma' }), 'start', -200)
  await rec.click(page.getByRole('tab', { name: 'Todos os projetos' }), { wait: 1200 })

  rec.caption('7', 'Filtre por categoria para comparar projetos parecidos.')
  rec.hold(0.6)
  await rec.click(page.getByRole('group', { name: 'Filtrar por categoria' }).getByRole('button', { name: /^Sistemas/ }), { wait: 1200 })
  rec.hold(1.2)

  rec.caption('8', 'A tabela compara critério a critério. Seu projeto aparece destacado.')
  await rec.scrollTo(page.getByRole('heading', { name: 'Comparação por critério' }), 'start', -24)
  await rec.move(page.getByRole('row', { name: /seu projeto/ }).getByRole('cell').nth(1), 1)
  rec.hold(1.8)

  rec.caption('9', 'Marque até dois projetos para compará-los com o seu.')
  const compare = page.getByRole('heading', { name: 'Comparar com outros projetos' })
  await rec.scrollTo(compare, 'start', -24)
  await rec.click(page.getByRole('checkbox', { name: 'Sistema de controle de estoque' }), { wait: 900 })
  rec.caption('9', 'O gráfico mostra o seu projeto, os escolhidos e a média da categoria.')
  await rec.move(page.getByRole('heading', { name: 'Critérios lado a lado' }), 1)
  rec.hold(2.4)
}

export { preparar, gravar }
