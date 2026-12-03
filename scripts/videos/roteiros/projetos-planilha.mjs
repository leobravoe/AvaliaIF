/**
 * Parte do AvaliaIF do vídeo da planilha (as cenas da planilha estão em projetos-planilha.externo.json).
 * Turma com alunos fictícios e um ciclo em rascunho, sem projetos.
 */
import { membros, textoPlanilha } from './alunos-ficticios.mjs'

const preparar = async ({ signIn, operation, go, state, page }) => {
  await signIn('prof@ifsc.edu.br')
  const classId = await operation(`
    const id = await ops.createClass(db, actor, { name: 'Desenvolvimento Web', campus: 'Campus Exemplo', course: 'Técnico em Informática', subject: 'Desenvolvimento Web', year: 2026, semester: '1', description: '' })
    await ops.importMembers(db, id, args.membros)
    return id
  `, { membros: membros() })
  // O ciclo é criado pela tela (fora do vídeo), com os critérios e configurações padrão.
  await go(`/servidor/turmas/${classId}`)
  await page.getByRole('button', { name: 'Novo ciclo' }).click()
  await page.getByLabel('Título *').fill('Apresentação dos projetos')
  await page.getByRole('button', { name: 'Criar ciclo' }).click()
  await page.waitForURL(/\/ciclos\//)
  state.planilha = page.url().replace(/\/ciclos\/([^/?]+).*$/, '/ciclos/$1/projetos').replace(/^https?:\/\/[^/]+/, '')
  await go(state.planilha)
}

const gravar = async (rec) => {
  const { page } = rec
  await rec.settle(1200)
  rec.caption('4', 'No AvaliaIF, abra o ciclo, vá em Projetos e clique em Importar projetos.')
  await rec.shot()
  rec.hold(0.4)
  await rec.click(page.getByRole('button', { name: 'Importar projetos' }), { wait: 900 })

  const dialog = page.getByRole('dialog')
  rec.caption('5', 'A janela mostra como a planilha deve estar organizada.')
  await rec.move(dialog.locator('p').first(), 0.8)
  rec.hold(2.2)
  rec.caption('6', 'Clique no campo "Cole aqui os grupos".')
  const field = dialog.getByLabel('Cole aqui os grupos')
  await rec.click(field, { wait: 300 })
  rec.caption('7', 'Cole a seleção.')
  rec.keys(['Ctrl', 'V'], 'colar', 1.6)
  await field.fill(textoPlanilha())
  await rec.settle(900)
  await rec.shot()
  rec.caption('8', 'Confira a prévia: título, grupo, categoria e integrantes; depois clique em Importar.')
  await rec.scrollTo(dialog.getByRole(rec.mobile ? 'list' : 'table').last(), 'center')
  rec.hold(1.6)
  await rec.click(dialog.getByRole('button', { name: /^Importar \d+ projeto/ }), { wait: 1500 })
  rec.caption('9', 'Pronto: os projetos estão cadastrados com categoria e integrantes.')
  rec.hold(3)
}

export { preparar, gravar }
