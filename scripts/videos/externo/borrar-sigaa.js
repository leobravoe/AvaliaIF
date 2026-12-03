/**
 * Cole no console do SIGAA antes de capturar as telas do vídeo `sigaa-participantes` (repita depois
 * de cada mudança de página). Borra o nome do servidor no cabeçalho e as notícias do portal. Na
 * página Participantes, borra os cartões dos professores e, dos alunos, fotos, nomes, matrículas,
 * usuários e e-mails; os rótulos ("Matrícula:", "Usuário:"…) e o curso continuam legíveis.
 * Confira cada tela antes de usar: docs/VIDEOS.md.
 */
(() => {
  const css = `
    #info-usuario, #painel-usuario, #perfil-docente, #noticias-portal, #painelDadosUsuario,
    .participantes-professores td, table.participantes td > img, table.participantes td > strong,
    table.participantes em:nth-of-type(2), table.participantes em:nth-of-type(4),
    table.participantes em:nth-of-type(5) { filter: blur(7px) !important; }
  `
  let style = document.getElementById('borrar-avaliaif')
  if (!style) {
    style = document.createElement('style')
    style.id = 'borrar-avaliaif'
    document.head.append(style)
  }
  style.textContent = css
  // A primeira tabela de participantes é a dos professores: borra o cartão inteiro.
  document.querySelector('table.participantes')?.classList.add('participantes-professores')
})()
