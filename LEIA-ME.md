# Sistema de aulas

- `index.html`: área do aluno (aulas por data com as atividades dentro, progresso, montagens, quizzes, dúvidas, comunidade, recursos)
- `professor.html`: painel do professor (resultados, dúvidas, aulas e material)
- `estilo.css`, `app.js`, `recursos.js`, `prof.js`, `prof2.js`, `prof3.js`, `comum.js`, `config.js`
- `migracoes/`: mudanças no banco, para rodar no SQL Editor do Supabase na ordem das datas
- `aulas/`: arquivos do histórico (slides, exercícios, planejamento)
- `supabase.sql`: registro das tabelas e regras

## Como funciona
- O aluno cria conta (nome, turma, e-mail, senha). Quem se cadastra já recebe como concluídas as atividades das aulas anteriores a 14/12/2026; de 14/12 em diante fica tudo em aberto.
- Cada aula tem data, título e atividades (slides, PDFs, montagens interativas e quiz). O aluno marca os materiais como feitos; montagem e quiz concluem sozinhos (todos os passos / nota enviada).
- **Quizzes** (painel): crie quizzes com 2 a 4 opções por pergunta, explicação e resposta certa; depois use "Colocar em uma aula". Não vale nota: o aluno vê o resultado na hora e o professor vê o acerto por pergunta (primeira tentativa de cada aluno) para saber o que explicar de novo. Se você corrigir o gabarito, os resultados antigos são recalculados.
- **Montagens 3 e 4** (ex3, ex4): o aluno vê primeiro só o rascunho (estilo Excalidraw), a lista do que a tela precisa ter e uma pista opcional; o passo a passo aparece quando ele toca em "Já tentei" (ou se já marcou algum passo).
- **Recursos**: links úteis por categoria (e, se quiser, ligados a uma aula), na aba Recursos do aluno.
- **Dúvidas**: quando o professor responde, aparece um selo na aba Dúvidas do aluno (verificado a cada 90 s).
- No painel: **Aulas e material** cria aulas, envia arquivos (até 45 MB) ou links, move atividades entre aulas, renomeia, oculta e apaga.

## Supabase (Authentication)
- "Allow new users to sign up" LIGADO e "Confirm email" DESLIGADO (senão o Supabase limita os e-mails e a turma não consegue entrar).
- Sua conta de professor: `app_metadata.papel = 'professor'` (só o servidor altera isso).

## Limites
- Sem confirmação de e-mail, alguém pode se cadastrar com o e-mail de outra pessoa.
- Arquivos da pasta `aulas/` são públicos (repositório público). Arquivos enviados pelo painel ficam privados no Storage. Não coloque dados pessoais (CPF) em nenhum deles.
