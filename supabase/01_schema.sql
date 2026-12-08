-- =====================================================================
-- DS Locações de Veículos - Estrutura do banco (Supabase / PostgreSQL)
-- Rode este arquivo UMA vez em: Supabase > SQL Editor > New query > Run
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Administradores (quem pode acessar os dados) ----------
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.admins enable row level security;
-- (sem policies: ninguém lê a tabela diretamente; só a função abaixo)

create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ---------- Clientes (locatários) ----------
create table if not exists public.clientes (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  cpf text not null,
  rg text,
  nacionalidade text default 'brasileiro(a)',
  estado_civil text,
  profissao text,
  cnh_numero text,
  cnh_categoria text,
  cnh_validade date,
  telefone text,
  email text,
  endereco text,
  observacoes text,
  created_at timestamptz not null default now()
);

-- ---------- Veículos ----------
create table if not exists public.veiculos (
  id uuid primary key default gen_random_uuid(),
  marca_modelo text not null,
  ano text,
  cor text,
  placa text not null unique,
  renavam text,
  chassi text,
  combustivel text default 'Flex',
  km_atual integer default 0,
  status text not null default 'disponivel'
    check (status in ('disponivel','alugado','manutencao')),
  observacoes text,
  created_at timestamptz not null default now()
);

-- ---------- Contratos ----------
create table if not exists public.contratos (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity,
  cliente_id uuid not null references public.clientes(id) on delete restrict,
  veiculo_id uuid not null references public.veiculos(id) on delete restrict,
  status text not null default 'ativo' check (status in ('ativo','encerrado')),
  data_inicio date not null default current_date,
  data_fim date,
  periodo_minimo_dias integer,
  multa_devolucao_antecipada numeric(12,2),
  valor_semanal numeric(12,2) not null default 600,
  dia_pagamento text,
  pix_chave text,
  pix_titular text,
  caucao_valor numeric(12,2),
  dias_atraso_rescisao integer,
  aviso_previo_dias integer,
  km_entrega integer,
  nivel_combustivel text,
  km_livre boolean not null default true,
  km_limite_semana integer,
  km_excedente_valor numeric(12,2),
  revisao_km integer,
  revisao_meses integer,
  tem_seguro boolean not null default false,
  franquia_seguro numeric(12,2),
  taxa_multa_transito numeric(12,2),
  taxa_limpeza_simples numeric(12,2),
  taxa_limpeza_especial numeric(12,2),
  condutor_nome text,
  condutor_cpf text,
  condutor_cnh text,
  responsavel_nome text,
  responsavel_cpf text,
  observacoes text,
  created_at timestamptz not null default now()
);

-- ---------- Pagamentos (aluguel semanal, caução etc.) ----------
create table if not exists public.pagamentos (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid not null references public.contratos(id) on delete cascade,
  tipo text not null default 'semanal'
    check (tipo in ('semanal','caucao','multa','outro')),
  descricao text,
  valor numeric(12,2) not null,
  vencimento date not null,
  pago_em date,
  created_at timestamptz not null default now()
);
create index if not exists pagamentos_contrato_idx on public.pagamentos(contrato_id);
create index if not exists pagamentos_venc_idx on public.pagamentos(vencimento);

-- ---------- Configurações da locadora ----------
create table if not exists public.configuracoes (
  chave text primary key,
  valor jsonb not null default '{}'::jsonb
);

-- ---------- Segurança (RLS): somente administradores ----------
do $$
declare t text;
begin
  foreach t in array array['clientes','veiculos','contratos','pagamentos','configuracoes']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "somente_admin" on public.%I', t);
    execute format(
      'create policy "somente_admin" on public.%I for all to authenticated
         using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;
