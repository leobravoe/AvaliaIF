/** Criar a turma e adicionar outro servidor (aba Dados da turma). */
const preparar = async ({ signIn, go }) => {
  await signIn('prof@ifsc.edu.br')
  await go('/servidor')
}

const gravar = async (rec) => {
  const { page } = rec
  await rec.settle(1000)
  rec.caption('1', 'Em Minhas turmas, clique em Nova turma.')
  await rec.shot()
  rec.hold(0.6)
  await rec.click(page.getByRole('button', { name: 'Nova turma' }))

  const dialog = page.getByRole('dialog')
  rec.caption('2', 'Preencha os dados da turma, começando pelo nome.')
  await rec.type(dialog.getByLabel('Nome *'), 'Desenvolvimento Web')
  rec.caption('3', 'Campus, curso, disciplina e semestre ajudam a identificar a turma.')
  await rec.type(dialog.getByLabel('Campus'), 'Campus Exemplo', { parts: 1 })
  await rec.type(dialog.getByLabel('Curso'), 'Técnico em Informática', { parts: 2 })
  await rec.type(dialog.getByLabel('Disciplina'), 'Desenvolvimento Web', { parts: 1 })
  await rec.type(dialog.getByLabel('Semestre'), '1', { parts: 1 })
  rec.caption('4', 'Escolha uma cor para reconhecer a turma na lista.')
  await rec.click(dialog.getByRole('radio', { name: 'Mirtilo' }), { wait: 300 })
  rec.hold(0.6)
  rec.caption('5', 'Confira e clique em Criar turma.')
  rec.hold(0.4)
  await rec.click(dialog.getByRole('button', { name: 'Criar turma' }), { wait: 1500 })

  rec.caption('6', 'A turma foi criada. Abra a aba Dados da turma.')
  rec.hold(0.8)
  await rec.click(page.getByRole('tab', { name: 'Dados da turma' }).or(page.getByRole('link', { name: 'Dados da turma' })).first(), { wait: 1000 })

  rec.caption('7', 'Em Servidores com acesso, digite o e-mail institucional do colega.')
  const email = page.getByLabel('Adicionar servidor')
  await rec.type(email, 'colega@ifsc.edu.br', { parts: 1 })
  rec.caption('8', 'Clique em Adicionar.')
  rec.hold(0.5)
  await rec.click(page.getByRole('button', { name: 'Adicionar', exact: true }), { wait: 1200 })
  rec.caption('9', 'Pronto: o colega vê e gerencia a turma quando entrar no AvaliaIF.')
  await rec.move(page.getByText('colega@ifsc.edu.br').first(), 0.9)
  rec.hold(3)
}

export { preparar, gravar }
