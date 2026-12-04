import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Regra do projeto (AGENTS.md, item 7): o Chrome mostra em "Issues" todo campo de formulário sem
 * `id` nem `name` ("A form field element should have an id or name attribute"). Este teste lê o
 * código do front-end e exige `id=` ou `name=` em cada `<input>`, `<select>` e `<textarea>` escrito
 * diretamente no JSX. Os componentes `Input`, `Select`, `Textarea` e `Checkbox` de
 * `components/ui` geram um id quando a página não passa um.
 */
const root = join(import.meta.dirname, '..', '..', 'frontend', 'src')

const sources = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name)
  if (statSync(path).isDirectory()) return sources(path)
  return path.endsWith('.tsx') ? [path] : []
})

/** Trecho de abertura de cada elemento, até o `>` que fecha a tag (ignorando `>` dentro de `{...}`). */
const openingTags = (code: string, tag: string) => {
  const tags: { text: string; line: number }[] = []
  const pattern = new RegExp(`<${tag}(?=[\\s>/])`, 'g')
  for (const match of code.matchAll(pattern)) {
    let depth = 0
    let end = match.index
    for (; end < code.length; end++) {
      const char = code[end]
      if (char === '{') depth++
      else if (char === '}') depth--
      else if (char === '>' && depth === 0) break
    }
    tags.push({ text: code.slice(match.index, end + 1), line: code.slice(0, match.index).split('\n').length })
  }
  return tags
}

describe('campos de formulário', () => {
  it('todo <input>, <select> e <textarea> do JSX tem id ou name', () => {
    const missing: string[] = []
    for (const file of sources(root)) {
      const code = readFileSync(file, 'utf8')
      for (const tag of ['input', 'select', 'textarea']) {
        for (const { text, line } of openingTags(code, tag)) {
          if (!/\s(id|name)=/.test(text)) missing.push(`${relative(root, file)}:${line} <${tag}>`)
        }
      }
    }
    expect(missing).toEqual([])
  })
})
