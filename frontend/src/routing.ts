/// <reference types="vite/client" />
/**
 * Endereços para abrir o app de fora (QR Codes, links copiados, iframe). O GitHub Pages responde
 * 404 a caminhos profundos como /avaliaif/aluno/publico/…, o que aparece como erro no console.
 * Por isso esses links apontam para a raiz com `?rota=…` (status 200), e `restoreRouteFromQuery`
 * troca o endereço pelo caminho limpo antes de o roteador começar.
 */
const ROUTE_PARAM = 'rota'

const basename = import.meta.env.BASE_URL.replace(/\/$/, '')

/** Caminho relativo ao site (ex.: `/servidor/turmas/x?tela=celular`). */
const entryHref = (route: string) => `${import.meta.env.BASE_URL}?${ROUTE_PARAM}=${encodeURI(route).replace(/[&#+]/g, encodeURIComponent)}`

/** Endereço absoluto, para QR Codes e links compartilhados. */
const entryUrl = (route: string) => `${window.location.origin}${entryHref(route)}`

/** Caminho pedido em `?rota=`; só caminhos internos ("//outro-site" ou "/\outro-site" levariam a outra origem). */
const routeFromQuery = (search: string) => {
  const route = new URLSearchParams(search).get(ROUTE_PARAM)
  return route && /^\/(?![/\\])/.test(route) ? route : null
}

const restoreRouteFromQuery = () => {
  const route = routeFromQuery(window.location.search)
  if (route) window.history.replaceState(null, '', `${basename}${route}`)
}

export { basename, entryHref, entryUrl, restoreRouteFromQuery, routeFromQuery }
