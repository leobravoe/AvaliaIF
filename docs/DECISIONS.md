# Decisões do projeto

| Data | Decisão | Motivo e consequência |
| --- | --- | --- |
| 30/11/2026 | Centralizar front-end e back-end em leobravoe/AvaliaIF. | Contratos, regras de acesso e telas podem evoluir no mesmo commit. |
| 30/11/2026 | Reservar frontend/, functions/ e shared/ conforme a seção 20 da proposta. | O código Firebase terá um destino conhecido desde o primeiro incremento. |
| 30/11/2026 | Reservar coautoria para colaboradores humanos. | Conferir mensagens localmente e validar os commits no GitHub. |

Para uma nova decisão, registre a data, o motivo, as áreas afetadas e a decisão anterior que ela substitui, quando houver.

## 30/11/2026 — Operação no plano Spark

O console confirmou a mudança para Spark em `avaliaif-516321`. Esta decisão substitui o uso de Cloud Functions na proposta. Usar hospedagem estática e uma única base Firestore padrão. A expiração de créditos deixa de ser uma dependência. Tratar operações recusadas por cota sem perder o rascunho nem indicar envio concluído.

O aluno escreve apenas a avaliação autorizada. A apuração e a publicação devem partir de uma sessão de servidor docente autorizado, com regras do Firestore protegendo os dados privados. Validar o controle de pendências, a integridade das notas e a publicação consistente antes de disponibilizar essas funções. A interface isoladamente não garante essas propriedades.
