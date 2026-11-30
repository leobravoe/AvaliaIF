# Contratos compartilhados

Pacote `@avaliaif/shared`, consumido pelo front-end e pelos testes.

| Módulo | Conteúdo |
| --- | --- |
| `types.ts` | Formatos dos documentos. Avaliação individual, apuração privada e resultado publicado são tipos distintos. |
| `constants.ts` | Domínios institucionais, limites, critérios e rubrica padrão |
| `emails.ts` | Perfil por domínio exato e leitura de listas e CSV de alunos |
| `cycle.ts` | Validação da configuração, matriz de atribuições e estados derivados |
| `calc.ts` | Nota ponderada normalizada, estatísticas, distribuição, divergências e consistência |
| `publication.ts` | Documentos de divulgação sem dados de avaliadores |

Ao mudar um formato, atualize também `firestore.rules`, as operações do front-end e os testes.
