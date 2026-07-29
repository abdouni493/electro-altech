-- ============================================================================
--  ElectroPro — Gestion de magasin d'électroménager
--  Schéma Supabase / PostgreSQL complet
-- ----------------------------------------------------------------------------
--  Projet : https://gkvwppmxxkadpjgqzbhk.supabase.co
--
--  COMMENT L'INSTALLER
--  1. Ouvrir Supabase → SQL Editor → New query
--  2. Coller CE FICHIER EN ENTIER puis cliquer sur « Run »
--     (le script est idempotent : il peut être relancé sans casser les données)
--  3. Les comptes de connexion (admin + employés) sont créés à la section 11.
--
--  CE QUE COUVRE CE FICHIER
--  · Toutes les tables de chaque interface de l'application
--  · Toutes les actions de boutons, exposées en fonctions RPC (section 9)
--  · Les vues `v_*` que l'application lit directement (section 8)
--  · La sécurité par ligne (RLS) alignée sur les permissions par module/action
--  · La création des comptes d'authentification Supabase (auth.users) pour
--    l'administrateur ET les employés, connectables immédiatement
--
--  CORRESPONDANCE INTERFACE → BASE DE DONNÉES : voir la section 12 en fin de
--  fichier.
-- ============================================================================


-- ============================================================================
-- 1. EXTENSIONS
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;
create extension if not exists "uuid-ossp" with schema extensions;


-- ============================================================================
-- 2. TYPES ÉNUMÉRÉS
-- ============================================================================

do $$
begin
  if not exists (select 1 from pg_type where typname = 'payment_method') then
    create type public.payment_method as enum ('cash', 'transfer', 'cheque', 'card');
  end if;
  if not exists (select 1 from pg_type where typname = 'salary_type') then
    create type public.salary_type as enum ('monthly', 'daily');
  end if;
  if not exists (select 1 from pg_type where typname = 'caisse_type') then
    create type public.caisse_type as enum ('deposit', 'withdrawal');
  end if;
end $$;


-- ============================================================================
-- 3. TABLES
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 3.1 Comptes applicatifs — profil lié à auth.users (page Login + Employés)
-- ----------------------------------------------------------------------------
create table if not exists public.app_users (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text        not null,
  username    text        not null unique,
  email       text        not null unique,
  role        text        not null default 'Employé',
  -- '"ALL"' pour l'administrateur, sinon { module: { enabled, actions[] } }
  permissions jsonb       not null default '{}'::jsonb,
  is_admin    boolean     not null default false,
  -- Rattachement à la fiche employé (table workers) le cas échéant
  worker_id   text,
  active      boolean     not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3.2 Référentiels (listes déroulantes des formulaires)
-- ----------------------------------------------------------------------------
create table if not exists public.categories (
  name       text primary key,
  created_at timestamptz not null default now()
);

create table if not exists public.brands (
  name       text primary key,
  created_at timestamptz not null default now()
);

create table if not exists public.roles (
  name       text primary key,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3.3 Stock — interface « Gestion de Stock »
-- ----------------------------------------------------------------------------
create table if not exists public.products (
  id              text primary key,
  name            text        not null,
  description     text        not null default '',
  barcode         text        not null default '',
  brand           text        not null default '',
  category        text        not null default '',
  purchase_price  numeric(14, 2) not null default 0 check (purchase_price >= 0),
  sale_price      numeric(14, 2) not null default 0 check (sale_price >= 0),
  quantity        numeric(14, 3) not null default 0,
  min_quantity    numeric(14, 3) not null default 0,
  has_expiration  boolean     not null default false,
  expiration_date date,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3.4 Tiers — interfaces « Clients » et « Fournisseurs »
-- ----------------------------------------------------------------------------
create table if not exists public.clients (
  id         text primary key,
  name       text        not null,
  phone      text        not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.suppliers (
  id         text primary key,
  name       text        not null,
  phone      text        not null default '',
  address    text        not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3.5 Achats — interface « Achats »
-- ----------------------------------------------------------------------------
create table if not exists public.purchases (
  id            text primary key,
  reference     text        not null,
  supplier_id   text references public.suppliers (id) on delete set null,
  supplier_name text        not null default '',
  subtotal      numeric(14, 2) not null default 0,
  total         numeric(14, 2) not null default 0,
  purchase_date timestamptz not null default now(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists public.purchase_lines (
  id              bigserial primary key,
  purchase_id     text not null references public.purchases (id) on delete cascade,
  line_no         int  not null default 1,
  product_id      text not null,
  product_name    text not null,
  barcode         text not null default '',
  quantity        numeric(14, 3) not null default 0,
  purchase_price  numeric(14, 2) not null default 0,
  sale_price      numeric(14, 2) not null default 0,
  min_quantity    numeric(14, 3) not null default 0,
  has_expiration  boolean not null default false,
  expiration_date date
);

create table if not exists public.purchase_payments (
  id          text primary key,
  purchase_id text not null references public.purchases (id) on delete cascade,
  amount      numeric(14, 2) not null check (amount > 0),
  paid_at     timestamptz not null default now(),
  note        text,
  method      public.payment_method not null default 'cash',
  created_at  timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3.6 Ventes — interfaces « Point de Vente » et « Ventes »
-- ----------------------------------------------------------------------------
create table if not exists public.sales (
  id          text primary key,
  reference   text        not null,
  client_id   text references public.clients (id) on delete set null,
  client_name text        not null default '',
  subtotal    numeric(14, 2) not null default 0,
  discount    numeric(14, 2) not null default 0,
  total       numeric(14, 2) not null default 0,
  sale_date   timestamptz not null default now(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.sale_lines (
  id           bigserial primary key,
  sale_id      text not null references public.sales (id) on delete cascade,
  line_no      int  not null default 1,
  product_id   text not null,
  product_name text not null,
  barcode      text not null default '',
  quantity     numeric(14, 3) not null default 0,
  unit_price   numeric(14, 2) not null default 0
);

-- ----------------------------------------------------------------------------
-- 3.7 VENTE PAR FACILITÉ — échéancier mensuel + versements
--     (option activable à la vente, gérée depuis la fiche Client)
-- ----------------------------------------------------------------------------

-- Le plan de facilité attaché à une vente (1 plan max par vente)
create table if not exists public.installment_plans (
  sale_id      text primary key references public.sales (id) on delete cascade,
  enabled      boolean not null default true,
  months       int     not null check (months between 1 and 60),
  -- Acompte encaissé le jour de la vente : il ne fait PAS partie de l'échéancier
  down_payment numeric(14, 2) not null default 0 check (down_payment >= 0),
  start_date   date    not null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- Un rendez-vous de paiement mensuel : sa DATE et son MONTANT sont libres
create table if not exists public.installments (
  id       text primary key,
  sale_id  text not null references public.sales (id) on delete cascade,
  number   int  not null check (number >= 1),
  due_date date not null,
  amount   numeric(14, 2) not null check (amount >= 0),
  note     text,
  unique (sale_id, number)
);

-- Les versements du client (historique : montant + date + HEURE + mode)
create table if not exists public.sale_payments (
  id             text primary key,
  sale_id        text not null references public.sales (id) on delete cascade,
  amount         numeric(14, 2) not null check (amount > 0),
  -- timestamptz : la date ET l'heure d'encaissement sont conservées
  paid_at        timestamptz not null default now(),
  note           text,
  method         public.payment_method not null default 'cash',
  -- Mensualité visée par le versement (traçabilité)
  installment_id text references public.installments (id) on delete set null,
  created_by     uuid references public.app_users (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3.8 Employés — interface « Employés »
-- ----------------------------------------------------------------------------
create table if not exists public.workers (
  id            text primary key,
  full_name     text        not null,
  birth_date    date,
  id_card       text        not null default '',
  phone         text        not null default '',
  role          text        not null default '',
  has_salary    boolean     not null default false,
  salary_type   public.salary_type not null default 'monthly',
  salary_amount numeric(14, 2) not null default 0,
  has_account   boolean     not null default false,
  email         text        not null default '',
  username      text        not null default '',
  -- Le mot de passe n'est JAMAIS stocké ici : il vit dans auth.users
  permissions   jsonb       not null default '{}'::jsonb,
  start_date    date,
  active        boolean     not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists public.worker_advances (
  id          text primary key,
  worker_id   text not null references public.workers (id) on delete cascade,
  advance_date timestamptz not null default now(),
  description text not null default '',
  amount      numeric(14, 2) not null default 0,
  deducted    boolean not null default false
);

create table if not exists public.worker_absences (
  id           text primary key,
  worker_id    text not null references public.workers (id) on delete cascade,
  absence_date timestamptz not null default now(),
  description  text not null default '',
  cost         numeric(14, 2) not null default 0
);

create table if not exists public.worker_payments (
  id                 text primary key,
  worker_id          text not null references public.workers (id) on delete cascade,
  period             text not null,               -- 'YYYY-MM'
  base_salary        numeric(14, 2) not null default 0,
  absences_deducted  numeric(14, 2) not null default 0,
  advances_deducted  numeric(14, 2) not null default 0,
  amount             numeric(14, 2) not null default 0,
  paid_at            timestamptz not null default now(),
  note               text
);

-- ----------------------------------------------------------------------------
-- 3.9 Dépenses & Caisse — interfaces « Dépenses » et « Caisse »
-- ----------------------------------------------------------------------------
create table if not exists public.expenses (
  id          text primary key,
  name        text        not null,
  description text        not null default '',
  amount      numeric(14, 2) not null default 0,
  spent_at    timestamptz not null default now(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.caisse_transactions (
  id          text primary key,
  type        public.caisse_type not null,
  amount      numeric(14, 2) not null check (amount >= 0),
  description text        not null default '',
  tx_date     timestamptz not null default now(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3.10 Paramètres du magasin — interface « Paramètres »
-- ----------------------------------------------------------------------------
create table if not exists public.store_settings (
  id          int primary key default 1 check (id = 1),
  logo        text not null default '',
  name        text not null default 'ElectroPro',
  description text not null default '',
  email       text not null default '',
  phone       text not null default '',
  address     text not null default '',
  nif         text not null default '',
  nis         text not null default '',
  article     text not null default '',
  rc          text not null default '',
  currency    text not null default 'DA',
  updated_at  timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3.11 Journal d'activité (traçabilité des actions de boutons)
-- ----------------------------------------------------------------------------
create table if not exists public.activity_log (
  id         bigserial primary key,
  user_id    uuid references public.app_users (id) on delete set null,
  module     text not null,
  action     text not null,
  entity_id  text,
  details    jsonb,
  created_at timestamptz not null default now()
);


-- ============================================================================
-- 4. INDEX
-- ============================================================================

create index if not exists idx_products_barcode        on public.products (barcode);
create index if not exists idx_products_category       on public.products (category);
create index if not exists idx_products_brand          on public.products (brand);
create index if not exists idx_products_low_stock      on public.products (quantity, min_quantity);
create index if not exists idx_products_expiration     on public.products (expiration_date) where has_expiration;

create index if not exists idx_sales_client            on public.sales (client_id);
create index if not exists idx_sales_date              on public.sales (sale_date desc);
create index if not exists idx_sale_lines_sale         on public.sale_lines (sale_id);
create index if not exists idx_sale_lines_product      on public.sale_lines (product_id);
create index if not exists idx_sale_payments_sale      on public.sale_payments (sale_id);
create index if not exists idx_sale_payments_date      on public.sale_payments (paid_at desc);

create index if not exists idx_installments_sale       on public.installments (sale_id);
create index if not exists idx_installments_due        on public.installments (due_date);

create index if not exists idx_purchases_supplier      on public.purchases (supplier_id);
create index if not exists idx_purchases_date          on public.purchases (purchase_date desc);
create index if not exists idx_purchase_lines_purchase on public.purchase_lines (purchase_id);
create index if not exists idx_purchase_payments_p     on public.purchase_payments (purchase_id);

create index if not exists idx_worker_advances_worker  on public.worker_advances (worker_id);
create index if not exists idx_worker_absences_worker  on public.worker_absences (worker_id);
create index if not exists idx_worker_payments_worker  on public.worker_payments (worker_id);

create index if not exists idx_expenses_date           on public.expenses (spent_at desc);
create index if not exists idx_caisse_date             on public.caisse_transactions (tx_date desc);
create index if not exists idx_activity_created        on public.activity_log (created_at desc);
create index if not exists idx_app_users_username      on public.app_users (lower(username));
create index if not exists idx_app_users_email         on public.app_users (lower(email));


-- ============================================================================
-- 5. TRIGGERS — horodatage automatique
-- ============================================================================

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'app_users', 'products', 'clients', 'suppliers', 'purchases', 'sales',
    'sale_payments', 'installment_plans', 'workers', 'expenses',
    'caisse_transactions', 'store_settings'
  ]
  loop
    execute format('drop trigger if exists trg_touch_%1$s on public.%1$s', t);
    execute format(
      'create trigger trg_touch_%1$s before update on public.%1$s
         for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;


-- ============================================================================
-- 6. SÉCURITÉ — helpers de permissions
--    Les permissions sont celles éditées dans l'interface « Employés »
--    (modules activés + actions view / create / edit / delete / print / pay).
-- ============================================================================

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select is_admin and active from public.app_users where id = auth.uid()), false);
$$;

create or replace function public.admin_exists()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.app_users where is_admin);
$$;

-- Un utilisateur peut-il effectuer `p_action` dans le module `p_module` ?
create or replace function public.can(p_module text, p_action text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_perm  jsonb;
  v_admin boolean;
  v_ok    boolean;
begin
  select permissions, (is_admin and active)
    into v_perm, v_admin
    from public.app_users
   where id = auth.uid();

  if v_admin then
    return true;
  end if;
  if v_perm is null then
    return false;                                  -- pas de session / pas de profil
  end if;
  if v_perm = '"ALL"'::jsonb then
    return true;                                   -- permissions totales
  end if;

  v_ok := coalesce((v_perm -> p_module ->> 'enabled')::boolean, false)
          and coalesce(v_perm -> p_module -> 'actions', '[]'::jsonb) ? p_action;
  return v_ok;
end;
$$;

-- Variante bloquante utilisée par les fonctions d'écriture (actions de boutons)
create or replace function public.require(p_module text, p_action text)
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.can(p_module, p_action) then
    raise exception 'Permission refusée : % / %', p_module, p_action
      using errcode = '42501';
  end if;
end;
$$;

-- Page de connexion : accepte un e-mail OU un nom d'utilisateur
create or replace function public.resolve_login_email(p_identifier text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select email
    from public.app_users
   where active
     and (lower(username) = lower(trim(p_identifier))
          or lower(email) = lower(trim(p_identifier)))
   limit 1;
$$;

create or replace function public.log_activity(
  p_module text, p_action text, p_entity_id text default null, p_details jsonb default null
) returns void
language sql
security definer
set search_path = public
as $$
  insert into public.activity_log (user_id, module, action, entity_id, details)
  values (auth.uid(), p_module, p_action, p_entity_id, p_details);
$$;


-- ============================================================================
-- 7. RLS — activation + politiques par module
-- ============================================================================

alter table public.app_users            enable row level security;
alter table public.categories           enable row level security;
alter table public.brands               enable row level security;
alter table public.roles                enable row level security;
alter table public.products             enable row level security;
alter table public.clients              enable row level security;
alter table public.suppliers            enable row level security;
alter table public.purchases            enable row level security;
alter table public.purchase_lines       enable row level security;
alter table public.purchase_payments    enable row level security;
alter table public.sales                enable row level security;
alter table public.sale_lines           enable row level security;
alter table public.sale_payments        enable row level security;
alter table public.installment_plans    enable row level security;
alter table public.installments         enable row level security;
alter table public.workers              enable row level security;
alter table public.worker_advances      enable row level security;
alter table public.worker_absences      enable row level security;
alter table public.worker_payments      enable row level security;
alter table public.expenses             enable row level security;
alter table public.caisse_transactions  enable row level security;
alter table public.store_settings       enable row level security;
alter table public.activity_log         enable row level security;

-- Génère les 4 politiques CRUD d'une table à partir de son module applicatif.
do $$
declare
  r record;
begin
  for r in
    select * from (values
      ('products',            'stock'),
      ('categories',          'stock'),
      ('brands',              'stock'),
      ('clients',             'clients'),
      ('suppliers',           'suppliers'),
      ('purchases',           'purchase'),
      ('purchase_lines',      'purchase'),
      ('purchase_payments',   'purchase'),
      ('sales',               'sales'),
      ('sale_lines',          'sales'),
      ('sale_payments',       'sales'),
      ('installment_plans',   'sales'),
      ('installments',        'sales'),
      ('workers',             'workers'),
      ('worker_advances',     'workers'),
      ('worker_absences',     'workers'),
      ('worker_payments',     'workers'),
      ('roles',               'workers'),
      ('expenses',            'expenses'),
      ('caisse_transactions', 'caisse')
    ) as v(tbl, module)
  loop
    execute format('drop policy if exists %1$s_select on public.%1$s', r.tbl);
    execute format('drop policy if exists %1$s_insert on public.%1$s', r.tbl);
    execute format('drop policy if exists %1$s_update on public.%1$s', r.tbl);
    execute format('drop policy if exists %1$s_delete on public.%1$s', r.tbl);

    execute format(
      'create policy %1$s_select on public.%1$s for select to authenticated
         using (public.can(%2$L, ''view''))', r.tbl, r.module);
    execute format(
      'create policy %1$s_insert on public.%1$s for insert to authenticated
         with check (public.can(%2$L, ''create''))', r.tbl, r.module);
    execute format(
      'create policy %1$s_update on public.%1$s for update to authenticated
         using (public.can(%2$L, ''edit'')) with check (public.can(%2$L, ''edit''))',
      r.tbl, r.module);
    execute format(
      'create policy %1$s_delete on public.%1$s for delete to authenticated
         using (public.can(%2$L, ''delete''))', r.tbl, r.module);
  end loop;
end $$;

-- Les versements et échéanciers sont aussi pilotés depuis la fiche Client :
-- on élargit la lecture/écriture au module « clients ».
drop policy if exists sale_payments_select_clients on public.sale_payments;
create policy sale_payments_select_clients on public.sale_payments
  for select to authenticated using (public.can('clients', 'view'));

drop policy if exists installments_select_clients on public.installments;
create policy installments_select_clients on public.installments
  for select to authenticated using (public.can('clients', 'view'));

drop policy if exists installment_plans_select_clients on public.installment_plans;
create policy installment_plans_select_clients on public.installment_plans
  for select to authenticated using (public.can('clients', 'view'));

drop policy if exists sales_select_clients on public.sales;
create policy sales_select_clients on public.sales
  for select to authenticated using (public.can('clients', 'view'));

drop policy if exists sale_lines_select_clients on public.sale_lines;
create policy sale_lines_select_clients on public.sale_lines
  for select to authenticated using (public.can('clients', 'view'));

-- Profils : chacun lit le sien, l'administrateur voit tout.
drop policy if exists app_users_select on public.app_users;
create policy app_users_select on public.app_users
  for select to authenticated using (id = auth.uid() or public.is_admin());

drop policy if exists app_users_update on public.app_users;
create policy app_users_update on public.app_users
  for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

drop policy if exists app_users_admin_write on public.app_users;
create policy app_users_admin_write on public.app_users
  for insert to authenticated with check (public.is_admin());

drop policy if exists app_users_admin_delete on public.app_users;
create policy app_users_admin_delete on public.app_users
  for delete to authenticated using (public.is_admin());

-- Paramètres : lisibles par tout utilisateur connecté (en-têtes de factures),
-- modifiables via le module « settings ».
drop policy if exists store_settings_select on public.store_settings;
create policy store_settings_select on public.store_settings
  for select to authenticated using (true);

drop policy if exists store_settings_write on public.store_settings;
create policy store_settings_write on public.store_settings
  for all to authenticated
  using (public.can('settings', 'edit')) with check (public.can('settings', 'edit'));

-- Journal d'activité : lecture réservée aux rapports / administrateurs.
drop policy if exists activity_log_select on public.activity_log;
create policy activity_log_select on public.activity_log
  for select to authenticated
  using (public.is_admin() or public.can('reports', 'view'));


-- ============================================================================
-- 8. VUES
--    8.a — vues `doc` : un enregistrement = un objet JSON prêt pour l'app
--    8.b — vues d'analyse : tableau de bord, rapports, caisse
--    `security_invoker` fait respecter la RLS de l'utilisateur qui interroge.
-- ============================================================================

-- ---- 8.a Référentiels & entités simples ------------------------------------

create or replace view public.v_categories with (security_invoker = true) as
  select name from public.categories;

create or replace view public.v_brands with (security_invoker = true) as
  select name from public.brands;

create or replace view public.v_roles with (security_invoker = true) as
  select name from public.roles;

create or replace view public.v_app_users with (security_invoker = true) as
  select u.id,
         jsonb_build_object(
           'id',          u.id,
           'fullName',    u.full_name,
           'username',    u.username,
           'email',       u.email,
           'password',    '',
           'role',        u.role,
           'permissions', case when u.is_admin then '"ALL"'::jsonb else u.permissions end
         ) as doc
    from public.app_users u;

create or replace view public.v_products with (security_invoker = true) as
  select p.id,
         jsonb_build_object(
           'id',             p.id,
           'name',           p.name,
           'description',    p.description,
           'barcode',        p.barcode,
           'brand',          p.brand,
           'category',       p.category,
           'purchasePrice',  p.purchase_price,
           'salePrice',      p.sale_price,
           'quantity',       p.quantity,
           'minQuantity',    p.min_quantity,
           'hasExpiration',  p.has_expiration,
           'expirationDate', p.expiration_date,
           'createdAt',      p.created_at
         ) as doc
    from public.products p;

create or replace view public.v_clients with (security_invoker = true) as
  select c.id,
         jsonb_build_object(
           'id', c.id, 'name', c.name, 'phone', c.phone, 'createdAt', c.created_at
         ) as doc
    from public.clients c;

create or replace view public.v_suppliers with (security_invoker = true) as
  select s.id,
         jsonb_build_object(
           'id', s.id, 'name', s.name, 'phone', s.phone,
           'address', s.address, 'createdAt', s.created_at
         ) as doc
    from public.suppliers s;

create or replace view public.v_expenses with (security_invoker = true) as
  select e.id,
         jsonb_build_object(
           'id', e.id, 'name', e.name, 'description', e.description,
           'amount', e.amount, 'date', e.spent_at, 'createdAt', e.created_at
         ) as doc
    from public.expenses e;

create or replace view public.v_caisse_transactions with (security_invoker = true) as
  select c.id,
         jsonb_build_object(
           'id', c.id, 'type', c.type, 'amount', c.amount,
           'description', c.description, 'date', c.tx_date, 'createdAt', c.created_at
         ) as doc
    from public.caisse_transactions c;

create or replace view public.v_store_settings with (security_invoker = true) as
  select s.id,
         jsonb_build_object(
           'logo', s.logo, 'name', s.name, 'description', s.description,
           'email', s.email, 'phone', s.phone, 'address', s.address,
           'nif', s.nif, 'nis', s.nis, 'article', s.article, 'rc', s.rc,
           'currency', s.currency
         ) as doc
    from public.store_settings s;

-- ---- 8.a VENTE PAR FACILITÉ : échéancier calculé ---------------------------
-- `paid_amount` et `status` sont DÉRIVÉS : le total des versements (moins
-- l'acompte, qui n'appartient pas à l'échéancier) est réparti sur les
-- mensualités de la plus ancienne à la plus récente.
create or replace view public.v_installments with (security_invoker = true) as
with pool as (
  select p.sale_id,
         greatest(
           0,
           coalesce((select sum(sp.amount) from public.sale_payments sp
                      where sp.sale_id = p.sale_id), 0) - p.down_payment
         ) as available
    from public.installment_plans p
),
ranked as (
  select i.*,
         coalesce(
           sum(i.amount) over (
             partition by i.sale_id order by i.number
             rows between unbounded preceding and 1 preceding
           ), 0) as amount_before
    from public.installments i
)
select x.*,
       case
         when x.paid_amount >= x.amount - 0.001 then 'paid'
         when x.paid_amount > 0.001            then 'partial'
         else 'pending'
       end as status,
       (x.due_date - current_date) as days_until
  from (
    select r.id, r.sale_id, r.number, r.due_date, r.amount, r.note,
           round(least(r.amount, greatest(0, pl.available - r.amount_before)), 2) as paid_amount
      from ranked r
      join pool pl on pl.sale_id = r.sale_id
  ) x;

-- ---- 8.a Ventes complètes (forme exacte attendue par l'application) -------
create or replace view public.v_sales_full with (security_invoker = true) as
select s.id,
       jsonb_build_object(
         'id',         s.id,
         'reference',  s.reference,
         'clientId',   s.client_id,
         'clientName', s.client_name,
         'lines',      coalesce(l.lines, '[]'::jsonb),
         'subtotal',   s.subtotal,
         'discount',   s.discount,
         'total',      s.total,
         'paid',       coalesce(pay.paid, 0),
         'payments',   coalesce(pay.payments, '[]'::jsonb),
         'facility',   fac.facility,
         'date',       s.sale_date,
         'createdAt',  s.created_at
       ) as doc
  from public.sales s
  left join (
    select sl.sale_id,
           jsonb_agg(jsonb_build_object(
             'productId',   sl.product_id,
             'productName', sl.product_name,
             'barcode',     sl.barcode,
             'quantity',    sl.quantity,
             'unitPrice',   sl.unit_price
           ) order by sl.line_no) as lines
      from public.sale_lines sl group by sl.sale_id
  ) l on l.sale_id = s.id
  left join (
    select sp.sale_id,
           round(sum(sp.amount), 2) as paid,
           jsonb_agg(jsonb_build_object(
             'id',            sp.id,
             'amount',        sp.amount,
             'date',          sp.paid_at,
             'note',          sp.note,
             'method',        sp.method,
             'installmentId', sp.installment_id
           ) order by sp.paid_at) as payments
      from public.sale_payments sp group by sp.sale_id
  ) pay on pay.sale_id = s.id
  left join (
    select p.sale_id,
           jsonb_build_object(
             'enabled',      p.enabled,
             'months',       p.months,
             'downPayment',  p.down_payment,
             'startDate',    p.start_date,
             'createdAt',    p.created_at,
             'installments', coalesce((
               select jsonb_agg(jsonb_build_object(
                        'id',         vi.id,
                        'number',     vi.number,
                        'dueDate',    vi.due_date,
                        'amount',     vi.amount,
                        'paidAmount', vi.paid_amount,
                        'status',     vi.status,
                        'note',       vi.note
                      ) order by vi.number)
                 from public.v_installments vi where vi.sale_id = p.sale_id
             ), '[]'::jsonb)
           ) as facility
      from public.installment_plans p
  ) fac on fac.sale_id = s.id;

create or replace view public.v_purchases_full with (security_invoker = true) as
select p.id,
       jsonb_build_object(
         'id',           p.id,
         'reference',    p.reference,
         'supplierId',   p.supplier_id,
         'supplierName', p.supplier_name,
         'lines',        coalesce(l.lines, '[]'::jsonb),
         'total',        p.total,
         'paid',         coalesce(pay.paid, 0),
         'payments',     coalesce(pay.payments, '[]'::jsonb),
         'date',         p.purchase_date,
         'createdAt',    p.created_at
       ) as doc
  from public.purchases p
  left join (
    select pl.purchase_id,
           jsonb_agg(jsonb_build_object(
             'productId',      pl.product_id,
             'productName',    pl.product_name,
             'barcode',        pl.barcode,
             'quantity',       pl.quantity,
             'purchasePrice',  pl.purchase_price,
             'salePrice',      pl.sale_price,
             'minQuantity',    pl.min_quantity,
             'hasExpiration',  pl.has_expiration,
             'expirationDate', pl.expiration_date
           ) order by pl.line_no) as lines
      from public.purchase_lines pl group by pl.purchase_id
  ) l on l.purchase_id = p.id
  left join (
    select pp.purchase_id,
           round(sum(pp.amount), 2) as paid,
           jsonb_agg(jsonb_build_object(
             'id', pp.id, 'amount', pp.amount, 'date', pp.paid_at,
             'note', pp.note, 'method', pp.method
           ) order by pp.paid_at) as payments
      from public.purchase_payments pp group by pp.purchase_id
  ) pay on pay.purchase_id = p.id;

create or replace view public.v_workers_full with (security_invoker = true) as
select w.id,
       jsonb_build_object(
         'id',           w.id,
         'fullName',     w.full_name,
         'birthDate',    w.birth_date,
         'idCard',       w.id_card,
         'phone',        w.phone,
         'role',         w.role,
         'hasSalary',    w.has_salary,
         'salaryType',   w.salary_type,
         'salaryAmount', w.salary_amount,
         'hasAccount',   w.has_account,
         'email',        w.email,
         'username',     w.username,
         'password',     '',
         'permissions',  w.permissions,
         'startDate',    w.start_date,
         'active',       w.active,
         'advances',     coalesce(adv.rows, '[]'::jsonb),
         'absences',     coalesce(abs.rows, '[]'::jsonb),
         'payments',     coalesce(pay.rows, '[]'::jsonb),
         'createdAt',    w.created_at
       ) as doc
  from public.workers w
  left join (
    select a.worker_id, jsonb_agg(jsonb_build_object(
             'id', a.id, 'date', a.advance_date, 'description', a.description,
             'amount', a.amount, 'deducted', a.deducted
           ) order by a.advance_date desc) as rows
      from public.worker_advances a group by a.worker_id
  ) adv on adv.worker_id = w.id
  left join (
    select a.worker_id, jsonb_agg(jsonb_build_object(
             'id', a.id, 'date', a.absence_date, 'description', a.description, 'cost', a.cost
           ) order by a.absence_date desc) as rows
      from public.worker_absences a group by a.worker_id
  ) abs on abs.worker_id = w.id
  left join (
    select p.worker_id, jsonb_agg(jsonb_build_object(
             'id', p.id, 'period', p.period, 'baseSalary', p.base_salary,
             'absencesDeducted', p.absences_deducted,
             'advancesDeducted', p.advances_deducted,
             'amount', p.amount, 'date', p.paid_at, 'note', p.note
           ) order by p.paid_at desc) as rows
      from public.worker_payments p group by p.worker_id
  ) pay on pay.worker_id = w.id;

-- ---- 8.b ALERTES DE PAIEMENT (tableau de bord) ----------------------------
-- Toutes les mensualités non soldées, la plus urgente d'abord.
create or replace view public.v_installment_alerts with (security_invoker = true) as
select vi.id,
       jsonb_build_object(
         'saleId',     s.id,
         'reference',  s.reference,
         'clientId',   s.client_id,
         'clientName', s.client_name,
         'number',     vi.number,
         'dueDate',    vi.due_date,
         'amount',     vi.amount,
         'paidAmount', vi.paid_amount,
         'rest',       round(vi.amount - vi.paid_amount, 2),
         'days',       vi.days_until,
         'state',      case
                         when vi.days_until < 0  then 'overdue'
                         when vi.days_until = 0  then 'today'
                         when vi.days_until <= 30 then 'soon'
                         else 'upcoming'
                       end
       ) as doc
  from public.v_installments vi
  join public.sales s on s.id = vi.sale_id
 where vi.status <> 'paid'
 order by vi.days_until;

-- ---- 8.b Soldes clients / fournisseurs ------------------------------------
create or replace view public.v_client_balances with (security_invoker = true) as
select c.id                                                as client_id,
       c.name,
       c.phone,
       count(s.id)                                          as invoices,
       coalesce(round(sum(s.total), 2), 0)                   as total_amount,
       coalesce(round(sum(paid.paid), 2), 0)                 as total_paid,
       greatest(0, coalesce(round(sum(s.total) - sum(coalesce(paid.paid, 0)), 2), 0)) as total_debt
  from public.clients c
  left join public.sales s on s.client_id = c.id
  left join lateral (
    select coalesce(sum(sp.amount), 0) as paid
      from public.sale_payments sp where sp.sale_id = s.id
  ) paid on true
 group by c.id, c.name, c.phone;

create or replace view public.v_supplier_balances with (security_invoker = true) as
select sup.id                                               as supplier_id,
       sup.name,
       count(p.id)                                           as orders,
       coalesce(round(sum(p.total), 2), 0)                    as total_amount,
       coalesce(round(sum(coalesce(paid.paid, 0)), 2), 0)      as total_paid,
       greatest(0, coalesce(round(sum(p.total) - sum(coalesce(paid.paid, 0)), 2), 0)) as total_debt
  from public.suppliers sup
  left join public.purchases p on p.supplier_id = sup.id
  left join lateral (
    select coalesce(sum(pp.amount), 0) as paid
      from public.purchase_payments pp where pp.purchase_id = p.id
  ) paid on true
 group by sup.id, sup.name;

-- ---- 8.b Alertes de stock & péremption ------------------------------------
create or replace view public.v_stock_alerts with (security_invoker = true) as
select p.id, p.name, p.brand, p.category, p.quantity, p.min_quantity,
       case when p.quantity <= 0 then 'out' else 'low' end as level
  from public.products p
 where p.quantity <= p.min_quantity;

create or replace view public.v_expiry_alerts with (security_invoker = true) as
select p.id, p.name, p.brand, p.expiration_date,
       (p.expiration_date - current_date) as days_until,
       case when p.expiration_date < current_date then 'expired' else 'soon' end as state
  from public.products p
 where p.has_expiration
   and p.expiration_date is not null
   and p.expiration_date <= current_date + 30;

-- ---- 8.b Indicateurs du tableau de bord ----------------------------------
create or replace view public.v_dashboard_kpis with (security_invoker = true) as
select
  (select coalesce(round(sum(total), 2), 0) from public.sales
    where sale_date::date = current_date)                                  as revenue_today,
  (select coalesce(round(sum(total), 2), 0) from public.sales
    where date_trunc('month', sale_date) = date_trunc('month', now()))     as revenue_month,
  (select coalesce(sum(quantity), 0) from public.products)                 as products_in_stock,
  (select count(*) from public.v_stock_alerts)                             as stock_alert_count,
  (select coalesce(round(sum(total), 2), 0) from public.purchases
    where date_trunc('month', purchase_date) = date_trunc('month', now())) as purchases_month,
  (select coalesce(round(sum(amount), 2), 0) from public.expenses
    where date_trunc('month', spent_at) = date_trunc('month', now()))      as expenses_month,
  (select coalesce(round(sum(amount), 2), 0) from public.worker_payments
    where date_trunc('month', paid_at) = date_trunc('month', now()))       as salaries_month,
  (select count(*) from public.clients)                                    as clients_count,
  (select count(*) from public.v_installments where status <> 'paid'
     and due_date <= current_date + 30)                                    as installments_due_count,
  (select coalesce(round(sum(amount - paid_amount), 2), 0)
     from public.v_installments
    where status <> 'paid' and due_date <= current_date + 30)              as installments_due_amount;

create or replace view public.v_monthly_revenue with (security_invoker = true) as
with months as (
  select date_trunc('month', now()) - (n || ' month')::interval as m
    from generate_series(0, 11) as n
)
select to_char(m, 'YYYY-MM') as month,
       (select coalesce(round(sum(total), 2), 0) from public.sales
         where date_trunc('month', sale_date) = m)                 as sales,
       (select coalesce(round(sum(total), 2), 0) from public.purchases
         where date_trunc('month', purchase_date) = m)             as purchases,
       (select coalesce(round(sum(amount), 2), 0) from public.expenses
         where date_trunc('month', spent_at) = m)                  as expenses
  from months
 order by month;

create or replace view public.v_top_products with (security_invoker = true) as
select sl.product_id,
       max(sl.product_name)                       as name,
       sum(sl.quantity)                            as quantity,
       round(sum(sl.quantity * sl.unit_price), 2)  as revenue
  from public.sale_lines sl
 group by sl.product_id
 order by quantity desc;

create or replace view public.v_category_analysis with (security_invoker = true) as
select coalesce(p.category, '—')                                          as category,
       coalesce(sum(sl.quantity), 0)                                      as qty_sold,
       coalesce(round(sum(sl.quantity * sl.unit_price), 2), 0)            as revenue,
       coalesce(round(sum(sl.quantity * p.purchase_price), 2), 0)         as cost,
       coalesce(round(sum(sl.quantity * (sl.unit_price - p.purchase_price)), 2), 0) as gain
  from public.sale_lines sl
  join public.products p on p.id = sl.product_id
 group by coalesce(p.category, '—')
 order by revenue desc;

-- ---- 8.b Caisse & patrimoine du magasin ----------------------------------
create or replace view public.v_store_wealth with (security_invoker = true) as
select
  round(
    (select coalesce(sum(amount), 0) from public.sale_payments)
    + (select coalesce(sum(amount), 0) from public.caisse_transactions where type = 'deposit')
    - (select coalesce(sum(amount), 0) from public.purchase_payments)
    - (select coalesce(sum(amount), 0) from public.expenses)
    - (select coalesce(sum(amount), 0) from public.worker_payments)
    - (select coalesce(sum(amount), 0) from public.caisse_transactions where type = 'withdrawal')
  , 2) as caisse_balance,
  (select coalesce(round(sum(quantity * purchase_price), 2), 0) from public.products) as stock_value,
  (select coalesce(round(sum(total_debt), 2), 0) from public.v_client_balances)       as client_receivables,
  (select coalesce(round(sum(total_debt), 2), 0) from public.v_supplier_balances)     as supplier_payables;


-- ============================================================================
-- 9. FONCTIONS RPC — une par action de bouton de l'application
--    Chaque fonction vérifie la permission du module concerné, puis écrit dans
--    les tables normalisées à l'intérieur d'une seule transaction.
--    Le paramètre `p_doc` reçoit l'objet JSON tel que le manipule l'interface.
-- ============================================================================

-- ---- 9.1 Stock : bouton « Enregistrer » / « Supprimer » du produit --------
create or replace function public.upsert_product(p_doc jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.require('stock', 'create');
  insert into public.products (
    id, name, description, barcode, brand, category, purchase_price, sale_price,
    quantity, min_quantity, has_expiration, expiration_date, created_at
  ) values (
    p_doc ->> 'id',
    coalesce(p_doc ->> 'name', ''),
    coalesce(p_doc ->> 'description', ''),
    coalesce(p_doc ->> 'barcode', ''),
    coalesce(p_doc ->> 'brand', ''),
    coalesce(p_doc ->> 'category', ''),
    coalesce((p_doc ->> 'purchasePrice')::numeric, 0),
    coalesce((p_doc ->> 'salePrice')::numeric, 0),
    coalesce((p_doc ->> 'quantity')::numeric, 0),
    coalesce((p_doc ->> 'minQuantity')::numeric, 0),
    coalesce((p_doc ->> 'hasExpiration')::boolean, false),
    nullif(p_doc ->> 'expirationDate', '')::date,
    coalesce((p_doc ->> 'createdAt')::timestamptz, now())
  )
  on conflict (id) do update set
    name            = excluded.name,
    description     = excluded.description,
    barcode         = excluded.barcode,
    brand           = excluded.brand,
    category        = excluded.category,
    purchase_price  = excluded.purchase_price,
    sale_price      = excluded.sale_price,
    quantity        = excluded.quantity,
    min_quantity    = excluded.min_quantity,
    has_expiration  = excluded.has_expiration,
    expiration_date = excluded.expiration_date;

  -- Alimente les listes déroulantes Marque / Catégorie
  if coalesce(p_doc ->> 'brand', '') <> '' then
    insert into public.brands (name) values (p_doc ->> 'brand') on conflict do nothing;
  end if;
  if coalesce(p_doc ->> 'category', '') <> '' then
    insert into public.categories (name) values (p_doc ->> 'category') on conflict do nothing;
  end if;

  perform public.log_activity('stock', 'upsert', p_doc ->> 'id', p_doc);
end;
$$;

create or replace function public.delete_product(p_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.require('stock', 'delete');
  delete from public.products where id = p_id;
  perform public.log_activity('stock', 'delete', p_id, null);
end;
$$;

create or replace function public.upsert_category(p_name text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require('stock', 'create');
  insert into public.categories (name) values (p_name) on conflict do nothing;
end; $$;

create or replace function public.upsert_brand(p_name text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require('stock', 'create');
  insert into public.brands (name) values (p_name) on conflict do nothing;
end; $$;

create or replace function public.upsert_role(p_name text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require('workers', 'create');
  insert into public.roles (name) values (p_name) on conflict do nothing;
end; $$;

-- ---- 9.2 Clients & Fournisseurs ------------------------------------------
create or replace function public.upsert_client(p_doc jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require('clients', 'create');
  insert into public.clients (id, name, phone, created_at)
  values (p_doc ->> 'id', coalesce(p_doc ->> 'name', ''), coalesce(p_doc ->> 'phone', ''),
          coalesce((p_doc ->> 'createdAt')::timestamptz, now()))
  on conflict (id) do update set name = excluded.name, phone = excluded.phone;
  perform public.log_activity('clients', 'upsert', p_doc ->> 'id', p_doc);
end; $$;

create or replace function public.delete_client(p_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require('clients', 'delete');
  delete from public.clients where id = p_id;
  perform public.log_activity('clients', 'delete', p_id, null);
end; $$;

create or replace function public.upsert_supplier(p_doc jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require('suppliers', 'create');
  insert into public.suppliers (id, name, phone, address, created_at)
  values (p_doc ->> 'id', coalesce(p_doc ->> 'name', ''), coalesce(p_doc ->> 'phone', ''),
          coalesce(p_doc ->> 'address', ''), coalesce((p_doc ->> 'createdAt')::timestamptz, now()))
  on conflict (id) do update set
    name = excluded.name, phone = excluded.phone, address = excluded.address;
  perform public.log_activity('suppliers', 'upsert', p_doc ->> 'id', p_doc);
end; $$;

create or replace function public.delete_supplier(p_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require('suppliers', 'delete');
  delete from public.suppliers where id = p_id;
  perform public.log_activity('suppliers', 'delete', p_id, null);
end; $$;

-- ---- 9.3 Ventes : bouton « Valider la vente » (POS) ----------------------
-- Écrit l'en-tête, les lignes, les versements ET le plan de facilité
-- (option « vente par facilité » avec la date et le montant de chaque mois).
create or replace function public.upsert_sale(p_doc jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id   text := p_doc ->> 'id';
  v_line jsonb;
  v_pay  jsonb;
  v_fac  jsonb := p_doc -> 'facility';
  v_inst jsonb;
  v_no   int := 0;
begin
  perform public.require('sales', 'create');

  insert into public.sales (
    id, reference, client_id, client_name, subtotal, discount, total, sale_date, created_at
  ) values (
    v_id,
    coalesce(p_doc ->> 'reference', v_id),
    nullif(p_doc ->> 'clientId', ''),
    coalesce(p_doc ->> 'clientName', ''),
    coalesce((p_doc ->> 'subtotal')::numeric, 0),
    coalesce((p_doc ->> 'discount')::numeric, 0),
    coalesce((p_doc ->> 'total')::numeric, 0),
    coalesce((p_doc ->> 'date')::timestamptz, now()),
    coalesce((p_doc ->> 'createdAt')::timestamptz, now())
  )
  on conflict (id) do update set
    reference   = excluded.reference,
    client_id   = excluded.client_id,
    client_name = excluded.client_name,
    subtotal    = excluded.subtotal,
    discount    = excluded.discount,
    total       = excluded.total,
    sale_date   = excluded.sale_date;

  -- Lignes de la facture
  delete from public.sale_lines where sale_id = v_id;
  v_no := 0;
  for v_line in select * from jsonb_array_elements(coalesce(p_doc -> 'lines', '[]'::jsonb))
  loop
    v_no := v_no + 1;
    insert into public.sale_lines (
      sale_id, line_no, product_id, product_name, barcode, quantity, unit_price
    ) values (
      v_id, v_no,
      v_line ->> 'productId',
      coalesce(v_line ->> 'productName', ''),
      coalesce(v_line ->> 'barcode', ''),
      coalesce((v_line ->> 'quantity')::numeric, 0),
      coalesce((v_line ->> 'unitPrice')::numeric, 0)
    );
  end loop;

  -- Plan de facilité + échéancier (chaque mois garde sa date et son montant)
  delete from public.installments where sale_id = v_id;
  delete from public.installment_plans where sale_id = v_id;
  if v_fac is not null and v_fac <> 'null'::jsonb
     and coalesce((v_fac ->> 'enabled')::boolean, false) then
    insert into public.installment_plans (sale_id, enabled, months, down_payment, start_date, created_at)
    values (
      v_id, true,
      coalesce((v_fac ->> 'months')::int, 1),
      coalesce((v_fac ->> 'downPayment')::numeric, 0),
      coalesce((v_fac ->> 'startDate')::date, current_date),
      coalesce((v_fac ->> 'createdAt')::timestamptz, now())
    );
    for v_inst in select * from jsonb_array_elements(coalesce(v_fac -> 'installments', '[]'::jsonb))
    loop
      insert into public.installments (id, sale_id, number, due_date, amount, note)
      values (
        v_inst ->> 'id', v_id,
        coalesce((v_inst ->> 'number')::int, 1),
        coalesce((v_inst ->> 'dueDate')::date, current_date),
        coalesce((v_inst ->> 'amount')::numeric, 0),
        v_inst ->> 'note'
      )
      on conflict (id) do update set
        number = excluded.number, due_date = excluded.due_date,
        amount = excluded.amount, note = excluded.note;
    end loop;
  end if;

  -- Versements (acompte de caisse inclus)
  delete from public.sale_payments where sale_id = v_id;
  for v_pay in select * from jsonb_array_elements(coalesce(p_doc -> 'payments', '[]'::jsonb))
  loop
    insert into public.sale_payments (
      id, sale_id, amount, paid_at, note, method, installment_id, created_by
    ) values (
      v_pay ->> 'id', v_id,
      coalesce((v_pay ->> 'amount')::numeric, 0),
      coalesce((v_pay ->> 'date')::timestamptz, now()),
      v_pay ->> 'note',
      coalesce((v_pay ->> 'method')::public.payment_method, 'cash'),
      nullif(v_pay ->> 'installmentId', ''),
      auth.uid()
    )
    on conflict (id) do update set
      amount = excluded.amount, paid_at = excluded.paid_at,
      note = excluded.note, method = excluded.method;
  end loop;

  perform public.log_activity('sales', 'upsert', v_id, p_doc);
end;
$$;

create or replace function public.delete_sale(p_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require('sales', 'delete');
  delete from public.sales where id = p_id;  -- cascade : lignes, versements, échéancier
  perform public.log_activity('sales', 'delete', p_id, null);
end; $$;

-- ---- 9.4 VERSEMENTS — boutons de la fiche Client -------------------------
-- « Nouveau versement » : montant + date + HEURE + mode de paiement
create or replace function public.record_versement(
  p_sale_id        text,
  p_id             text,
  p_amount         numeric,
  p_paid_at        timestamptz,
  p_note           text default null,
  p_method         text default 'cash',
  p_installment_id text default null
) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (public.can('sales', 'pay') or public.can('clients', 'pay')) then
    raise exception 'Permission refusée : encaissement' using errcode = '42501';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Le montant du versement doit être positif';
  end if;

  insert into public.sale_payments (
    id, sale_id, amount, paid_at, note, method, installment_id, created_by
  ) values (
    p_id, p_sale_id, p_amount, coalesce(p_paid_at, now()), p_note,
    coalesce(p_method::public.payment_method, 'cash'),
    nullif(p_installment_id, ''), auth.uid()
  )
  on conflict (id) do update set
    amount = excluded.amount, paid_at = excluded.paid_at,
    note = excluded.note, method = excluded.method,
    installment_id = excluded.installment_id;

  perform public.log_activity('clients', 'versement.create', p_id,
    jsonb_build_object('saleId', p_sale_id, 'amount', p_amount, 'paidAt', p_paid_at));
end; $$;

-- « Modifier » un versement de l'historique
create or replace function public.update_versement(
  p_id      text,
  p_amount  numeric,
  p_paid_at timestamptz,
  p_note    text default null,
  p_method  text default 'cash'
) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (public.can('sales', 'edit') or public.can('clients', 'edit')) then
    raise exception 'Permission refusée : modification de versement' using errcode = '42501';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Le montant du versement doit être positif';
  end if;

  update public.sale_payments
     set amount  = p_amount,
         paid_at = coalesce(p_paid_at, paid_at),
         note    = p_note,
         method  = coalesce(p_method::public.payment_method, method)
   where id = p_id;

  perform public.log_activity('clients', 'versement.update', p_id,
    jsonb_build_object('amount', p_amount, 'paidAt', p_paid_at));
end; $$;

-- « Supprimer » un versement de l'historique
create or replace function public.delete_versement(p_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not (public.can('sales', 'delete') or public.can('clients', 'delete')) then
    raise exception 'Permission refusée : suppression de versement' using errcode = '42501';
  end if;
  delete from public.sale_payments where id = p_id;
  perform public.log_activity('clients', 'versement.delete', p_id, null);
end; $$;

-- « Activer la vente par facilité » sur une vente existante
create or replace function public.set_facility_plan(
  p_sale_id      text,
  p_months       int,
  p_down_payment numeric,
  p_start_date   date,
  p_installments jsonb            -- [{ id, number, dueDate, amount, note }]
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_inst jsonb;
begin
  perform public.require('sales', 'edit');

  insert into public.installment_plans (sale_id, enabled, months, down_payment, start_date)
  values (p_sale_id, true, p_months, coalesce(p_down_payment, 0), p_start_date)
  on conflict (sale_id) do update set
    enabled = true, months = excluded.months,
    down_payment = excluded.down_payment, start_date = excluded.start_date;

  delete from public.installments where sale_id = p_sale_id;
  for v_inst in select * from jsonb_array_elements(coalesce(p_installments, '[]'::jsonb))
  loop
    insert into public.installments (id, sale_id, number, due_date, amount, note)
    values (
      v_inst ->> 'id', p_sale_id,
      coalesce((v_inst ->> 'number')::int, 1),
      coalesce((v_inst ->> 'dueDate')::date, current_date),
      coalesce((v_inst ->> 'amount')::numeric, 0),
      v_inst ->> 'note'
    );
  end loop;

  perform public.log_activity('sales', 'facility.set', p_sale_id,
    jsonb_build_object('months', p_months, 'downPayment', p_down_payment));
end; $$;

create or replace function public.clear_facility_plan(p_sale_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require('sales', 'edit');
  delete from public.installments where sale_id = p_sale_id;
  delete from public.installment_plans where sale_id = p_sale_id;
  perform public.log_activity('sales', 'facility.clear', p_sale_id, null);
end; $$;

-- ---- 9.5 Achats : bouton « Nouvel achat » / « Payer la dette » -----------
create or replace function public.upsert_purchase(p_doc jsonb)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_id   text := p_doc ->> 'id';
  v_line jsonb;
  v_pay  jsonb;
  v_no   int := 0;
begin
  perform public.require('purchase', 'create');

  insert into public.purchases (
    id, reference, supplier_id, supplier_name, total, purchase_date, created_at
  ) values (
    v_id, coalesce(p_doc ->> 'reference', v_id),
    nullif(p_doc ->> 'supplierId', ''),
    coalesce(p_doc ->> 'supplierName', ''),
    coalesce((p_doc ->> 'total')::numeric, 0),
    coalesce((p_doc ->> 'date')::timestamptz, now()),
    coalesce((p_doc ->> 'createdAt')::timestamptz, now())
  )
  on conflict (id) do update set
    reference     = excluded.reference,
    supplier_id   = excluded.supplier_id,
    supplier_name = excluded.supplier_name,
    total         = excluded.total,
    purchase_date = excluded.purchase_date;

  delete from public.purchase_lines where purchase_id = v_id;
  for v_line in select * from jsonb_array_elements(coalesce(p_doc -> 'lines', '[]'::jsonb))
  loop
    v_no := v_no + 1;
    insert into public.purchase_lines (
      purchase_id, line_no, product_id, product_name, barcode, quantity,
      purchase_price, sale_price, min_quantity, has_expiration, expiration_date
    ) values (
      v_id, v_no,
      v_line ->> 'productId',
      coalesce(v_line ->> 'productName', ''),
      coalesce(v_line ->> 'barcode', ''),
      coalesce((v_line ->> 'quantity')::numeric, 0),
      coalesce((v_line ->> 'purchasePrice')::numeric, 0),
      coalesce((v_line ->> 'salePrice')::numeric, 0),
      coalesce((v_line ->> 'minQuantity')::numeric, 0),
      coalesce((v_line ->> 'hasExpiration')::boolean, false),
      nullif(v_line ->> 'expirationDate', '')::date
    );
  end loop;

  delete from public.purchase_payments where purchase_id = v_id;
  for v_pay in select * from jsonb_array_elements(coalesce(p_doc -> 'payments', '[]'::jsonb))
  loop
    insert into public.purchase_payments (id, purchase_id, amount, paid_at, note, method)
    values (
      v_pay ->> 'id', v_id,
      coalesce((v_pay ->> 'amount')::numeric, 0),
      coalesce((v_pay ->> 'date')::timestamptz, now()),
      v_pay ->> 'note',
      coalesce((v_pay ->> 'method')::public.payment_method, 'cash')
    )
    on conflict (id) do update set
      amount = excluded.amount, paid_at = excluded.paid_at, note = excluded.note;
  end loop;

  perform public.log_activity('purchase', 'upsert', v_id, p_doc);
end; $$;

create or replace function public.delete_purchase(p_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require('purchase', 'delete');
  delete from public.purchases where id = p_id;
  perform public.log_activity('purchase', 'delete', p_id, null);
end; $$;

-- ---- 9.6 Employés : fiche, acomptes, absences, paie ----------------------
create or replace function public.upsert_worker(p_doc jsonb)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_id  text := p_doc ->> 'id';
  v_row jsonb;
begin
  perform public.require('workers', 'create');

  insert into public.workers (
    id, full_name, birth_date, id_card, phone, role, has_salary, salary_type,
    salary_amount, has_account, email, username, permissions, start_date, active, created_at
  ) values (
    v_id,
    coalesce(p_doc ->> 'fullName', ''),
    nullif(p_doc ->> 'birthDate', '')::date,
    coalesce(p_doc ->> 'idCard', ''),
    coalesce(p_doc ->> 'phone', ''),
    coalesce(p_doc ->> 'role', ''),
    coalesce((p_doc ->> 'hasSalary')::boolean, false),
    coalesce((p_doc ->> 'salaryType')::public.salary_type, 'monthly'),
    coalesce((p_doc ->> 'salaryAmount')::numeric, 0),
    coalesce((p_doc ->> 'hasAccount')::boolean, false),
    coalesce(p_doc ->> 'email', ''),
    coalesce(p_doc ->> 'username', ''),
    coalesce(p_doc -> 'permissions', '{}'::jsonb),
    nullif(p_doc ->> 'startDate', '')::date,
    coalesce((p_doc ->> 'active')::boolean, true),
    coalesce((p_doc ->> 'createdAt')::timestamptz, now())
  )
  on conflict (id) do update set
    full_name     = excluded.full_name,
    birth_date    = excluded.birth_date,
    id_card       = excluded.id_card,
    phone         = excluded.phone,
    role          = excluded.role,
    has_salary    = excluded.has_salary,
    salary_type   = excluded.salary_type,
    salary_amount = excluded.salary_amount,
    has_account   = excluded.has_account,
    email         = excluded.email,
    username      = excluded.username,
    permissions   = excluded.permissions,
    start_date    = excluded.start_date,
    active        = excluded.active;

  if coalesce(p_doc ->> 'role', '') <> '' then
    insert into public.roles (name) values (p_doc ->> 'role') on conflict do nothing;
  end if;

  -- Les permissions de la fiche employé s'appliquent à son compte de connexion
  update public.app_users
     set permissions = coalesce(p_doc -> 'permissions', '{}'::jsonb),
         role        = coalesce(p_doc ->> 'role', role),
         full_name   = coalesce(p_doc ->> 'fullName', full_name),
         active      = coalesce((p_doc ->> 'active')::boolean, true)
   where worker_id = v_id;

  -- Acomptes
  delete from public.worker_advances where worker_id = v_id;
  for v_row in select * from jsonb_array_elements(coalesce(p_doc -> 'advances', '[]'::jsonb))
  loop
    insert into public.worker_advances (id, worker_id, advance_date, description, amount, deducted)
    values (v_row ->> 'id', v_id,
            coalesce((v_row ->> 'date')::timestamptz, now()),
            coalesce(v_row ->> 'description', ''),
            coalesce((v_row ->> 'amount')::numeric, 0),
            coalesce((v_row ->> 'deducted')::boolean, false));
  end loop;

  -- Absences
  delete from public.worker_absences where worker_id = v_id;
  for v_row in select * from jsonb_array_elements(coalesce(p_doc -> 'absences', '[]'::jsonb))
  loop
    insert into public.worker_absences (id, worker_id, absence_date, description, cost)
    values (v_row ->> 'id', v_id,
            coalesce((v_row ->> 'date')::timestamptz, now()),
            coalesce(v_row ->> 'description', ''),
            coalesce((v_row ->> 'cost')::numeric, 0));
  end loop;

  -- Paies
  delete from public.worker_payments where worker_id = v_id;
  for v_row in select * from jsonb_array_elements(coalesce(p_doc -> 'payments', '[]'::jsonb))
  loop
    insert into public.worker_payments (
      id, worker_id, period, base_salary, absences_deducted, advances_deducted, amount, paid_at, note
    ) values (
      v_row ->> 'id', v_id,
      coalesce(v_row ->> 'period', to_char(now(), 'YYYY-MM')),
      coalesce((v_row ->> 'baseSalary')::numeric, 0),
      coalesce((v_row ->> 'absencesDeducted')::numeric, 0),
      coalesce((v_row ->> 'advancesDeducted')::numeric, 0),
      coalesce((v_row ->> 'amount')::numeric, 0),
      coalesce((v_row ->> 'date')::timestamptz, now()),
      v_row ->> 'note'
    );
  end loop;

  perform public.log_activity('workers', 'upsert', v_id, null);
end; $$;

create or replace function public.delete_worker(p_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require('workers', 'delete');
  update public.app_users set active = false where worker_id = p_id;
  delete from public.workers where id = p_id;
  perform public.log_activity('workers', 'delete', p_id, null);
end; $$;

-- ---- 9.7 Dépenses & Caisse ----------------------------------------------
create or replace function public.upsert_expense(p_doc jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require('expenses', 'create');
  insert into public.expenses (id, name, description, amount, spent_at, created_at)
  values (p_doc ->> 'id', coalesce(p_doc ->> 'name', ''), coalesce(p_doc ->> 'description', ''),
          coalesce((p_doc ->> 'amount')::numeric, 0),
          coalesce((p_doc ->> 'date')::timestamptz, now()),
          coalesce((p_doc ->> 'createdAt')::timestamptz, now()))
  on conflict (id) do update set
    name = excluded.name, description = excluded.description,
    amount = excluded.amount, spent_at = excluded.spent_at;
  perform public.log_activity('expenses', 'upsert', p_doc ->> 'id', p_doc);
end; $$;

create or replace function public.delete_expense(p_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require('expenses', 'delete');
  delete from public.expenses where id = p_id;
  perform public.log_activity('expenses', 'delete', p_id, null);
end; $$;

create or replace function public.upsert_caisse_transaction(p_doc jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require('caisse', 'create');
  insert into public.caisse_transactions (id, type, amount, description, tx_date, created_at)
  values (p_doc ->> 'id',
          coalesce((p_doc ->> 'type')::public.caisse_type, 'deposit'),
          coalesce((p_doc ->> 'amount')::numeric, 0),
          coalesce(p_doc ->> 'description', ''),
          coalesce((p_doc ->> 'date')::timestamptz, now()),
          coalesce((p_doc ->> 'createdAt')::timestamptz, now()))
  on conflict (id) do update set
    type = excluded.type, amount = excluded.amount,
    description = excluded.description, tx_date = excluded.tx_date;
  perform public.log_activity('caisse', 'upsert', p_doc ->> 'id', p_doc);
end; $$;

create or replace function public.delete_caisse_transaction(p_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require('caisse', 'delete');
  delete from public.caisse_transactions where id = p_id;
  perform public.log_activity('caisse', 'delete', p_id, null);
end; $$;

-- ---- 9.8 Paramètres du magasin ------------------------------------------
create or replace function public.save_store_settings(p_doc jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require('settings', 'edit');
  insert into public.store_settings (
    id, logo, name, description, email, phone, address, nif, nis, article, rc, currency
  ) values (
    1,
    coalesce(p_doc ->> 'logo', ''),        coalesce(p_doc ->> 'name', 'ElectroPro'),
    coalesce(p_doc ->> 'description', ''), coalesce(p_doc ->> 'email', ''),
    coalesce(p_doc ->> 'phone', ''),       coalesce(p_doc ->> 'address', ''),
    coalesce(p_doc ->> 'nif', ''),         coalesce(p_doc ->> 'nis', ''),
    coalesce(p_doc ->> 'article', ''),     coalesce(p_doc ->> 'rc', ''),
    coalesce(p_doc ->> 'currency', 'DA')
  )
  on conflict (id) do update set
    logo = excluded.logo, name = excluded.name, description = excluded.description,
    email = excluded.email, phone = excluded.phone, address = excluded.address,
    nif = excluded.nif, nis = excluded.nis, article = excluded.article,
    rc = excluded.rc, currency = excluded.currency;
end; $$;


-- ============================================================================
-- 10. CRÉATION DES COMPTES DE CONNEXION
--     Insère l'utilisateur dans la table d'authentification Supabase
--     (auth.users + auth.identities) et son profil dans public.app_users.
--     Le compte est confirmé d'office : il peut se connecter immédiatement.
--
--     Règle d'accès : n'importe qui peut créer le PREMIER administrateur
--     (amorçage depuis la page de connexion) ; ensuite seul un administrateur
--     connecté peut créer des comptes (page « Employés »).
-- ============================================================================

create or replace function public.create_app_account(
  p_email       text,
  p_password    text,
  p_full_name   text,
  p_username    text,
  p_role        text    default 'Employé',
  p_permissions jsonb   default '{}'::jsonb,
  p_is_admin    boolean default false,
  p_worker_id   text    default null
) returns uuid
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_uid      uuid;
  v_existing uuid;
  v_email    text := lower(trim(p_email));
  v_username text := lower(trim(coalesce(nullif(p_username, ''), split_part(v_email, '@', 1))));
  -- NULL lorsqu'on exécute ce script directement dans l'éditeur SQL Supabase,
  -- renseigné pour tout appel venant de l'application (PostgREST).
  v_via_api  boolean := current_setting('request.jwt.claims', true) is not null;
begin
  if v_email is null or v_email = '' then
    raise exception 'Un e-mail est obligatoire pour créer un compte';
  end if;
  if p_password is null or length(p_password) < 6 then
    raise exception 'Le mot de passe doit contenir au moins 6 caractères';
  end if;

  -- Amorçage : le premier administrateur peut être créé sans session. Ensuite,
  -- seul un administrateur connecté peut provisionner un compte depuis l'app.
  if v_via_api and public.admin_exists() and not public.is_admin() then
    raise exception 'Seul un administrateur peut créer un compte de connexion'
      using errcode = '42501';
  end if;

  select id into v_existing from auth.users where lower(email) = v_email;

  if v_existing is null then
    v_uid := extensions.gen_random_uuid();

    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000',
      v_uid, 'authenticated', 'authenticated', v_email,
      extensions.crypt(p_password, extensions.gen_salt('bf')),
      now(),
      jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
      jsonb_build_object('full_name', p_full_name, 'username', v_username, 'role', p_role),
      now(), now(), '', '', '', ''
    );

    insert into auth.identities (
      id, provider_id, user_id, identity_data, provider,
      last_sign_in_at, created_at, updated_at
    ) values (
      extensions.gen_random_uuid(), v_uid::text, v_uid,
      jsonb_build_object(
        'sub', v_uid::text, 'email', v_email,
        'email_verified', true, 'phone_verified', false
      ),
      'email', now(), now(), now()
    );
  else
    v_uid := v_existing;
    -- Compte déjà présent : on met le mot de passe à jour
    update auth.users
       set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')),
           email_confirmed_at = coalesce(email_confirmed_at, now()),
           updated_at         = now()
     where id = v_uid;
  end if;

  insert into public.app_users (
    id, full_name, username, email, role, permissions, is_admin, worker_id, active
  ) values (
    v_uid, p_full_name, v_username, v_email, p_role,
    case when p_is_admin then '"ALL"'::jsonb else coalesce(p_permissions, '{}'::jsonb) end,
    p_is_admin, p_worker_id, true
  )
  on conflict (id) do update set
    full_name   = excluded.full_name,
    username    = excluded.username,
    email       = excluded.email,
    role        = excluded.role,
    permissions = excluded.permissions,
    is_admin    = excluded.is_admin,
    worker_id   = coalesce(excluded.worker_id, public.app_users.worker_id),
    active      = true;

  return v_uid;
end;
$$;

-- Droits d'exécution : la page de connexion est appelée avant toute session.
grant execute on function public.resolve_login_email(text) to anon, authenticated;
grant execute on function public.admin_exists()            to anon, authenticated;
grant execute on function public.create_app_account(text, text, text, text, text, jsonb, boolean, text)
  to anon, authenticated;
grant execute on function public.can(text, text)           to authenticated;
grant execute on function public.is_admin()                to authenticated;

grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;


-- ============================================================================
-- 11. DONNÉES INITIALES
--     · paramètres du magasin
--     · référentiels catégories / marques / rôles (électroménager)
--     · COMPTE ADMINISTRATEUR + COMPTES EMPLOYÉS (connexion directe)
-- ============================================================================

insert into public.store_settings (id, name, description, currency)
values (1, 'ElectroPro', 'Vente et service d''électroménager — Tlemcen', 'DA')
on conflict (id) do nothing;

insert into public.categories (name) values
  ('Réfrigération'), ('Lavage'), ('Cuisson'), ('Climatisation'),
  ('Petit électroménager'), ('Audio & Vidéo'), ('Chauffage'), ('Aspiration')
on conflict do nothing;

insert into public.brands (name) values
  ('Condor'), ('Iris'), ('Brandt'), ('Samsung'), ('LG'), ('Beko'),
  ('Geant'), ('Cristor'), ('Bosch'), ('Whirlpool')
on conflict do nothing;

insert into public.roles (name) values
  ('Administrateur'), ('Caissier'), ('Vendeur'), ('Magasinier'),
  ('Technicien SAV'), ('Livreur')
on conflict do nothing;

-- ----------------------------------------------------------------------------
-- 11.1 COMPTE ADMINISTRATEUR
--      Identifiants : admin@electropro.dz  /  ElectroPro@2026
--      (également connectable avec le nom d'utilisateur « admin »)
--      ⚠️  Changez ce mot de passe depuis Paramètres → Mon Compte.
-- ----------------------------------------------------------------------------
select public.create_app_account(
  'admin@electropro.dz',
  'ElectroPro@2026',
  'Administrateur ElectroPro',
  'admin',
  'Administrateur',
  '"ALL"'::jsonb,
  true,
  null
);

-- ----------------------------------------------------------------------------
-- 11.2 COMPTES EMPLOYÉS — chacun avec ses permissions par module/action
-- ----------------------------------------------------------------------------

-- Caissier — encaissement, ventes et suivi des versements clients
insert into public.workers (id, full_name, role, phone, has_salary, salary_type,
                            salary_amount, has_account, email, username, permissions,
                            start_date, active)
values ('w-caissier', 'Caissier ElectroPro', 'Caissier', '', true, 'monthly', 40000,
        true, 'caissier@electropro.dz', 'caissier',
        jsonb_build_object(
          'dashboard', jsonb_build_object('enabled', true,  'actions', jsonb_build_array('view')),
          'pos',       jsonb_build_object('enabled', true,  'actions', jsonb_build_array('view','create','print')),
          'sales',     jsonb_build_object('enabled', true,  'actions', jsonb_build_array('view','print','pay')),
          'clients',   jsonb_build_object('enabled', true,  'actions', jsonb_build_array('view','create','edit','print','pay')),
          'caisse',    jsonb_build_object('enabled', true,  'actions', jsonb_build_array('view'))
        ),
        current_date, true)
on conflict (id) do nothing;

select public.create_app_account(
  'caissier@electropro.dz', 'Caisse@2026', 'Caissier ElectroPro', 'caissier', 'Caissier',
  (select permissions from public.workers where id = 'w-caissier'),
  false, 'w-caissier'
);

-- Vendeur — conseil client, ventes et consultation du stock
insert into public.workers (id, full_name, role, phone, has_salary, salary_type,
                            salary_amount, has_account, email, username, permissions,
                            start_date, active)
values ('w-vendeur', 'Vendeur ElectroPro', 'Vendeur', '', true, 'monthly', 38000,
        true, 'vendeur@electropro.dz', 'vendeur',
        jsonb_build_object(
          'dashboard', jsonb_build_object('enabled', true, 'actions', jsonb_build_array('view')),
          'stock',     jsonb_build_object('enabled', true, 'actions', jsonb_build_array('view')),
          'pos',       jsonb_build_object('enabled', true, 'actions', jsonb_build_array('view','create','print')),
          'sales',     jsonb_build_object('enabled', true, 'actions', jsonb_build_array('view','print')),
          'clients',   jsonb_build_object('enabled', true, 'actions', jsonb_build_array('view','create','edit'))
        ),
        current_date, true)
on conflict (id) do nothing;

select public.create_app_account(
  'vendeur@electropro.dz', 'Vente@2026', 'Vendeur ElectroPro', 'vendeur', 'Vendeur',
  (select permissions from public.workers where id = 'w-vendeur'),
  false, 'w-vendeur'
);

-- Magasinier — réception marchandise, stock et fournisseurs
insert into public.workers (id, full_name, role, phone, has_salary, salary_type,
                            salary_amount, has_account, email, username, permissions,
                            start_date, active)
values ('w-magasinier', 'Magasinier ElectroPro', 'Magasinier', '', true, 'monthly', 42000,
        true, 'magasinier@electropro.dz', 'magasinier',
        jsonb_build_object(
          'dashboard', jsonb_build_object('enabled', true, 'actions', jsonb_build_array('view')),
          'stock',     jsonb_build_object('enabled', true, 'actions', jsonb_build_array('view','create','edit','delete','print')),
          'purchase',  jsonb_build_object('enabled', true, 'actions', jsonb_build_array('view','create','edit','print','pay')),
          'suppliers', jsonb_build_object('enabled', true, 'actions', jsonb_build_array('view','create','edit'))
        ),
        current_date, true)
on conflict (id) do nothing;

select public.create_app_account(
  'magasinier@electropro.dz', 'Stock@2026', 'Magasinier ElectroPro', 'magasinier', 'Magasinier',
  (select permissions from public.workers where id = 'w-magasinier'),
  false, 'w-magasinier'
);


-- ============================================================================
-- 12. CORRESPONDANCE INTERFACE → BASE DE DONNÉES
-- ----------------------------------------------------------------------------
--  ÉCRAN / BOUTON                     LECTURE                 ÉCRITURE (RPC)
--  ------------------------------------------------------------------------
--  Login → Se connecter               resolve_login_email     auth.signInWithPassword
--  Login → Créer compte Admin         admin_exists            create_app_account
--  Tableau de bord (KPI)              v_dashboard_kpis        —
--  Tableau de bord → alertes stock    v_stock_alerts          —
--  Tableau de bord → alertes péremp.  v_expiry_alerts         —
--  Tableau de bord → ALERTES PAIEMENT v_installment_alerts    —
--  Tableau de bord → graphiques       v_monthly_revenue,
--                                     v_top_products          —
--  Stock → Nouveau / Modifier         v_products              upsert_product
--  Stock → Supprimer                  —                       delete_product
--  Stock → nouvelle marque/catégorie  v_brands, v_categories  upsert_brand / upsert_category
--  Achats → Nouvel achat              v_purchases_full        upsert_purchase
--  Achats → Payer la dette            v_purchases_full        upsert_purchase
--  Achats → Supprimer                 —                       delete_purchase
--  Point de Vente → Valider la vente  v_products              upsert_sale (+ upsert_product)
--  POS → « Vente par facilité »       —                       upsert_sale (bloc facility)
--  Ventes → Modifier / Supprimer      v_sales_full            upsert_sale / delete_sale
--  Ventes → Payer                     v_sales_full            record_versement
--  Clients → Nouveau / Modifier       v_clients               upsert_client
--  Clients → Supprimer                —                       delete_client
--  Clients → PAIEMENTS (bouton)       v_client_balances,
--                                     v_sales_full            —
--  Clients → Nouveau versement        —                       record_versement
--  Clients → Modifier versement       —                       update_versement
--  Clients → Supprimer versement      —                       delete_versement
--  Clients → Imprimer l'historique    v_sales_full            —
--  Clients → activer/éditer facilité  v_installments          set_facility_plan /
--                                                             clear_facility_plan
--  Fournisseurs → CRUD                v_suppliers             upsert_supplier / delete_supplier
--  Employés → Nouveau / Modifier      v_workers_full          upsert_worker
--  Employés → Compte de connexion     —                       create_app_account
--  Employés → Permissions             v_workers_full          upsert_worker
--  Employés → Acompte/Absence/Paie    v_workers_full          upsert_worker
--  Employés → Supprimer               —                       delete_worker
--  Dépenses → CRUD                    v_expenses              upsert_expense / delete_expense
--  Caisse → Dépôt / Retrait           v_caisse_transactions   upsert_caisse_transaction
--  Caisse → Modifier / Supprimer      —                       upsert_/delete_caisse_transaction
--  Caisse → patrimoine du magasin     v_store_wealth          —
--  Rapports → Générer / Imprimer      v_monthly_revenue,
--                                     v_category_analysis,
--                                     v_top_products          —
--  Paramètres → Informations magasin  v_store_settings        save_store_settings
--  Paramètres → Mon compte            v_app_users             (app_users update)
--  Journal des actions                activity_log            log_activity
-- ============================================================================

-- Fin du script ElectroPro.
