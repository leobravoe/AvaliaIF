/**
 * Cole no console do Google Planilhas antes de capturar as telas do vídeo `projetos-planilha`.
 * A grade da planilha é desenhada num canvas, então o trecho cobre a coluna dos nomes com uma camada
 * borrada. Ajuste COLUNA (posição e tamanho, em pixels da janela) para a coluna Nome da sua planilha
 * e confira a tela antes de capturar: nenhum nome pode ficar legível. A foto da conta, no canto
 * superior direito, também é borrada. Protocolo: docs/VIDEOS.md.
 */
(() => {
  const COLUNA = { left: 322, top: 186, width: 244, height: 542 }
  const FOTO = { right: 0, top: 0, width: 60, height: 50 }
  document.querySelectorAll('.borrar-avaliaif').forEach((el) => el.remove())
  for (const box of [COLUNA, FOTO]) {
    const layer = document.createElement('div')
    layer.className = 'borrar-avaliaif'
    Object.assign(layer.style, {
      position: 'fixed',
      zIndex: 2147483647,
      pointerEvents: 'none',
      backdropFilter: 'blur(9px)',
      background: 'rgba(255, 255, 255, 0.08)',
      ...Object.fromEntries(Object.entries(box).map(([key, value]) => [key, `${value}px`])),
    })
    document.body.append(layer)
  }
})()
