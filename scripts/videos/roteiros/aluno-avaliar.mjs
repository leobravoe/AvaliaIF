/** Como o aluno avalia um projeto (aluno30 do seed, que ainda não avaliou). */
const preparar = async ({ signIn, go }) => {
  await signIn('aluno30@aluno.ifsc.edu.br')
  await go('/aluno')
}

const NOTAS = [8, 9, 7, 8, 9]

const gravar = async (rec) => {
  const { page } = rec
  await rec.settle(1200)
  rec.caption('1', 'Em Minhas turmas, abra o ciclo que está em avaliação.')
  await rec.shot()
  rec.hold(0.5)
  await rec.click(page.getByText('Apresentação dos projetos finais').first(), { wait: 1200 })

  rec.caption('2', 'Leia as orientações e os passos de "Como avaliar". O vídeo também está ali.')
  rec.hold(0.5)
  await rec.move(page.getByRole('heading', { name: 'Orientações' }), 0.9)
  rec.hold(1.2)
  await rec.move(page.getByText('Como avaliar').first(), 0.8)
  rec.hold(1.6)

  rec.caption('3', 'A lista mostra os projetos que você deve avaliar. Clique em Avaliar.')
  const avaliar = page.getByRole('link', { name: /^Avaliar/ }).first()
  await rec.scrollTo(page.getByRole('heading', { name: 'Seu progresso' }), 'start', -16)
  rec.hold(0.6)
  await rec.click(avaliar, { wait: 1400 })

  const criteria = page.getByRole('slider')
  const total = await criteria.count()
  for (let index = 0; index < total; index += 1) {
    const value = NOTAS[index % NOTAS.length]
    if (index === 0) rec.caption('4', 'Leia o critério e dê a nota: toque no trilho, arraste o marcador ou use – e +.')
    else if (index === 1) rec.caption('5', 'Faça o mesmo em cada critério. O peso aparece abaixo do nome.')
    const slider = criteria.nth(index)
    rec.hold(index === 0 ? 1.4 : 0.3)
    await rec.click(slider, { at: { x: value / 10, y: 0.5 }, seconds: 0.8, wait: 350, before: 0.1 })
    if (index === 0) {
      rec.caption('4', 'A nota aparece com o nível (Excelente, Bom…). Use – e + para ajustar.')
      rec.hold(1.6)
    }
  }

  rec.caption('6', 'A barra de baixo mostra quantos critérios faltam e a nota calculada.')
  await rec.move(page.getByText(/critérios · nota/).first(), 0.9)
  rec.hold(1.8)

  rec.caption('7', 'Escreva o feedback para a equipe. Ele é divulgado sem identificar você.')
  await rec.type(page.getByLabel('Pontos positivos'), 'A interface está clara e a demonstração mostrou bem as funções principais.', { parts: 3 })
  await rec.type(page.getByLabel('Sugestões de melhoria'), 'Poderiam mostrar mensagens de erro mais explicativas nos formulários.', { parts: 3 })
  rec.hold(0.6)

  rec.caption('8', 'Rascunho salva sem enviar. Quando terminar, clique em Enviar.')
  await rec.move(page.getByRole('button', { name: 'Rascunho' }), 0.8)
  rec.hold(0.9)
  await rec.click(page.getByRole('button', { name: 'Enviar', exact: true }), { wait: 1800 })

  rec.caption('9', 'Pronto: a avaliação aparece como concluída e o progresso avança.')
  rec.hold(0.6)
  const progress = page.getByRole('heading', { name: 'Seu progresso' })
  await rec.scrollTo(progress, 'start', -16)
  await rec.move(progress, 0.9)
  rec.hold(1.2)
  rec.caption('9', 'Até o prazo, Editar reabre a avaliação. Depois, avalie o próximo projeto.')
  await rec.move(page.getByRole('link', { name: /^Editar/ }).first(), 0.9)
  rec.hold(1.0)
  await rec.move(page.getByRole('link', { name: /^Avaliar/ }).first(), 0.8)
  rec.hold(2)
}

export { preparar, gravar }
