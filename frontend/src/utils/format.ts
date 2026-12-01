import type { CyclePhase } from '@avaliaif/shared'
import type { Tone } from '../components/ui/index.tsx'

interface MillisLike {
  toMillis(): number
}

const pad = (value: number) => String(value).padStart(2, '0')

/** Valor para <input type="datetime-local"> no fuso do navegador. */
const toLocalInput = (value: Date | MillisLike): string => {
  const date = value instanceof Date ? value : new Date(value.toMillis())
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const fromLocalInput = (value: string): Date => new Date(value)

const formatDateTime = (value: MillisLike | Date | null | undefined): string => {
  if (!value) return '—'
  const date = value instanceof Date ? value : new Date(value.toMillis())
  return date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}

const formatPercent = (value: number, digits = 1): string =>
  `${value.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`

const phaseTone = (phase: CyclePhase): Tone => {
  switch (phase) {
    case 'published':
      return 'success'
    case 'ready':
    case 'review':
      return 'info'
    case 'awaiting':
    case 'opening':
    case 'editing':
      return 'pending'
    case 'evaluating':
    case 'scheduled':
      return 'info'
    default:
      return 'neutral'
  }
}

export { toLocalInput, fromLocalInput, formatDateTime, formatPercent, phaseTone }
