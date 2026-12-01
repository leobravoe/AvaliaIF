import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { db } from '../../config/firebase.ts'
import { useActor } from '../../contexts/AuthContext.tsx'
import { useAction, useAsync } from '../../hooks/useAsync.ts'
import { createClass, listOwnClasses } from '../../services/operations.ts'
import { PageHeader } from '../../components/layout/Shell.tsx'
import { Alert, Badge, Button, Card, Checkbox, Empty, Modal, Spinner } from '../../components/ui/index.tsx'
import { ClassForm } from './ClassForm.tsx'

const ClassesPage = () => {
  const actor = useActor()
  const navigate = useNavigate()
  const classes = useAsync(() => listOwnClasses(db, actor), [actor.uid])
  const action = useAction()
  const [creating, setCreating] = useState(false)
  const [showArchived, setShowArchived] = useState(false)
  const visible = (classes.data ?? [])
    .filter((item) => showArchived || item.status === 'active')
    .sort((a, b) => b.year - a.year || a.name.localeCompare(b.name, 'pt-BR'))

  return (
    <>
      <PageHeader
        title="Minhas turmas"
        subtitle="Turmas sob sua responsabilidade e as compartilhadas com você. Somente servidores adicionados pelo responsável têm acesso."
        actions={<Button icon={<Plus className="size-4" aria-hidden />} onClick={() => setCreating(true)}>Nova turma</Button>}
      />
      {classes.error && <Alert tone="danger">{classes.error}</Alert>}
      <div className="mb-4"><Checkbox label="Mostrar turmas arquivadas" checked={showArchived} onChange={setShowArchived} /></div>
      {classes.loading ? <Spinner /> : visible.length === 0 ? (
        <Empty title="Nenhuma turma ainda">Crie uma turma e importe a lista de alunos para começar.</Empty>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((item) => (
            <li key={item.id}>
              <Link to={`/servidor/turmas/${item.id}`} className="block h-full rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200 transition hover:ring-brand-600">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-semibold">{item.name}</h2>
                  <span className="flex shrink-0 gap-1">
                    {item.ownerUid !== actor.uid && <Badge tone="info">Compartilhada</Badge>}
                    {item.status === 'archived' && <Badge>Arquivada</Badge>}
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-600">{[item.subject, item.course, item.campus].filter(Boolean).join(' · ') || 'Sem detalhes'}</p>
                <p className="mt-2 text-xs text-slate-500">{item.year}{item.semester ? `/${item.semester}` : ''}{item.ownerUid !== actor.uid ? ` · responsável: ${item.ownerEmail}` : ''}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Modal title="Nova turma" open={creating} onClose={() => setCreating(false)}>
        {action.error && <div className="mb-3"><Alert tone="danger">{action.error}</Alert></div>}
        <ClassForm
          submitLabel="Criar turma"
          busy={action.busy === 'create'}
          onSubmit={(input) => void action.run('create', async () => {
            const id = await createClass(db, actor, input)
            navigate(`/servidor/turmas/${id}`)
          })}
        />
      </Modal>
      <Card className="mt-8" title="Como funciona">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-700">
          <li>Crie a turma e cadastre os alunos por e-mail institucional (individual, colagem ou CSV).</li>
          <li>Crie um ciclo de avaliação com critérios, pesos, prazos e projetos.</li>
          <li>Abra o ciclo: o sistema gera as avaliações obrigatórias de cada aluno.</li>
          <li>Acompanhe a participação, registre dispensas justificadas e encerre.</li>
          <li>Revise os resultados e publique manualmente.</li>
        </ol>
      </Card>
    </>
  )
}

export default ClassesPage
