import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { CLASS_COLORS, DEFAULT_CLASS_COLOR, classColor, hasClassColor, isClassColorId } from '@avaliaif/shared'
import { emptyClass, isClassFormDirty } from '../../frontend/src/utils/classForm.ts'

describe('cores das turmas', () => {
  it('Branco é a primeira opção e o padrão; ausente ou desconhecida vale Branco', () => {
    expect(CLASS_COLORS[0].id).toBe('branco')
    expect(DEFAULT_CLASS_COLOR).toBe('branco')
    expect(classColor(undefined).id).toBe('branco')
    expect(classColor('').id).toBe('branco')
    expect(classColor('azul').id).toBe('branco')
    expect(classColor('uva').hex).toBe('#8E24AA')
  })

  it('só destaca turmas com cor além do Branco', () => {
    expect(hasClassColor(undefined)).toBe(false)
    expect(hasClassColor('branco')).toBe(false)
    expect(hasClassColor('pavao')).toBe(true)
    expect(isClassColorId('pavao')).toBe(true)
    expect(isClassColorId('#039BE5')).toBe(false)
  })

  it('ids, nomes e tons não se repetem e os tons são #RRGGBB', () => {
    for (const key of ['id', 'label', 'hex'] as const) {
      expect(new Set(CLASS_COLORS.map((color) => color[key])).size).toBe(CLASS_COLORS.length)
    }
    for (const color of CLASS_COLORS) expect(color.hex).toMatch(/^#[0-9A-F]{6}$/)
  })

  it('a lista de ids das regras do Firestore é a mesma da paleta', () => {
    const rules = readFileSync(fileURLToPath(new URL('../../firestore.rules', import.meta.url)), 'utf8')
    const match = rules.match(/d\.get\('color', '(\w+)'\) in \[([^\]]+)\]/)
    expect(match).not.toBeNull()
    expect(match![1]).toBe(DEFAULT_CLASS_COLOR)
    const ids = [...match![2].matchAll(/'(\w+)'/g)].map((item) => item[1])
    expect(ids).toEqual(CLASS_COLORS.map((color) => color.id))
  })

  it('o formulário só fica alterado quando algum campo muda', () => {
    const legacy = { ...emptyClass(), name: 'Turma antiga', color: undefined }
    expect(isClassFormDirty({ ...legacy, color: 'branco' }, legacy)).toBe(false)
    expect(isClassFormDirty({ ...legacy, color: 'tomate' }, legacy)).toBe(true)
    expect(isClassFormDirty(emptyClass())).toBe(false)
    expect(isClassFormDirty({ ...emptyClass(), name: 'x' })).toBe(true)
  })
})
