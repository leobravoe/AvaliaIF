/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest'
import { entryHref, routeFromQuery } from '../../frontend/src/routing.ts'

describe('links de entrada com ?rota=', () => {
  it('aponta para a raiz do site e volta ao mesmo caminho, com a query interna', () => {
    const route = '/servidor/turmas/t1/ciclos/c1/tela-do-aluno?tela=celular&etapa=previa'
    const href = entryHref(route)
    expect(href.startsWith(`${import.meta.env.BASE_URL}?rota=/servidor/`)).toBe(true)
    expect(routeFromQuery(href.slice(href.indexOf('?')))).toBe(route)
  })

  it('preserva caminhos sem query', () => {
    const href = entryHref('/aluno/publico/t1/c1/avaliar/p1')
    expect(href).toBe(`${import.meta.env.BASE_URL}?rota=/aluno/publico/t1/c1/avaliar/p1`)
    expect(routeFromQuery(href.slice(href.indexOf('?')))).toBe('/aluno/publico/t1/c1/avaliar/p1')
  })

  it('recusa destinos fora do site', () => {
    for (const value of ['//evil.example/x', '/\\evil.example', 'https://evil.example', 'servidor', '']) {
      expect(routeFromQuery(`?rota=${encodeURIComponent(value)}`)).toBeNull()
    }
    expect(routeFromQuery('?outra=1')).toBeNull()
  })
})
