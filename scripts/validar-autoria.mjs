import { readFileSync } from 'node:fs'

const message = readFileSync(process.argv[2] ?? 0, 'utf8')
const unfolded = message.replace(/\r?\n[ \t]+/g, ' ')
const prohibited = /^\s*co-authored-by\s*:[^\r\n]*(?:claude|chat\s*gpt|codex|anthropic\.com|openai\.com)/im

if (prohibited.test(unfolded)) {
  console.error('Coautoria de IA proibida. Revise os trailers da mensagem do commit.')
  process.exitCode = 1
}
