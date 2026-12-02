import { describe, expect, it } from 'vitest'
import { csvCell } from '../../frontend/src/utils/exporters.ts'

// Comentários e nomes vêm dos alunos e chegam ao Excel do servidor pelos relatórios CSV.
describe('célula do CSV contra injeção de fórmula', () => {
  it('prefixa com apóstrofo os textos que o Excel trataria como fórmula', () => {
    expect(csvCell('=HYPERLINK("https://exemplo.invalid","clique")')).toBe('"\'=HYPERLINK(""https://exemplo.invalid"",""clique"")"')
    expect(csvCell('+1+1')).toBe("'+1+1")
    expect(csvCell('-2+3')).toBe("'-2+3")
    expect(csvCell('@SUM(A1:A2)')).toBe("'@SUM(A1:A2)")
    expect(csvCell('\t=1+1')).toBe("'\t=1+1")
    expect(csvCell('\r=1+1')).toBe('"\'\r=1+1"')
  })

  it('mantém textos comuns e números, e protege separadores e aspas', () => {
    expect(csvCell('Bom trabalho')).toBe('Bom trabalho')
    expect(csvCell('nota; ótima')).toBe('"nota; ótima"')
    expect(csvCell('disse "ok"')).toBe('"disse ""ok"""')
    expect(csvCell(-1.5)).toBe('-1,5')
    expect(csvCell(null)).toBe('')
    expect(csvCell(undefined)).toBe('')
  })
})
