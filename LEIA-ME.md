# Sistema de aulas

- `index.html`: área do aluno (aulas por data com as atividades dentro, progresso, montagens, quiz, dúvidas)
- `professor.html`: painel do professor (resultados, dúvidas, aulas e material)
- `estilo.css`, `app.js`, `prof.js`, `comum.js`, `config.js`
- `aulas/`: arquivos do histórico (slides, exercícios, planejamento)
- `supabase.sql`: registro das tabelas e regras

## Como funciona
- O aluno cria conta (nome, turma, e-mail, senha). Quem se cadastra já recebe como concluídas as atividades das aulas anteriores a 14/12/2026; de 14/12 em diante fica tudo em aberto.
- Cada aula tem data, título e atividades (slides, PDFs, montagens interativas e quiz). O aluno marca os materiais como feitos; montagem e quiz concluem sozinhos (todos os passos / nota enviada).
- No painel: **Aulas e material** cria aulas, envia arquivos (até 45 MB) ou links, move atividades entre aulas, renomeia, oculta e apaga.

## Supabase (Authentication)
- "Allow new users to sign up" LIGADO e "Confirm email" DESLIGADO (senão o Supabase limita os e-mails e a turma não consegue entrar).
- Sua conta de professor: `app_metadata.papel = 'professor'` (só o servidor altera isso).

## Limites
- Sem confirmação de e-mail, alguém pode se cadastrar com o e-mail de outra pessoa.
- Arquivos da pasta `aulas/` são públicos (repositório público). Arquivos enviados pelo painel ficam privados no Storage. Não coloque dados pessoais (CPF) em nenhum deles.
