import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

/** Telas do aluno entre as quais se navega. */
type StudentTarget = { screen: 'home' } | { screen: 'cycle' } | { screen: 'evaluate'; projectId: string } | { screen: 'results' }

/**
 * Como cada tela do aluno leva a outra: no site do aluno, por endereço; na visão do servidor,
 * trocando a tela dentro da moldura, sem sair da página do servidor.
 */
type StudentNav = (target: StudentTarget) => { to?: string; onClick?: () => void }

/** Navegação real do aluno, por endereço. */
const studentRoutes = (classId: string, cycleId: string): StudentNav => (target) => {
  const cycle = `/aluno/turmas/${classId}/ciclos/${cycleId}`
  if (target.screen === 'home') return { to: '/aluno' }
  if (target.screen === 'cycle') return { to: cycle }
  if (target.screen === 'evaluate') return { to: `${cycle}/avaliar/${target.projectId}` }
  return { to: `${cycle}/resultados` }
}

/** Link ou botão, conforme a navegação disponível. */
const StudentLink = ({ nav, target, className, children }: { nav: StudentNav; target: StudentTarget; className?: string; children: ReactNode }) => {
  const destination = nav(target)
  return destination.to
    ? <Link to={destination.to} className={className}>{children}</Link>
    : <button type="button" onClick={destination.onClick} className={className}>{children}</button>
}

/** Item da trilha (breadcrumb) para uma tela do aluno. */
const crumbTo = (nav: StudentNav, label: string, target: StudentTarget) => ({ label, ...nav(target) })

export { studentRoutes, StudentLink, crumbTo }
export type { StudentNav, StudentTarget }
