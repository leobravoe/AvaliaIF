# Testes

| Pasta | Comando | Conteúdo |
| --- | --- | --- |
| `unit` | `npm run test:unit` | Cálculo conferido à mão (8,68 da proposta), normalização de escalas, 120 atribuições, CSV, anonimato da publicação e PDF |
| `security` | `npm run test:rules` | Regras do Firestore nos emuladores, usando as operações reais do front-end |
| `seed` | `npm run seed` | Turma fictícia da seção 10 para demonstração; requer os emuladores ligados |
| `seed` | `npm run ensaio`, `npm run ensaio:simulado` | Turma de ensaio a partir dos CSVs em `dados-locais/`; requer os emuladores ligados |

Cenários de segurança cobertos: domínio externo, domínio semelhante, e-mail não verificado e outro provedor; isolamento entre servidores e turmas, inclusive por ID direto; reimportação sem duplicatas; retrato fixo do ciclo; 120 atribuições e abertura interrompida; bloqueio de critérios e projetos após a abertura; aluno sem poder sobre obrigações e contadores; rascunho que não conta; reenvio contado uma vez; notas inválidas; próprio projeto; prazo, agendamento e encerramento; leitura de avaliações alheias; respostas imutáveis ao servidor; encerramento bloqueado por pendência; dispensa auditada; envios simultâneos; envio disputando o encerramento; resultados invisíveis antes da publicação; falha parcial da publicação; modos privado, comparativo e compartilhado; moderação; revogação e republicação; recusa por inconsistência; custos de leitura.

Os emuladores exigem Java 21 ou superior.
