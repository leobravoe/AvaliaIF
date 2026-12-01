import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { type RulesTestEnvironment, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import type { Firestore } from 'firebase/firestore'

const PROJECT = 'demo-avaliaif'
const AUTH = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9099'

/** Conecta aos emuladores já ligados (npm run emulators), sem apagar dados existentes. */
const connect = async (): Promise<RulesTestEnvironment> => {
  const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080').split(':')
  try {
    return await initializeTestEnvironment({
      projectId: PROJECT,
      firestore: { host: host!, port: Number(port), rules: readFileSync(resolve(import.meta.dirname, '../../firestore.rules'), 'utf8') },
    })
  } catch (cause) {
    throw new Error('Emuladores desligados. Rode "npm run emulators" em outro terminal antes deste comando.', { cause })
  }
}

/** Cria (ou recupera) a conta Google fictícia no emulador de Authentication e devolve o uid. */
const googleAccount = async (email: string): Promise<string> => {
  const response = await fetch(`http://${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=demo-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      requestUri: 'http://localhost',
      returnSecureToken: true,
      postBody: `id_token=${encodeURIComponent(JSON.stringify({ sub: `emu-${email}`, email, email_verified: true, name: email.split('@')[0] }))}&providerId=google.com`,
    }),
  })
  const body = (await response.json()) as { localId?: string }
  if (!body.localId) throw new Error(`Falha ao criar ${email}: ${JSON.stringify(body)}`)
  return body.localId
}

/** Firestore autenticado como a conta, sujeito às regras reais. */
const asUser = (env: RulesTestEnvironment, uid: string, email: string): Firestore =>
  env.authenticatedContext(uid, { email, email_verified: true, firebase: { sign_in_provider: 'google.com', identities: {} } } as never)
    .firestore() as unknown as Firestore

/** Executa tarefas com concorrência limitada. */
const pool = async <T>(items: T[], size: number, task: (item: T) => Promise<void>) => {
  const queue = [...items]
  await Promise.all(Array.from({ length: Math.min(size, queue.length) }, async () => {
    for (let item = queue.shift(); item !== undefined; item = queue.shift()) await task(item)
  }))
}

export { connect, googleAccount, asUser, pool }
