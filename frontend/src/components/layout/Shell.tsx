import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, LogOut } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext.tsx'
import { useEmulators } from '../../config/firebase.ts'

interface Crumb {
  label: string
  to?: string
  /** Alternativa a `to` para navegar sem trocar de página (ex.: tela do aluno vista pelo servidor). */
  onClick?: () => void
}

const Shell = ({ children }: { children: ReactNode }) => {
  const { user, role, signOutUser } = useAuth()
  return (
    <div className="min-h-screen">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:p-2">Ir para o conteúdo</a>
      <header className="no-print border-b border-brand-800 bg-brand-700 text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/" className="flex items-center gap-2 text-lg font-bold">
            <span aria-hidden className="grid size-8 place-items-center rounded-lg bg-white/15">✓</span>
            AvaliaIF
          </Link>
          {user && (
            <div className="flex items-center gap-3 text-sm">
              <span className="hidden text-right sm:block">
                <span className="block font-medium">{user.displayName || user.email}</span>
                <span className="block text-xs text-brand-100">{role === 'staff' ? 'Servidor' : 'Aluno'} · {user.email}</span>
              </span>
              <button type="button" onClick={() => void signOutUser()} className="flex items-center gap-1 rounded-lg px-2 py-1.5 hover:bg-white/10">
                <LogOut className="size-4" aria-hidden /> Sair
              </button>
            </div>
          )}
        </div>
        {useEmulators && <p className="bg-amber-400 px-4 py-1 text-center text-xs font-semibold text-amber-950">Emuladores locais — dados fictícios</p>}
      </header>
      <main id="conteudo" className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  )
}

const PageHeader = ({ crumbs, title, subtitle, actions }: { crumbs?: Crumb[]; title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) => (
  <div className="mb-6">
    {crumbs && crumbs.length > 0 && (
      <nav aria-label="Trilha" className="no-print mb-2 flex flex-wrap items-center gap-1 text-sm text-slate-600">
        {crumbs.map((crumb, index) => (
          <span key={`${crumb.label}-${index}`} className="flex items-center gap-1">
            {index > 0 && <ChevronRight className="size-3.5" aria-hidden />}
            {crumb.to
              ? <Link to={crumb.to} className="hover:text-brand-700 hover:underline">{crumb.label}</Link>
              : crumb.onClick
                ? <button type="button" onClick={crumb.onClick} className="hover:text-brand-700 hover:underline">{crumb.label}</button>
                : <span>{crumb.label}</span>}
          </span>
        ))}
      </nav>
    )}
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {subtitle && <div className="mt-1 text-sm text-slate-600">{subtitle}</div>}
      </div>
      {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
    </div>
  </div>
)

export { Shell, PageHeader }
export type { Crumb }
