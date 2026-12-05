import type { ReactNode } from 'react'
import { PlayCircle } from 'lucide-react'
import type { CycleDoc } from '@avaliaif/shared'
import type { Timestamp } from 'firebase/firestore'
import { formatDateTime } from '../../utils/format.ts'
import { HelpVideo, type HelpVideoId } from '../ui/HelpVideo.tsx'

type Cycle = CycleDoc<Timestamp>

/** Lista numerada de passos, com o número em destaque. */
const Steps = ({ items }: { items: ReactNode[] }) => (
  <ol className="space-y-3">
    {items.map((item, index) => (
      <li key={index} className="flex gap-3 text-sm text-slate-700">
        <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-700 text-xs font-bold text-white">{index + 1}</span>
        <span className="pt-0.5">{item}</span>
      </li>
    ))}
  </ol>
)

/** Vídeo recolhido; só os metadados (e o primeiro quadro) são baixados antes do play. */
const VideoDetails = ({ summary, video, label, note }: { summary: string; video: HelpVideoId; label: string; note?: string }) => (
  <details className="mt-4 rounded-lg border border-slate-200 bg-slate-50 text-sm">
    <summary className="flex cursor-pointer items-center gap-2 px-3 py-2 font-semibold text-brand-700"><PlayCircle className="size-4" aria-hidden />{summary}</summary>
    {note && <p className="px-3 pb-2 text-xs text-slate-600">{note}</p>}
    <HelpVideo id={video} className="rounded-b-lg" label={label} />
  </details>
)

const feedbackRule = (settings: Cycle['settings']) => {
  if (settings.requirePositiveFeedback && settings.requireImprovementFeedback) return ' (os dois são obrigatórios)'
  if (settings.requirePositiveFeedback) return ' (pontos positivos são obrigatórios)'
  if (settings.requireImprovementFeedback) return ' (sugestões de melhoria são obrigatórias)'
  return ''
}

/** Passos para avaliar, ajustados às regras do ciclo, e o vídeo da avaliação. */
const EvaluationGuide = ({ cycle }: { cycle: Cycle }) => {
  const { settings } = cycle
  const steps: ReactNode[] = [
    <>Na lista de projetos abaixo, clique em <strong>Avaliar</strong>.{settings.allowSelfEvaluation ? '' : ' O seu próprio projeto não precisa ser avaliado.'}{settings.projectRelease === 'manual' ? <> Cada projeto fica como <strong>Aguardando apresentação</strong> até a equipe apresentar e o servidor liberar a avaliação.</> : null}</>,
    <>Em cada critério, leia a descrição e dê a nota: toque no trilho, arraste o marcador, use <strong>−</strong> e <strong>+</strong> ou digite o número. O peso do critério aparece abaixo do nome.</>,
  ]
  if (settings.allowComments) {
    steps.push(<>Escreva os pontos positivos e as sugestões de melhoria{feedbackRule(settings)}. A equipe lê os comentários sem saber quem escreveu.</>)
  }
  steps.push(
    <>Clique em <strong>Enviar</strong>. O botão <strong>Rascunho</strong> salva sem enviar, mas o rascunho ainda não conta como avaliação concluída.</>,
    <>Repita em todos os projetos até {formatDateTime(cycle.endAt)}.{settings.allowEvaluationEditing ? <> Até o prazo, <strong>Editar</strong> reabre uma avaliação enviada.</> : ' Depois de enviada, a avaliação não pode ser alterada.'}</>,
  )
  return (
    <>
      <Steps items={steps} />
      <VideoDetails
        summary="Ver em vídeo como avaliar"
        video="aluno-avaliar"
        label="Vídeo: o aluno abre o ciclo, clica em Avaliar, dá a nota de cada critério, escreve o feedback e envia. Ambiente de teste com dados fictícios."
      />
    </>
  )
}

/** Passos para conferir os resultados publicados, conforme a visibilidade do ciclo, e o vídeo. */
const ResultsGuide = ({ cycle, published }: { cycle: Cycle; published: boolean }) => {
  const visibility = cycle.settings.resultsVisibility
  const steps: ReactNode[] = [
    published
      ? <>Clique em <strong>Ver resultados publicados</strong>.</>
      : <>Depois do prazo, o servidor confere as avaliações e publica os resultados. Então aparece aqui o botão <strong>Ver resultados publicados</strong>.</>,
    <>Em <strong>Meu projeto</strong>, veja a nota do seu projeto{visibility === 'private' ? '' : ' comparada com a média da turma e da categoria'}, o desempenho em cada critério, a distribuição das notas, os pontos fortes e os comentários recebidos.</>,
  ]
  if (visibility === 'open') {
    steps.push(<>Em <strong>Todos os projetos</strong>, filtre por categoria, ordene a tabela pelo critério que quiser e marque até dois projetos para comparar com o seu.</>)
  } else if (visibility === 'shared') {
    steps.push(<>As notas dos demais projetos também aparecem, sem os comentários deles.</>)
  }
  steps.push(<>Use <strong>Baixar relatório (PDF)</strong> para guardar uma cópia. Quem avaliou nunca é identificado.</>)
  return (
    <>
      <Steps items={steps} />
      <VideoDetails
        summary="Ver em vídeo como conferir os resultados"
        video="aluno-resultados"
        note={visibility === 'open' ? undefined : 'O vídeo também mostra a aba "Todos os projetos", que só aparece quando o servidor abre os resultados à turma.'}
        label="Vídeo: o aluno abre os resultados publicados, confere a nota, os gráficos e os comentários do seu projeto e compara com os outros projetos da categoria. Ambiente de teste com dados fictícios."
      />
    </>
  )
}

export { EvaluationGuide, ResultsGuide }
