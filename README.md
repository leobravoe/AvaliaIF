# AvaliaIF

Plataforma de avaliação de projetos acadêmicos entre pares no Instituto Federal de Santa Catarina (IFSC). Front-end e back-end são mantidos juntos em [leobravoe/AvaliaIF](https://github.com/leobravoe/AvaliaIF).

## Começar uma sessão

Leia [AGENTS.md](AGENTS.md) e [o estado do projeto](docs/ROADMAP.md). A [proposta original](docs/PROPOSTA.md) descreve o produto, os exemplos e as sugestões para etapas futuras.

| Pasta | Conteúdo |
| --- | --- |
| [frontend](frontend/README.md) | Interface de alunos e servidores |
| [functions](functions/README.md) | Back-end Firebase |
| [shared](shared/README.md) | Contratos utilizados pelas duas camadas |
| [tests](tests/README.md) | Cenários de aceitação e integração |

## Preparar um clone

Com Git e Node.js instalados, execute na raiz do clone:

```sh
git config --local core.hooksPath .githooks
git remote get-url origin
```

Confira se a URL identifica este repositório. O hook verifica a mensagem ao criar o commit. O fluxo **Autoria / validar** confere o histórico introduzido em pushes e pull requests. Para exigir o resultado antes da integração, a regra da branch precisa exigir pull request e o check `validar`, restringindo bypass.

A aplicação está na fase de preparação. Os comandos de desenvolvimento serão documentados quando os pacotes forem adicionados.

## Infraestrutura gratuita

O projeto `avaliaif-516321` usa o plano Spark. O alvo de hospedagem é o Firebase Hosting estático, com build em `frontend/dist`. Usar login Google e o banco Firestore padrão. As regras começam fechadas até que os testes de autorização estejam implementados. A proposta original é histórica; para a arquitetura vigente, consulte [as decisões](docs/DECISIONS.md).
