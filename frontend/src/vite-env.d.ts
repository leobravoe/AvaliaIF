/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY?: string
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string
  readonly VITE_FIREBASE_PROJECT_ID?: string
  readonly VITE_FIREBASE_APP_ID?: string
  /** Client ID Web do OAuth (público), usado pelo botão do Google Identity Services. */
  readonly VITE_GOOGLE_CLIENT_ID?: string
  readonly VITE_USE_EMULATORS?: string
}
