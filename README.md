# AvaliaIF

Plataforma de avaliação de projetos acadêmicos entre pares no Instituto Federal de Santa Catarina (IFSC). Front-end e back-end são mantidos juntos em [leobravoe/avaliaif](https://github.com/leobravoe/avaliaif).

## Começar uma sessão

Leia [AGENTS.md](AGENTS.md), [o estado do projeto](docs/ROADMAP.md) e [a arquitetura](docs/ARQUITETURA.md). A [proposta original](docs/PROPOSTA.md) descreve o produto, os exemplos e as sugestões para etapas futuras.

| Pasta | Conteúdo |
| --- | --- |
| [frontend](frontend/README.md) | Interface de alunos e servidores (React, TypeScript, Vite, Tailwind) |
| [shared](shared/README.md) | Contratos, cálculo das notas, geração de atribuições e publicação |
| [functions](functions/README.md) | Reservada; não há Cloud Functions no plano Spark |
| [tests](tests/README.md) | Testes unitários, de regras nos emuladores e dados de demonstração |
| [firestore.rules](firestore.rules) | Autorização e integridade de todos os dados |

## Preparar um clone

Requisitos: Git, Node.js 22.12 ou superior com npm 11.20 ou superior (que respeita a lista de scripts de instalação do `package.json`) e Java 21 ou superior, necessário para os emuladores. Na raiz do clone:

```sh
git config --local core.hooksPath .githooks
git remote get-url origin
npm ci
```

Confira se a URL identifica este repositório. O hook verifica a mensagem ao criar o commit. O fluxo **Autoria / validar** confere o histórico introduzido em pushes e pull requests. Para exigir o resultado antes da integração, a regra da branch precisa exigir pull request e o check `validar`, restringindo bypass.

## Comandos

| Comando | Efeito |
| --- | --- |
| `npm run test:unit` | Cálculo, atribuições, importação, publicação e PDF |
| `npm run test:rules` | Sobe os emuladores e executa os testes de regras e concorrência |
| `npm run emulators` | Emuladores de Authentication e Firestore (interface em http://localhost:4000) |
| `npm run seed` | Com os emuladores ligados, cria a turma fictícia de 30 alunos |
| `npm run ensaio` | Com os emuladores ligados, cria uma turma de ensaio a partir de `dados-locais/alunos.csv` e `projetos.csv` |
| `npm run ensaio:simulado` | Igual, e envia avaliações simuladas por todos os alunos, exceto um |
| `npm run dev:emulators` | Aplicação ligada aos emuladores, com login fictício |
| `npm run dev` | Aplicação ligada ao Firebase real (requer `frontend/.env.local`) |
| `npm run build` | Gera `frontend/dist` para o GitHub Pages |
| `npm run typecheck` | Verificação de tipos de todos os pacotes |

Para experimentar localmente, rode `npm run emulators` num terminal, `npm run seed` e `npm run dev:emulators` em outro. Entre como `prof@ifsc.edu.br` ou `aluno01@aluno.ifsc.edu.br`.

## Ensaio com a turma real

Para testar o ciclo inteiro com os seus alunos e projetos sem tocar no Firebase real:

1. Deixe `dados-locais/alunos.csv` (colunas `email,nome,matricula`) e `dados-locais/projetos.csv` (colunas `titulo,equipe,ordem,integrantes`). A pasta é ignorada pelo git.
2. Terminal 1: `npm run emulators` (requer Java 21 ou superior).
3. Terminal 2: `npm run ensaio:simulado` (ou `npm run ensaio` para começar sem nenhuma avaliação). O comando mostra qual aluno ficou sem avaliações; para escolher outro, defina `ENSAIO_ALUNO` com o e-mail dele.
4. `npm run dev:emulators` e abra http://localhost:5173. Entre como o aluno indicado para avaliar, e como `prof@ifsc.edu.br` para encerrar, revisar e publicar.

Os dados ficam só nos emuladores e somem ao desligá-los. Rodar de novo cria outra turma de ensaio.

No site real, a aba **Visão do aluno** mostra, sem efeito sobre os dados, a tela de qualquer aluno com os mesmos componentes do site do aluno, no computador ou no celular, em três etapas: **Avaliação** (painel e formulários, somente leitura), **Resultados publicados** (a publicação ativa como esse aluno a vê) e **Prévia dos resultados** (calculada em memória com avaliações simuladas ou com as já recebidas). O antigo endereço `/previa` abre essa etapa.

## Infraestrutura gratuita

O front-end é publicado em https://leobravoe.github.io/avaliaif/ pelo workflow [pages.yml](.github/workflows/pages.yml). O Firebase (`avaliaif-516321`, plano Spark) fornece só o login Google e o Firestore padrão. As regras são publicadas com `npx firebase deploy --only firestore` após `npx firebase login`. A proposta original é histórica; para a arquitetura vigente, consulte [as decisões](docs/DECISIONS.md) e [a arquitetura](docs/ARQUITETURA.md).
