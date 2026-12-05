/**
 * Auditoria do console e do painel Issues do Chrome (AGENTS.md, item 7).
 *
 * Pré-requisitos: emuladores (`npm run emulators`), turma fictícia (`npm run seed`) e o front-end
 * nos emuladores (`npm run dev:emulators`, porta 5173). Uso: `npm run auditar:console`.
 *
 * Entra como servidor, aluno da turma e aluno de fora; percorre os links internos, clica em todas
 * as abas e nos botões que só abrem telas (pula os que gravam, publicam ou excluem) e registra:
 * - issues do Chrome (protocolo DevTools, domínio Audits: o mesmo do painel Issues);
 * - erros e avisos do console, exceções da página e respostas HTTP 4xx/5xx;
 * - campos `input`/`select`/`textarea` sem `id` nem `name`.
 * Sai com código 1 se encontrar qualquer item.
 */
import { chromium } from 'playwright-core'

// Endereço do site, com o caminho base (ex.: http://localhost:5000/avaliaif para um build servido como no Pages).
const BASE = (process.env.AUDIT_BASE_URL ?? 'http://localhost:5173').replace(/\/$/, '')
const ORIGIN = new URL(BASE).origin
const BASE_PATH = new URL(BASE).pathname.replace(/\/$/, '')
const ACCOUNTS = ['prof@ifsc.edu.br', 'aluno01@aluno.ifsc.edu.br', 'fora01@aluno.ifsc.edu.br']
const MAX_PAGES = Number(process.env.AUDIT_MAX_PAGES ?? 40)
// Botões que gravam ou saem: ficam de fora para a varredura não mudar os dados nem a sessão.
const SKIP = /sair|excluir|remover|apagar|arquivar|publicar|encerrar|abrir|revogar|deixar|enviar|salvar|confirmar|importar|dispensar|imprimir|baixar|exportar|duplicar|criar|registrar|reabrir|voltar a editar|limpar|cobrar|sortear|liberar|bloquear|aceitar|recusar|cancelar pedido/i
// Mensagens do ambiente de desenvolvimento, que não existem no site publicado.
const DEV_NOISE = /\[vite\]|React DevTools|Download the React DevTools/

const findings = new Map()
const add = (kind, text, where) => {
  const key = `${kind}: ${text}`
  if (!findings.has(key)) findings.set(key, where)
}

const checkFields = async (page, where) => {
  for (const frame of page.frames()) {
    const bad = await frame.evaluate(() => [...document.querySelectorAll('input,select,textarea')]
      .filter((el) => !el.id && !el.getAttribute('name')).map((el) => el.outerHTML.slice(0, 160))).catch(() => [])
    for (const html of bad) add('campo sem id/name', html, where)
  }
}

const audit = async (browser, email) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  let where = 'login'
  const cdp = await page.context().newCDPSession(page)
  // Agrupa pelo tipo (ex.: FormEmptyIdAndNameAttributesForInputError), não por nó.
  cdp.on('Audits.issueAdded', ({ issue }) => {
    const detail = Object.values(issue.details)[0] ?? {}
    const type = detail.errorType ?? detail.performanceIssueType ?? detail.violationType ?? detail.mixedContentType ?? ''
    const source = detail.sourceCodeLocation?.url?.split('?')[0] ?? detail.blockedURL ?? ''
    // Exceção aceita (DECISIONS, 04/12/2026): leitura de cookie pelo script do botão do Google.
    if (type === 'DocumentCookie' && source === 'https://accounts.google.com/gsi/client') return
    add(`issue ${issue.code}`, `${type} ${source}`.trim() || JSON.stringify(issue.details).slice(0, 200), `${email} ${where}`)
  })
  await cdp.send('Audits.enable')
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type()) && !DEV_NOISE.test(message.text())) add(`console ${message.type()}`, message.text().slice(0, 200), `${email} ${where}`)
  })
  page.on('pageerror', (error) => add('exceção', error.message.slice(0, 200), `${email} ${where}`))
  page.on('response', (response) => { if (response.status() >= 400) add(`HTTP ${response.status()}`, response.url().split('?')[0], `${email} ${where}`) })
  page.on('dialog', (dialog) => dialog.dismiss())
  // O próprio app pode redirecionar durante o carregamento (ex.: sem permissão), o que cancela o goto.
  const visit = async (url) => { try { await page.goto(url, { waitUntil: 'domcontentloaded' }) } catch { /* redirecionado */ } }

  await page.goto(`${BASE}/entrar`)
  await checkFields(page, 'login')
  await page.getByLabel('E-mail fictício').fill(email)
  await page.getByRole('button', { name: 'Entrar como conta fictícia' }).click()
  await page.waitForURL((url) => !url.pathname.endsWith('/entrar'), { timeout: 15000 })
  await page.waitForTimeout(1500)

  const seen = new Set()
  const queue = [new URL(page.url()).pathname]
  const enqueue = (path) => { if (path.startsWith(BASE_PATH) && !seen.has(path) && !queue.includes(path)) queue.push(path) }
  while (queue.length && seen.size < MAX_PAGES) {
    const path = queue.shift()
    seen.add(path)
    where = path
    await visit(ORIGIN + path)
    await page.waitForTimeout(1500)
    await checkFields(page, `${email} ${path}`)
    for (const href of await page.$$eval('a[href^="/"]', (links) => links.map((link) => new URL(link.href).pathname))) {
      if (!/\.[a-z0-9]+$/i.test(href)) enqueue(href)
    }
    for (const tab of await page.getByRole('tab').all()) {
      try {
        const name = (await tab.innerText()).trim()
        where = `${path} aba ${name}`
        await tab.click({ timeout: 2000 })
        await page.waitForTimeout(800)
        await checkFields(page, `${email} ${where}`)
        enqueue(new URL(page.url()).pathname)
      } catch { /* aba que sumiu com a navegação */ }
    }
    if (new URL(page.url()).pathname !== path) { await visit(ORIGIN + path); await page.waitForTimeout(1200) }
    const buttons = page.getByRole('button')
    const total = await buttons.count()
    for (let index = 0; index < total; index++) {
      const button = buttons.nth(index)
      try {
        const label = ((await button.getAttribute('aria-label', { timeout: 500 })) || (await button.innerText({ timeout: 500 }))).trim()
        if (!label || SKIP.test(label) || !(await button.isVisible()) || !(await button.isEnabled())) continue
        where = `${path} botão "${label.slice(0, 40)}"`
        await button.click({ timeout: 1500 })
        await page.waitForTimeout(600)
        await checkFields(page, `${email} ${where}`)
        await page.keyboard.press('Escape')
        await page.waitForTimeout(200)
        const now = new URL(page.url()).pathname
        if (now !== path) { enqueue(now); await visit(ORIGIN + path); await page.waitForTimeout(1200) }
      } catch { /* botão que sumiu ao reabrir a página */ }
    }
  }
  await page.close()
  return seen.size
}

const browser = await chromium.launch({ channel: 'chrome' })
for (const email of ACCOUNTS) {
  try {
    console.log(`${email}: ${await audit(browser, email)} páginas`)
  } catch (error) {
    add('falha da auditoria', error.message.split('\n')[0], email)
  }
}
await browser.close()

if (findings.size === 0) {
  console.log('Nenhuma issue, mensagem de console, erro HTTP ou campo sem id/name.')
} else {
  console.log(`\n${findings.size} achado(s):`)
  for (const [text, where] of findings) console.log(`- ${text}\n    em ${where}`)
  process.exitCode = 1
}
