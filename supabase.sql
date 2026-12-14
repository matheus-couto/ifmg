-- ============================================================
-- Sistema de aulas: tabelas e regras de segurança
-- Cole no Supabase: SQL Editor > New query > Run
-- ANTES DE RODAR: troque matheus.couto@hotmail.com (3 lugares no bloco "professor") pelo e-mail que
-- você vai usar para entrar no painel. Use sempre o mesmo e-mail.
-- ============================================================

create table if not exists public.resultados (
  id        uuid primary key default gen_random_uuid(),
  nome      text not null check (char_length(nome)  between 2 and 60),
  turma     text not null check (char_length(turma) between 1 and 30),
  tipo      text not null check (tipo in ('progresso','quiz','print','comentario')),
  ref       text not null check (char_length(ref) <= 30),
  dados     jsonb not null default '{}'::jsonb check (pg_column_size(dados) < 20000),
  arquivo   text check (arquivo is null or char_length(arquivo) <= 200),
  criado_em timestamptz not null default now()
);
create index if not exists resultados_idx on public.resultados (turma, tipo, ref, criado_em desc);

alter table public.resultados enable row level security;

-- Alunos (sem login): só podem ENVIAR. Não leem, não alteram, não apagam.
drop policy if exists "alunos enviam" on public.resultados;
create policy "alunos enviam" on public.resultados for insert to anon with check (true);
grant insert on public.resultados to anon;

-- Professor: só quem entrar com o seu e-mail lê e apaga.
drop policy if exists "professor le" on public.resultados;
create policy "professor le" on public.resultados for select to authenticated
  using ((auth.jwt() ->> 'email') = 'matheus.couto@hotmail.com');
drop policy if exists "professor apaga" on public.resultados;
create policy "professor apaga" on public.resultados for delete to authenticated
  using ((auth.jwt() ->> 'email') = 'matheus.couto@hotmail.com');
grant select, delete on public.resultados to authenticated;

-- Prints das telas: pasta privada, até 3 MB por imagem.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('prints', 'prints', false, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set file_size_limit = 3145728, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "alunos enviam prints" on storage.objects;
create policy "alunos enviam prints" on storage.objects for insert to anon
  with check (bucket_id = 'prints');
drop policy if exists "professor le prints" on storage.objects;
create policy "professor le prints" on storage.objects for select to authenticated
  using (bucket_id = 'prints' and (auth.jwt() ->> 'email') = 'matheus.couto@hotmail.com');
drop policy if exists "professor apaga prints" on storage.objects;
create policy "professor apaga prints" on storage.objects for delete to authenticated
  using (bucket_id = 'prints' and (auth.jwt() ->> 'email') = 'matheus.couto@hotmail.com');
