-- =====================================================================
-- CISCAD – Processo seletivo (pré-qualificação e avaliação diagnóstica)
-- Banco de dados para Supabase (Postgres 15+)
--
-- Como usar: no painel do Supabase, abra SQL Editor > New query, cole
-- este arquivo inteiro e clique em Run. Pode rodar de novo sem perder
-- dados: tudo usa "if not exists" ou "create or replace".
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
  papel      text not null check (papel in ('cis','avaliador')),
  criado_em  timestamptz not null default now()
);

create or replace function public.eh_cis() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfis where user_id = auth.uid() and papel = 'cis')
$$;

create or replace function public.eh_avaliador() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfis where user_id = auth.uid() and papel = 'avaliador')
$$;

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
create policy perfis_le_proprio on public.perfis for select to authenticated using (user_id = auth.uid() or public.eh_cis());
create policy perfis_cis on public.perfis for all to authenticated using (public.eh_cis()) with check (public.eh_cis());

-- turmas e instituições: leitura pública (a página mostra a turma antes do login)
create policy turmas_le on public.turmas for select to anon, authenticated using (true);
create policy turmas_cis on public.turmas for all to authenticated using (public.eh_cis()) with check (public.eh_cis());
create policy inst_le on public.instituicoes for select to anon, authenticated using (true);
create policy inst_cis on public.instituicoes for all to authenticated using (public.eh_cis()) with check (public.eh_cis());

-- candidatos: o próprio lê; CIS tudo; avaliador lê quem entrevista
create policy cand_le on public.candidatos for select to authenticated
  using (user_id = auth.uid() or public.eh_cis() or public.avalia(id));
create policy cand_cis on public.candidatos for all to authenticated using (public.eh_cis()) with check (public.eh_cis());

create policy doc_le on public.documentos for select to authenticated
  using (public.eh_cis() or exists (select 1 from candidatos c where c.id = candidato_id and c.user_id = auth.uid()));
create policy doc_cis on public.documentos for all to authenticated using (public.eh_cis()) with check (public.eh_cis());

create policy conf_le on public.conferencias for select to authenticated
  using (public.eh_cis() or exists (select 1 from candidatos c where c.id = candidato_id and c.user_id = auth.uid()));
create policy conf_cis on public.conferencias for all to authenticated using (public.eh_cis()) with check (public.eh_cis());

create policy teste_le on public.testes for select to authenticated
  using (public.eh_cis() or public.avalia(candidato_id)
         or exists (select 1 from candidatos c where c.id = candidato_id and c.user_id = auth.uid()));
create policy teste_cis on public.testes for all to authenticated using (public.eh_cis()) with check (public.eh_cis());

create policy gab_cis on public.gabarito for all to authenticated using (public.eh_cis()) with check (public.eh_cis());
create policy curso_cis on public.turma_curso for all to authenticated using (public.eh_cis()) with check (public.eh_cis());
create policy gabt_cis on public.gabarito_turma for all to authenticated using (public.eh_cis()) with check (public.eh_cis());
create policy cfg_le on public.config for select to anon, authenticated using (true);
create policy cfg_cis on public.config for all to authenticated using (public.eh_cis()) with check (public.eh_cis());

create policy hor_equipe on public.horarios for select to authenticated using (public.eh_cis() or avaliador_id = auth.uid());
create policy hor_cis on public.horarios for all to authenticated using (public.eh_cis()) with check (public.eh_cis());

create policy ent_le on public.entrevistas for select to authenticated using (public.eh_cis() or public.avalia(candidato_id));
create policy ent_cis on public.entrevistas for all to authenticated using (public.eh_cis()) with check (public.eh_cis());
create policy ent_aval_ins on public.entrevistas for insert to authenticated with check (public.avalia(candidato_id));
create policy ent_aval_upd on public.entrevistas for update to authenticated using (public.avalia(candidato_id)) with check (public.avalia(candidato_id));

create policy ev_cis on public.eventos for select to authenticated using (public.eh_cis());

-- ---------------------------------------------------------------------
-- Funções do candidato (RPC)
-- ---------------------------------------------------------------------
-- versões antigas (uma turma só): removidas para dar lugar às que recebem a turma
drop function if exists public.meu_candidato();
drop function if exists public.salvar_declaracoes(jsonb);
drop function if exists public.registrar_documento(text,text,text);
drop function if exists public.iniciar_teste();
drop function if exists public.enviar_parte_a(text,text,text,int[]);
drop function if exists public.enviar_parte_b(jsonb);
drop function if exists public.enviar_parte_c(jsonb);
drop function if exists public.horarios_disponiveis();
drop function if exists public.meu_resultado();

create or replace function public.meu_candidato(p_turma uuid) returns public.candidatos
language sql stable security definer set search_path = public as $$
  select * from candidatos where user_id = auth.uid() and turma_id = p_turma
$$;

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

  insert into candidatos as x (turma_id, user_id, nome, cpf, email, telefone, cargo, matricula, instituicao, unidade, municipio,
    chefe, chefe_email, papeis, chefia, chefia_ciente, disponibilidade, situacao_central, registro_atual, experiencia_despacho,
    habilidades, uso_ferramentas, ja_fez, plano)
  values (t.id, auth.uid(), trim(p->>'nome'), v_cpf, lower(trim(p->>'email')), trim(p->>'telefone'), trim(p->>'cargo'),
    nullif(trim(p->>'matricula'),''), p->>'instituicao', trim(p->>'unidade'), trim(p->>'municipio'),
    trim(p->>'chefe'), lower(trim(p->>'chefe_email')),
    array(select jsonb_array_elements_text(p->'papeis')), p->>'chefia', coalesce((p->>'chefia_ciente')::boolean,false),
    p->>'disponibilidade', p->>'situacao_central', p->>'registro_atual', p->>'experiencia_despacho',
    coalesce(p->'habilidades','{}'::jsonb), nullif(trim(p->>'uso_ferramentas'),''),
    array(select jsonb_array_elements_text(coalesce(p->'ja_fez','[]'::jsonb))), nullif(trim(p->>'plano'),''))
  on conflict (turma_id, user_id) do update set
    nome = excluded.nome, cpf = excluded.cpf, email = excluded.email, telefone = excluded.telefone, cargo = excluded.cargo,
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

create or replace function public.enviar_parte_a(p_turma uuid, p_texto text, p_natureza text, p_fato text, p_checks int[]) returns numeric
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
    a_auto = v, a_enviado_em = now() where candidato_id = c.id;
  perform registrar_evento(c.id, 'teste_a', null);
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
  if c.pre_status is distinct from 'apto' then return 'inapto'; end if;
  select * into e from entrevistas where candidato_id = c.id;
  if e.candidato_id is null then return 'inapto'; end if;
  n := array[(e.niveis->>'com')::int, (e.niveis->>'dig')::int, (e.niveis->>'disp')::int];
  if array_position(n, null) is not null or 0 = any(n) or (n[1]+n[2]+n[3]) < 4 then return 'inapto'; end if;
  return 'apto';
end $$;

-- equipe: definir perfil por e-mail (só CIS)
create or replace function public.definir_perfil(p_email text, p_papel text, p_nome text default null) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  if not eh_cis() then raise exception 'Apenas a CIS/Sinesp define perfis.'; end if;
  select id into u from auth.users where lower(email) = lower(trim(p_email));
  if u is null then raise exception 'Essa pessoa ainda não criou conta na página. Peça que ela crie a conta e tente de novo.'; end if;
  if p_papel is null then
    if u = auth.uid() then raise exception 'Você não pode remover o próprio perfil.'; end if;
    delete from perfis where user_id = u;
  else
    insert into perfis (user_id, email, nome, papel) values (u, lower(trim(p_email)), p_nome, p_papel)
    on conflict (user_id) do update set papel = excluded.papel, nome = coalesce(excluded.nome, perfis.nome);
  end if;
  perform registrar_evento(null, 'perfil', jsonb_build_object('email', p_email, 'papel', p_papel));
end $$;

-- auditoria das ações da CIS/avaliador
create or replace function public.trg_evento() returns trigger
language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  if auth.uid() is not null and (eh_cis() or eh_avaliador()) then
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
  foreach t in array array['candidatos','conferencias','entrevistas','testes','turmas','horarios','instituicoes','turma_curso'] loop
    execute format('drop trigger if exists auditoria on public.%I', t);
    execute format('create trigger auditoria after insert or update or delete on public.%I for each row execute function public.trg_evento()', t);
  end loop;
end $$;

-- permissões das funções
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.eh_cis(), public.eh_avaliador(), public.meu_candidato(uuid),
  public.salvar_inscricao(jsonb), public.salvar_declaracoes(uuid,jsonb), public.registrar_documento(uuid,text,text,text),
  public.minutos_teste(), public.iniciar_teste(uuid), public.enviar_parte_a(uuid,text,text,text,int[]), public.enviar_parte_b(uuid,jsonb),
  public.enviar_parte_c(uuid,jsonb), public.horarios_disponiveis(uuid), public.agendar_entrevista(uuid), public.meu_resultado(uuid),
  public.definir_perfil(text,text,text), public.avalia(uuid)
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
  with check (bucket_id = 'documentos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy docs_dono_upd on storage.objects for update to authenticated
  using (bucket_id = 'documentos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy docs_dono_le on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy docs_cis_le on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and public.eh_cis());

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
  using (bucket_id = 'audios' and public.eh_cis()) with check (bucket_id = 'audios' and public.eh_cis());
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
               papel text, nome text, cpf text, instituicao text, inscricoes jsonb)
language sql stable security definer set search_path = public as $$
  select u.id, u.email::text, u.created_at, u.email_confirmed_at, u.last_sign_in_at,
         p.papel,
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
--   insert into public.perfis (user_id, email, nome, papel)
--   select id, email, 'Seu nome', 'cis' from auth.users where email = 'seu.email@exemplo.gov.br';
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
create policy tent_cis on public.tentativas for select to authenticated using (public.eh_cis());
-- o candidato vê que recebeu nova tentativa (só os próprios registros)
create policy tent_proprio on public.tentativas for select to authenticated
  using (exists (select 1 from public.candidatos c where c.id = candidato_id and c.user_id = auth.uid()));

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
  update testes set iniciado_em = null, a_texto = null, a_natureza = null, a_fato = null, a_checks = null, a_auto = null,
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
