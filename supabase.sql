-- Registro do que foi aplicado no projeto Supabase (para refazer em outro projeto, rode na ordem).
-- Depois de criar sua conta pelo site, torne-a professor com o comando do final.

create table if not exists public.resultados (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  email text default (auth.jwt() ->> 'email'),
  nome text not null check (char_length(nome) between 2 and 60),
  turma text not null check (char_length(turma) between 1 and 30),
  tipo text not null check (tipo in ('progresso','quiz','print','comentario')),
  ref text not null check (char_length(ref) <= 30),
  dados jsonb not null default '{}'::jsonb check (pg_column_size(dados) < 20000),
  arquivo text check (arquivo is null or char_length(arquivo) <= 200),
  criado_em timestamptz not null default now()
);
create index if not exists resultados_idx on public.resultados (turma, tipo, ref, criado_em desc);
create index if not exists resultados_user_idx on public.resultados (user_id, tipo, ref, criado_em desc);
alter table public.resultados enable row level security;
create policy "aluno envia" on public.resultados for insert to authenticated with check (user_id = auth.uid());
create policy "aluno le os seus" on public.resultados for select to authenticated using (user_id = auth.uid());
create policy "professor le" on public.resultados for select to authenticated using ((auth.jwt() -> 'app_metadata' ->> 'papel') = 'professor');
create policy "professor apaga" on public.resultados for delete to authenticated using ((auth.jwt() -> 'app_metadata' ->> 'papel') = 'professor');
grant insert, select, delete on public.resultados to authenticated;

create table if not exists public.materiais (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(titulo) between 2 and 120),
  categoria text not null check (char_length(categoria) between 2 and 60),
  url text check (url is null or char_length(url) <= 300),
  arquivo text check (arquivo is null or char_length(arquivo) <= 200),
  visivel boolean not null default true,
  ordem integer not null default 0,
  criado_em timestamptz not null default now(),
  check (url is not null or arquivo is not null)
);
alter table public.materiais enable row level security;
create policy "logados veem materiais" on public.materiais for select to authenticated using (visivel or (auth.jwt() -> 'app_metadata' ->> 'papel') = 'professor');
create policy "professor gerencia materiais" on public.materiais for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'papel') = 'professor') with check ((auth.jwt() -> 'app_metadata' ->> 'papel') = 'professor');
grant select, insert, update, delete on public.materiais to authenticated;

create table if not exists public.duvidas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null check (char_length(nome) between 2 and 60),
  turma text not null check (char_length(turma) between 1 and 30),
  email text default (auth.jwt() ->> 'email'),
  ref text not null default 'geral' check (char_length(ref) <= 30),
  texto text not null check (char_length(texto) between 2 and 1000),
  resposta text check (resposta is null or char_length(resposta) <= 2000),
  respondido_em timestamptz,
  criado_em timestamptz not null default now()
);
create index if not exists duvidas_idx on public.duvidas (user_id, criado_em desc);
alter table public.duvidas enable row level security;
create policy "aluno cria duvida" on public.duvidas for insert to authenticated with check (user_id = auth.uid() and resposta is null);
create policy "aluno ve as suas duvidas" on public.duvidas for select to authenticated using (user_id = auth.uid());
create policy "professor ve duvidas" on public.duvidas for select to authenticated using ((auth.jwt() -> 'app_metadata' ->> 'papel') = 'professor');
create policy "professor responde duvidas" on public.duvidas for update to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'papel') = 'professor') with check ((auth.jwt() -> 'app_metadata' ->> 'papel') = 'professor');
create policy "professor apaga duvidas" on public.duvidas for delete to authenticated using ((auth.jwt() -> 'app_metadata' ->> 'papel') = 'professor');
grant select, insert, update, delete on public.duvidas to authenticated;

-- Pastas de arquivos: prints (privada, 3 MB) e material (privada, 45 MB)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('prints','prints',false,3145728,array['image/jpeg','image/png','image/webp']) on conflict (id) do nothing;
insert into storage.buckets (id, name, public, file_size_limit) values ('material','material',false,47185920) on conflict (id) do nothing;
create policy "aluno envia print" on storage.objects for insert to authenticated
  with check (bucket_id = 'prints' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "professor le prints" on storage.objects for select to authenticated using (bucket_id = 'prints' and (auth.jwt() -> 'app_metadata' ->> 'papel') = 'professor');
create policy "professor apaga prints" on storage.objects for delete to authenticated using (bucket_id = 'prints' and (auth.jwt() -> 'app_metadata' ->> 'papel') = 'professor');
create policy "logados leem material" on storage.objects for select to authenticated using (bucket_id = 'material');
create policy "professor envia material" on storage.objects for insert to authenticated with check (bucket_id = 'material' and (auth.jwt() -> 'app_metadata' ->> 'papel') = 'professor');
create policy "professor altera material" on storage.objects for update to authenticated using (bucket_id = 'material' and (auth.jwt() -> 'app_metadata' ->> 'papel') = 'professor');
create policy "professor apaga material" on storage.objects for delete to authenticated using (bucket_id = 'material' and (auth.jwt() -> 'app_metadata' ->> 'papel') = 'professor');

-- Tornar uma conta professor (só o servidor pode alterar app_metadata; o aluno não consegue):
-- update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data,'{}'::jsonb) || '{"papel":"professor"}' where email = 'SEU-EMAIL-AQUI';

-- ============ Aulas, atividades e conclusões (versão com linha do tempo) ============
-- (os dados iniciais das aulas foram inseridos pelo painel/SQL; aqui só a estrutura)
create table public.aulas (id uuid primary key default gen_random_uuid(), data date not null, titulo text not null check (char_length(titulo) between 2 and 120), resumo text check (resumo is null or char_length(resumo) <= 300), visivel boolean not null default true, criado_em timestamptz not null default now());
create table public.atividades (id uuid primary key default gen_random_uuid(), aula_id uuid references public.aulas(id) on delete set null, tipo text not null check (tipo in ('material','montagem','quiz')), titulo text not null check (char_length(titulo) between 2 and 120), ref text, url text, arquivo text, ordem integer not null default 0, visivel boolean not null default true, criado_em timestamptz not null default now(), check (tipo <> 'material' or url is not null or arquivo is not null), check (tipo = 'material' or ref is not null));
create table public.conclusoes (user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, atividade_id uuid not null references public.atividades(id) on delete cascade, automatica boolean not null default false, concluido_em timestamptz not null default now(), primary key (user_id, atividade_id));
-- RLS: logados leem aulas/atividades (visíveis); professor gerencia; aluno lê/marca/desmarca só as suas conclusões; professor lê todas.
-- Quem se cadastra recebe como concluídas as atividades das aulas anteriores a 14/12/2026 (função marcar_anteriores + trigger ao_cadastrar em auth.users).

-- ===== Perfis e fotos de perfil (migração perfis_e_avatares)
-- perfis: espelho de nome/turma/foto do cadastro (preenchido por trigger em auth.users); aluno vê o próprio, professor vê todos.
-- bucket privado 'avatares' (1 MB, imagens): aluno envia/lê/apaga só na pasta <uid>/, professor lê tudo.
-- (o SQL completo está no histórico de migrações do projeto Supabase)
grant select on public.perfis to authenticated;

-- ===== Notas (migrations aplicadas via MCP) =====
-- comunidade_presenca_avisos_avaliacoes: perfis_publicos, avisos, presencas, feedback_aula, avaliacoes, posts,
--   comentarios, curtidas, denuncias + bucket privado 'comunidade'; RLS com (select public.eh_professor()).
-- perfis_publicos_professor: coluna 'professor' + trigger sincroniza_perfil.
-- Edge function 'admin-alunos' (verify_jwt=false; valida app_metadata.papel='professor'): acoes atualizar/excluir.

-- ===== 2026-12-15: quizzes e recursos -> veja migracoes/2026-12-15-quizzes-e-recursos.sql

-- ===== 2026-12-17: aula "Do rascunho ao FlutterFlow" (montagens ex3/ex4 e quiz-telas) -> veja migracoes/2026-12-17-aula-telas-complexas.sql
