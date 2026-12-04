import { useCallback, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { STAFF_DOMAIN, STUDENT_DOMAIN } from '@avaliaif/shared'
import { useAuth } from '../../contexts/AuthContext.tsx'
import { firebaseConfigured, googleClientId, useEmulators } from '../../config/firebase.ts'
import { GoogleSignInButton } from '../../components/GoogleSignInButton.tsx'
import { Alert, Button, Input, Spinner } from '../../components/ui/index.tsx'

const LoginPage = () => {
  const auth = useAuth()
  const [email, setEmail] = useState('prof@ifsc.edu.br')
  const from = (useLocation().state as { from?: string } | null)?.from
  const { signInWithIdToken: signInWithToken } = auth
  const signInWithIdToken = useCallback((token: string) => void signInWithToken(token), [signInWithToken])
  if (auth.loading && !auth.error) return <Spinner />
  if (auth.user) return <Navigate to={from && from.startsWith('/') ? from : '/'} replace />
  return (
    <main className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm ring-1 ring-slate-200">
        <div className="mb-6 flex items-center gap-3">
          <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-brand-600 text-xl font-bold text-white">✓</span>
          <div>
            <h1 className="text-2xl font-bold">AvaliaIF</h1>
            <p className="text-sm text-slate-600">Avaliação de projetos acadêmicos entre pares</p>
          </div>
        </div>
        <p className="mb-6 text-sm text-slate-700">
          Entre com sua conta institucional do Google: <strong>@{STAFF_DOMAIN}</strong> para servidores ou <strong>@{STUDENT_DOMAIN}</strong> para alunos.
        </p>
        {!firebaseConfigured && (
          <div className="mb-4"><Alert tone="pending" title="Firebase não configurado">Defina as variáveis VITE_FIREBASE_* (veja frontend/.env.example).</Alert></div>
        )}
        {auth.error && <div className="mb-4"><Alert tone="danger">{auth.error}</Alert></div>}
        {googleClientId && firebaseConfigured
          ? <GoogleSignInButton clientId={googleClientId} onCredential={signInWithIdToken} />
          : <Button className="w-full" onClick={() => void auth.signIn()} disabled={!firebaseConfigured}>Entrar com Google</Button>}
        {useEmulators && (
          <form className="mt-6 space-y-2 border-t border-slate-200 pt-4" onSubmit={(event) => { event.preventDefault(); void auth.signInEmulator(email.trim().toLowerCase()) }}>
            <p className="text-xs text-amber-800">Modo emulador: entre com uma conta Google fictícia.</p>
            <Input aria-label="E-mail fictício" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Button type="submit" variant="secondary" className="w-full">Entrar como conta fictícia</Button>
          </form>
        )}
      </div>
    </main>
  )
}

export default LoginPage
