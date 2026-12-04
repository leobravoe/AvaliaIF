import { type CSSProperties, memo, useId } from 'react'
import { CheckCircle2, Minus, Plus } from 'lucide-react'
import { type Criterion, type RubricBand, rubricLabel } from '@avaliaif/shared'
import { cx } from '../ui/index.tsx'

interface ScoreInputProps {
  criterion: Criterion
  /** Texto digitado ('' = sem nota). Mantido como texto para aceitar vírgula durante a digitação. */
  raw: string
  /** Valor válido correspondente a `raw`, ou undefined (sem nota ou inválido). */
  value: number | undefined
  error?: string
  scale: number
  rubric: RubricBand[]
  disabled?: boolean
  onChange: (criterionId: string, raw: string) => void
}

/** Passo do controle: meio ponto em escalas até 10, um ponto nas demais. */
const stepFor = (maxScore: number) => (maxScore <= 10 ? 0.5 : 1)

const formatValue = (value: number) =>
  value.toLocaleString('pt-BR', { minimumFractionDigits: Number.isInteger(value) ? 0 : 1, maximumFractionDigits: 1 })

/** Marcas da escala: inteiros até 10 (rótulo nos pares); acima disso, cinco divisões. */
const ticksFor = (maxScore: number) => {
  if (maxScore <= 10) return Array.from({ length: Math.floor(maxScore) + 1 }, (_, i) => ({ value: i, label: i % 2 === 0 || maxScore <= 5 }))
  return Array.from({ length: 6 }, (_, i) => ({ value: Math.round((maxScore * i) / 5), label: true }))
}

/**
 * Controle de nota de um critério. A estrutura tem altura e largura fixas: o trilho ocupa a linha
 * inteira e a classificação da rubrica fica numa área reservada, para que nada mude de tamanho
 * durante o arraste. Baseado no input range nativo (teclado e leitor de tela), com estado
 * "sem nota" distinto de zero, botões − e + e campo para digitar.
 */
const ScoreInputComponent = ({ criterion, raw, value, error, scale, rubric, disabled, onChange }: ScoreInputProps) => {
  const id = useId()
  const step = stepFor(criterion.maxScore)
  const empty = value === undefined
  const ratio = empty ? 0 : Math.min(1, Math.max(0, value / criterion.maxScore))
  const label = empty ? '' : rubricLabel(ratio * scale, scale, rubric)
  const set = (next: number) => onChange(criterion.id, String(Math.min(criterion.maxScore, Math.max(0, Math.round(next / step) * step))))
  const style = { '--p': ratio } as CSSProperties

  return (
    <div role="group" aria-labelledby={`${id}-name`} className={cx('rounded-xl border p-4 transition-colors', error ? 'border-danger' : empty ? 'border-slate-200' : 'border-brand-200 bg-brand-50/40')}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p id={`${id}-name`} className="font-semibold text-ink">{criterion.name}</p>
          <p className="text-xs text-slate-500">Peso {criterion.weight} · nota de 0 a {criterion.maxScore}</p>
        </div>
        <span className="shrink-0 text-brand-700" aria-hidden>{!empty && <CheckCircle2 className="size-5" />}</span>
      </div>
      {criterion.description && <p id={`${id}-desc`} className="mt-2 text-sm text-slate-600">{criterion.description}</p>}

      {/* Linha de valor: larguras fixas, nada muda de tamanho conforme a nota. */}
      {/* Celular: valor e classificação numa linha, controles na seguinte; telas maiores: tudo numa linha. */}
      <div className="mt-3 grid grid-cols-[5rem_minmax(0,1fr)] items-center gap-x-2 gap-y-2 sm:grid-cols-[5rem_minmax(0,1fr)_auto]">
        <p className="tabular-nums" aria-hidden>
          <span className={cx('text-3xl font-bold', empty ? 'text-slate-300' : 'text-ink')}>{empty ? '—' : formatValue(value)}</span>
          <span className="text-sm text-slate-500">/{criterion.maxScore}</span>
        </p>
        {/* Área flexível de largura definida pelo espaço livre, não pelo texto: a etiqueta muda sem mover nada. */}
        <span className="min-w-0" aria-hidden>
          <span className={cx('inline-block max-w-full overflow-hidden text-ellipsis whitespace-nowrap rounded-full px-2.5 py-1 align-middle text-xs font-semibold', empty ? 'text-slate-500' : 'bg-sky-100 text-sky-900')}>
            {empty ? (disabled ? 'Sem nota' : 'Sem nota · toque ou arraste') : label}
          </span>
        </span>
        <span className="col-span-2 flex items-center justify-end gap-1 sm:col-span-1">
          <button type="button" disabled={disabled || empty || value === 0} onClick={() => set((value ?? 0) - step)}
            className="grid size-11 place-items-center rounded-lg border border-slate-300 bg-white text-ink hover:bg-slate-50 disabled:opacity-40" aria-label={`Diminuir nota de ${criterion.name}`}>
            <Minus className="size-4" aria-hidden />
          </button>
          <button type="button" disabled={disabled || value === criterion.maxScore} onClick={() => set(empty ? step : value + step)}
            className="grid size-11 place-items-center rounded-lg border border-slate-300 bg-white text-ink hover:bg-slate-50 disabled:opacity-40" aria-label={`Aumentar nota de ${criterion.name}`}>
            <Plus className="size-4" aria-hidden />
          </button>
          <input
            id={`${id}-value`}
            name={`nota-${criterion.id}`}
            inputMode="decimal"
            disabled={disabled}
            aria-label={`Nota de ${criterion.name} (digite)`}
            aria-invalid={error ? true : undefined}
            className={cx('h-11 w-16 rounded-lg border px-2 text-right tabular-nums disabled:bg-slate-100', error ? 'border-danger' : 'border-slate-300')}
            value={raw}
            placeholder="—"
            onChange={(event) => onChange(criterion.id, event.target.value)}
          />
        </span>
      </div>

      {/* Trilho: largura constante; o primeiro toque define a nota no ponto tocado. */}
      <div className="score-track mt-2" style={style}>
        <input
          id={`${id}-range`}
          name={`nota-${criterion.id}-faixa`}
          type="range"
          className={cx('score-range', empty && 'is-empty')}
          min={0}
          max={criterion.maxScore}
          step={step}
          value={value ?? 0}
          disabled={disabled}
          aria-labelledby={`${id}-name`}
          aria-describedby={criterion.description ? `${id}-desc` : undefined}
          aria-valuetext={empty ? 'sem nota' : `${formatValue(value)} de ${criterion.maxScore}${label ? ` — ${label}` : ''}`}
          onChange={(event) => onChange(criterion.id, event.target.value)}
          onClick={(event) => { if (empty) onChange(criterion.id, event.currentTarget.value) }}
        />
        <div className="score-bands" aria-hidden>
          {[...rubric].sort((a, b) => a.min - b.min).map((band, index, all) => (
            <span key={band.label + index} title={band.label} style={{ left: `${band.min * 100}%`, width: `${(band.max - band.min) * 100}%`, opacity: 0.25 + (0.75 * (index + 1)) / all.length }} />
          ))}
        </div>
        <div className="score-ticks" aria-hidden>
          {ticksFor(criterion.maxScore).map((tick) => (
            <span key={tick.value} style={{ '--t': tick.value / criterion.maxScore } as CSSProperties}>{tick.label ? tick.value : ''}</span>
          ))}
        </div>
      </div>
      {/* Espaço reservado para erro: não desloca o restante do formulário. */}
      <p className="mt-1 min-h-5 text-xs text-danger" role={error ? 'alert' : undefined}>{error ?? ''}</p>
    </div>
  )
}

const ScoreInput = memo(ScoreInputComponent)

export { ScoreInput, stepFor, formatValue }
