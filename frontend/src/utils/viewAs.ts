/**
 * Aluno escolhido em "Visão do aluno", guardado só neste navegador (sessionStorage), para o e-mail
 * não ir à URL. A tela do celular (iframe da mesma origem) lê o mesmo valor.
 */
const viewAsKey = (cycleId: string) => `avaliaif:visao-do-aluno:${cycleId}`

const readViewAs = (cycleId: string): string | undefined => {
  try {
    return sessionStorage.getItem(viewAsKey(cycleId)) ?? undefined
  } catch {
    return undefined
  }
}

const storeViewAs = (cycleId: string, email: string | undefined) => {
  try {
    if (email) sessionStorage.setItem(viewAsKey(cycleId), email)
    else sessionStorage.removeItem(viewAsKey(cycleId))
  } catch {
    // Sem armazenamento (ex.: janela privada): a escolha vale só até recarregar.
  }
}

export { readViewAs, storeViewAs }
