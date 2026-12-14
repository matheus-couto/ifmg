# Sistema de aulas (alunos enviam, professor vê)

Arquivos:
- `index.html`: área do aluno (exercícios com progresso, quiz com nota, envio de print e mensagem)
- `professor.html`: painel do professor (tabela por aluno, prints, mensagens, planilha CSV)
- `config.js`: URL e chave do Supabase (você preenche)
- `comum.js`: código compartilhado
- `supabase.sql`: tabela, pasta de prints e regras de segurança

## 1. Criar o projeto no Supabase (uns 10 minutos)
1. Em supabase.com, crie um projeto (plano gratuito). Anote a senha do banco.
2. Authentication > Users > Add user > Create new user: use SEU e-mail e uma senha forte. Marque "Auto Confirm User".
3. Authentication > Sign In / Providers > Email: DESLIGUE "Allow new users to sign up" (cadastro aberto).
4. Abra `supabase.sql`, troque as 5 ocorrências de `SEU_EMAIL_AQUI` pelo e-mail do passo 2 e cole em SQL Editor > New query > Run.
5. Project Settings > API: copie a "Project URL" e a chave "anon public" para o `config.js`.
   (Nunca use a chave "service_role" nesta página.)

## 2. Publicar no GitHub Pages
1. Coloque os arquivos na pasta do repositório (pode ser a raiz ou uma pasta, ex.: `aulas/`).
2. Settings > Pages > Source: Deploy from a branch > `main` > `/ (root)`.
3. Endereços: `https://matheus-couto.github.io/ifmg/` (alunos) e `.../professor.html` (você).
   Se usar uma pasta: `https://matheus-couto.github.io/ifmg/aulas/`.

## 3. Na aula
- O aluno digita nome e turma (sempre o mesmo nome) e faz os exercícios. O progresso é enviado sozinho.
- No painel, clique no aluno para ver prints e mensagens. "Baixar planilha" gera o CSV.

## Limites que você deve saber
- Aluno entra só com nome e turma, sem senha: alguém poderia digitar o nome de outro. Serve para a sala; não use para nota oficial sem conferir.
- A chave anon fica visível no código, por projeto. As regras do `supabase.sql` impedem que alunos leiam ou alterem dados; só o e-mail do professor lê.
- Os dados são um histórico: o painel mostra o último progresso e a última nota (e a melhor nota).
- O botão "Apagar" no painel apaga os registros, mas não os arquivos de imagem (apague em Storage > prints).
