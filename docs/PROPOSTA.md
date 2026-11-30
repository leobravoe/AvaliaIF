# **AvaliaIF — Proposta revisada do sistema de avaliação de projetos acadêmicos**

Após revisar a proposta anterior, considero que a principal melhoria estrutural é separar o **gerenciamento dos projetos, o processo de avaliação, a apuração das notas e a publicação dos resultados**.

Na proposta anterior, cada projeto possuía seu próprio período de avaliação. Embora isso funcione, pode dificultar o gerenciamento de uma turma inteira, especialmente quando diversos projetos são apresentados simultaneamente.

Recomendo introduzir uma nova entidade denominada **Ciclo de Avaliação**, que permitirá ao servidor organizar todos os projetos que serão avaliados em uma determinada atividade acadêmica.

Dessa maneira, o sistema poderá garantir que nenhum resultado seja divulgado antes que todos os alunos elegíveis tenham concluído suas avaliações e que o servidor tenha autorizado expressamente a publicação.

## **1. Visão geral do sistema**

| Característica              | Definição                                         |
| --------------------------- | ------------------------------------------------- |
| Nome sugerido               | AvaliaIF                                          |
| Finalidade                  | Avaliação de projetos acadêmicos entre pares      |
| Público-alvo                | Alunos e servidores do IFSC                       |
| Front-end                   | React, Vite e Tailwind CSS                        |
| Backend                     | Firebase                                          |
| Banco de dados              | Cloud Firestore                                   |
| Autenticação                | Firebase Authentication com Google                |
| Processamento de resultados | Cloud Functions                                   |
| Gráficos                    | Recharts                                          |
| Hospedagem                  | Firebase Hosting                                  |
| Interface                   | Responsiva para computadores, tablets e celulares |

O sistema deverá permitir que servidores utilizem a plataforma de forma independente, criando turmas, cadastrando projetos, configurando avaliações, acompanhando a participação dos alunos e publicando os resultados.

## **2. Estrutura hierárquica do sistema**

A inclusão dos ciclos de avaliação resolve uma limitação importante da proposta inicial: uma mesma turma poderá realizar várias atividades avaliativas ao longo de um semestre, sem que seja necessário cadastrar novamente todos os alunos.

Cada turma possui seus alunos e ciclos de avaliação. Cada ciclo reúne projetos, avaliações e resultados.

Por exemplo, uma turma de Programação II poderá possuir os seguintes ciclos:

| Ciclo                            | Projetos | Período |
| -------------------------------- | -------- | ------- |
| Avaliação do primeiro bimestre   | 6        | Março   |
| Avaliação de protótipos          | 6        | Maio    |
| Apresentação dos projetos finais | 6        | Junho   |
| Semana acadêmica                 | 10       | Outubro |

Cada ciclo terá suas próprias regras, critérios, participantes, avaliações e resultados.

## **3. Autenticação e controle de usuários**

A autenticação será realizada exclusivamente por meio das contas institucionais do Google.

| Domínio              | Perfil        |
| -------------------- | ------------- |
| `@ifsc.edu.br`       | Servidor      |
| `@aluno.ifsc.edu.br` | Aluno         |
| Outros domínios      | Acesso negado |

A identificação deverá utilizar o domínio exato de um e-mail verificado pelo provedor de autenticação, e não apenas uma informação enviada pelo navegador.

Não será necessário que os alunos realizem um cadastro manual. O primeiro acesso criará automaticamente seu perfil no sistema, caso possuam uma conta institucional válida.

A autorização para acessar uma turma continuará dependendo de sua inclusão na lista de alunos pelo servidor.

### **3.1. Permissões**

| Funcionalidade                        | Servidor      | Aluno                |
| ------------------------------------- | ------------- | -------------------- |
| Criar e editar turmas                 | Sim           | Não                  |
| Importar alunos                       | Sim           | Não                  |
| Criar ciclos de avaliação             | Sim           | Não                  |
| Cadastrar projetos                    | Sim           | Não                  |
| Cadastrar integrantes dos projetos    | Sim           | Não                  |
| Configurar critérios e pesos          | Sim           | Não                  |
| Iniciar avaliações                    | Sim           | Não                  |
| Avaliar projetos autorizados          | Não           | Sim                  |
| Editar a própria avaliação            | Não           | Sim                  |
| Consultar a própria avaliação         | Não se aplica | Sim                  |
| Acompanhar a participação da turma    | Sim           | Não                  |
| Consultar resultados preliminares     | Sim           | Não                  |
| Encerrar avaliações                   | Sim           | Não                  |
| Liberar resultados                    | Sim           | Não                  |
| Consultar resultados publicados       | Sim           | Conforme autorização |
| Exportar relatórios da turma          | Sim           | Não                  |
| Exportar relatório do próprio projeto | Sim           | Após publicação      |
| Arquivar turmas e ciclos              | Sim           | Não                  |

O servidor terá acesso somente às turmas sob sua responsabilidade. O aluno não poderá consultar os dados de outras turmas, mesmo que conheça o endereço de acesso.

## **4. Gerenciamento de turmas**

Cada turma deverá possuir:

| Atributo             | Obrigatoriedade |
| -------------------- | --------------- |
| Nome                 | Obrigatório     |
| Campus               | Opcional        |
| Curso                | Opcional        |
| Disciplina           | Opcional        |
| Ano                  | Obrigatório     |
| Semestre             | Opcional        |
| Descrição            | Opcional        |
| Servidor responsável | Automático      |
| Data de criação      | Automático      |
| Situação             | Automático      |

O cadastro dos alunos poderá ser realizado pela inserção individual de e-mails, pela colagem de uma lista de e-mails ou pela importação de arquivos CSV.

Recomendo também permitir a duplicação de turmas, com opção de copiar somente sua estrutura ou também os alunos cadastrados, facilitando a reutilização do sistema em atividades futuras.

## **5. Ciclos de avaliação**

Cada ciclo deverá possuir as seguintes configurações:

| Configuração                        | Valor sugerido          |
| ----------------------------------- | ----------------------- |
| Título                              | Definido pelo servidor  |
| Descrição e orientações             | Definidas pelo servidor |
| Turma                               | Obrigatória             |
| Data de abertura                    | Configurável            |
| Prazo de encerramento               | Configurável            |
| Escala de notas                     | 0 a 10, por padrão      |
| Critérios de avaliação              | Personalizáveis         |
| Permitir edição de respostas        | Sim                     |
| Permitir autoavaliação              | Não                     |
| Permitir comentários                | Sim                     |
| Exigir comentários                  | Não                     |
| Identificar avaliadores aos autores | Não                     |
| Publicação de resultados            | Manual                  |
| Exigir todas as avaliações          | Sim                     |
| Visibilidade dos resultados         | Configurável            |

Uma melhoria importante é utilizar, por padrão, **os mesmos critérios de avaliação para todos os projetos de um ciclo**. Isso torna as notas comparáveis e permite construir gráficos mais consistentes.

## **6. Ciclo de vida das avaliações**

O processo deverá possuir estados bem definidos, evitando ambiguidades entre encerrar avaliações e publicar notas.

01

**Rascunho**

Servidor cadastra projetos, integrantes, alunos e critérios.

02

**Agendado**

Configuração validada. Aguardando a data de abertura.

03

**Em avaliação**

Alunos podem cadastrar e editar suas respostas.

04

**Aguardando pendências**

Prazo encerrado, mas ainda existem avaliações não realizadas.

05

**Pronto para encerramento**

Todos os alunos concluíram as avaliações obrigatórias.

06

**Em revisão**

Respostas bloqueadas. Servidor analisa os resultados consolidados.

07

**Resultados publicados**

Notas e gráficos disponibilizados aos alunos autorizados.

08

**Arquivado**

Resultados mantidos para consulta histórica.

O estado de prontidão deverá ser calculado pelo sistema, pois um ciclo poderá atingir 100% de participação antes mesmo do prazo previsto.

Mesmo quando todos os alunos terminarem, **as notas não serão publicadas automaticamente**. O servidor deverá encerrar o ciclo, revisar os resultados e realizar a publicação manual.

# **7. Gerenciamento dos projetos**

Cada projeto deverá ser vinculado a um ciclo de avaliação e, consequentemente, a uma turma.

| Atributo                      | Obrigatoriedade |
| ----------------------------- | --------------- |
| Título do projeto             | Obrigatório     |
| Descrição                     | Opcional        |
| Integrantes                   | Opcional        |
| Nome da equipe                | Opcional        |
| Imagem de apresentação        | Opcional        |
| Link do repositório           | Opcional        |
| Link da aplicação             | Opcional        |
| Link do vídeo de apresentação | Opcional        |
| Instruções complementares     | Opcional        |
| Ordem de apresentação         | Opcional        |
| Ciclo de avaliação            | Obrigatório     |
| Identificador único           | Automático      |

Os integrantes dos projetos deverão ser selecionados a partir dos alunos cadastrados na turma, em vez de serem digitados livremente.

Isso evitará erros de digitação, inconsistências e possíveis falhas no bloqueio da autoavaliação.

## **8. Critérios de avaliação**

O servidor poderá criar critérios personalizados e reutilizá-los em ciclos futuros.

| Critério                | Peso     | Nota máxima |
| ----------------------- | -------- | ----------- |
| Criatividade e inovação | 20%      | 10          |
| Qualidade técnica       | 30%      | 10          |
| Usabilidade             | 20%      | 10          |
| Apresentação            | 20%      | 10          |
| Relevância do projeto   | 10%      | 10          |
| **Total**               | **100%** |             |

Cada critério poderá possuir uma descrição detalhada, orientando o estudante sobre o que considerar durante a avaliação.

Também recomendo permitir a configuração de rubricas. Uma rubrica descreve o desempenho esperado para cada intervalo de notas.

| Nota           | Classificação      |
| -------------- | ------------------ |
| 0 a menos de 2 | Insuficiente       |
| 2 a menos de 4 | Abaixo do esperado |
| 4 a menos de 6 | Regular            |
| 6 a menos de 8 | Bom                |
| 8 a 10         | Excelente          |

As classificações poderão ser personalizadas pelo servidor.

Os critérios, pesos e escalas deverão ser bloqueados após a abertura do ciclo. Alterações substanciais exigirão a criação de uma nova versão do ciclo, evitando que alunos diferentes sejam avaliados utilizando regras diferentes.

## **9. Interface do aluno**

O painel do aluno deverá ser simples, permitindo identificar rapidamente quais projetos ainda precisam ser avaliados.

AvaliaIF / Minhas turmas

## **Programação II**

Avaliação dos projetos finais

Seu progresso

# **3 de 4**

# **75%**

Falta avaliar 1 projeto para concluir sua participação.

**Sistema de gerenciamento de tarefas**

Equipe 01

&#x20;Avaliação concluída

**Aplicativo educacional**

Equipe 02

&#x20;Avaliação concluída

**Sistema de controle financeiro**

Equipe 03

Seu projeto — avaliação dispensada

**Portal de notícias**

Equipe 04

Avaliação pendente

**Sistema de controle de estoque**

Equipe 05

&#x20;Avaliação concluída

**Resultados da avaliação**

As notas estarão disponíveis após a conclusão das avaliações e a publicação pelo servidor.

Protótipo conceitual da interface do aluno.

O estudante poderá salvar uma avaliação como rascunho e finalizá-la posteriormente. Somente avaliações efetivamente enviadas e validadas serão contabilizadas como concluídas.

Enquanto o ciclo estiver aberto, poderá editar suas avaliações já enviadas, quando essa opção estiver habilitada.

A edição deverá ser validada integralmente e não poderá apagar acidentalmente uma avaliação anteriormente concluída.

# **10. Controle de participação e liberação das notas**

Esta será uma das principais regras de negócio do sistema.

Não basta verificar se todos os alunos avaliaram pelo menos um projeto. Será necessário verificar se cada aluno concluiu **todos os projetos que deveria avaliar**.

Imagine uma turma com 30 alunos, cinco projetos e seis integrantes por projeto, sem permitir autoavaliação.

| Indicador                         | Quantidade |
| --------------------------------- | ---------- |
| Alunos                            | 30         |
| Projetos                          | 5          |
| Avaliações obrigatórias por aluno | 4          |
| Avaliações esperadas por projeto  | 24         |
| Total de avaliações obrigatórias  | 120        |

O sistema deverá gerar uma matriz de avaliações obrigatórias quando o ciclo for aberto.

Essa matriz considerará os alunos participantes, os projetos disponíveis, os integrantes de cada projeto e as regras de autoavaliação.

### **10.1. Painel de liberação dos resultados**

O servidor deverá possuir uma interface específica para acompanhar a possibilidade de publicação.

O protótipo abaixo permite simular o funcionamento do bloqueio e da liberação das notas.

Programação II / Projetos finais

## **Central de publicação**

Não publicado

Avaliações esperadas

# **120**

Avaliações recebidas

# **114**

Avaliações pendentes

# **6**

Conclusão geral

# **95,0%**

Simular recebimento de avaliações

#### **Requisitos para publicação**

Critérios de avaliação configurados

Projetos e alunos validados

Todas as avaliações obrigatórias recebidas

Ciclo encerrado e resultados consolidados

Ainda existem 6 avaliações obrigatórias pendentes.

Encerrar e revisar resultadosSimulação interativa da regra de publicação. Nenhum dado real é alterado.

### **10.2. Tratamento de alunos ausentes ou desistentes**

Existe um problema potencial na regra de exigir 100% das avaliações: um único aluno ausente, desistente ou com matrícula cancelada poderia impedir a publicação dos resultados de toda a turma.

Para resolver esse problema sem comprometer a regra principal, o servidor poderá registrar uma **dispensa justificada de avaliação**.

A dispensa deverá indicar o aluno, as avaliações dispensadas, o motivo, o servidor responsável e a data da alteração.

As avaliações dispensadas deixarão de ser obrigatórias, mas continuarão aparecendo nos relatórios de auditoria.

Por padrão, não deverá existir um botão que permita simplesmente ignorar todas as pendências e publicar as notas.

### **10.3. Fluxo de publicação**

1. Todos os alunos concluem suas avaliações obrigatórias.
2. O sistema informa ao servidor que o ciclo está apto para encerramento.
3. O servidor encerra o ciclo.
4. O backend bloqueia novas avaliações e alterações.
5. O backend calcula e consolida os resultados.
6. O servidor analisa as notas, os gráficos e eventuais inconsistências.
7. O servidor confirma a publicação.
8. Todos os resultados do ciclo são disponibilizados simultaneamente aos alunos autorizados.

Recomendo publicar o ciclo inteiro, e não um projeto por vez, evitando que a divulgação antecipada de uma nota influencie as demais avaliações.

# **11. Painel de resultados para o servidor**

O painel analítico deverá ser um dos diferenciais do sistema. Não deverá apresentar apenas uma tabela com notas, mas também informações sobre desempenho, distribuição, participação e qualidade das avaliações.

## **11.1. Visão geral da turma**

AvaliaIF / Relatórios / Visão geral

## **Projetos finais — Programação II**

Concluído

Nota média geral

# **8,56**

Média entre projetos

Maior média

# **9,30**

Sistema financeiro

Projetos avaliados

# **5**

5 de 5 projetos

Participação

# **100%**

120 avaliações recebidas

### **Desempenho dos projetos**

02,557,510Sistema financeiroSistema de tarefasAplicativo educacio…Controle de estoquePortal de notícias

### **Desempenho médio por critério**

02,557,510CriatividadeQualidade técnicaUsabilidadeApresentaçãoRelevância

Protótipo com dados fictícios, apresentados para exemplificar a interface.

O servidor deverá conseguir filtrar os resultados por turma, ciclo, projeto, critério, aluno e situação da avaliação.

Recomendo organizar o painel em cinco abas:

| Aba          | Conteúdo                                      |
| ------------ | --------------------------------------------- |
| Visão geral  | Indicadores e gráficos consolidados           |
| Projetos     | Desempenho individual dos trabalhos           |
| Participação | Alunos que concluíram ou possuem pendências   |
| Avaliações   | Respostas individuais e comentários           |
| Publicação   | Validação, revisão e liberação dos resultados |

## **11.2. Comparação entre projetos**

### **Comparativo de desempenho**

Sistema de tarefas

Aplicativo educacional

Sistema financeiro

02,557,510CriatividadeTécnicaUsabilidadeApresentaçãoRelevância

Comparação ilustrativa de três projetos pelos mesmos critérios de avaliação.

Essa funcionalidade será especialmente útil em atividades nas quais todos os projetos são avaliados utilizando a mesma rubrica.

## **11.3. Participação individual dos alunos**

O servidor deverá possuir uma matriz indicando exatamente quem avaliou cada projeto.

### **Matriz de participação**

Exemplo de acompanhamento durante as avaliações.

| **Aluno** | **P1** | **P2** | **P3** | **P4** | **P5** | **Total** |
| --------- | ------ | ------ | ------ | ------ | ------ | --------- |
| Aluno 01  |        |        |        |        |        | 4/4       |
| Aluno 02  |        |        |        |        |        | 3/4       |
| Aluno 03  |        |        |        |        |        | 4/4       |
| Aluno 04  |        |        |        |        |        | 2/4       |
| Aluno 05  |        |        |        |        |        | 4/4       |
| Aluno 06  |        |        |        |        |        | 4/4       |

&#x20;Concluída Pendente Dispensada

Ao selecionar um aluno, o servidor poderá visualizar os projetos avaliados, as avaliações pendentes, as datas de envio e as respostas fornecidas.

A matriz também deverá permitir filtrar somente alunos com pendências.

## **11.4. Análise de qualidade das avaliações**

Além das médias, considero importante apresentar indicadores que ajudem o servidor a interpretar os resultados:

| Indicador                    | Finalidade                                     |
| ---------------------------- | ---------------------------------------------- |
| Média                        | Desempenho geral                               |
| Mediana                      | Nota central das avaliações                    |
| Desvio padrão                | Grau de concordância entre avaliadores         |
| Nota mínima                  | Menor avaliação recebida                       |
| Nota máxima                  | Maior avaliação recebida                       |
| Distribuição de notas        | Identificação da concentração dos resultados   |
| Quantidade de avaliações     | Dimensão da amostra                            |
| Avaliações muito divergentes | Identificação de respostas que merecem revisão |
| Comentários recebidos        | Feedback qualitativo                           |

Uma nota muito baixa ou muito alta não deverá ser automaticamente considerada inválida. O sistema poderá sinalizar divergências para análise, mas nunca alterar ou excluir respostas silenciosamente.

# **12. Painel de resultados para os alunos**

Após a publicação, os alunos deverão ter acesso a uma interface analítica, e não apenas à nota final.

A finalidade será permitir que compreendam os pontos positivos e negativos de seus projetos, tornando a avaliação uma ferramenta de aprendizagem.

## **12.1. Resultado individual do projeto**

Meus resultados / Projetos finais

## **Aplicativo educacional**

Equipe 02 — Programação II

Publicado

### **Nota da avaliação entre pares**

Resultado de 24 avaliações válidas

Média da turma

# **8,56**

Seu desempenho

# **+0,14**

Em relação à média

### **Desempenho por critério**

### **Distribuição das notas recebidas**

0369120–<22–<44–<66–<88–<99–10

### **Detalhamento por critério**

Criatividade

Peso: 20%

**8,4**

Qualidade técnica

Peso: 30%

**9,0**

Usabilidade

Peso: 20%

**8,2**

Apresentação

Peso: 20%

**8,7**

Relevância

Peso: 10%

**9,2**

### **Pontos fortes**

**Relevância do projeto**

Maior média entre os critérios avaliados.

**9,2**

**Qualidade técnica**

Segundo critério com melhor desempenho.

**9,0**

### **Oportunidades de melhoria**

**Usabilidade**

Critério com menor média no projeto.

**8,2**

Protótipo conceitual com resultados fictícios.

O gráfico radar será particularmente interessante, pois permite comparar visualmente os critérios de avaliação do projeto com o desempenho médio da turma.

## **12.2. Feedback qualitativo**

Recomendo substituir o campo único de comentários por dois campos distintos durante o preenchimento das avaliações:

- **Pontos positivos:** o que foi bem desenvolvido no projeto.
- **Sugestões de melhoria:** o que poderia ser aperfeiçoado.

Isso deverá produzir avaliações mais organizadas e úteis para os autores dos projetos.

### **Feedback recebido**

Pontos positivosMelhorias

Avaliação anônima

A aplicação apresentou uma excelente organização do código e uma interface intuitiva.

Avaliação anônima

O projeto possui uma proposta relevante e demonstra domínio das tecnologias utilizadas.

**Sugestões de melhoria**

Avaliação anônima

Poderia melhorar a responsividade em dispositivos móveis e incluir mais informações sobre os erros.

Exemplos fictícios de comentários publicados.

O servidor deverá poder moderar comentários ofensivos ou inadequados, impedindo sua divulgação aos alunos, sem apagar o registro original.

## **12.3. Visibilidade dos resultados**

Recomendo disponibilizar três configurações de privacidade, selecionadas antes da abertura do ciclo.

| Informação                     | Privado | Comparativo | Compartilhado |
| ------------------------------ | ------- | ----------- | ------------- |
| Nota do próprio projeto        | Sim     | Sim         | Sim           |
| Gráficos do próprio projeto    | Sim     | Sim         | Sim           |
| Comentários do próprio projeto | Sim     | Sim         | Sim           |
| Média geral da turma           | Não     | Sim         | Sim           |
| Comparação com a turma         | Não     | Sim         | Sim           |
| Notas dos outros projetos      | Não     | Não         | Sim           |
| Classificação entre projetos   | Não     | Não         | Opcional      |
| Identidade dos avaliadores     | Não     | Não         | Não           |

**Recomendo o modo comparativo como padrão.**

Dessa forma, o aluno poderá compreender seu desempenho em relação à turma sem necessariamente ter acesso às notas individuais dos outros projetos.

Os gráficos e comentários também deverão respeitar uma quantidade mínima de avaliações para divulgação, quando houver risco de identificar os avaliadores em grupos muito pequenos.

# **13. Cálculo das notas**

O cálculo das notas deverá ser realizado exclusivamente pelo backend.

Cada avaliação terá uma nota ponderada conforme os pesos dos critérios. Posteriormente, será calculada a média das avaliações válidas recebidas pelo projeto.

### **Simulador de cálculo da nota**

Criatividade

Peso: 20%

### **8,4**

Contribuição para a nota: 1,68

Qualidade técnica

Peso: 30%

### **9,0**

Contribuição para a nota: 2,70

Usabilidade

Peso: 20%

### **8,2**

Contribuição para a nota: 1,64

Apresentação

Peso: 20%

### **8,7**

Contribuição para a nota: 1,74

Relevância

Peso: 10%

### **9,2**

Contribuição para a nota: 0,92

Nota ponderada

# **8,68 / 10**

Restaurar

A fórmula utilizada será:

\\[ N=\frac{\sum\_{i=1}^{n}(C_i \times P_i)}{\sum\_{i=1}^{n}P_i} \\]

Em que \\(C_i\\) representa a nota do critério e \\(P_i\\) representa seu peso.

Caso sejam utilizadas escalas diferentes entre critérios, as notas deverão ser normalizadas antes do cálculo.

O sistema deverá manter a precisão original dos resultados durante o processamento, realizando o arredondamento somente na apresentação ou na geração da nota oficial.

### **13.1. Composição da nota acadêmica**

Como funcionalidade adicional, considero interessante permitir que o servidor atribua sua própria nota ao projeto, separadamente das avaliações dos alunos.

Por exemplo:

### **Composição da nota final**

Nota dos alunos

Nota do servidor

Peso dos alunos

**40%**

Alunos: 40%Servidor: 60%

Nota acadêmica final

# **9,18 / 10**

Essa funcionalidade deverá ser opcional. O sistema precisará diferenciar claramente a nota da avaliação entre pares da nota acadêmica definida pelo servidor.

Não recomendo que a nota dos colegas seja automaticamente considerada a nota oficial da disciplina.

## **14. Relatórios e exportações**

| Relatório                       | Formato          |
| ------------------------------- | ---------------- |
| Notas consolidadas dos projetos | Excel, CSV e PDF |
| Notas por critério              | Excel e CSV      |
| Participação dos alunos         | Excel e CSV      |
| Avaliações individuais          | Excel e CSV      |
| Comentários recebidos           | Excel e PDF      |
| Alunos com pendências           | Excel e CSV      |
| Relatório individual do projeto | PDF              |
| Relatório geral do ciclo        | PDF              |
| Histórico de publicações        | Excel e CSV      |

O relatório individual do projeto deverá apresentar sua identificação, integrantes, nota final, gráficos, médias por critério, distribuição de notas e feedback publicado.

Os gráficos deverão possuir uma representação adequada para impressão, inclusive em escala de cinza.

# **15. Modelagem revisada do banco de dados**

A modelagem anterior precisa ser aprimorada para contemplar ciclos de avaliação, controle de participação, resultados consolidados e versões de publicação.

## **15.1. Modelo conceitual**

Estrutura conceitual revisada das principais entidades.

## **15.2. Organização das coleções do Firestore**

```
users/
  {uid}
    memberships/
      {classId}

classes/
  {classId}
    members/
      {memberId}

    cycles/
      {cycleId}
        participants/
          {participantId}

        criteria/
          {criterionId}

        projects/
          {projectId}

        assignments/
          {assignmentId}

        evaluations/
          {assignmentId}

        privateResults/
          {projectId}

        publications/
          {publicationId}
            results/
              {projectId}

evaluationTemplates/
  {templateId}

auditLogs/
  {logId}
```

### **Finalidade das coleções**

| Coleção               | Responsabilidade                               |
| --------------------- | ---------------------------------------------- |
| `users`               | Perfil dos usuários autenticados               |
| `memberships`         | Índice das turmas acessíveis ao usuário        |
| `classes`             | Dados das turmas                               |
| `members`             | Alunos cadastrados nas turmas                  |
| `cycles`              | Configuração e estado dos ciclos               |
| `participants`        | Participantes fixados na abertura do ciclo     |
| `criteria`            | Critérios e pesos                              |
| `projects`            | Projetos cadastrados                           |
| `assignments`         | Avaliações obrigatórias atribuídas             |
| `evaluations`         | Respostas individuais                          |
| `privateResults`      | Resultados preliminares restritos ao servidor  |
| `publications`        | Versões oficiais de divulgação                 |
| `results`             | Resultados preparados para acesso pelos alunos |
| `evaluationTemplates` | Modelos reutilizáveis                          |
| `auditLogs`           | Histórico de operações críticas                |

A separação entre `privateResults` e `publications` é fundamental. Os alunos não poderão receber os resultados preliminares do Firebase antes da publicação, mesmo que tentem acessar diretamente o banco de dados.

## **15.3. Documento de ciclo de avaliação**

```
{
  title: "Projetos finais de Programação II",
  classId: "class-id",
  ownerId: "server-uid",

  status: "draft",

  settings: {
    allowSelfEvaluation: false,
    allowEvaluationEditing: true,
    requireAllEvaluations: true,
    requirePositiveFeedback: false,
    requireImprovementFeedback: false,
    anonymousFeedback: true,
    resultsVisibility: "comparative",
    publicationMode: "manual",
    scoreScale: 10
  },

  counters: {
    participants: 30,
    expectedEvaluations: 120,
    completedEvaluations: 114,
    pendingEvaluations: 6,
    waivedEvaluations: 0
  },

  startAt: Timestamp,
  endAt: Timestamp,
  closedAt: null,
  publishedAt: null,
  activePublicationId: null,

  criteriaVersion: 1,
  createdAt: Timestamp,
  updatedAt: Timestamp
}
```

Os contadores deverão ser mantidos pelo backend. Antes da publicação, será necessário conferir sua consistência com as avaliações efetivamente armazenadas.

## **15.4. Documento de atribuição de avaliação**

```
{
  cycleId: "cycle-id",
  projectId: "project-id",
  participantId: "participant-id",
  studentUid: "student-uid",

  status: "pending",
  required: true,

  waivedAt: null,
  waivedBy: null,
  waiverReason: null,

  createdAt: Timestamp,
  completedAt: null
}
```

A criação dessa entidade resolve o problema de determinar exatamente quais projetos cada aluno deverá avaliar.

Seu identificador deverá ser determinístico e único para a combinação entre participante e projeto.

Para alunos que ainda não acessaram o sistema, a atribuição poderá inicialmente ser vinculada ao identificador do participante, sendo associada ao usuário autenticado após seu primeiro login.

## **15.5. Documento de avaliação**

```
{
  assignmentId: "assignment-id",
  projectId: "project-id",
  studentUid: "student-uid",

  status: "submitted",

  scores: {
    creativity: 8,
    technicalQuality: 9,
    usability: 8,
    presentation: 9,
    relevance: 10
  },

  feedback: {
    strengths: "Excelente organização do projeto.",
    improvements: "Melhorar a responsividade."
  },

  weightedScore: 8.7,
  criteriaVersion: 1,
  revision: 1,

  submittedAt: Timestamp,
  createdAt: Timestamp,
  updatedAt: Timestamp
}
```

O aluno não deverá ter permissão para escrever diretamente no campo `weightedScore`, alterar o identificador do avaliador ou modificar a versão dos critérios.

## **15.6. Documento de resultado publicado**

```
{
  projectId: "project-id",
  publicationVersion: 1,

  statistics: {
    validEvaluations: 24,
    average: 8.67,
    median: 8.8,
    standardDeviation: 0.85,
    minimum: 5.5,
    maximum: 10
  },

  criterionAverages: {
    creativity: 8.4,
    technicalQuality: 9.0,
    usability: 8.2,
    presentation: 8.7,
    relevance: 9.2
  },

  distribution: [
    { min: 0, max: 2, count: 0 },
    { min: 2, max: 4, count: 0 },
    { min: 4, max: 6, count: 1 },
    { min: 6, max: 8, count: 5 },
    { min: 8, max: 9, count: 8 },
    { min: 9, max: 10, count: 10 }
  ],

  strengths: [],
  improvementSuggestions: [],

  calculatedAt: Timestamp
}
```

O documento publicado não deverá conter identificadores ou e-mails dos avaliadores.

# **16. Arquitetura tecnológica revisada**

**Front-end**

React + TypeScript + Tailwind CSS

Interface dos alunos e servidores

**Authentication**

Identidade institucional

**App Check**

Proteção complementar

**Cloud Functions**

Autorização, avaliações, cálculos e publicação

Validar permissões

Registrar avaliações

Consolidar notas

Publicar resultados

**Cloud Firestore**

Dados acadêmicos, avaliações, resultados e auditoria

## **16.1. Stack recomendada**

| Tecnologia              | Finalidade                  |
| ----------------------- | --------------------------- |
| React                   | Interface                   |
| TypeScript              | Tipagem e redução de erros  |
| Vite                    | Ambiente de desenvolvimento |
| Tailwind CSS            | Estilização                 |
| shadcn/ui               | Componentes de interface    |
| React Router            | Navegação                   |
| React Hook Form         | Formulários                 |
| Zod                     | Validação                   |
| Recharts                | Gráficos                    |
| TanStack Table          | Tabelas avançadas           |
| Lucide React            | Ícones                      |
| Firebase Authentication | Autenticação                |
| Cloud Firestore         | Banco de dados              |
| Cloud Functions         | Backend                     |
| Firebase Hosting        | Hospedagem                  |
| Firebase App Check      | Proteção complementar       |
| Firebase Emulator Suite | Testes locais               |
| Vitest                  | Testes unitários            |
| Playwright              | Testes de ponta a ponta     |

Uma alteração em relação à proposta anterior é a recomendação de utilizar **TypeScript em vez de JavaScript puro**.

Embora JavaScript seja suficiente para desenvolver a aplicação, TypeScript poderá reduzir erros relacionados aos estados dos ciclos, tipos de avaliações, estruturas dos documentos e cálculos de resultados.

## **17. Cloud Functions**

As operações críticas não deverão depender exclusivamente do código executado pelo React.

| Função                   | Responsabilidade                       |
| ------------------------ | -------------------------------------- |
| `initializeUser`         | Validar a conta e inicializar o perfil |
| `createClass`            | Cadastrar turma                        |
| `importClassMembers`     | Importar alunos                        |
| `updateClassMembers`     | Gerenciar matrículas                   |
| `createEvaluationCycle`  | Criar ciclo                            |
| `updateEvaluationCycle`  | Alterar configurações permitidas       |
| `createProject`          | Cadastrar projeto                      |
| `openEvaluationCycle`    | Validar e gerar atribuições            |
| `saveEvaluationDraft`    | Salvar rascunho                        |
| `submitEvaluation`       | Validar e enviar avaliação             |
| `updateEvaluation`       | Atualizar avaliação                    |
| `waiveAssignment`        | Dispensar avaliação justificada        |
| `closeEvaluationCycle`   | Bloquear respostas                     |
| `calculateResults`       | Consolidar notas e estatísticas        |
| `publishResults`         | Liberar resultados                     |
| `reopenEvaluationCycle`  | Reabrir ciclo não publicado            |
| `revokePublication`      | Revogar uma publicação incorreta       |
| `exportResults`          | Gerar relatórios                       |
| `archiveEvaluationCycle` | Arquivar ciclo                         |

As funções chamáveis do Firebase permitem transmitir os tokens de autenticação e App Check nas solicitações. Entretanto, cada função deverá implementar suas próprias verificações de autorização, pois o Firebase Admin SDK não está sujeito às regras de segurança do Firestore.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://firebase.google.com\&sz=32)

Firebase+3



## **18. Segurança e consistência dos dados**

Existem alguns pontos críticos que precisam ser corrigidos ou aprimorados em relação à primeira proposta.

### **18.1. Publicação consistente dos resultados**

Imagine que dois alunos enviem suas últimas avaliações simultaneamente, enquanto o servidor tenta encerrar o ciclo.

Sem o tratamento correto da concorrência, o sistema poderá contabilizar incorretamente as respostas ou gerar resultados incompletos.

Recomendo utilizar transações do Firestore para registrar avaliações, atualizar contadores e controlar as transições de estado. As transações possuem mecanismos para lidar com alterações concorrentes.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://firebase.google.com\&sz=32)

Firebase+1



Para a publicação, o backend deverá primeiro gerar uma versão completa dos resultados em uma área restrita. Somente após a conclusão e validação do processamento deverá ativar o identificador da publicação no documento do ciclo.

Isso impedirá que alguns projetos sejam divulgados antes dos demais ou que os alunos recebam resultados parcialmente calculados.

### **18.2. Alteração dos alunos durante o ciclo**

A relação de alunos e projetos deverá ser fixada quando o ciclo for aberto.

Alterar a turma original não deverá modificar silenciosamente as avaliações obrigatórias de um ciclo em andamento.

Inclusões tardias, exclusões, dispensas e alterações de integrantes precisarão de operações específicas, com registro de auditoria e atualização das atribuições afetadas.

### **18.3. Reabertura de avaliações**

Antes da publicação, o servidor poderá reabrir o ciclo quando necessário.

Depois da publicação, a situação será diferente. Os alunos já poderão ter visualizado as notas, o que pode influenciar novas respostas.

Nesse caso, recomendo exigir a revogação justificada da publicação, preservar a versão anterior para auditoria e, quando necessário, criar um novo ciclo de avaliação. Não deverá ser possível simplesmente reabrir e alterar notas publicadas silenciosamente.

### **18.4. Consultas ao Firestore**

As regras de segurança do Firestore não funcionam como filtros automáticos de resultados. A consulta precisa ser construída de forma compatível com as permissões dos documentos acessados.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://firebase.google.com\&sz=32)

Firebase+1



Por isso, será necessário manter um índice das turmas autorizadas para cada usuário e consultas específicas para os projetos e avaliações que ele pode acessar.

Não será adequado realizar uma consulta de todas as turmas e filtrar o resultado apenas no React.

# **19. Regras de negócio consolidadas**

| Código | Regra                                                                          |
| ------ | ------------------------------------------------------------------------------ |
| RN01   | Somente contas institucionais verificadas poderão utilizar o sistema.          |
| RN02   | O perfil será definido pelo domínio institucional.                             |
| RN03   | Os usuários não poderão modificar seus próprios privilégios.                   |
| RN04   | Servidores somente poderão gerenciar suas turmas.                              |
| RN05   | Alunos somente poderão acessar turmas autorizadas.                             |
| RN06   | Cada ciclo pertencerá a uma única turma.                                       |
| RN07   | Cada projeto pertencerá a um ciclo.                                            |
| RN08   | Os critérios serão bloqueados após a abertura do ciclo.                        |
| RN09   | Cada aluno possuirá atribuições individuais de avaliação.                      |
| RN10   | Cada atribuição aceitará somente uma avaliação válida.                         |
| RN11   | Autoavaliações dependerão de autorização expressa.                             |
| RN12   | Rascunhos não serão considerados avaliações concluídas.                        |
| RN13   | Alunos somente poderão editar suas próprias avaliações.                        |
| RN14   | Alterações serão permitidas somente durante o período autorizado.              |
| RN15   | Prazos serão validados no backend.                                             |
| RN16   | Notas serão calculadas no backend.                                             |
| RN17   | Os critérios e valores enviados serão validados integralmente.                 |
| RN18   | Alunos não poderão consultar avaliações de outros alunos.                      |
| RN19   | Servidores não poderão modificar as respostas originais dos alunos.            |
| RN20   | Todas as avaliações obrigatórias deverão ser concluídas antes do encerramento. |
| RN21   | Dispensas de avaliações exigirão justificativa.                                |
| RN22   | Resultados preliminares serão restritos ao servidor responsável.               |
| RN23   | Encerrar avaliações não implicará publicar resultados.                         |
| RN24   | A publicação exigirá confirmação do servidor.                                  |
| RN25   | Todos os resultados de um ciclo serão publicados simultaneamente.              |
| RN26   | Resultados publicados serão imutáveis em sua respectiva versão.                |
| RN27   | Revogações e republicações serão auditadas.                                    |
| RN28   | Comentários publicados não identificarão os avaliadores.                       |
| RN29   | A visibilidade dos resultados obedecerá à configuração do ciclo.               |
| RN30   | Turmas e ciclos arquivados não aceitarão novas avaliações.                     |
| RN31   | Operações críticas deverão possuir registro de auditoria.                      |
| RN32   | Um projeto sem avaliações válidas não receberá nota zero automaticamente.      |
| RN33   | Nenhum resultado poderá ser publicado se houver inconsistências na apuração.   |
| RN34   | Alterações na turma não modificarão automaticamente ciclos em andamento.       |
| RN35   | Os resultados permanecerão protegidos mesmo em acessos diretos ao backend.     |
| RN36   | A nota acadêmica oficial será distinta da nota atribuída pelos colegas.        |

## **20. Estrutura de diretórios**

Sugiro organizar o projeto como um único repositório contendo front-end, backend, testes e documentação.

```
avaliaif/
├── frontend/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── ui/
│   │   │   ├── charts/
│   │   │   ├── forms/
│   │   │   ├── tables/
│   │   │   └── layout/
│   │   ├── config/
│   │   ├── contexts/
│   │   ├── hooks/
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   ├── classes/
│   │   │   ├── members/
│   │   │   ├── cycles/
│   │   │   ├── projects/
│   │   │   ├── criteria/
│   │   │   ├── assignments/
│   │   │   ├── evaluations/
│   │   │   ├── results/
│   │   │   ├── publications/
│   │   │   └── reports/
│   │   ├── pages/
│   │   │   ├── public/
│   │   │   ├── staff/
│   │   │   └── student/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── types/
│   │   ├── utils/
│   │   ├── App.tsx
│   │   └── main.tsx
│   └── package.json
├── functions/
│   ├── src/
│   │   ├── auth/
│   │   ├── classes/
│   │   ├── cycles/
│   │   ├── projects/
│   │   ├── evaluations/
│   │   ├── statistics/
│   │   ├── publications/
│   │   ├── reports/
│   │   ├── audit/
│   │   ├── shared/
│   │   └── index.ts
│   └── package.json
├── shared/
│   ├── types/
│   ├── schemas/
│   └── constants/
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── security/
│   └── e2e/
├── docs/
│   ├── REQUIREMENTS.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   ├── BUSINESS_RULES.md
│   ├── SECURITY.md
│   ├── DESIGN_SYSTEM.md
│   └── ROADMAP.md
├── firestore.rules
├── firestore.indexes.json
├── firebase.json
├── .env.example
├── .gitignore
├── AGENTS.md
└── README.md
```

O diretório `shared` permitirá compartilhar tipos, constantes e esquemas de validação entre o front-end e o backend.

O arquivo `AGENTS.md` será particularmente útil para o desenvolvimento e manutenção do projeto com ferramentas de inteligência artificial, como o Codex.

# **21. Identidade visual**

Recomendo uma identidade visual inspirada no IFSC, utilizando uma interface limpa, moderna e predominantemente clara, sem excesso de elementos decorativos.

## **AvaliaIF — Design System**

Proposta de identidade visual

Primária

\#15803D

Destaque

\#166534

Superfície

\#F1F5F9

Texto

\#0F172A

Pendências

\#D97706

Erros

\#DC2626

## **Avaliação de projetos**

Acompanhe suas turmas, avaliações e resultados acadêmicos.

Concluído

Pendente

Rascunho

Tipografia sugerida: Inter.

A interface deverá possuir suporte a dispositivos móveis, navegação por teclado, contraste adequado, descrição acessível dos gráficos, tabelas alternativas aos gráficos, mensagens de erro compreensíveis e indicadores que não dependam exclusivamente de cores.

# **22. Funcionalidades complementares**

| Funcionalidade                                  | Prioridade |
| ----------------------------------------------- | ---------- |
| Salvamento de rascunhos                         | Essencial  |
| Critérios e rubricas personalizáveis            | Essencial  |
| Bloqueio da autoavaliação                       | Essencial  |
| Matriz de participação                          | Essencial  |
| Liberação manual das notas                      | Essencial  |
| Gráficos e estatísticas                         | Essencial  |
| Dispensa justificada de avaliações              | Essencial  |
| Histórico de publicação                         | Essencial  |
| Exportação para CSV                             | Alta       |
| Exportação para Excel e PDF                     | Alta       |
| QR Code por projeto                             | Alta       |
| Modelos reutilizáveis                           | Alta       |
| Duplicação de ciclos                            | Alta       |
| Moderação de comentários                        | Alta       |
| Notificações no sistema                         | Média      |
| Composição da nota acadêmica                    | Média      |
| Compartilhamento de turmas entre servidores     | Futura     |
| Notificações por e-mail                         | Futura     |
| Avaliações por bancas examinadoras              | Futura     |
| Integração com o SIGAA                          | Futura     |
| Avaliação entre diferentes turmas               | Futura     |
| Certificados de participação                    | Futura     |
| Análise qualitativa com inteligência artificial | Futura     |

A inteligência artificial poderá futuramente auxiliar na organização de comentários e identificação de pontos recorrentes, mas não deverá modificar as avaliações ou atribuir notas automaticamente.

# **23. Testes necessários**

O sistema deverá possuir testes automatizados desde as primeiras etapas de desenvolvimento.

| Cenário de teste                             | Resultado esperado                      |
| -------------------------------------------- | --------------------------------------- |
| Login com Gmail pessoal                      | Acesso negado aos dados                 |
| Aluno não cadastrado na turma                | Acesso à turma negado                   |
| Servidor acessando turma de outro servidor   | Acesso negado                           |
| Aluno tentando avaliar o próprio projeto     | Operação bloqueada                      |
| Envio duplicado de avaliação                 | Não gera duplicidade                    |
| Nota fora dos limites                        | Operação rejeitada                      |
| Alteração após o encerramento                | Operação rejeitada                      |
| Apenas rascunhos cadastrados                 | Não contabiliza conclusão               |
| Uma avaliação obrigatória pendente           | Publicação bloqueada                    |
| Aluno com dispensa justificada               | Obrigação ajustada corretamente         |
| Todos os alunos concluíram                   | Encerramento autorizado                 |
| Acesso aos resultados antes da publicação    | Acesso negado                           |
| Envio simultâneo de avaliações               | Contadores consistentes                 |
| Falha durante a apuração                     | Publicação não realizada                |
| Falha durante a preparação da publicação     | Nenhum resultado parcialmente divulgado |
| Alteração de critérios após abertura         | Operação bloqueada                      |
| Tentativa de modificar a nota pelo navegador | Operação rejeitada                      |
| Revogação de resultados                      | Versão anterior preservada              |
| Projeto sem avaliações válidas               | Exibe ausência de resultado             |
| Consulta de avaliações de outros alunos      | Acesso negado                           |

Os testes de segurança deverão ser executados utilizando o Firebase Emulator Suite, incluindo tentativas de acesso direto ao Firestore sem passar pela interface React.

# **24. Etapas de desenvolvimento**

### **Planejamento do desenvolvimento**

0/36

**Fase 1 — Infraestrutura e segurança**

Configuração do repositório

React, TypeScript e Tailwind CSS

Firebase e ambientes de desenvolvimento

Autenticação institucional

Controle de perfis e permissões

**Fase 2 — Gerenciamento acadêmico**

Cadastro de turmas

Importação de alunos

Cadastro de ciclos

Cadastro de projetos e integrantes

Critérios e rubricas

**Fase 3 — Avaliações**

Geração de atribuições

Formulário de avaliação

Rascunhos e edição

Bloqueio de autoavaliação

Controle de prazos

Matriz de participação

Dispensas justificadas

**Fase 4 — Apuração e publicação**

Cálculo ponderado das notas

Estatísticas dos projetos

Encerramento seguro

Resultados preliminares

Publicação manual

Versionamento dos resultados

**Fase 5 — Gráficos e relatórios**

Dashboard do servidor

Dashboard do aluno

Gráficos radar

Gráficos comparativos

Distribuição de notas

Feedback qualitativo

Exportação de relatórios

**Fase 6 — Validação e implantação**

Testes unitários

Testes de segurança

Testes de concorrência

Testes de interface

Revisão de privacidade e LGPD

Publicação no Firebase Hosting

&#x20;Copiar planejamento

# **25. Análise crítica da proposta anterior**

Durante a revisão, identifiquei os seguintes problemas e oportunidades de melhoria.

| Problema anterior                                                  | Solução revisada                                |
| ------------------------------------------------------------------ | ----------------------------------------------- |
| Avaliações gerenciadas isoladamente por projeto                    | Introdução dos ciclos de avaliação              |
| Ausência de controle preciso das avaliações esperadas              | Entidade de atribuições individuais             |
| Um aluno ausente poderia bloquear indefinidamente a turma          | Dispensa justificada                            |
| Encerramento confundido com publicação                             | Etapas independentes                            |
| Ausência de painel detalhado para os alunos                        | Dashboard individual com gráficos               |
| Possibilidade de critérios diferentes dificultarem comparações     | Critérios compartilhados por ciclo              |
| Risco de alterar critérios durante as avaliações                   | Bloqueio e versionamento                        |
| Risco de divulgação antecipada                                     | Coleções privadas e publicadas separadamente    |
| Alterações simultâneas nas avaliações                              | Transações e validações no backend              |
| Alteração de matrículas durante o ciclo                            | Registro fixo dos participantes                 |
| Ausência de histórico das notas publicadas                         | Versionamento das publicações                   |
| Comentários pouco estruturados                                     | Pontos positivos e sugestões de melhoria        |
| Ausência de moderação                                              | Controle da divulgação de comentários           |
| Ausência de distinção entre avaliação dos colegas e nota acadêmica | Composição opcional de notas                    |
| Excesso de confiança na interface React                            | Autorização obrigatória no backend              |
| Possíveis erros de tipagem                                         | Adoção recomendada de TypeScript                |
| Ausência de testes específicos de publicação                       | Testes de segurança, concorrência e integridade |

# **26. Privacidade, custos e viabilidade**

A aplicação é tecnicamente viável utilizando React, Tailwind CSS e Firebase.

Entretanto, considerando a utilização institucional, será necessário verificar as políticas do IFSC relacionadas ao tratamento de dados acadêmicos, à Lei Geral de Proteção de Dados Pessoais (LGPD), ao uso de serviços externos e à autenticação por contas institucionais.

Também recomendo configurar ambientes Firebase separados para desenvolvimento, homologação e produção, alertas de orçamento, monitoramento de consumo, políticas de retenção de dados e mecanismos de backup.

A utilização de Cloud Functions poderá exigir o plano Blaze, com faturamento habilitado. Não é adequado assumir que toda a infraestrutura será permanentemente gratuita.

O Firestore disponibiliza operações de agregação como contagem, soma e média, que poderão reduzir a necessidade de transferir grandes volumes de documentos para o navegador. Para os resultados publicados, entretanto, recomendo armazenar versões consolidadas, permitindo consultas eficientes e preservação do histórico.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://firebase.google.com\&sz=32)

Firebase+1



Não foram realizados testes em uma infraestrutura Firebase real nem verificadas as permissões específicas das contas institucionais do IFSC. Esses são pontos que deverão ser validados na implementação.

# **27. Proposta final recomendada**

O AvaliaIF deverá ser concebido como uma **plataforma de avaliação acadêmica entre pares, com gerenciamento de turmas, ciclos avaliativos, projetos, acompanhamento de participação, análise estatística e publicação controlada de resultados**.

Seus principais diferenciais serão:

- Autenticação integrada às contas institucionais.
- Avaliações organizadas por turmas e ciclos.
- Critérios, pesos e rubricas personalizáveis.
- Controle individual das avaliações obrigatórias.
- Bloqueio da autoavaliação.
- Liberação das notas somente após a conclusão das obrigações e autorização do servidor.
- Dashboards completos para alunos e servidores.
- Gráficos radar, comparativos e de distribuição de notas.
- Feedback qualitativo anônimo.
- Histórico e versionamento dos resultados.
- Exportação de relatórios.
- Segurança e validação das regras no backend.

Acredito que a inclusão dos ciclos de avaliação, combinada com a publicação controlada dos resultados e os painéis analíticos, transforma a proposta original de um simples sistema de avaliação de projetos em uma plataforma acadêmica consideravelmente mais completa, reutilizável e confiável.

O aspecto mais importante é que o sistema não deverá servir apenas para **atribuir uma nota**, mas também para fornecer aos estudantes informações que contribuam efetivamente para a melhoria dos seus trabalhos.