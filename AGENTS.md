# Instruções para trabalhar no AvaliaIF

Estas regras se aplicam à raiz, ao front-end, ao back-end e a qualquer ferramenta de inteligência artificial (IA) usada neste projeto.

1. Mantenha as duas camadas no mesmo repositório, https://github.com/leobravoe/AvaliaIF. Antes de enviar alterações, confira as URLs de envio com `git remote get-url --push --all origin`. Interrompa o envio se alguma apontar para outro repositório.
2. Nunca atribua coautoria de um commit a Claude, ChatGPT, Codex ou outro assistente de IA. Revise a mensagem completa, inclusive trailers automáticos, merges, squashes e commits gerados por interfaces web. Preserve a atribuição verdadeira de colaboradores humanos. Nunca desative a validação para publicar um commit.
3. Comece por [ROADMAP](docs/ROADMAP.md) e [DECISIONS](docs/DECISIONS.md). Consulte a seção pertinente da [proposta](docs/PROPOSTA.md) e leia o código da área afetada. Diferencie requisitos, sugestões e exemplos da proposta.
4. Ao mudar um contrato, confira os consumidores em `frontend/` e `functions/` e atualize `shared/` na mesma alteração. Para React e JavaScript, prefira arrow functions e exports ao final do módulo.
5. Ao concluir, registre no roteiro o que foi entregue, como foi verificado e a próxima pendência concreta. Registre decisões duradouras com data, motivo e consequência. Mantenha dados de alunos e credenciais fora de exemplos, commits e registros de sessão.

6. Preserve o plano Spark do AvaliaIF. O front-end é publicado no GitHub Pages; no Firebase, use somente Authentication com Google e Firestore padrão. Não vincule faturamento, não faça upgrade nem adicione dependências de Cloud Functions, Firebase Hosting, App Hosting, Cloud Storage ou SMS. Antes de liberar acesso a dados acadêmicos, valide as regras nos emuladores (`npm run test:rules`).
