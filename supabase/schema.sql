-- Rhema · Plataforma da agência · Fase 1
-- Cole este arquivo inteiro no Supabase > SQL Editor e clique em "Run".
-- Todo o acesso aos dados passa pelo servidor do app (chave de serviço).
-- O RLS fica ligado sem políticas públicas: ninguém lê nada direto do navegador.

create extension if not exists pgcrypto;

-- Configuração da agência (uma linha só)
create table if not exists config (
  id int primary key default 1 check (id = 1),
  nome_agencia text not null default 'Rhema',
  chave_pix text,
  pix_tipo text not null default 'cnpj' check (pix_tipo in ('celular','cpf','cnpj','email','aleatoria')),
  pix_nome text,
  pix_cidade text default 'Sao Paulo',
  whatsapp_agencia text,
  atualizado_em timestamptz default now()
);
insert into config (id) values (1) on conflict do nothing;

-- Equipe (admin e editores). id = usuário do Supabase Auth
create table if not exists perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  nome text,
  papel text not null default 'editor' check (papel in ('admin','editor')),
  tipo_pagamento text not null default 'peca' check (tipo_pagamento in ('peca','fixo')),
  valor_fixo numeric(10,2) default 0,
  ativo boolean not null default true,
  criado_em timestamptz default now()
);

-- Convites: o e-mail cadastrado aqui vira perfil no primeiro login
create table if not exists convites (
  email text primary key,
  nome text,
  papel text not null default 'editor' check (papel in ('admin','editor')),
  criado_em timestamptz default now()
);

-- Valor por peça de cada editor, por formato
create table if not exists valores_editor (
  id uuid primary key default gen_random_uuid(),
  editor_id uuid not null references perfis(id) on delete cascade,
  formato text not null,
  valor numeric(10,2) not null default 0,
  unique (editor_id, formato)
);

-- Catálogo de serviços
create table if not exists servicos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  tipo text not null default 'entrega' check (tipo in ('entrega','compromisso','continuo')),
  unidade text not null default 'mes' check (unidade in ('mes','peca','gravacao')),
  preco numeric(10,2) default 0,
  ativo boolean not null default true,
  criado_em timestamptz default now()
);

-- Clientes (quem contrata e paga)
create table if not exists clientes (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  tipo text not null default 'social' check (tipo in ('social','parceira')),
  whatsapp text,
  email text,
  codigo_acesso text unique not null default upper(substr(encode(gen_random_bytes(6),'hex'),1,6)),
  status text not null default 'onboarding' check (status in ('onboarding','ativo','pausado','encerrado')),
  plano_nome text,
  valor_mensal numeric(10,2) default 0,
  dia_vencimento int default 10 check (dia_vencimento between 1 and 28),
  drive_url text,
  inicio date default current_date,
  observacoes text,
  criado_em timestamptz default now()
);

-- Marcas (de quem é o conteúdo). Parceira: uma por escola
create table if not exists marcas (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references clientes(id) on delete cascade,
  nome text not null,
  drive_url text,
  ficha text,
  criado_em timestamptz default now()
);

-- Itens do contrato (serviços contratados)
create table if not exists contrato_itens (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references clientes(id) on delete cascade,
  servico_id uuid references servicos(id) on delete set null,
  descricao text,
  quantidade_mes int default 1,
  preco numeric(10,2) default 0
);

-- Grade semanal (0 = domingo ... 6 = sábado)
create table if not exists grade_semanal (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references clientes(id) on delete cascade,
  marca_id uuid references marcas(id) on delete cascade,
  dia_semana int not null check (dia_semana between 0 and 6),
  formato text not null,
  redes text
);

-- Tarefas / peças
create table if not exists tarefas (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references clientes(id) on delete cascade,
  marca_id uuid references marcas(id) on delete set null,
  servico_id uuid references servicos(id) on delete set null,
  titulo text not null,
  formato text,
  redes text,
  data_publicacao date,
  prazo date,
  editor_id uuid references perfis(id) on delete set null,
  etapa text not null default 'roteiro' check (etapa in ('roteiro','gravacao','edicao','revisao','aprovacao','ajuste','agendado','publicado')),
  briefing text,
  legenda text,
  drive_url text,
  arquivo_url text,
  extra boolean not null default false,
  preco_cliente numeric(10,2),
  token_aprovacao text unique not null default encode(gen_random_bytes(16),'hex'),
  aprovado_em timestamptz,
  aprovado_por text,
  criado_em timestamptz default now()
);
create index if not exists tarefas_cliente_idx on tarefas(cliente_id);
create index if not exists tarefas_editor_idx on tarefas(editor_id);
create index if not exists tarefas_etapa_idx on tarefas(etapa);

-- Histórico de cada tarefa
create table if not exists tarefa_eventos (
  id uuid primary key default gen_random_uuid(),
  tarefa_id uuid not null references tarefas(id) on delete cascade,
  autor text,
  tipo text not null,
  mensagem text,
  criado_em timestamptz default now()
);

-- Compromissos (gravação, reunião, call)
create table if not exists compromissos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid references clientes(id) on delete cascade,
  marca_id uuid references marcas(id) on delete set null,
  tipo text not null default 'reuniao' check (tipo in ('gravacao','reuniao','call')),
  titulo text not null,
  inicio timestamptz not null,
  local text,
  link text,
  observacoes text,
  realizado boolean not null default false,
  preco_cliente numeric(10,2),
  criado_em timestamptz default now()
);

-- Cobranças mensais
create table if not exists cobrancas (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references clientes(id) on delete cascade,
  competencia date not null,
  descricao text,
  valor numeric(10,2) not null default 0,
  vencimento date,
  status text not null default 'aberto' check (status in ('aberto','pago')),
  pago_em date,
  unique (cliente_id, competencia)
);

-- Liga o RLS em tudo, sem políticas públicas
do $$
declare t text;
begin
  foreach t in array array['config','perfis','convites','valores_editor','servicos','clientes','marcas','contrato_itens','grade_semanal','tarefas','tarefa_eventos','compromissos','cobrancas']
  loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- ---------- Notificações ----------
alter table config add column if not exists vapid_publica text;
alter table config add column if not exists vapid_privada text;

-- Celulares/computadores que ativaram as notificações
create table if not exists push_inscricoes (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  perfil_id uuid references perfis(id) on delete cascade,
  cliente_id uuid references clientes(id) on delete cascade,
  criado_em timestamptz default now()
);

-- Avisos dentro do app (o sininho)
create table if not exists notificacoes (
  id uuid primary key default gen_random_uuid(),
  perfil_id uuid references perfis(id) on delete cascade,
  cliente_id uuid references clientes(id) on delete cascade,
  titulo text not null,
  texto text,
  url text,
  lida boolean not null default false,
  criado_em timestamptz default now()
);
create index if not exists notificacoes_perfil_idx on notificacoes(perfil_id, lida);
create index if not exists notificacoes_cliente_idx on notificacoes(cliente_id, lida);

alter table push_inscricoes enable row level security;
alter table notificacoes enable row level security;

-- =====================================================================
-- Fase 1.1 — o que veio da plataforma antiga
-- =====================================================================

-- Cliente: mais dados de contato, cor e modalidade
alter table clientes add column if not exists contato_nome text;
alter table clientes add column if not exists endereco text;
alter table clientes add column if not exists cor text default '#7c4dbe';
alter table clientes add column if not exists modalidade text default 'recorrente';
alter table clientes add column if not exists etapa_inicial text default 'roteiro';

-- Grade: dia de editar separado do dia de publicar
alter table grade_semanal add column if not exists dia_edicao int check (dia_edicao between 0 and 6);

-- Equipe: função e capacidade semanal
alter table perfis add column if not exists funcao text;
alter table perfis add column if not exists capacidade_semanal int;

-- Metas
alter table config add column if not exists meta_clientes int default 30;
alter table config add column if not exists meta_anual numeric(12,2);

-- Contratos com vigência e decisão de renovação
create table if not exists contratos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references clientes(id) on delete cascade,
  titulo text not null,
  valor numeric(10,2) default 0,
  forma_pagamento text,
  inicio date,
  fim date,
  status text not null default 'ativo' check (status in ('rascunho','ativo','assinado','concluido','cancelado')),
  drive_url text,
  renovacao text check (renovacao in ('renovar','finalizar','indefinido')),
  criado_em timestamptz default now()
);
create index if not exists contratos_cliente_idx on contratos(cliente_id);

-- Entregáveis do contrato: meta por formato + o que já foi entregue antes da plataforma
create table if not exists contrato_entregaveis (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid not null references contratos(id) on delete cascade,
  formato text not null,
  quantidade int not null default 0,
  entregues_antes int not null default 0
);

-- CRM
create table if not exists leads (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  empresa text,
  telefone text,
  email text,
  origem text,
  modalidade text default 'recorrente',
  valor numeric(10,2) default 0,
  etapa text not null default 'novo' check (etapa in ('novo','contato','reuniao','proposta','negociacao','ganho','perdido')),
  vendedor text,
  proximo_contato date,
  observacoes text,
  cliente_id uuid references clientes(id) on delete set null,
  criado_em timestamptz default now(),
  atualizado_em timestamptz default now()
);

-- Saídas (despesas)
create table if not exists despesas (
  id uuid primary key default gen_random_uuid(),
  descricao text not null,
  categoria text not null default 'Outros',
  valor numeric(10,2) not null default 0,
  data date not null default current_date,
  fixa boolean not null default false,
  pago boolean not null default true,
  criado_em timestamptz default now()
);

-- Caixinhas
create table if not exists caixinhas (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  criado_em timestamptz default now()
);
create table if not exists caixinha_movimentos (
  id uuid primary key default gen_random_uuid(),
  caixinha_id uuid not null references caixinhas(id) on delete cascade,
  valor numeric(10,2) not null,
  descricao text,
  data date not null default current_date
);
insert into caixinhas (nome) values ('Caixa'), ('Imposto'), ('Transporte/Comida'), ('Outros') on conflict do nothing;

do $$
declare t text;
begin
  foreach t in array array['contratos','contrato_entregaveis','leads','despesas','caixinhas','caixinha_movimentos']
  loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- =====================================================================
-- Fase 2 — Google Agenda e Drive
-- =====================================================================
alter table config add column if not exists google_email text;
alter table config add column if not exists google_refresh_token text;
alter table config add column if not exists google_calendar_id text default 'primary';
alter table config add column if not exists drive_raiz_id text;

alter table clientes add column if not exists drive_pasta_id text;
alter table compromissos add column if not exists google_event_id text;
alter table compromissos add column if not exists contato_nome text;
alter table compromissos add column if not exists contato_email text;
alter table compromissos add column if not exists contato_telefone text;
alter table compromissos add column if not exists tipo_agendamento_id uuid;

-- Tipos de agendamento (o "Calendly" da Rhema)
create table if not exists tipos_agendamento (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  slug text not null unique,
  tipo text not null default 'reuniao' check (tipo in ('gravacao','reuniao','call')),
  duracao_min int not null default 30,
  online boolean not null default true,
  dias int[] not null default '{1,2,3,4,5}',
  hora_ini text not null default '09:00',
  hora_fim text not null default '18:00',
  intervalo_min int not null default 0,
  limite_dia int,
  antecedencia_horas int not null default 24,
  para_leads boolean not null default false,
  preco_cliente numeric(10,2),
  descricao text,
  ativo boolean not null default true,
  criado_em timestamptz default now()
);
alter table tipos_agendamento enable row level security;

insert into tipos_agendamento (nome, slug, tipo, duracao_min, online, dias, hora_ini, hora_fim, intervalo_min, limite_dia, antecedencia_horas, para_leads, descricao)
values
  ('Reunião', 'reuniao', 'reuniao', 60, true, '{1,2,3,4,5}', '09:00', '18:00', 15, null, 24, false, 'Reunião online com a Rhema'),
  ('Gravação', 'gravacao', 'gravacao', 120, false, '{2,4}', '08:00', '17:00', 60, 3, 48, false, 'Gravação presencial de conteúdo'),
  ('Call de atendimento', 'call-atendimento', 'call', 45, true, '{1,2,3,4,5}', '10:00', '18:00', 15, null, 24, false, 'Call quinzenal de atendimento de leads'),
  ('Reunião de apresentação', 'apresentacao', 'reuniao', 30, true, '{1,2,3,4,5}', '09:00', '18:00', 15, null, 12, true, 'Conheça a Rhema em 30 minutos')
on conflict (slug) do nothing;
alter table compromissos add column if not exists fim timestamptz;

-- Links de uso único para criar senha (sem depender de e-mail)
create table if not exists links_senha (
  token text primary key,
  email text not null,
  criado_em timestamptz not null default now(),
  expira_em timestamptz not null default now() + interval '48 hours',
  usado_em timestamptz
);
alter table links_senha enable row level security;

-- Logo/foto do cliente
alter table clientes add column if not exists logo_url text;

-- Métricas mensais por cliente (lançadas à mão; prontas para puxar do Meta/Google depois)
create table if not exists metricas (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references clientes(id) on delete cascade,
  competencia date not null,
  seguidores_ig int, seguidores_tiktok int, seguidores_outros int,
  alcance int, visualizacoes int, interacoes int,
  meta_investimento numeric(12,2), meta_alcance int, meta_cliques int, meta_leads int, meta_conversas int,
  google_investimento numeric(12,2), google_impressoes int, google_cliques int, google_conversoes int,
  vendas int, faturamento_cliente numeric(12,2),
  destaque text,
  atualizado_em timestamptz not null default now(),
  unique (cliente_id, competencia)
);
alter table metricas enable row level security;

-- Cobranças: várias por mês (mensalidade, avulso, fechamento)
alter table cobrancas drop constraint if exists cobrancas_cliente_id_competencia_key;
alter table cobrancas add column if not exists tipo text not null default 'mensalidade';
alter table cobrancas add column if not exists chave text unique;
alter table cobrancas add column if not exists origem text;

-- Capa do post (feed do cliente), documento do cliente e nota fiscal
alter table tarefas add column if not exists capa_url text;
alter table clientes add column if not exists documento text;
alter table clientes add column if not exists razao_social text;
alter table cobrancas add column if not exists nf_numero text;
alter table cobrancas add column if not exists nf_url text;
alter table cobrancas add column if not exists nf_emitida_em date;
alter table config add column if not exists cnpj text;
alter table config add column if not exists codigo_servico text;
alter table config add column if not exists descricao_servico text;

-- Meta (Facebook/Instagram)
alter table config add column if not exists meta_token text;
alter table config add column if not exists meta_conectado_em timestamptz;
alter table config add column if not exists meta_sincronizado_em timestamptz;
alter table clientes add column if not exists meta_ad_account text;
alter table clientes add column if not exists meta_page_id text;
alter table clientes add column if not exists instagram_id text;
alter table config add column if not exists meta_expira_em timestamptz;
alter table metricas add column if not exists cliques_bio int;

-- Stories do Instagram (o Meta só mostra stories das últimas 24h, então guardamos todo dia)
create table if not exists stories_ig (
  id text primary key,
  cliente_id uuid not null references clientes(id) on delete cascade,
  publicado_em timestamptz not null,
  tipo text, capa text, link text,
  alcance int, views int, respostas int, compart int, interacoes int, seguidores_ganhos int, visitas_perfil int,
  avancos int, voltas int, saidas int, proximo int,
  atualizado_em timestamptz not null default now()
);
alter table stories_ig enable row level security;
alter table metricas add column if not exists novos_seguidores int, add column if not exists deixaram_seguir int;
alter table stories_ig add column if not exists cliques_link int;
alter table metricas add column if not exists visitas_perfil int, add column if not exists relatorio_ig jsonb;

-- Programação de posts no Instagram
create table if not exists publicacoes (
  id uuid primary key default gen_random_uuid(),
  tarefa_id uuid references tarefas(id) on delete set null,
  cliente_id uuid not null references clientes(id) on delete cascade,
  tipo text not null check (tipo in ('reels','foto','carrossel','story')),
  midias jsonb not null default '[]',       -- [{url, caminho, video}]
  legenda text,
  agendado_para timestamptz not null,
  status text not null default 'agendado' check (status in ('agendado','processando','publicado','erro','cancelado')),
  container_id text, ig_media_id text, permalink text, erro text, tentativas int not null default 0,
  criado_por text, criado_em timestamptz not null default now(), publicado_em timestamptz
);
alter table publicacoes enable row level security;
alter table config add column if not exists publicar_chave text default replace(gen_random_uuid()::text, '-', '');
update config set publicar_chave = replace(gen_random_uuid()::text, '-', '') where publicar_chave is null;
-- Publicador: roda a cada 5 minutos (Supabase pg_cron chama /api/publicar com a chave de config)
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net;
select cron.unschedule('rhema-publicar') where exists (select 1 from cron.job where jobname = 'rhema-publicar');
select cron.schedule('rhema-publicar', '*/5 * * * *', $job$
  select net.http_get(url := 'https://rhema-amber-two.vercel.app/api/publicar', headers := jsonb_build_object('x-chave', (select publicar_chave from public.config where id = 1)));
$job$);

-- TikTok (dados públicos pelo link do perfil e dos vídeos)
alter table clientes add column if not exists tiktok_usuario text;
alter table metricas add column if not exists tiktok_curtidas bigint;
alter table metricas add column if not exists tiktok_videos int;
create table if not exists tiktok_videos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references clientes(id) on delete cascade,
  video_id text not null unique,
  url text not null,
  legenda text,
  publicado_em timestamptz,
  views bigint, curtidas bigint, comentarios bigint, compartilhamentos bigint, salvos bigint,
  atualizado_em timestamptz default now(),
  criado_em timestamptz default now()
);
alter table tiktok_videos enable row level security;

-- Identidade de cada marca/escola (agência parceira com várias escolas)
alter table marcas add column if not exists fonte_titulo text;
alter table marcas add column if not exists fonte_texto text;
alter table marcas add column if not exists cores text;
alter table marcas add column if not exists logo_url text;
alter table marcas add column if not exists instagram text;

-- Editor por demanda (painel do Kauê)
alter table tarefas add column if not exists tipo_edicao text;          -- padrao | podcast | corte
alter table tarefas add column if not exists editado_em timestamptz;     -- quando o editor entregou
alter table tarefas add column if not exists valor_editor numeric(10,2); -- valor da entrega para o editor
alter table tarefas add column if not exists editor_pago_em date;        -- quando a Rhema pagou essa entrega
alter table clientes add column if not exists editor_padrao_id uuid references perfis(id) on delete set null;
create or replace function tarefa_editor_padrao() returns trigger language plpgsql as $f$
begin
  if new.editor_id is null then select editor_padrao_id into new.editor_id from clientes where id = new.cliente_id; end if;
  return new;
end $f$;
drop trigger if exists tarefa_editor_padrao on tarefas;
create trigger tarefa_editor_padrao before insert on tarefas for each row execute function tarefa_editor_padrao();

-- Avaliação mensal (NPS) feita pelo cliente no app
create table if not exists avaliacoes (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references clientes(id) on delete cascade,
  mes text not null,               -- 'YYYY-MM' avaliado
  nota int not null check (nota between 0 and 10),
  comentario text,
  autor text,
  criado_em timestamptz not null default now(),
  unique (cliente_id, mes)
);
alter table avaliacoes enable row level security;
-- Combinados do contrato que o cliente lê e aceita no app
alter table contratos add column if not exists combinados text;
alter table contratos add column if not exists combinados_em timestamptz;
alter table contratos add column if not exists aceito_em timestamptz;
alter table contratos add column if not exists aceito_por text;

-- Quando a peça sai da produção (vai para o cliente ou fica pronta): base da pontualidade
alter table tarefas add column if not exists entregue_em timestamptz;
create or replace function tarefa_marca_entrega() returns trigger language plpgsql as $$
begin
  if new.entregue_em is null and new.etapa in ('aprovacao','agendado','publicado')
     and coalesce(old.etapa,'') not in ('aprovacao','agendado','publicado') then
    new.entregue_em := now();
  end if;
  return new;
end $$;
drop trigger if exists tarefa_marca_entrega on tarefas;
create trigger tarefa_marca_entrega before update of etapa on tarefas for each row execute function tarefa_marca_entrega();

-- Entregáveis do contrato como lista escrita (sem contagem automática)
alter table contratos add column if not exists entregaveis_texto text;
alter table clientes add column if not exists grupo_whatsapp text;

-- Calendário oficial do cliente (como o PDF): categoria, detalhe e etiqueta de cada post
alter table tarefas add column if not exists categoria text;
alter table tarefas add column if not exists detalhe text;
alter table tarefas add column if not exists etiqueta text;

-- Meta de faturamento por ano: {"2026": 60000, "2027": 200000}
alter table config add column if not exists metas_ano jsonb default '{}'::jsonb;
update config set metas_ano = coalesce(metas_ano, '{}'::jsonb) || jsonb_build_object('2026', 60000, '2027', coalesce(meta_anual, 200000)) where id = 1;

-- Pasta de exportação de cada post (onde o editor salva o vídeo editado). drive_url = pasta do material para editar.
alter table tarefas add column if not exists pasta_exportar text;

-- IA: provedor padrão e análise do mês escrita pela IA
alter table config add column if not exists ia_padrao text default 'gemini';
alter table metricas add column if not exists analise_ia text;
alter table perfis add column if not exists foto_url text;
alter table clientes add column if not exists aprovacao_interna_ate date;
