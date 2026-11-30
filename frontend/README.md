# Front-end

Interface responsiva de alunos e servidores em React, TypeScript, Vite, Tailwind CSS e Recharts. Publicada como site estático no GitHub Pages (`base` `/AvaliaIF/`, rotas com `HashRouter`).

| Pasta | Conteúdo |
| --- | --- |
| `src/services/operations.ts` | Todas as leituras e escritas no Firestore. Os testes de regras usam este mesmo módulo. |
| `src/pages/staff` | Turmas, alunos, ciclos, projetos, participação, avaliações, resultados, publicação e relatórios |
| `src/pages/student` | Painel, formulário de avaliação com rascunho local e resultados publicados |
| `src/components` | Componentes de interface, layout e gráficos com tabela alternativa |
| `src/utils` | Exportação CSV, Excel e PDF no navegador, e formatação |

Configuração: copie `.env.example` para `.env.local` e preencha com os dados do app Web do Firebase. Esses valores são públicos. O modo `npm run dev:emulators` usa `.env.emulators` e oferece um login fictício que só funciona no emulador.

Exibir ao aluno apenas a publicação que as regras autorizam. A interface não é a garantia de segurança.
