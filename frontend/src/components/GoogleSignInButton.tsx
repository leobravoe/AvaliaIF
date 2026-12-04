import { useEffect, useRef, useState } from 'react'

/**
 * Botão "Fazer login com o Google" do Google Identity Services. Diferente do `signInWithPopup`,
 * ele não consulta `window.closed` de uma janela do Google, o que gerava avisos de
 * Cross-Origin-Opener-Policy no console. Devolve um ID token, trocado por uma sessão do Firebase
 * com `signInWithCredential`.
 */

interface GoogleId {
  initialize: (options: { client_id: string; callback: (response: { credential?: string }) => void; auto_select?: boolean; ux_mode?: 'popup'; use_fedcm_for_button?: boolean }) => void
  renderButton: (parent: HTMLElement, options: Record<string, string | number>) => void
}

declare global {
  interface Window { google?: { accounts?: { id?: GoogleId } } }
}

const GSI_SRC = 'https://accounts.google.com/gsi/client'

let loading: Promise<GoogleId> | null = null

const loadGoogleId = () => {
  loading ??= new Promise<GoogleId>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = GSI_SRC
    script.async = true
    script.onload = () => (window.google?.accounts?.id ? resolve(window.google.accounts.id) : reject(new Error('GIS indisponível')))
    script.onerror = () => {
      loading = null
      script.remove()
      reject(new Error('GIS indisponível'))
    }
    document.head.append(script)
  })
  return loading
}

// `initialize` só pode ser chamado uma vez por página; o callback atual fica neste ponteiro.
let initializedFor: string | null = null
let onToken: (token: string) => void = () => undefined

const GoogleSignInButton = ({ clientId, onCredential }: { clientId: string; onCredential: (idToken: string) => void }) => {
  const container = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    onToken = onCredential
  }, [onCredential])

  useEffect(() => {
    let active = true
    loadGoogleId().then((googleId) => {
      if (!active || !container.current) return
      if (initializedFor !== clientId) {
        googleId.initialize({
          client_id: clientId,
          callback: (response) => { if (response.credential) onToken(response.credential) },
          auto_select: false,
          ux_mode: 'popup',
          use_fedcm_for_button: true,
        })
        initializedFor = clientId
      }
      googleId.renderButton(container.current, {
        type: 'standard', theme: 'filled_blue', size: 'large', text: 'signin_with', shape: 'rectangular',
        logo_alignment: 'center', locale: 'pt-BR', width: Math.min(400, container.current.clientWidth || 320),
      })
    }, () => active && setFailed(true))
    return () => { active = false }
  }, [clientId])

  if (failed) return <p role="alert" className="text-sm text-red-700">Não foi possível carregar o login do Google. Verifique a conexão e recarregue a página.</p>
  return <div ref={container} className="flex min-h-11 w-full justify-center" />
}

export { GoogleSignInButton }
