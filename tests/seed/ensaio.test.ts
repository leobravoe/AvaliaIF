import { it } from 'vitest'
import { runRehearsal } from './ensaio.ts'

it('ensaio com a turma real, sem avaliações', () => runRehearsal(false), 600_000)
