# Sistema de aulas

- `index.html`: área do aluno (cadastro com e-mail, material, Montagem 1 e 2 com progresso, quiz, envio de print, dúvidas)
- `professor.html`: painel do professor (resultados, prints, dúvidas com resposta, gerenciar material)
- `aulas/`: arquivos do histórico (slides, exercícios, planejamento) listados no Material
- `config.js`, `comum.js`, `supabase.sql`

## Ajustes no Supabase (Authentication)
1. **Sign In / Providers > Email**: "Allow new users to sign up" LIGADO.
2. Mesma tela: **"Confirm email" DESLIGADO**. Com ele ligado, o aluno só entra depois de clicar no link enviado por e-mail, e o envio padrão do Supabase aceita poucos e-mails por hora (trava numa turma inteira).
3. Opcional: ligar "Leaked password protection" (exige plano pago).

## Dia a dia
- Alunos criam conta em `https://matheus-couto.github.io/ifmg/` (nome, turma, e-mail, senha) e entram nas próximas vezes com e-mail e senha.
- Você entra em `.../professor.html`. Abas: Resultados (com planilha CSV), Dúvidas (responda), Material (envie arquivos até 45 MB, links, renomear, mudar categoria, ocultar, apagar).
- Esqueceu a senha de aluno? No Supabase, Authentication > Users, é possível redefinir.

## Limites
- Sem confirmação de e-mail, alguém pode se cadastrar com o e-mail de outra pessoa. Serve para a sala de aula.
- O "Material" do histórico aponta para arquivos desta pasta `aulas/` (públicos, pois o repositório é público). Apagar da lista não apaga do GitHub. Arquivos enviados pelo painel ficam no Storage, privados, só para quem está logado.
- Não coloque dados pessoais (CPF, por exemplo) em arquivos desta pasta.
