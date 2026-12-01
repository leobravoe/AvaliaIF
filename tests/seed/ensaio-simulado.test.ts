import { it } from 'vitest'
import { runRehearsal } from './ensaio.ts'

it('ensaio com a turma real e avaliações simuladas', () => runRehearsal(true), 600_000)
