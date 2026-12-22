-- =====================================================================
-- CISCAD – Processo seletivo (pré-qualificação e avaliação diagnóstica)
-- Banco de dados para Supabase (Postgres 15+)
--
-- Como usar: no painel do Supabase, abra SQL Editor > New query, cole
-- este arquivo inteiro e clique em Run. Pode rodar de novo sem perder
-- dados: tudo usa "if not exists" ou "create or replace".
--
-- Desempenho: nas políticas de RLS, eh_cis(), eh_avaliador(), tem_papel() e auth.uid() vão dentro de
-- (select ...), para o Postgres calcular uma vez por consulta, e não uma vez por linha.
--
-- Princípios
-- * Candidato só lê os próprios dados e só grava por funções (RPC) que
--   conferem prazo, tentativa única e tempo do teste no servidor.
-- * O gabarito do teste fica numa tabela que só a CIS/Sinesp lê; a
--   pontuação automática é calculada no servidor.
-- * Arquivos ficam no bucket privado "documentos", numa pasta por usuário.
-- * Toda ação relevante gera uma linha em "eventos" (trilha de auditoria).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Perfis da equipe (quem não tem perfil é candidato)
-- ---------------------------------------------------------------------
create table if not exists public.perfis (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text not null,
  nome       text,
  papeis     text[] not null default '{}',   -- uma pessoa pode ter vários papéis
  criado_em  timestamptz not null default now()
);

-- bancos criados antes: a coluna "papel" (um papel só) vira "papeis" (vários)
alter table public.perfis add column if not exists papeis text[] not null default '{}';
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'perfis' and column_name = 'papel') then
    execute 'update public.perfis set papeis = array[papel] where cardinality(papeis) = 0 and papel is not null';
    execute 'alter table public.perfis drop constraint if exists perfis_papel_check';
    execute 'alter table public.perfis drop column papel';
  end if;
end $$;
alter table public.perfis drop constraint if exists perfis_papeis_check;
alter table public.perfis add constraint perfis_papeis_check
  check (cardinality(papeis) > 0 and papeis <@ array['master','cis','avaliador','coordenador','docente']);

create or replace function public.tem_papel(p text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfis where user_id = auth.uid() and p = any(papeis))
$$;
create or replace function public.eh_cis() returns boolean
language sql stable security definer set search_path = public as $$ select tem_papel('cis') $$;
create or replace function public.eh_avaliador() returns boolean
language sql stable security definer set search_path = public as $$ select tem_papel('avaliador') $$;
-- administrador master: exclui candidatos e alunos (mesmo matriculados), exclui turma com alunos
-- e zera turma. Sempre tem também o papel cis. Só um master dá ou tira o papel de master.
create or replace function public.eh_master() returns boolean
language sql stable security definer set search_path = public as $$ select tem_papel('master') $$;
-- primeiro master: o dono do projeto (só quando ainda não há nenhum)
update public.perfis set papeis = array(select distinct x from unnest(papeis || array['master','cis']) x order by x)
 where lower(email) = 'natanael.oliveirabm@gmail.com'
   and not exists (select 1 from public.perfis where 'master' = any(papeis));

-- ---------------------------------------------------------------------
-- Turma e instituições atendidas
-- ---------------------------------------------------------------------
create table if not exists public.turmas (
  id                   uuid primary key default gen_random_uuid(),
  nome                 text not null,
  forma                text not null default 'Presencial'
                       check (forma in ('Presencial','Presencial mediada por tecnologia')),
  inicio               date not null,
  fim                  date not null,
  vagas                int  not null default 25 check (vagas between 1 and 25),
  inscricoes_ate       date not null,
  ativa                boolean not null default true,
  resultado_publicado  boolean not null default false,
  criado_em            timestamptz not null default now(),
  check (fim >= inicio)
);
-- várias turmas podem estar abertas ao mesmo tempo ("ativa" = aparece na lista)
drop index if exists public.turmas_uma_ativa;
alter table public.turmas add column if not exists local text;
alter table public.turmas add column if not exists observacao text;

create table if not exists public.instituicoes (
  id        uuid primary key default gen_random_uuid(),
  turma_id  uuid not null references public.turmas(id) on delete cascade,
  nome      text not null,
  unique (turma_id, nome)
);

-- ---------------------------------------------------------------------
-- Candidatos (inscrição)
-- ---------------------------------------------------------------------
create table if not exists public.candidatos (
  id                    uuid primary key default gen_random_uuid(),
  turma_id              uuid not null references public.turmas(id) on delete cascade,
  user_id               uuid not null references auth.users(id) on delete cascade,
  nome                  text not null,
  cpf                   text not null check (cpf ~ '^\d{11}$'),
  email                 text not null,
  telefone              text not null,
  cargo                 text not null,
  matricula             text,
  instituicao           text not null,
  unidade               text not null,
  municipio             text not null,
  chefe                 text not null,
  chefe_email           text not null,
  papeis                text[] not null default '{}',
  chefia                text,
  chefia_ciente         boolean not null default false,
  disponibilidade       text,
  situacao_central      text,
  registro_atual        text,
  experiencia_despacho  text,
  habilidades           jsonb not null default '{}'::jsonb,
  uso_ferramentas       text,
  ja_fez                text[] not null default '{}',
  plano                 text,
  forma_ensino          text,
  decl_so               text,
  decl_versao           text,
  decl_equip            boolean not null default false,
  decl_pre_cadastro     boolean not null default false,
  pre_status            text check (pre_status in ('apto','pendencia','inapto')),
  pre_motivo            text,
  inscrito_em           timestamptz not null default now(),
  atualizado_em         timestamptz not null default now(),
  unique (turma_id, user_id),
  unique (turma_id, cpf)
);
-- data de nascimento (relação de discentes do modelo Senasp)
alter table public.candidatos add column if not exists nascimento date;
-- 14.2 pela opção alternativa (sem curso nem experiência em ensino): o candidato explica, a coordenação analisa
alter table public.candidatos add column if not exists ensino_justificativa text;
create index if not exists candidatos_turma on public.candidatos (turma_id);

-- Documentos enviados (o arquivo fica no Storage)
create table if not exists public.documentos (
  id            uuid primary key default gen_random_uuid(),
  candidato_id  uuid not null references public.candidatos(id) on delete cascade,
  requisito     text not null check (requisito in ('cadoc','ensino','oficio')),
  caminho       text not null,
  nome_arquivo  text not null,
  enviado_em    timestamptz not null default now(),
  unique (candidato_id, requisito)
);

-- Conferência dos requisitos pela CIS/Sinesp
create table if not exists public.conferencias (
  candidato_id  uuid not null references public.candidatos(id) on delete cascade,
  requisito     text not null check (requisito in ('cadoc','ensino','oficio','at','cel','equip')),
  conferido     boolean not null default false,
  por           uuid references auth.users(id),
  em            timestamptz not null default now(),
  primary key (candidato_id, requisito)
);

-- ---------------------------------------------------------------------
-- Teste prático
-- ---------------------------------------------------------------------
create table if not exists public.testes (
  candidato_id   uuid primary key references public.candidatos(id) on delete cascade,
  iniciado_em    timestamptz,
  a_texto        text,
  a_natureza     text,
  a_fato         text,
  a_checks       int[],
  a_auto         numeric(5,2),
  a_enviado_em   timestamptz,
  a_elementos    int[],             -- correção da CIS: 1 por elemento presente
  a_desconto     numeric(5,2) not null default 0,
  b_respostas    jsonb,
  b_pontos       numeric(5,2),
  b_enviado_em   timestamptz,
  c_respostas    jsonb,
  c_pontos       numeric(5,2),
  c_enviado_em   timestamptz
);

-- Gabarito: só a CIS/Sinesp lê
create table if not exists public.gabarito (
  chave  text primary key,
  valor  jsonb not null
);

-- Gabarito próprio de uma turma (sobrepõe o padrão, chave por chave).
-- A turma sem linha aqui usa o gabarito padrão (tabela "gabarito").
create table if not exists public.gabarito_turma (
  turma_id  uuid not null references public.turmas(id) on delete cascade,
  chave     text not null,
  valor     jsonb not null,
  primary key (turma_id, chave)
);
-- Áudio próprio da turma ({caminho, segundos, nome, enviado_em}); vazio = áudio padrão
alter table public.turmas add column if not exists audio jsonb;
-- quantas vezes o candidato ouviu o áudio da parte A (1 ou 2: a segunda dá mais 60 s para digitar)
alter table public.testes add column if not exists a_audicoes smallint;

-- gabarito em vigor para a turma: o próprio, se houver; senão, o padrão
create or replace function public.gab(p_turma uuid, p_chave text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select valor from gabarito_turma where turma_id = p_turma and chave = p_chave),
                  (select valor from gabarito where chave = p_chave))
$$;

-- Gestão do curso por turma: QTS (quadro de trabalho semanal) e instrutores.
--   qts      = {horarios: [{i:'08:00', f:'09:00', p:'Intervalo'?}], dias: [[{d:'01', a:'Aula'} | null, ...], ...]}
--   docentes = {coordenador: '', disc: {'01': {d1:'', d2:'', mon:''}, ...}}
-- Turma sem linha aqui usa o QTS sugerido do PPC (definido na página).
create table if not exists public.turma_curso (
  turma_id       uuid primary key references public.turmas(id) on delete cascade,
  qts            jsonb,
  docentes       jsonb,
  atualizado_em  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Gestão do curso: matrícula, frequência e notas (PPC v3.11, seções 12 e 15)
-- Quem pode o quê sai das vagas da aba Instrutores (turma_curso.docentes):
--   coordenador = docentes->'coordenador'->>'user_id'
--   docente     = docentes->'disc'->'<código>'->'d1'|'d2'->>'user_id'
-- (vagas antigas guardadas como texto simples não dão acesso)
-- ---------------------------------------------------------------------
create table if not exists public.matriculas (
  id               uuid primary key default gen_random_uuid(),
  turma_id         uuid not null references public.turmas(id) on delete cascade,
  candidato_id     uuid not null unique references public.candidatos(id) on delete cascade,
  user_id          uuid not null references auth.users(id) on delete cascade,
  situacao         text not null default 'ativa' check (situacao in ('ativa','desligada')),
  desligamento     text,            -- motivo (PPC 16.3) quando desligada
  matriculado_em   timestamptz not null default now(),
  por              uuid references auth.users(id)
);
create index if not exists matriculas_turma on public.matriculas (turma_id);

-- frequência por dia e turno (P presente, F falta, A atraso acima de 15 min = falta, PPC 15.3)
create table if not exists public.frequencias (
  matricula_id   uuid not null references public.matriculas(id) on delete cascade,
  data           date not null,
  turno          text not null check (turno in ('Manhã','Tarde')),
  status         text check (status in ('P','F')),   -- P presente, F falta (no turno inteiro ou só nas horas de "horas")
  horas          text[],           -- falta parcial: início das horas-aula perdidas ('08:00'...); nulo = turno inteiro
  justificada    boolean not null default false,
  doc_caminho    text,             -- documento enviado pelo aluno (bucket documentos)
  doc_nome       text,
  doc_em         timestamptz,
  obs            text,
  por            uuid references auth.users(id),
  em             timestamptz not null default now(),
  primary key (matricula_id, data, turno)
);
alter table public.frequencias add column if not exists horas text[];
-- a opção "atraso até 15 min" saiu: quem tinha esse registro fica como presente
alter table public.frequencias drop constraint if exists frequencias_status_check;
update public.frequencias set status = 'P' where status = 'A';
alter table public.frequencias add constraint frequencias_status_check check (status in ('P','F'));

-- notas por componente: '01','02','03','04','06' (práticas), '07' (prática instrucional),
-- 'prova' (prova final, 30) e 'rec' (recuperação, 100)
create table if not exists public.notas (
  matricula_id  uuid not null references public.matriculas(id) on delete cascade,
  componente    text not null check (componente in ('01','02','03','04','06','07','prova','rec')),
  pontos        numeric(5,2) check (pontos >= 0),
  detalhe       jsonb,
  por           uuid references auth.users(id),
  em            timestamptz not null default now(),
  primary key (matricula_id, componente)
);

-- conduta (PPC 16): registros da coordenação, com ciência do aluno. Pontos pela natureza;
-- gravíssima não soma pontos: leva ao desligamento imediato (16.3)
create table if not exists public.condutas (
  id            uuid primary key default gen_random_uuid(),
  matricula_id  uuid not null references public.matriculas(id) on delete cascade,
  ocorrido_em   timestamptz not null,
  natureza      text not null check (natureza in ('leve','media','grave','gravissima')),
  pontos        int generated always as (case natureza when 'leve' then 10 when 'media' then 25 when 'grave' then 50 else 0 end) stored,
  descricao     text not null,
  por           uuid references auth.users(id),
  em            timestamptz not null default now(),
  ciencia_em    timestamptz,
  anulada       boolean not null default false,   -- anulada em recurso
  anulacao      text
);
create index if not exists condutas_mat on public.condutas (matricula_id);

-- recursos do aluno (PPC 13): requerimento individual ao coordenador, em até 12 h,
-- contra uma nota (alvo = componente) ou um registro de conduta (alvo = id da conduta)
create table if not exists public.recursos (
  id              uuid primary key default gen_random_uuid(),
  matricula_id    uuid not null references public.matriculas(id) on delete cascade,
  tipo            text not null check (tipo in ('nota','conduta')),
  alvo            text not null,
  valor_anterior  text,
  texto           text not null,
  doc_caminho     text,
  doc_nome        text,
  criado_em       timestamptz not null default now(),
  status          text not null default 'pendente' check (status in ('pendente','deferido','parcial','indeferido')),
  decisao         text,
  valor_novo      text,
  decidido_por    uuid references auth.users(id),
  decidido_em     timestamptz
);
create index if not exists recursos_mat on public.recursos (matricula_id);

-- recursos do processo seletivo (R01, seção 5): a CIS registra a decisão, com justificativa e
-- referência (e-mail ou SEI); a página guarda o resultado anterior e mostra ao candidato que foi revisto
create table if not exists public.recursos_selecao (
  id                  uuid primary key default gen_random_uuid(),
  candidato_id        uuid not null references public.candidatos(id) on delete cascade,
  etapa               text not null check (etapa in ('pre','final')),
  decisao             text not null check (decisao in ('deferido','indeferido')),
  resultado_anterior  text,
  resultado_novo      text check (resultado_novo in ('apto','inapto')),
  justificativa       text not null,
  referencia          text not null,
  por                 uuid references auth.users(id),
  em                  timestamptz not null default now()
);
create index if not exists recsel_cand on public.recursos_selecao (candidato_id);

create or replace function public.slot_uid(j jsonb) returns uuid
language sql immutable as $$
  select case when jsonb_typeof(j) = 'object' and coalesce(j->>'user_id','') <> '' then (j->>'user_id')::uuid end
$$;
create or replace function public.eh_coord(p_turma uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select tem_papel('coordenador') and exists (select 1 from turma_curso where turma_id = p_turma and slot_uid(docentes->'coordenador') = auth.uid())
$$;
-- disciplinas em que o usuário é docente na turma
create or replace function public.disc_docente(p_turma uuid) returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(d.k), '{}') from turma_curso tc, jsonb_each(coalesce(tc.docentes->'disc', '{}'::jsonb)) d(k, v)
  where tc.turma_id = p_turma and jsonb_typeof(d.v) = 'object' and auth.uid() in (slot_uid(d.v->'d1'), slot_uid(d.v->'d2')) and tem_papel('docente')
$$;
create or replace function public.na_turma(p_turma uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select eh_coord(p_turma) or cardinality(disc_docente(p_turma)) > 0
$$;
create or replace function public.turma_da_matricula(p_mat uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select turma_id from matriculas where id = p_mat
$$;
-- a equipe do curso vê os dados de inscrição de quem está matriculado na sua turma
create or replace function public.equipe_ve_cand(p_cand uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from matriculas m where m.candidato_id = p_cand and na_turma(m.turma_id))
$$;
-- componente de nota -> disciplina cujos docentes lançam (prova final: disciplina 07; recuperação: coordenador)
create or replace function public.disc_do_componente(p text) returns text
language sql immutable as $$ select case when p = 'prova' then '07' when p = 'rec' then null else p end $$;


-- Configurações gerais (duração do teste etc.)
create table if not exists public.config (
  chave  text primary key,
  valor  jsonb not null
);

-- ---------------------------------------------------------------------
-- Entrevista
-- ---------------------------------------------------------------------
create table if not exists public.horarios (
  id            uuid primary key default gen_random_uuid(),
  turma_id      uuid not null references public.turmas(id) on delete cascade,
  inicio        timestamptz not null,
  avaliador_id  uuid references public.perfis(user_id) on delete set null,
  candidato_id  uuid unique references public.candidatos(id) on delete set null,
  unique (turma_id, inicio)
);

create table if not exists public.entrevistas (
  candidato_id    uuid primary key references public.candidatos(id) on delete cascade,
  niveis          jsonb not null default '{}'::jsonb,   -- {"com":"2","dig":"1","disp":"2"}
  justificativas  jsonb not null default '{}'::jsonb,
  atualizado_em   timestamptz not null default now(),
  atualizado_por  uuid references auth.users(id)
);

-- ---------------------------------------------------------------------
-- Trilha de auditoria
-- ---------------------------------------------------------------------
create table if not exists public.eventos (
  id            bigserial primary key,
  em            timestamptz not null default now(),
  user_id       uuid,
  candidato_id  uuid,
  acao          text not null,
  detalhe       jsonb
);

create or replace function public.registrar_evento(p_cand uuid, p_acao text, p_det jsonb default null)
returns void language sql security definer set search_path = public as $$
  insert into eventos (user_id, candidato_id, acao, detalhe) values (auth.uid(), p_cand, p_acao, p_det)
$$;
revoke all on function public.registrar_evento(uuid,text,jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Segurança por linha (RLS)
-- ---------------------------------------------------------------------
alter table public.perfis        enable row level security;
alter table public.turmas        enable row level security;
alter table public.instituicoes  enable row level security;
alter table public.candidatos    enable row level security;
alter table public.documentos    enable row level security;
alter table public.conferencias  enable row level security;
alter table public.testes        enable row level security;
alter table public.gabarito      enable row level security;
alter table public.gabarito_turma enable row level security;
alter table public.turma_curso   enable row level security;
alter table public.matriculas    enable row level security;
alter table public.frequencias   enable row level security;
alter table public.notas         enable row level security;
alter table public.condutas      enable row level security;
alter table public.recursos      enable row level security;
alter table public.recursos_selecao enable row level security;
alter table public.config        enable row level security;
alter table public.horarios      enable row level security;
alter table public.entrevistas   enable row level security;
alter table public.eventos       enable row level security;

-- função auxiliar: o avaliador do candidato
create or replace function public.avalia(p_cand uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from horarios h where h.candidato_id = p_cand and h.avaliador_id = auth.uid())
$$;

do $$
declare t text;
begin
  -- limpa políticas antigas para recriar
  for t in select format('drop policy if exists %I on %I.%I', policyname, schemaname, tablename)
           from pg_policies where schemaname = 'public' loop
    execute t;
  end loop;
end $$;

-- perfis
create policy perfis_le_proprio on public.perfis for select to authenticated using (user_id = (select auth.uid()) or (select public.eh_cis()));
create policy perfis_cis on public.perfis for all to authenticated using ((select public.eh_cis())) with check ((select public.eh_cis()));

-- turmas e instituições: leitura pública (a página mostra a turma antes do login)
create policy turmas_le on public.turmas for select to anon, authenticated using (true);
create policy turmas_cis on public.turmas for all to authenticated using ((select public.eh_cis())) with check ((select public.eh_cis()));
create policy inst_le on public.instituicoes for select to anon, authenticated using (true);
create policy inst_cis on public.instituicoes for all to authenticated using ((select public.eh_cis())) with check ((select public.eh_cis()));

-- candidatos: o próprio lê; CIS tudo; avaliador lê quem entrevista
create policy cand_le on public.candidatos for select to authenticated
  using (user_id = (select auth.uid()) or (select public.eh_cis()) or public.avalia(id) or public.equipe_ve_cand(id));
create policy cand_cis on public.candidatos for all to authenticated using ((select public.eh_cis())) with check ((select public.eh_cis()));

create policy doc_le on public.documentos for select to authenticated
  using ((select public.eh_cis()) or exists (select 1 from candidatos c where c.id = candidato_id and c.user_id = (select auth.uid())));
create policy doc_cis on public.documentos for all to authenticated using ((select public.eh_cis())) with check ((select public.eh_cis()));

create policy conf_le on public.conferencias for select to authenticated
  using ((select public.eh_cis()) or exists (select 1 from candidatos c where c.id = candidato_id and c.user_id = (select auth.uid())));
create policy conf_cis on public.conferencias for all to authenticated using ((select public.eh_cis())) with check ((select public.eh_cis()));

create policy teste_le on public.testes for select to authenticated
  using ((select public.eh_cis()) or public.avalia(candidato_id)
         or exists (select 1 from candidatos c where c.id = candidato_id and c.user_id = (select auth.uid())));
create policy teste_cis on public.testes for all to authenticated using ((select public.eh_cis())) with check ((select public.eh_cis()));

create policy gab_cis on public.gabarito for all to authenticated using ((select public.eh_cis())) with check ((select public.eh_cis()));
create policy curso_cis on public.turma_curso for all to authenticated using ((select public.eh_cis())) with check ((select public.eh_cis()));
create policy curso_equipe_le on public.turma_curso for select to authenticated using (public.na_turma(turma_id));
-- o aluno matriculado lê o QTS e os instrutores da sua turma
create policy curso_aluno_le on public.turma_curso for select to authenticated
  using (exists (select 1 from public.matriculas m where m.turma_id = turma_curso.turma_id and m.user_id = (select auth.uid())));
-- matrículas: CIS grava; coordenador e docentes da turma leem; o aluno lê a própria
create policy mat_cis on public.matriculas for all to authenticated using ((select public.eh_cis())) with check ((select public.eh_cis()));
create policy mat_le on public.matriculas for select to authenticated using (user_id = (select auth.uid()) or public.na_turma(turma_id));
create policy mat_coord_upd on public.matriculas for update to authenticated using (public.eh_coord(turma_id)) with check (public.eh_coord(turma_id));
-- frequência: CIS e coordenador gravam; docentes leem; o aluno lê a própria
create policy freq_cis on public.frequencias for all to authenticated using ((select public.eh_cis())) with check ((select public.eh_cis()));
create policy freq_coord on public.frequencias for all to authenticated
  using (public.eh_coord(public.turma_da_matricula(matricula_id))) with check (public.eh_coord(public.turma_da_matricula(matricula_id)));
create policy freq_le on public.frequencias for select to authenticated
  using (public.na_turma(public.turma_da_matricula(matricula_id)) or exists (select 1 from public.matriculas m where m.id = matricula_id and m.user_id = (select auth.uid())));
-- notas: CIS e coordenador gravam tudo; docente grava só os componentes da sua disciplina; o aluno lê as próprias
create policy notas_cis on public.notas for all to authenticated using ((select public.eh_cis())) with check ((select public.eh_cis()));
create policy notas_coord on public.notas for all to authenticated
  using (public.eh_coord(public.turma_da_matricula(matricula_id))) with check (public.eh_coord(public.turma_da_matricula(matricula_id)));
create policy notas_doc on public.notas for all to authenticated
  using (public.disc_do_componente(componente) = any (public.disc_docente(public.turma_da_matricula(matricula_id))))
  with check (public.disc_do_componente(componente) = any (public.disc_docente(public.turma_da_matricula(matricula_id))));
create policy notas_le on public.notas for select to authenticated
  using (public.na_turma(public.turma_da_matricula(matricula_id)) or exists (select 1 from public.matriculas m where m.id = matricula_id and m.user_id = (select auth.uid())));
-- conduta: CIS e coordenador da turma registram; o aluno lê a própria (ciência pela RPC dar_ciencia)
create policy cond_cis on public.condutas for all to authenticated using ((select public.eh_cis())) with check ((select public.eh_cis()));
create policy cond_coord on public.condutas for all to authenticated
  using (public.eh_coord(public.turma_da_matricula(matricula_id))) with check (public.eh_coord(public.turma_da_matricula(matricula_id)));
create policy cond_le on public.condutas for select to authenticated
  using (exists (select 1 from public.matriculas m where m.id = matricula_id and m.user_id = (select auth.uid())));
-- recursos do curso: o aluno abre pela RPC abrir_recurso e lê os seus; CIS e coordenador leem, e decidem pela RPC decidir_recurso
create policy rec_le on public.recursos for select to authenticated
  using ((select public.eh_cis()) or public.eh_coord(public.turma_da_matricula(matricula_id))
         or exists (select 1 from public.matriculas m where m.id = matricula_id and m.user_id = (select auth.uid())));
-- recursos do processo seletivo: a CIS registra; o candidato lê os seus
create policy recsel_cis on public.recursos_selecao for all to authenticated using ((select public.eh_cis())) with check ((select public.eh_cis()));
create policy recsel_le on public.recursos_selecao for select to authenticated
  using (exists (select 1 from public.candidatos c where c.id = candidato_id and c.user_id = (select auth.uid())));
create policy gabt_cis on public.gabarito_turma for all to authenticated using ((select public.eh_cis())) with check ((select public.eh_cis()));
create policy cfg_le on public.config for select to anon, authenticated using (true);
create policy cfg_cis on public.config for all to authenticated using ((select public.eh_cis())) with check ((select public.eh_cis()));

create policy hor_equipe on public.horarios for select to authenticated using ((select public.eh_cis()) or avaliador_id = (select auth.uid()));
create policy hor_cis on public.horarios for all to authenticated using ((select public.eh_cis())) with check ((select public.eh_cis()));

create policy ent_le on public.entrevistas for select to authenticated using ((select public.eh_cis()) or public.avalia(candidato_id));
create policy ent_cis on public.entrevistas for all to authenticated using ((select public.eh_cis())) with check ((select public.eh_cis()));
create policy ent_aval_ins on public.entrevistas for insert to authenticated with check (public.avalia(candidato_id));
create policy ent_aval_upd on public.entrevistas for update to authenticated using (public.avalia(candidato_id)) with check (public.avalia(candidato_id));

create policy ev_cis on public.eventos for select to authenticated using ((select public.eh_cis()));

-- ---------------------------------------------------------------------
-- Funções do candidato (RPC)
-- ---------------------------------------------------------------------
-- versões antigas (uma turma só): removidas para dar lugar às que recebem a turma
drop function if exists public.meu_candidato();
drop function if exists public.salvar_declaracoes(jsonb);
drop function if exists public.registrar_documento(text,text,text);
drop function if exists public.iniciar_teste();
drop function if exists public.enviar_parte_a(text,text,text,int[]);
drop function if exists public.enviar_parte_a(uuid,text,text,text,int[]);
drop function if exists public.enviar_parte_b(jsonb);
drop function if exists public.enviar_parte_c(jsonb);
drop function if exists public.horarios_disponiveis();
drop function if exists public.meu_resultado();

create or replace function public.meu_candidato(p_turma uuid) returns public.candidatos
language sql stable security definer set search_path = public as $$
  select * from candidatos where user_id = auth.uid() and turma_id = p_turma
$$;

-- nome de pessoa: texto todo minúsculo ou todo maiúsculo vira "Primeira Maiúscula" (de, da, do, das, dos, e
-- minúsculas; romanos II e III maiúsculos); em texto misturado, só as palavras todas minúsculas ganham inicial
-- maiúscula, e siglas (BM, PM) e palavras como McDonald ficam. Igual a nomeProprio() no app.js.
create or replace function public.nome_proprio(p text) returns text
language plpgsql immutable set search_path = public as $$
declare w text; r text[] := '{}'; i int := 0; l text; o text; ch text; cap boolean; k int; uni boolean;
begin
  if p is null then return null; end if;
  p := btrim(regexp_replace(p, '\s+', ' ', 'g'));
  if p = '' then return p; end if;
  uni := p = lower(p) or p = upper(p);   -- tudo minúsculo ou tudo maiúsculo: acerta tudo
  foreach w in array string_to_array(p, ' ') loop
    i := i + 1;
    if w <> lower(w) and w <> upper(w) then r := r || w; continue; end if;
    if not uni and w = upper(w) then r := r || w; continue; end if;   -- texto misturado: sigla ou posto (BM, PM) fica
    l := lower(w);
    if i > 1 and l in ('de','da','do','das','dos','e','d','di','du') then r := r || l; continue; end if;
    if i > 1 and l ~ '^(i{1,3}|iv|vi{0,3}|ix|x)$' then r := r || upper(l); continue; end if;
    o := ''; cap := true;
    for k in 1..length(l) loop
      ch := substr(l, k, 1);
      if cap and ch ~ '[[:alpha:]]' then o := o || upper(ch); cap := false; else o := o || ch; end if;
      if ch in ('-', '''', '’') then cap := true; end if;
    end loop;
    r := r || o;
  end loop;
  return array_to_string(r, ' ');
end $$;
grant execute on function public.nome_proprio(text) to authenticated;

create or replace function public.salvar_inscricao(p jsonb) returns public.candidatos
language plpgsql security definer set search_path = public as $$
declare
  t turmas; c candidatos; v_cpf text;
begin
  if auth.uid() is null then raise exception 'Faça login para se inscrever.'; end if;
  select * into t from turmas where id = nullif(p->>'turma_id','')::uuid and ativa;
  if not found then raise exception 'Escolha uma turma aberta.'; end if;
  if current_date > t.inscricoes_ate then raise exception 'As inscrições desta turma terminaram em %.', to_char(t.inscricoes_ate,'DD/MM/YYYY'); end if;
  if not exists (select 1 from instituicoes where turma_id = t.id and nome = p->>'instituicao') then
    raise exception 'Escolha uma instituição da lista desta turma.';
  end if;
  v_cpf := regexp_replace(coalesce(p->>'cpf',''), '\D', '', 'g');
  if length(v_cpf) <> 11 then raise exception 'CPF inválido.'; end if;
  if jsonb_array_length(coalesce(p->'papeis','[]'::jsonb)) = 0 then raise exception 'Marque ao menos um papel.'; end if;

  if nullif(p->>'nascimento','') is null then raise exception 'Informe a data de nascimento.'; end if;
  if (p->>'nascimento')::date not between date '1940-01-01' and current_date - interval '16 years' then raise exception 'Data de nascimento inválida.'; end if;
  insert into candidatos as x (turma_id, user_id, nome, cpf, nascimento, email, telefone, cargo, matricula, instituicao, unidade, municipio,
    chefe, chefe_email, papeis, chefia, chefia_ciente, disponibilidade, situacao_central, registro_atual, experiencia_despacho,
    habilidades, uso_ferramentas, ja_fez, plano)
  values (t.id, auth.uid(), nome_proprio(p->>'nome'), v_cpf, (p->>'nascimento')::date, lower(trim(p->>'email')), trim(p->>'telefone'), trim(p->>'cargo'),
    nullif(trim(p->>'matricula'),''), p->>'instituicao', trim(p->>'unidade'), trim(p->>'municipio'),
    trim(p->>'chefe'), lower(trim(p->>'chefe_email')),
    array(select jsonb_array_elements_text(p->'papeis')), p->>'chefia', coalesce((p->>'chefia_ciente')::boolean,false),
    p->>'disponibilidade', p->>'situacao_central', p->>'registro_atual', p->>'experiencia_despacho',
    coalesce(p->'habilidades','{}'::jsonb), nullif(trim(p->>'uso_ferramentas'),''),
    array(select jsonb_array_elements_text(coalesce(p->'ja_fez','[]'::jsonb))), nullif(trim(p->>'plano'),''))
  on conflict (turma_id, user_id) do update set
    nome = excluded.nome, cpf = excluded.cpf, nascimento = excluded.nascimento, email = excluded.email, telefone = excluded.telefone, cargo = excluded.cargo,
    matricula = excluded.matricula, instituicao = excluded.instituicao, unidade = excluded.unidade, municipio = excluded.municipio,
    chefe = excluded.chefe, chefe_email = excluded.chefe_email, papeis = excluded.papeis, chefia = excluded.chefia,
    chefia_ciente = excluded.chefia_ciente, disponibilidade = excluded.disponibilidade, situacao_central = excluded.situacao_central,
    registro_atual = excluded.registro_atual, experiencia_despacho = excluded.experiencia_despacho, habilidades = excluded.habilidades,
    uso_ferramentas = excluded.uso_ferramentas, ja_fez = excluded.ja_fez, plano = excluded.plano, atualizado_em = now()
  returning * into c;

  insert into testes (candidato_id) values (c.id) on conflict do nothing;
  perform registrar_evento(c.id, 'inscricao', jsonb_build_object('papeis', c.papeis));
  return c;
exception when unique_violation then
  raise exception 'Este CPF já está inscrito nesta turma com outra conta.';
end $$;

create or replace function public.salvar_declaracoes(p_turma uuid, p jsonb) returns public.candidatos
language plpgsql security definer set search_path = public as $$
declare c candidatos;
begin
  select * into c from meu_candidato(p_turma);
  if c.id is null then raise exception 'Faça a inscrição primeiro.'; end if;
  update candidatos set
    forma_ensino      = coalesce(p->>'forma_ensino', forma_ensino),
    ensino_justificativa = coalesce(left(p->>'ensino_justificativa', 2000), ensino_justificativa),
    decl_so           = coalesce(p->>'decl_so', decl_so),
    decl_versao       = coalesce(p->>'decl_versao', decl_versao),
    decl_equip        = coalesce((p->>'decl_equip')::boolean, decl_equip),
    decl_pre_cadastro = coalesce((p->>'decl_pre_cadastro')::boolean, decl_pre_cadastro),
    atualizado_em     = now()
  where id = c.id returning * into c;
  return c;
end $$;

create or replace function public.registrar_documento(p_turma uuid, p_req text, p_caminho text, p_nome text) returns public.documentos
language plpgsql security definer set search_path = public as $$
declare c candidatos; d documentos;
begin
  select * into c from meu_candidato(p_turma);
  if c.id is null then raise exception 'Faça a inscrição primeiro.'; end if;
  if p_caminho not like auth.uid()::text || '/%' then raise exception 'Caminho de arquivo inválido.'; end if;
  insert into documentos (candidato_id, requisito, caminho, nome_arquivo) values (c.id, p_req, p_caminho, p_nome)
  on conflict (candidato_id, requisito) do update set caminho = excluded.caminho, nome_arquivo = excluded.nome_arquivo, enviado_em = now()
  returning * into d;
  -- documento novo volta para conferência
  delete from conferencias where candidato_id = c.id and requisito = p_req;
  perform registrar_evento(c.id, 'documento', jsonb_build_object('requisito', p_req, 'arquivo', p_nome));
  return d;
end $$;

-- janela do teste (minutos), com 1 minuto de tolerância para a rede
create or replace function public.minutos_teste() returns int
language sql stable security definer set search_path = public as $$
  select coalesce((select (valor)::text::int from config where chave = 'minutos_teste'), 15)
$$;

create or replace function public.iniciar_teste(p_turma uuid) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare c candidatos; v timestamptz;
begin
  select * into c from meu_candidato(p_turma);
  if c.id is null then raise exception 'Faça a inscrição primeiro.'; end if;
  insert into testes (candidato_id) values (c.id) on conflict do nothing;
  update testes set iniciado_em = coalesce(iniciado_em, now()) where candidato_id = c.id returning iniciado_em into v;
  perform registrar_evento(c.id, 'teste_inicio', null);
  return v;
end $$;

create or replace function public._teste_aberto(p_cand uuid) returns testes
language plpgsql security definer set search_path = public as $$
declare t testes;
begin
  select * into t from testes where candidato_id = p_cand;
  if t.iniciado_em is null then raise exception 'O teste ainda não foi iniciado.'; end if;
  if now() > t.iniciado_em + make_interval(mins => minutos_teste() + 1) then
    raise exception 'Tempo do teste esgotado.';
  end if;
  return t;
end $$;
revoke all on function public._teste_aberto(uuid) from public, anon, authenticated;

create or replace function public.enviar_parte_a(p_turma uuid, p_texto text, p_natureza text, p_fato text, p_checks int[], p_audicoes int default 1) returns numeric
language plpgsql security definer set search_path = public as $$
declare c candidatos; t testes; g_nat text; g_chk int[]; v numeric := 0; i int;
begin
  select * into c from meu_candidato(p_turma);
  if c.id is null then raise exception 'Faça a inscrição primeiro.'; end if;
  t := _teste_aberto(c.id);
  if t.a_enviado_em is not null then raise exception 'A parte A já foi enviada.'; end if;
  g_nat := gab(c.turma_id, 'a_natureza')->>0;
  select array(select (jsonb_array_elements_text(gab(c.turma_id, 'a_checks')))::int) into g_chk;
  if p_natureza = g_nat then v := v + 6; end if;
  for i in 1..coalesce(array_length(g_chk,1),0) loop
    if coalesce(p_checks[i],0) = g_chk[i] then v := v + 0.8; end if;
  end loop;
  update testes set a_texto = left(p_texto, 10000), a_natureza = p_natureza, a_fato = p_fato, a_checks = p_checks,
    a_auto = v, a_enviado_em = now(), a_audicoes = least(greatest(coalesce(p_audicoes, 1), 1), 2) where candidato_id = c.id;
  perform registrar_evento(c.id, 'teste_a', jsonb_build_object('audicoes', least(greatest(coalesce(p_audicoes, 1), 1), 2)));
  return v;
end $$;

create or replace function public.enviar_parte_b(p_turma uuid, p jsonb) returns numeric
language plpgsql security definer set search_path = public as $$
declare c candidatos; t testes; g jsonb; v numeric := 0; i int;
begin
  select * into c from meu_candidato(p_turma);
  if c.id is null then raise exception 'Faça a inscrição primeiro.'; end if;
  t := _teste_aberto(c.id);
  if t.b_enviado_em is not null then raise exception 'A parte B já foi enviada.'; end if;
  g := gab(c.turma_id, 'b');
  for i in 0..jsonb_array_length(g)-1 loop
    if (p->i->>'p') = (g->i->>'p') then v := v + 2.5; end if;
    if (p->i->>'a') = (g->i->>'a') then v := v + 2.5; end if;
    if (p->i->>'u') = (g->i->>'u') then v := v + 2.5; end if;
  end loop;
  update testes set b_respostas = p, b_pontos = v, b_enviado_em = now() where candidato_id = c.id;
  perform registrar_evento(c.id, 'teste_b', null);
  return v;
end $$;

create or replace function public.enviar_parte_c(p_turma uuid, p jsonb) returns numeric
language plpgsql security definer set search_path = public as $$
declare c candidatos; t testes; g jsonb; v numeric := 0;
begin
  select * into c from meu_candidato(p_turma);
  if c.id is null then raise exception 'Faça a inscrição primeiro.'; end if;
  t := _teste_aberto(c.id);
  if t.c_enviado_em is not null then raise exception 'A parte C já foi enviada.'; end if;
  g := gab(c.turma_id, 'c');
  if trim(p->>'q0') = g->>'q0' then v := v + 10; end if;
  if lower(trim(p->>'q1')) = lower(g->>'q1') then v := v + 10; end if;
  if trim(p->>'q2') = g->>'q2' then v := v + 10; end if;
  update testes set c_respostas = p, c_pontos = v, c_enviado_em = now() where candidato_id = c.id;
  perform registrar_evento(c.id, 'teste_c', null);
  return v;
end $$;

-- horários livres (o candidato não vê quem ocupou os outros)
create or replace function public.horarios_disponiveis(p_turma uuid)
returns table (id uuid, inicio timestamptz, meu boolean)
language sql stable security definer set search_path = public as $$
  select h.id, h.inicio, (h.candidato_id is not null and h.candidato_id = (select id from meu_candidato(p_turma)))
  from horarios h
  where h.turma_id = p_turma
    and h.inicio > now()
    and (h.candidato_id is null or h.candidato_id = (select id from meu_candidato(p_turma)))
  order by h.inicio
$$;

create or replace function public.agendar_entrevista(p_horario uuid) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare c candidatos; h horarios;
begin
  select * into h from horarios where id = p_horario for update;
  if not found or h.inicio <= now() then raise exception 'Horário indisponível.'; end if;
  select * into c from meu_candidato(h.turma_id);
  if c.id is null then raise exception 'Faça a inscrição primeiro.'; end if;
  if c.pre_status is distinct from 'apto' then raise exception 'O agendamento abre depois da pré-qualificação.'; end if;
  if h.candidato_id is not null and h.candidato_id <> c.id then raise exception 'Este horário acabou de ser escolhido por outra pessoa.'; end if;
  update horarios set candidato_id = null where candidato_id = c.id and id <> p_horario;
  update horarios set candidato_id = c.id where id = p_horario;
  perform registrar_evento(c.id, 'agendamento', jsonb_build_object('inicio', h.inicio));
  return h.inicio;
end $$;

-- resultado final para o candidato (só depois de publicado)
create or replace function public.meu_resultado(p_turma uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare c candidatos; t turmas; e entrevistas; n int[];
begin
  select * into c from meu_candidato(p_turma);
  if c.id is null then return null; end if;
  select * into t from turmas where id = c.turma_id;
  if not t.resultado_publicado then return null; end if;
  -- resultado final revisto em recurso (R01, seção 5)
  if exists (select 1 from recursos_selecao r where r.candidato_id = c.id and r.etapa = 'final' and r.decisao = 'deferido') then
    return (select r.resultado_novo from recursos_selecao r where r.candidato_id = c.id and r.etapa = 'final' and r.decisao = 'deferido' order by r.em desc limit 1);
  end if;
  if c.pre_status is distinct from 'apto' then return 'inapto'; end if;
  select * into e from entrevistas where candidato_id = c.id;
  if e.candidato_id is null then return 'inapto'; end if;
  n := array[(e.niveis->>'com')::int, (e.niveis->>'dig')::int, (e.niveis->>'disp')::int];
  if array_position(n, null) is not null or 0 = any(n) or (n[1]+n[2]+n[3]) < 4 then return 'inapto'; end if;
  return 'apto';
end $$;

-- equipe: definir os papéis de uma conta por e-mail (só CIS). Lista vazia tira a pessoa da equipe.
drop function if exists public.definir_perfil(text, text, text);
create or replace function public.definir_perfil(p_email text, p_papeis text[], p_nome text default null) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid; v text[];
begin
  if not eh_cis() then raise exception 'Apenas a CIS/Sinesp define perfis.'; end if;
  select id into u from auth.users where lower(email) = lower(trim(p_email));
  if u is null then raise exception 'Essa pessoa ainda não criou conta na página. Peça que ela crie a conta e tente de novo.'; end if;
  select coalesce(array_agg(distinct x order by x), '{}') into v from unnest(coalesce(p_papeis, '{}')) x where x is not null;
  if not v <@ array['master','cis','avaliador','coordenador','docente'] then raise exception 'Papel inválido.'; end if;
  if ('master' = any(v)) <> coalesce((select 'master' = any(papeis) from perfis where user_id = u), false) and not eh_master() then
    raise exception 'Só o administrador master dá ou tira o papel de administrador master.';
  end if;
  if 'master' = any(v) and not 'cis' = any(v) then v := array(select distinct x from unnest(v || array['cis']) x order by x); end if;
  if u = auth.uid() and not 'cis' = any(v) then raise exception 'Você não pode tirar o próprio papel de CIS/Sinesp.'; end if;
  if u = auth.uid() and eh_master() and not 'master' = any(v) then raise exception 'Você não pode tirar o próprio papel de administrador master.'; end if;
  if cardinality(v) = 0 then
    delete from perfis where user_id = u;
  else
    insert into perfis (user_id, email, nome, papeis) values (u, lower(trim(p_email)), nome_proprio(nullif(trim(p_nome), '')), v)
    on conflict (user_id) do update set papeis = excluded.papeis, nome = coalesce(excluded.nome, perfis.nome);
  end if;
  perform registrar_evento(null, 'perfil', jsonb_build_object('email', p_email, 'papeis', v));
end $$;

-- auditoria das ações da CIS/avaliador
create or replace function public.trg_evento() returns trigger
language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  if auth.uid() is not null and exists (select 1 from perfis where user_id = auth.uid()) then
    v := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
    insert into eventos (user_id, candidato_id, acao, detalhe)
    values (auth.uid(),
            coalesce((v->>'candidato_id')::uuid, case when tg_table_name = 'candidatos' then (v->>'id')::uuid end),
            tg_table_name || '_' || lower(tg_op), v);
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

do $$
declare t text;
begin
  foreach t in array array['candidatos','conferencias','entrevistas','testes','turmas','horarios','instituicoes','turma_curso','matriculas','frequencias','notas','condutas','recursos','recursos_selecao'] loop
    execute format('drop trigger if exists auditoria on public.%I', t);
    execute format('create trigger auditoria after insert or update or delete on public.%I for each row execute function public.trg_evento()', t);
  end loop;
end $$;

-- permissões das funções
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.eh_cis(), public.eh_avaliador(), public.eh_master(), public.meu_candidato(uuid),
  public.salvar_inscricao(jsonb), public.salvar_declaracoes(uuid,jsonb), public.registrar_documento(uuid,text,text,text),
  public.minutos_teste(), public.iniciar_teste(uuid), public.enviar_parte_a(uuid,text,text,text,int[],int), public.enviar_parte_b(uuid,jsonb),
  public.enviar_parte_c(uuid,jsonb), public.horarios_disponiveis(uuid), public.agendar_entrevista(uuid), public.meu_resultado(uuid),
  public.definir_perfil(text,text[],text), public.avalia(uuid), public.tem_papel(text)
  to authenticated;
grant execute on function public.minutos_teste() to anon;
drop function if exists public.turma_ativa_id();

-- ---------------------------------------------------------------------
-- Visão para a CIS: um candidato por linha, com notas (exportável)
-- ---------------------------------------------------------------------
create or replace view public.resumo_candidatos with (security_invoker = true) as
select c.turma_id, c.id, c.nome, c.cpf, c.email, c.telefone, c.instituicao, c.unidade, c.municipio, c.cargo,
       array_to_string(c.papeis, '; ') as papeis, c.chefia, c.disponibilidade,
       t.a_auto, t.a_elementos, t.a_desconto,
       case when t.a_elementos is null
              or array_length(t.a_elementos,1) is distinct from jsonb_array_length(coalesce(
                   (select valor from gabarito_turma gt where gt.turma_id = c.turma_id and gt.chave = 'a_elementos'),
                   (select valor from gabarito where chave = 'a_elementos')))
            then null  -- sem correção, ou corrigida com um gabarito de outro tamanho
            else greatest(0, round((select count(*) from unnest(t.a_elementos) x where x = 1) * 30.0 / greatest(array_length(t.a_elementos,1),1), 1) + coalesce(t.a_auto,0) - t.a_desconto) end as parte_a,
       t.b_pontos as parte_b, t.c_pontos as parte_c,
       c.pre_status, c.pre_motivo,
       (select h.inicio from horarios h where h.candidato_id = c.id) as entrevista_em,
       e.niveis as entrevista_niveis,
       c.inscrito_em
from candidatos c
left join testes t on t.candidato_id = c.id
left join entrevistas e on e.candidato_id = c.id;

-- ---------------------------------------------------------------------
-- Storage: bucket privado para os documentos
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documentos', 'documentos', false, 10485760, array['application/pdf','image/jpeg','image/png'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists docs_dono_ins on storage.objects;
drop policy if exists docs_dono_le  on storage.objects;
drop policy if exists docs_dono_upd on storage.objects;
drop policy if exists docs_cis_le   on storage.objects;
create policy docs_dono_ins on storage.objects for insert to authenticated
  with check (bucket_id = 'documentos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy docs_dono_upd on storage.objects for update to authenticated
  using (bucket_id = 'documentos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy docs_dono_le on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy docs_cis_le on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and (select public.eh_cis()));

-- Áudio da parte A: bucket privado. A CIS envia e troca o arquivo; o
-- candidato só consegue abrir o áudio depois de iniciar o teste e antes
-- de enviar a parte A.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('audios', 'audios', false, 15728640, array['audio/mpeg','audio/mp3'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.pode_ouvir_audio() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from testes t join candidatos c on c.id = t.candidato_id
                 where c.user_id = auth.uid()
                   and t.iniciado_em is not null and t.a_enviado_em is null
                   and now() <= t.iniciado_em + make_interval(mins => minutos_teste() + 1))
$$;
grant execute on function public.pode_ouvir_audio() to authenticated;

drop policy if exists audios_cis on storage.objects;
drop policy if exists audios_cand on storage.objects;
create policy audios_cis on storage.objects for all to authenticated
  using (bucket_id = 'audios' and (select public.eh_cis())) with check (bucket_id = 'audios' and (select public.eh_cis()));
create policy audios_cand on storage.objects for select to authenticated
  using (bucket_id = 'audios' and public.pode_ouvir_audio());

-- ---------------------------------------------------------------------
-- Dados iniciais
-- ---------------------------------------------------------------------
insert into public.config (chave, valor) values ('minutos_teste', '15') on conflict do nothing;

insert into public.gabarito (chave, valor) values
  ('a_natureza', '["Incêndio Em Veículo"]'),
  ('a_checks',   '[0,0,1,0,0]'),
  ('a_elementos','["O que: incêndio em veículo, começando no motor","Onde: Rua Projetada, perto do nº 85, Santa Luzia, em frente ao mercadinho","Quando: há cerca de 2 minutos, fogo aumentando","Quem: homem com queimadura na mão; criança no banco de trás; solicitante Carla","Risco: criança possivelmente presa no veículo"]'),
  ('b',          '[{"p":"3","a":"1","u":"2"},{"p":"6","a":"1","u":"1"},{"p":"10","a":"2","u":"2"},{"p":"1","a":"0","u":"0"}]'),
  ('c',          '{"q0":"11","q1":"Bela Vista","q2":"19"}')
on conflict (chave) do nothing;  -- não sobrescreve o gabarito que a CIS editou

-- narrativa da parte A dividida em 10 elementos de 3 pontos (antes eram 5 de 6);
-- só troca se ainda estiver a lista antiga
update public.gabarito set valor = '["O que: incêndio em veículo","Origem: o fogo começou no motor","Onde: Rua Projetada, perto do nº 85","Bairro: Santa Luzia","Referência: em frente ao mercadinho","Quando: há cerca de 2 minutos, com o fogo aumentando","Vítima 1: homem que saiu do carro com a mão queimada","Vítima 2: criança no banco de trás","Risco: criança possivelmente presa, pessoas tentando abrir a porta","Solicitante: Carla, do outro lado da rua"]'
where chave = 'a_elementos' and jsonb_array_length(valor) = 5 and valor->>0 like 'O que: incêndio em veículo, começando%';

-- correção que o candidato vê depois de enviar cada parte: só certo ou errado
-- em cada item, sem mostrar a resposta certa (o teste é o mesmo para todos)
create or replace function public.meu_teste_correcao(p_turma uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c candidatos; t testes; gb jsonb; gc jsonb; gn text; gk jsonb; r jsonb := '{}'::jsonb; i int; arr jsonb;
begin
  select * into c from meu_candidato(p_turma);
  if c.id is null then return null; end if;
  select * into t from testes where candidato_id = c.id;
  gb := gab(c.turma_id, 'b');
  gc := gab(c.turma_id, 'c');
  gn := gab(c.turma_id, 'a_natureza')->>0;
  gk := gab(c.turma_id, 'a_checks');
  if t.a_enviado_em is not null then
    arr := '[]'::jsonb;
    for i in 0..jsonb_array_length(gk)-1 loop arr := arr || to_jsonb(coalesce(t.a_checks[i+1],0) = (gk->>i)::int); end loop;
    r := r || jsonb_build_object('a', jsonb_build_object('natureza', t.a_natureza = gn, 'checks', arr));
  end if;
  if t.b_enviado_em is not null then
    arr := '[]'::jsonb;
    for i in 0..jsonb_array_length(gb)-1 loop
      arr := arr || jsonb_build_object('p', t.b_respostas->i->>'p' = gb->i->>'p', 'a', t.b_respostas->i->>'a' = gb->i->>'a', 'u', t.b_respostas->i->>'u' = gb->i->>'u');
    end loop;
    r := r || jsonb_build_object('b', arr);
  end if;
  if t.c_enviado_em is not null then
    r := r || jsonb_build_object('c', jsonb_build_object('q0', trim(t.c_respostas->>'q0') = gc->>'q0', 'q1', lower(trim(t.c_respostas->>'q1')) = lower(gc->>'q1'), 'q2', trim(t.c_respostas->>'q2') = gc->>'q2'));
  end if;
  return r;
end $$;
grant execute on function public.meu_teste_correcao(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- Usuários cadastrados (só CIS): todas as contas de auth.users, com o
-- perfil da equipe e as inscrições em cada turma. O navegador não lê
-- auth.users; esta função lê no servidor e devolve vazio para quem não
-- é da CIS/Sinesp.
-- ---------------------------------------------------------------------
drop function if exists public.listar_usuarios();
create or replace function public.listar_usuarios()
returns table (user_id uuid, email text, criado_em timestamptz, confirmado_em timestamptz, ultimo_acesso timestamptz,
               papeis text[], nome text, cpf text, instituicao text, inscricoes jsonb)
language sql stable security definer set search_path = public as $$
  select u.id, u.email::text, u.created_at, u.email_confirmed_at, u.last_sign_in_at,
         p.papeis,
         coalesce(p.nome, ult.nome),
         ult.cpf, ult.instituicao,
         coalesce((select jsonb_agg(jsonb_build_object('candidato_id', c.id, 'turma_id', t.id, 'turma', t.nome,
                                                       'pre', c.pre_status, 'inscrito_em', c.inscrito_em) order by c.inscrito_em)
                   from public.candidatos c join public.turmas t on t.id = c.turma_id
                   where c.user_id = u.id), '[]'::jsonb)
  from auth.users u
  left join public.perfis p on p.user_id = u.id
  left join lateral (select c.nome, c.cpf, c.instituicao from public.candidatos c
                     where c.user_id = u.id order by c.inscrito_em desc limit 1) ult on true
  where public.eh_cis()
  order by u.created_at desc
$$;
revoke all on function public.listar_usuarios() from public, anon;
grant execute on function public.listar_usuarios() to authenticated;

insert into public.turmas (nome, forma, inicio, fim, vagas, inscricoes_ate, ativa)
select 'Turma 01/2027', 'Presencial', '2027-03-08', '2027-03-12', 25, '2027-02-12', true
where not exists (select 1 from public.turmas);

-- ---------------------------------------------------------------------
-- PRIMEIRO ACESSO DA CIS/SINESP
-- Depois de criar a sua conta na página, rode UMA vez, trocando o e-mail:
--
--   insert into public.perfis (user_id, email, nome, papeis)
--   select id, email, 'Seu nome', array['cis'] from auth.users where email = 'seu.email@exemplo.gov.br';
--
-- A partir daí, a própria página (área CIS/Sinesp > Equipe) inclui
-- outros membros da CIS e os avaliadores.
-- ---------------------------------------------------------------------

-- ---------------------------------------------------------------------
-- Segunda chance (só CIS): nova tentativa do teste para quem ficou inapto
-- na pré-qualificação ou deixou o tempo esgotar sem enviar todas as
-- partes. A tentativa anterior fica guardada em "tentativas"; o teste e a
-- pré-qualificação voltam ao início, e o candidato refaz o teste.
-- ---------------------------------------------------------------------
create table if not exists public.tentativas (
  id            bigserial primary key,
  candidato_id  uuid not null references public.candidatos(id) on delete cascade,
  teste         jsonb not null,        -- a linha de "testes" como estava
  pre_status    text,
  pre_motivo    text,
  motivo        text,                  -- por que a CIS liberou a nova tentativa
  por           uuid references auth.users(id),
  em            timestamptz not null default now()
);
create index if not exists tentativas_cand on public.tentativas (candidato_id);
alter table public.tentativas enable row level security;
drop policy if exists tent_cis on public.tentativas;
drop policy if exists tent_proprio on public.tentativas;
create policy tent_cis on public.tentativas for select to authenticated using ((select public.eh_cis()));
-- o candidato vê que recebeu nova tentativa (só os próprios registros)
create policy tent_proprio on public.tentativas for select to authenticated
  using (exists (select 1 from public.candidatos c where c.id = candidato_id and c.user_id = (select auth.uid())));

drop function if exists public.nova_tentativa(uuid, text);
create or replace function public.nova_tentativa(p_cand uuid, p_motivo text default null) returns int
language plpgsql security definer set search_path = public as $$
declare c candidatos; t testes; esgotado boolean; incompleto boolean; n int;
begin
  if not eh_cis() then raise exception 'Apenas a CIS/Sinesp libera nova tentativa.'; end if;
  select * into c from candidatos where id = p_cand for update;
  if not found then raise exception 'Candidato não encontrado.'; end if;
  if c.pre_status = 'apto' then raise exception 'O candidato já está apto na pré-qualificação.'; end if;
  select * into t from testes where candidato_id = p_cand for update;
  esgotado   := t.iniciado_em is not null and now() > t.iniciado_em + make_interval(mins => minutos_teste() + 1);
  incompleto := t.a_enviado_em is null or t.b_enviado_em is null or t.c_enviado_em is null;
  if c.pre_status is distinct from 'inapto' and not (esgotado and incompleto) then
    raise exception 'A nova tentativa é para quem ficou inapto ou deixou o tempo do teste esgotar sem enviar todas as partes.';
  end if;
  insert into tentativas (candidato_id, teste, pre_status, pre_motivo, motivo, por)
  values (p_cand, coalesce(to_jsonb(t), '{}'::jsonb), c.pre_status, c.pre_motivo, nullif(trim(p_motivo), ''), auth.uid());
  update testes set iniciado_em = null, a_texto = null, a_natureza = null, a_fato = null, a_checks = null, a_auto = null, a_audicoes = null,
    a_enviado_em = null, a_elementos = null, a_desconto = 0, b_respostas = null, b_pontos = null, b_enviado_em = null,
    c_respostas = null, c_pontos = null, c_enviado_em = null
  where candidato_id = p_cand;
  update candidatos set pre_status = null, pre_motivo = null, atualizado_em = now() where id = p_cand;
  select count(*) into n from tentativas where candidato_id = p_cand;
  perform registrar_evento(p_cand, 'nova_tentativa', jsonb_build_object('tentativa', n + 1, 'motivo', p_motivo));
  return n + 1;   -- número da tentativa que começa agora
end $$;
revoke all on function public.nova_tentativa(uuid, text) from public, anon;
grant execute on function public.nova_tentativa(uuid, text) to authenticated;


-- ---------------------------------------------------------------------
-- Aluno: envia o documento que justifica uma falta (PPC 15.1: até 24 h).
-- O coordenador confere e marca a falta como justificada.
-- ---------------------------------------------------------------------
drop function if exists public.justificar_falta(uuid, date, text, text, text);
create or replace function public.justificar_falta(p_mat uuid, p_data date, p_turno text, p_caminho text, p_nome text) returns void
language plpgsql security definer set search_path = public as $$
declare m matriculas;
begin
  select * into m from matriculas where id = p_mat;
  if m.id is null or m.user_id <> auth.uid() then raise exception 'Matrícula não encontrada.'; end if;
  if p_caminho not like auth.uid()::text || '/%' then raise exception 'Caminho de arquivo inválido.'; end if;
  insert into frequencias (matricula_id, data, turno, doc_caminho, doc_nome, doc_em, em)
  values (p_mat, p_data, p_turno, p_caminho, p_nome, now(), now())
  on conflict (matricula_id, data, turno) do update set doc_caminho = excluded.doc_caminho, doc_nome = excluded.doc_nome, doc_em = now();
  perform registrar_evento(m.candidato_id, 'justificativa_falta', jsonb_build_object('data', p_data, 'turno', p_turno, 'arquivo', p_nome));
end $$;
revoke all on function public.justificar_falta(uuid, date, text, text, text) from public, anon;
grant execute on function public.justificar_falta(uuid, date, text, text, text) to authenticated;
grant execute on function public.eh_coord(uuid), public.disc_docente(uuid), public.na_turma(uuid), public.turma_da_matricula(uuid),
  public.equipe_ve_cand(uuid), public.slot_uid(jsonb), public.disc_do_componente(text) to authenticated;

-- coordenador abre os documentos de justificativa dos alunos da sua turma
drop policy if exists docs_coord_le on storage.objects;
create policy docs_coord_le on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and exists (
    select 1 from public.frequencias f join public.matriculas m on m.id = f.matricula_id
    where f.doc_caminho = name and public.eh_coord(m.turma_id)));

-- ---------------------------------------------------------------------
-- Conduta e recursos do curso
-- ---------------------------------------------------------------------
-- o aluno dá ciência de um registro de conduta seu
drop function if exists public.dar_ciencia(uuid);
create or replace function public.dar_ciencia(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update condutas k set ciencia_em = coalesce(k.ciencia_em, now())
  from matriculas m where m.id = k.matricula_id and k.id = p_id and m.user_id = auth.uid();
  if not found then raise exception 'Registro não encontrado.'; end if;
end $$;

-- o aluno abre um recurso contra uma nota ou um registro de conduta seu, em até 12 h (PPC 13.1).
-- O prazo conta do lançamento da nota (ou da última alteração) e do registro da conduta, que aparecem na hora para o aluno.
drop function if exists public.abrir_recurso(uuid, text, text, text, text, text);
create or replace function public.abrir_recurso(p_mat uuid, p_tipo text, p_alvo text, p_texto text, p_caminho text default null, p_nome text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare m matriculas; desde timestamptz; ant text; novo uuid;
begin
  select * into m from matriculas where id = p_mat;
  if m.id is null or m.user_id <> auth.uid() then raise exception 'Matrícula não encontrada.'; end if;
  if coalesce(trim(p_texto), '') = '' then raise exception 'Escreva os fundamentos do recurso.'; end if;
  if p_caminho is not null and p_caminho not like auth.uid()::text || '/%' then raise exception 'Caminho de arquivo inválido.'; end if;
  if p_tipo = 'nota' then
    select em, pontos::text into desde, ant from notas where matricula_id = p_mat and componente = p_alvo;
    if desde is null then raise exception 'Essa nota ainda não foi lançada.'; end if;
  elsif p_tipo = 'conduta' then
    select em, natureza into desde, ant from condutas where id::text = p_alvo and matricula_id = p_mat and not anulada;
    if desde is null then raise exception 'Registro de conduta não encontrado.'; end if;
  else raise exception 'Tipo de recurso inválido.';
  end if;
  if now() > desde + interval '12 hours' then raise exception 'O prazo de 12 horas para recorrer terminou (PPC 13.1).'; end if;
  if exists (select 1 from recursos where matricula_id = p_mat and tipo = p_tipo and alvo = p_alvo and status = 'pendente') then
    raise exception 'Já há um recurso pendente sobre esse item.';
  end if;
  insert into recursos (matricula_id, tipo, alvo, valor_anterior, texto, doc_caminho, doc_nome)
  values (p_mat, p_tipo, p_alvo, ant, trim(p_texto), p_caminho, p_nome) returning id into novo;
  perform registrar_evento(m.candidato_id, 'recurso_aberto', jsonb_build_object('tipo', p_tipo, 'alvo', p_alvo));
  return novo;
end $$;

-- a coordenação (ou a CIS) decide o recurso. Deferido ou parcial em nota: grava a nova nota.
-- Deferido em conduta: anula o registro; parcial em conduta: muda a natureza.
drop function if exists public.decidir_recurso(uuid, text, text, text);
create or replace function public.decidir_recurso(p_id uuid, p_status text, p_decisao text, p_valor text default null) returns void
language plpgsql security definer set search_path = public as $$
declare r recursos; t uuid; v numeric;
begin
  select * into r from recursos where id = p_id;
  if r.id is null then raise exception 'Recurso não encontrado.'; end if;
  t := turma_da_matricula(r.matricula_id);
  if not (eh_cis() or eh_coord(t)) then raise exception 'Só a coordenação do curso decide recursos.'; end if;
  if r.status <> 'pendente' then raise exception 'Esse recurso já foi decidido.'; end if;
  if p_status not in ('deferido','parcial','indeferido') then raise exception 'Decisão inválida.'; end if;
  if coalesce(trim(p_decisao), '') = '' then raise exception 'Escreva a fundamentação da decisão.'; end if;
  if r.tipo = 'nota' and p_status in ('deferido','parcial') then
    begin v := replace(p_valor, ',', '.')::numeric; exception when others then raise exception 'Informe a nova nota.'; end;
    if v is null or v < 0 or v > (case r.alvo when '01' then 7 when '02' then 14 when '03' then 10 when '04' then 21 when '06' then 7 when '07' then 11 when 'prova' then 30 else 100 end)
      then raise exception 'Nota fora da faixa do componente.'; end if;
    update notas set pontos = v, por = auth.uid(), em = now() where matricula_id = r.matricula_id and componente = r.alvo;
  elsif r.tipo = 'conduta' and p_status = 'deferido' then
    update condutas set anulada = true, anulacao = 'Recurso deferido: ' || trim(p_decisao) where id::text = r.alvo;
  elsif r.tipo = 'conduta' and p_status = 'parcial' then
    if p_valor not in ('leve','media','grave') then raise exception 'Escolha a nova natureza da conduta.'; end if;
    update condutas set natureza = p_valor where id::text = r.alvo;
  end if;
  update recursos set status = p_status, decisao = trim(p_decisao), valor_novo = case when p_status = 'indeferido' then null else p_valor end,
    decidido_por = auth.uid(), decidido_em = now() where id = p_id;
end $$;
revoke all on function public.dar_ciencia(uuid), public.abrir_recurso(uuid, text, text, text, text, text), public.decidir_recurso(uuid, text, text, text) from public, anon;
grant execute on function public.dar_ciencia(uuid), public.abrir_recurso(uuid, text, text, text, text, text), public.decidir_recurso(uuid, text, text, text) to authenticated;

-- coordenador abre os anexos dos recursos dos alunos da sua turma
drop policy if exists docs_coord_rec on storage.objects;
create policy docs_coord_rec on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and exists (
    select 1 from public.recursos r where r.doc_caminho = name and public.eh_coord(public.turma_da_matricula(r.matricula_id))));

-- o candidato informa ou corrige a data de nascimento a qualquer momento (quem se inscreveu antes do campo existir)
drop function if exists public.salvar_nascimento(uuid, date);
create or replace function public.salvar_nascimento(p_turma uuid, p_data date) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_data is null or p_data not between date '1940-01-01' and current_date - interval '16 years' then raise exception 'Data de nascimento inválida.'; end if;
  update candidatos set nascimento = p_data, atualizado_em = now() where turma_id = p_turma and user_id = auth.uid();
  if not found then raise exception 'Inscrição não encontrada.'; end if;
end $$;
revoke all on function public.salvar_nascimento(uuid, date) from public, anon;
grant execute on function public.salvar_nascimento(uuid, date) to authenticated;

-- ---------------------------------------------------------------------
-- Encerramento: relatórios de atividade e relatório final (modelos do SEI)
-- tipo 'docente' (um por docente e disciplina), 'coordenador' e 'final' (um por turma)
-- ---------------------------------------------------------------------
create table if not exists public.relatorios (
  id             uuid primary key default gen_random_uuid(),
  turma_id       uuid not null references public.turmas(id) on delete cascade,
  tipo           text not null check (tipo in ('docente','coordenador','final')),
  disc           text not null default '',
  autor          uuid not null references auth.users(id),
  dados          jsonb not null default '{}'::jsonb,
  concluido      boolean not null default false,
  atualizado_em  timestamptz not null default now()
);
create unique index if not exists relatorios_um on public.relatorios (turma_id, tipo, disc,
  (case when tipo = 'docente' then autor else '00000000-0000-0000-0000-000000000000'::uuid end));
alter table public.relatorios enable row level security;
drop policy if exists rel_le on public.relatorios;
create policy rel_le on public.relatorios for select to authenticated
  using ((select public.eh_cis()) or public.eh_coord(turma_id) or autor = (select auth.uid()));

-- grava um relatório. Docente: só o da sua disciplina; coordenador e final: coordenador da turma ou CIS
drop function if exists public.salvar_relatorio(uuid, text, text, jsonb, boolean);
create or replace function public.salvar_relatorio(p_turma uuid, p_tipo text, p_disc text, p_dados jsonb, p_concluido boolean default false) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if p_tipo = 'docente' then
    if not (coalesce(p_disc,'') = any(disc_docente(p_turma))) then raise exception 'Você não é docente desta disciplina na turma.'; end if;
    insert into relatorios (turma_id, tipo, disc, autor, dados, concluido) values (p_turma, 'docente', p_disc, auth.uid(), coalesce(p_dados,'{}'), coalesce(p_concluido,false))
    on conflict (turma_id, tipo, disc, (case when tipo = 'docente' then autor else '00000000-0000-0000-0000-000000000000'::uuid end))
    do update set dados = excluded.dados, concluido = excluded.concluido, atualizado_em = now() returning id into v;
  elsif p_tipo in ('coordenador','final') then
    if not (eh_cis() or eh_coord(p_turma)) then raise exception 'Só a coordenação do curso grava este relatório.'; end if;
    insert into relatorios (turma_id, tipo, disc, autor, dados, concluido) values (p_turma, p_tipo, '', auth.uid(), coalesce(p_dados,'{}'), coalesce(p_concluido,false))
    on conflict (turma_id, tipo, disc, (case when tipo = 'docente' then autor else '00000000-0000-0000-0000-000000000000'::uuid end))
    do update set dados = excluded.dados, concluido = excluded.concluido, atualizado_em = now() returning id into v;
  else raise exception 'Tipo de relatório inválido.';
  end if;
  return v;
end $$;
revoke all on function public.salvar_relatorio(uuid, text, text, jsonb, boolean) from public, anon;
grant execute on function public.salvar_relatorio(uuid, text, text, jsonb, boolean) to authenticated;

-- fotos do mural e PDFs assinados (documentos/<user_id>/relatorios/...): CIS e coordenador da turma abrem; o autor abre os seus pela regra do dono
drop policy if exists docs_rel_le on storage.objects;
create policy docs_rel_le on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and name like '%/relatorios/%' and exists (
    select 1 from public.relatorios r where ((select public.eh_cis()) or public.eh_coord(r.turma_id))
      and (r.dados->'assinado'->>'caminho' = name
           or exists (select 1 from jsonb_array_elements(coalesce(r.dados->'fotos','[]'::jsonb)) f where f->>'caminho' = name))));

-- ---------------------------------------------------------------------
-- Avaliação de reação (PPC 12.3): sem identificação. A resposta fica em reacoes, sem usuário e só com a data;
-- reacao_feita guarda apenas quem já respondeu, para não responder duas vezes.
-- ---------------------------------------------------------------------
create table if not exists public.reacoes (
  id        uuid primary key default gen_random_uuid(),
  turma_id  uuid not null references public.turmas(id) on delete cascade,
  respostas jsonb not null,
  data      date not null default current_date
);
create table if not exists public.reacao_feita (
  turma_id  uuid not null references public.turmas(id) on delete cascade,
  user_id   uuid not null references auth.users(id) on delete cascade,
  primary key (turma_id, user_id)
);
alter table public.reacoes enable row level security;
alter table public.reacao_feita enable row level security;
drop policy if exists reac_le on public.reacoes;
create policy reac_le on public.reacoes for select to authenticated using ((select public.eh_cis()) or public.eh_coord(turma_id));
drop policy if exists reacf_le on public.reacao_feita;
create policy reacf_le on public.reacao_feita for select to authenticated using (user_id = (select auth.uid()) or (select public.eh_cis()) or public.eh_coord(turma_id));

drop function if exists public.enviar_reacao(uuid, jsonb);
create or replace function public.enviar_reacao(p_turma uuid, p_resp jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare t turmas;
begin
  if not exists (select 1 from matriculas where turma_id = p_turma and user_id = auth.uid() and situacao = 'ativa') then raise exception 'Só alunos matriculados respondem a avaliação de reação.'; end if;
  select * into t from turmas where id = p_turma;
  if current_date < t.fim then raise exception 'A avaliação de reação abre no último dia do curso (%).', to_char(t.fim,'DD/MM/YYYY'); end if;
  if exists (select 1 from reacao_feita where turma_id = p_turma and user_id = auth.uid()) then raise exception 'Você já respondeu a avaliação de reação.'; end if;
  insert into reacao_feita (turma_id, user_id) values (p_turma, auth.uid());
  insert into reacoes (turma_id, respostas) values (p_turma, coalesce(p_resp,'{}'::jsonb));
end $$;
revoke all on function public.enviar_reacao(uuid, jsonb) from public, anon;
grant execute on function public.enviar_reacao(uuid, jsonb) to authenticated;


-- =====================================================================
-- Exclusões e reset (administrador master)
-- Regra: a CIS exclui turma enquanto ninguém estiver matriculado nela;
-- matriculado não sai da turma (pode ser desligado, reprovado etc.).
-- Só o administrador master exclui turma com alunos, exclui candidato ou
-- aluno (tira o nome da lista) e zera uma turma. Tudo fica na auditoria.
-- Pelo SQL Editor (sem usuário logado) as travas não valem.
-- =====================================================================
create or replace function public.trava_exclusao() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or eh_master() then return old; end if;
  if tg_table_name = 'turmas' and exists (select 1 from matriculas where turma_id = old.id) then
    raise exception 'A turma tem alunos matriculados e não pode mais ser excluída. Só o administrador master pode.';
  elsif tg_table_name = 'candidatos' and exists (select 1 from matriculas where candidato_id = old.id) then
    raise exception 'Quem já foi matriculado não sai da turma (pode ser desligado). Só o administrador master pode excluir.';
  elsif tg_table_name = 'matriculas' then
    raise exception 'Matrícula não pode ser excluída. Use o desligamento. Só o administrador master pode excluir.';
  end if;
  return old;
end $$;
do $$
declare t text;
begin
  foreach t in array array['turmas','candidatos','matriculas'] loop
    execute format('drop trigger if exists trava_exclusao on public.%I', t);
    execute format('create trigger trava_exclusao before delete on public.%I for each row execute function public.trava_exclusao()', t);
  end loop;
end $$;

-- arquivos (bucket documentos) ligados a um conjunto de candidatos, para a página apagar depois
create or replace function public.arquivos_de(p_cands uuid[]) returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct c), '{}') from (
    select caminho c from documentos where candidato_id = any(p_cands)
    union all select f.doc_caminho from frequencias f join matriculas m on m.id = f.matricula_id where m.candidato_id = any(p_cands)
    union all select r.doc_caminho from recursos r join matriculas m on m.id = r.matricula_id where m.candidato_id = any(p_cands)
  ) x where c is not null
$$;
revoke all on function public.arquivos_de(uuid[]) from public, anon, authenticated;

-- excluir um candidato ou aluno (com tudo o que é dele na turma). Devolve os arquivos a apagar.
create or replace function public.excluir_candidato(p_cand uuid, p_motivo text) returns text[]
language plpgsql security definer set search_path = public as $$
declare c candidatos; arq text[]; mat boolean;
begin
  if not eh_master() then raise exception 'Só o administrador master exclui candidatos e alunos.'; end if;
  if coalesce(trim(p_motivo), '') = '' then raise exception 'Informe o motivo da exclusão.'; end if;
  select * into c from candidatos where id = p_cand;
  if not found then raise exception 'Candidato não encontrado.'; end if;
  arq := arquivos_de(array[p_cand]);
  mat := exists (select 1 from matriculas where candidato_id = p_cand);
  perform registrar_evento(p_cand, 'excluir_candidato', jsonb_build_object('motivo', trim(p_motivo), 'nome', c.nome, 'email', c.email,
    'turma_id', c.turma_id, 'matriculado', mat, 'candidato', to_jsonb(c)));
  delete from reacao_feita where turma_id = c.turma_id and user_id = c.user_id;
  delete from candidatos where id = p_cand;   -- leva teste, documentos, entrevista, matrícula, frequência, notas, conduta e recursos
  return arq;
end $$;

-- excluir turma: CIS enquanto não há matriculados; master sempre
create or replace function public.excluir_turma(p_turma uuid, p_motivo text default null) returns text[]
language plpgsql security definer set search_path = public as $$
declare t turmas; arq text[]; n int; nm int;
begin
  if not eh_cis() then raise exception 'Só a CIS/Sinesp exclui turmas.'; end if;
  select * into t from turmas where id = p_turma;
  if not found then raise exception 'Turma não encontrada.'; end if;
  select count(*) into nm from matriculas where turma_id = p_turma;
  if nm > 0 and not eh_master() then raise exception 'A turma tem alunos matriculados e não pode mais ser excluída. Só o administrador master pode.'; end if;
  if nm > 0 and coalesce(trim(p_motivo), '') = '' then raise exception 'Informe o motivo da exclusão.'; end if;
  select count(*) into n from candidatos where turma_id = p_turma;
  arq := arquivos_de(array(select id from candidatos where turma_id = p_turma));
  perform registrar_evento(null, 'excluir_turma', jsonb_build_object('motivo', nullif(trim(coalesce(p_motivo, '')), ''), 'turma', to_jsonb(t),
    'inscritos', n, 'matriculados', nm));
  delete from turmas where id = p_turma;
  return arq;
end $$;

-- zerar turma: apaga inscritos, alunos, agenda, relatórios e avaliação de reação;
-- mantém os dados da turma, instituições, teste (áudio e gabarito), QTS e instrutores
create or replace function public.zerar_turma(p_turma uuid, p_motivo text) returns text[]
language plpgsql security definer set search_path = public as $$
declare t turmas; arq text[]; n int; nm int;
begin
  if not eh_master() then raise exception 'Só o administrador master zera uma turma.'; end if;
  if coalesce(trim(p_motivo), '') = '' then raise exception 'Informe o motivo.'; end if;
  select * into t from turmas where id = p_turma;
  if not found then raise exception 'Turma não encontrada.'; end if;
  select count(*) into n from candidatos where turma_id = p_turma;
  select count(*) into nm from matriculas where turma_id = p_turma;
  arq := arquivos_de(array(select id from candidatos where turma_id = p_turma))
      || coalesce((select array_agg(x) from relatorios r,
           lateral (select r.dados->'assinado'->>'caminho' x union all select f->>'caminho' from jsonb_array_elements(coalesce(r.dados->'fotos', '[]')) f) y
           where r.turma_id = p_turma and x is not null), '{}');
  perform registrar_evento(null, 'zerar_turma', jsonb_build_object('motivo', trim(p_motivo), 'turma_id', p_turma, 'turma', t.nome,
    'inscritos', n, 'matriculados', nm));
  delete from candidatos where turma_id = p_turma;
  delete from horarios where turma_id = p_turma;
  delete from relatorios where turma_id = p_turma;
  delete from reacoes where turma_id = p_turma;
  delete from reacao_feita where turma_id = p_turma;
  update turmas set resultado_publicado = false where id = p_turma;
  return arq;
end $$;

grant execute on function public.excluir_candidato(uuid,text), public.excluir_turma(uuid,text), public.zerar_turma(uuid,text) to authenticated;

-- o master apaga do bucket os arquivos de quem foi excluído
drop policy if exists docs_master_del on storage.objects;
create policy docs_master_del on storage.objects for delete to authenticated
  using (bucket_id = 'documentos' and (select public.eh_master()));

-- acerta uma vez os nomes já gravados todos em maiúsculas ou em minúsculas (só muda o que precisa)
update public.candidatos set nome = public.nome_proprio(nome) where nome is distinct from public.nome_proprio(nome);
update public.perfis set nome = public.nome_proprio(nome) where nome is distinct from public.nome_proprio(nome);

-- a CIS confirma o e-mail de uma conta (link de confirmação vencido ou que não chegou), como o suporte faria
create or replace function public.confirmar_email(p_user uuid) returns timestamptz
language plpgsql security definer set search_path = public, auth as $$
declare e text; em timestamptz;
begin
  if not eh_cis() then raise exception 'Só a CIS/Sinesp confirma e-mail de outra conta.'; end if;
  update auth.users set email_confirmed_at = now() where id = p_user and email_confirmed_at is null returning email, email_confirmed_at into e, em;
  if e is null then
    select email_confirmed_at into em from auth.users where id = p_user;
    if not found then raise exception 'Conta não encontrada.'; end if;
    return em;
  end if;
  perform registrar_evento(null, 'confirmar_email', jsonb_build_object('email', e));
  return em;
end $$;
revoke all on function public.confirmar_email(uuid) from public, anon;
grant execute on function public.confirmar_email(uuid) to authenticated;
