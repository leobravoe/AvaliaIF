/**
 * Parte do AvaliaIF do vídeo do SIGAA (as cenas do SIGAA estão em sigaa-participantes.externo.json).
 * Uma turma vazia recebe a lista copiada, com alunos fictícios.
 */
import { textoSigaa } from './alunos-ficticios.mjs'

const preparar = async ({ signIn, operation, go, state }) => {
  await signIn('prof@ifsc.edu.br')
  state.sigaa = await operation(`
    return ops.createClass(db, actor, { name: 'Desenvolvimento Web', campus: 'Campus Exemplo', course: 'Técnico em Informática', subject: 'Desenvolvimento Web', year: 2026, semester: '1', description: '' })
  `)
  await go(`/servidor/turmas/${state.sigaa}`)
}

const gravar = async (rec) => {
  const { page } = rec
  await rec.settle(1200)
  rec.caption('6', 'No AvaliaIF, abra a turma e clique na aba Alunos.')
  await rec.shot()
  rec.hold(0.4)
  await rec.click(page.getByRole('tab', { name: 'Alunos' }).or(page.getByRole('link', { name: 'Alunos', exact: true })).first(), { wait: 1000 })

  rec.caption('7', 'Clique no campo "Cole aqui a lista do SIGAA".')
  const field = page.getByLabel('Cole aqui a lista do SIGAA')
  await rec.click(field, { wait: 300 })
  rec.caption('8', 'Cole a lista: o AvaliaIF encontra os alunos e confere o total.')
  rec.keys(['Ctrl', 'V'], 'colar', 1.6)
  await field.fill(textoSigaa())
  await rec.settle(900)
  await rec.shot()
  rec.hold(0.8)

  rec.caption('9', 'Confira a prévia e clique em Confirmar importação.')
  await rec.scrollTo(page.getByRole('heading', { name: 'Prévia da importação' }), 'start', -24)
  rec.hold(1.2)
  await rec.click(page.getByRole('button', { name: 'Confirmar importação' }), { wait: 1500 })
  rec.caption('10', 'Pronto: os alunos estão na turma, com nome, matrícula e e-mail.')
  await rec.scrollTo(page.getByRole('heading', { name: 'Importação concluída' }).or(page.getByLabel('Filtrar alunos')).first(), 'center')
  rec.hold(3)
}

export { preparar, gravar }
