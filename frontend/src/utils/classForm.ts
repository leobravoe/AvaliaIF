import { DEFAULT_CLASS_COLOR, classColor } from '@avaliaif/shared'
import type { ClassInput } from '../services/operations.ts'

const emptyClass = (): ClassInput => ({
  name: '',
  campus: '',
  course: '',
  subject: '',
  year: new Date().getFullYear(),
  semester: '',
  description: '',
  color: DEFAULT_CLASS_COLOR,
})

/** Campos que o formulário edita; turmas sem cor (inclusive as antigas) começam em Branco. */
const formOf = (initial: ClassInput): ClassInput => ({
  name: initial.name,
  campus: initial.campus,
  course: initial.course,
  subject: initial.subject,
  year: initial.year,
  semester: initial.semester,
  description: initial.description,
  color: classColor(initial.color).id,
})

/** Verdadeiro quando algum campo difere do estado inicial (o modal confirma antes de descartar). */
const isClassFormDirty = (form: ClassInput, initial: ClassInput = emptyClass()) => {
  const base = formOf(initial)
  return (Object.keys(base) as Array<keyof ClassInput>).some((key) => form[key] !== base[key])
}

export { emptyClass, formOf, isClassFormDirty }
