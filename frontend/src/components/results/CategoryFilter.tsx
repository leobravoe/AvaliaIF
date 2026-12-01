import { projectCategory } from '@avaliaif/shared'
import { cx } from '../ui/index.tsx'

/** "Todas" ou o nome de uma categoria. */
type CategoryChoice = string | null

/** Categorias presentes, em ordem alfabética, com a quantidade de projetos de cada uma. */
const categoriesOf = (items: Array<{ category?: string | null }>) => {
  const counts = new Map<string, number>()
  for (const item of items) counts.set(projectCategory(item), (counts.get(projectCategory(item)) ?? 0) + 1)
  return [...counts].sort(([a], [b]) => a.localeCompare(b, 'pt-BR')).map(([name, count]) => ({ name, count }))
}

/** Itens da categoria escolhida (todos quando nenhuma). */
const inCategory = <T extends { category?: string | null }>(items: T[], choice: CategoryChoice): T[] =>
  choice === null ? items : items.filter((item) => projectCategory(item) === choice)

/**
 * Posição de cada projeto pela média, contando só os da lista recebida (ex.: uma categoria).
 * Projetos sem média ficam sem posição.
 */
const positionsBy = <T extends { projectId: string }>(items: T[], average: (item: T) => number | null | undefined) => {
  const ranked = items.filter((item) => typeof average(item) === 'number').sort((a, b) => average(b)! - average(a)!)
  return new Map(ranked.map((item, index) => [item.projectId, index + 1]))
}

/** Botões para ver todos os projetos ou só os de uma categoria. Some quando há uma categoria só. */
const CategoryFilter = ({ categories, value, onChange, className }: {
  categories: Array<{ name: string; count: number }>
  value: CategoryChoice
  onChange: (value: CategoryChoice) => void
  className?: string
}) => {
  if (categories.length < 2) return null
  const option = (label: string, choice: CategoryChoice, count: number) => (
    <button
      key={label}
      type="button"
      aria-pressed={value === choice}
      onClick={() => onChange(choice)}
      className={cx(
        'min-h-9 rounded-full border px-3 text-sm font-medium transition',
        value === choice ? 'border-brand-700 bg-brand-700 text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-brand-600',
      )}
    >
      {label} <span className={cx('tabular-nums', value === choice ? 'text-white/80' : 'text-slate-500')}>({count})</span>
    </button>
  )
  return (
    <div role="group" aria-label="Filtrar por categoria" className={cx('flex flex-wrap items-center gap-2', className)}>
      <span className="text-sm font-medium text-slate-600">Categoria:</span>
      {option('Todas', null, categories.reduce((sum, item) => sum + item.count, 0))}
      {categories.map((category) => option(category.name, category.name, category.count))}
    </div>
  )
}

export { CategoryFilter, categoriesOf, inCategory, positionsBy }
export type { CategoryChoice }
