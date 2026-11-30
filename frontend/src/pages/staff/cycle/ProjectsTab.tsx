import { useEffect, useState } from 'react'
import { ExternalLink, Pencil, Plus, QrCode, Trash2 } from 'lucide-react'
import { db } from '../../../config/firebase.ts'
import { useAction } from '../../../hooks/useAsync.ts'
import { type ProjectInput, deleteProject, saveProject } from '../../../services/operations.ts'
import { Alert, Badge, Button, Card, Checkbox, Empty, Field, Input, Modal, Textarea } from '../../../components/ui/index.tsx'
import type { CycleContext } from './types.ts'

const emptyProject = (order: number): ProjectInput => ({
  title: '',
  description: '',
  teamName: '',
  memberEmails: [],
  memberNames: [],
  imageUrl: '',
  repositoryUrl: '',
  applicationUrl: '',
  videoUrl: '',
  instructions: '',
  order,
})

const validUrl = (value: string) => !value || /^https:\/\/\S+$/.test(value)

/** Link que leva o aluno diretamente ao formulário do projeto (após o login). */
const evaluationLink = (classId: string, cycleId: string, projectId: string) =>
  `${window.location.origin}${window.location.pathname}#/aluno/turmas/${classId}/ciclos/${cycleId}/avaliar/${projectId}`

const QrModal = ({ url, title, onClose }: { url: string | null; title: string; onClose: () => void }) => {
  const [image, setImage] = useState<string | null>(null)
  useEffect(() => {
    if (!url) return
    let active = true
    void import('qrcode').then((qr) => qr.toDataURL(url, { width: 512, margin: 2, errorCorrectionLevel: 'M' })).then((data) => active && setImage(data))
    return () => { active = false }
  }, [url])
  return (
    <Modal title={`QR Code — ${title}`} open={url !== null} onClose={onClose} footer={
      <>
        {image && <a className="inline-flex min-h-10 items-center rounded-lg px-4 text-sm font-semibold text-brand-700 hover:bg-brand-50" href={image} download={`qrcode-${title}.png`}>Baixar PNG</a>}
        <Button onClick={() => window.print()}>Imprimir</Button>
      </>
    }>
      <div className="text-center">
        {image ? <img src={image} alt={`QR Code para avaliar ${title}`} className="mx-auto size-64" /> : <p>Gerando…</p>}
        <p className="mt-2 text-lg font-semibold">{title}</p>
        <p className="break-all text-xs text-slate-500">{url}</p>
        <p className="mt-2 text-xs text-slate-600">O link exige login institucional e só abre o formulário para alunos com essa atribuição.</p>
      </div>
    </Modal>
  )
}

const ProjectsTab = ({ context }: { context: CycleContext }) => {
  const { classId, cycleId, cycle, projects, members } = context
  const editable = cycle.status === 'draft'
  const action = useAction()
  const [editing, setEditing] = useState<{ id: string | null; form: ProjectInput } | null>(null)
  const [memberFilter, setMemberFilter] = useState('')
  const [qr, setQr] = useState<{ url: string; title: string } | null>(null)
  const activeMembers = members.filter((member) => member.status === 'active')
  const nameOf = new Map(members.map((member) => [member.email, member.name || member.email]))
  const takenBy = new Map(projects.flatMap((project) => project.memberEmails.map((email) => [email, project] as const)))
  const unassigned = activeMembers.filter((member) => !takenBy.has(member.email))

  const toggleMember = (email: string) => {
    if (!editing) return
    const has = editing.form.memberEmails.includes(email)
    const memberEmails = has ? editing.form.memberEmails.filter((item) => item !== email) : [...editing.form.memberEmails, email]
    setEditing({ ...editing, form: { ...editing.form, memberEmails, memberNames: memberEmails.map((item) => nameOf.get(item) ?? item) } })
  }
  const urlFields = ['repositoryUrl', 'applicationUrl', 'videoUrl', 'imageUrl'] as const
  const formValid = editing && editing.form.title.trim() && urlFields.every((key) => validUrl(editing.form[key]))

  return (
    <div className="space-y-4">
      {!editable && <Alert tone="info">Projetos e integrantes ficam fixos após a abertura do ciclo.</Alert>}
      {editable && unassigned.length > 0 && projects.length > 0 && (
        <Alert tone="pending" title={`${unassigned.length} alunos ativos sem projeto`}>{unassigned.slice(0, 8).map((m) => m.name || m.email).join(', ')}{unassigned.length > 8 ? '…' : ''}</Alert>
      )}
      {action.error && <Alert tone="danger">{action.error}</Alert>}
      {editable && (
        <div className="flex justify-end">
          <Button icon={<Plus className="size-4" aria-hidden />} onClick={() => setEditing({ id: null, form: emptyProject(projects.length + 1) })}>Novo projeto</Button>
        </div>
      )}
      {projects.length === 0 ? <Empty title="Nenhum projeto cadastrado">Cadastre os projetos e selecione os integrantes entre os alunos da turma.</Empty> : (
        <ul className="grid gap-4 md:grid-cols-2">
          {projects.map((project) => (
            <li key={project.id}>
              <Card title={<span>{project.order ? `${project.order}. ` : ''}{project.title}</span>} actions={
                <>
                  {!editable && <Button variant="ghost" className="min-h-8 px-2" aria-label={`QR Code de ${project.title}`} onClick={() => setQr({ url: evaluationLink(classId, cycleId, project.id), title: project.title })}><QrCode className="size-4" aria-hidden /></Button>}
                  {editable && (
                    <>
                      <Button variant="ghost" className="min-h-8 px-2" aria-label={`Editar ${project.title}`} onClick={() => {
                        const { id, createdAt: _c, updatedAt: _u, ...form } = project
                        setEditing({ id, form })
                      }}><Pencil className="size-4" aria-hidden /></Button>
                      <Button variant="ghost" className="min-h-8 px-2" aria-label={`Excluir ${project.title}`} busy={action.busy === project.id} onClick={() => {
                        if (window.confirm(`Excluir o projeto "${project.title}"?`)) void action.run(project.id, async () => { await deleteProject(db, classId, cycleId, project.id); await context.reload() })
                      }}><Trash2 className="size-4" aria-hidden /></Button>
                    </>
                  )}
                </>
              }>
                {project.teamName && <p className="text-sm font-medium text-slate-700">{project.teamName}</p>}
                {project.description && <p className="mt-1 line-clamp-3 text-sm text-slate-600">{project.description}</p>}
                <p className="mt-2 text-xs text-slate-500">Integrantes ({project.memberEmails.length}): {project.memberNames.join(', ') || 'nenhum'}</p>
                <div className="mt-2 flex flex-wrap gap-3 text-sm">
                  {project.repositoryUrl && <a className="inline-flex items-center gap-1 text-brand-700 hover:underline" href={project.repositoryUrl} target="_blank" rel="noreferrer">Repositório <ExternalLink className="size-3" aria-hidden /></a>}
                  {project.applicationUrl && <a className="inline-flex items-center gap-1 text-brand-700 hover:underline" href={project.applicationUrl} target="_blank" rel="noreferrer">Aplicação <ExternalLink className="size-3" aria-hidden /></a>}
                  {project.videoUrl && <a className="inline-flex items-center gap-1 text-brand-700 hover:underline" href={project.videoUrl} target="_blank" rel="noreferrer">Vídeo <ExternalLink className="size-3" aria-hidden /></a>}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Modal title={editing?.id ? 'Editar projeto' : 'Novo projeto'} open={editing !== null} onClose={() => setEditing(null)} footer={
        <Button busy={action.busy === 'save'} disabled={!formValid} onClick={() => editing && void action.run('save', async () => {
          await saveProject(db, classId, cycleId, editing.id, { ...editing.form, title: editing.form.title.trim() })
          setEditing(null)
          await context.reload()
        })}>Salvar projeto</Button>
      }>
        {editing && (
          <div className="space-y-3">
            {action.error && <Alert tone="danger">{action.error}</Alert>}
            <Field label="Título *">{(id) => <Input id={id} value={editing.form.title} maxLength={200} onChange={(e) => setEditing({ ...editing, form: { ...editing.form, title: e.target.value } })} />}</Field>
            <div className="grid grid-cols-[2fr_1fr] gap-3">
              <Field label="Nome da equipe">{(id) => <Input id={id} value={editing.form.teamName} maxLength={120} onChange={(e) => setEditing({ ...editing, form: { ...editing.form, teamName: e.target.value } })} />}</Field>
              <Field label="Ordem">{(id) => <Input id={id} type="number" value={editing.form.order} onChange={(e) => setEditing({ ...editing, form: { ...editing.form, order: Math.round(Number(e.target.value)) } })} />}</Field>
            </div>
            <Field label="Descrição">{(id) => <Textarea id={id} value={editing.form.description} maxLength={5000} onChange={(e) => setEditing({ ...editing, form: { ...editing.form, description: e.target.value } })} />}</Field>
            {urlFields.map((key) => (
              <Field key={key} label={{ repositoryUrl: 'Link do repositório', applicationUrl: 'Link da aplicação', videoUrl: 'Link do vídeo', imageUrl: 'Imagem de apresentação (URL)' }[key]} error={validUrl(editing.form[key]) ? undefined : 'Use um endereço https://'}>
                {(id, d) => <Input id={id} aria-describedby={d} type="url" value={editing.form[key]} onChange={(e) => setEditing({ ...editing, form: { ...editing.form, [key]: e.target.value.trim() } })} />}
              </Field>
            ))}
            <Field label="Instruções complementares">{(id) => <Textarea id={id} value={editing.form.instructions} maxLength={5000} onChange={(e) => setEditing({ ...editing, form: { ...editing.form, instructions: e.target.value } })} />}</Field>
            <fieldset>
              <legend className="mb-1 text-sm font-medium text-slate-700">Integrantes ({editing.form.memberEmails.length})</legend>
              <Input aria-label="Filtrar alunos" placeholder="Filtrar alunos" value={memberFilter} onChange={(e) => setMemberFilter(e.target.value)} />
              <div className="mt-2 max-h-56 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
                {activeMembers.filter((member) => !memberFilter || `${member.name} ${member.email}`.toLowerCase().includes(memberFilter.toLowerCase())).map((member) => {
                  const other = takenBy.get(member.email)
                  const inOther = other && other.id !== editing.id
                  return (
                    <div key={member.email} className="flex items-center justify-between gap-2">
                      <Checkbox label={member.name || member.email} hint={member.name ? member.email : undefined} checked={editing.form.memberEmails.includes(member.email)} onChange={() => toggleMember(member.email)} />
                      {inOther && <Badge tone="pending">{other.title}</Badge>}
                    </div>
                  )
                })}
              </div>
            </fieldset>
          </div>
        )}
      </Modal>
      <QrModal url={qr?.url ?? null} title={qr?.title ?? ''} onClose={() => setQr(null)} />
    </div>
  )
}

export default ProjectsTab
