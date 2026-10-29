-- WOD Builder — esquema inicial (PoC)
-- Ver docs/03-modelo-de-datos.md

create extension if not exists "pgcrypto";
create extension if not exists "unaccent";

-- ---------- Utilidades ----------

create or replace function public.slugify(txt text)
returns text language sql immutable as $$
  select trim(both '-' from regexp_replace(lower(unaccent(txt)), '[^a-z0-9]+', '-', 'g'));
$$;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------- Perfiles ----------

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  avatar_url text,
  sex text check (sex in ('m', 'f')),
  default_level text not null default 'fun' check (default_level in ('sta', 'fun', 'fit', 'eli')),
  is_coach boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_coach()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_coach from public.profiles where id = auth.uid()), false);
$$;

-- ---------- Biblioteca ----------

create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  aliases text[] not null default '{}',
  type text not null check (type in (
    'halterofilia', 'fuerza', 'gimnastico', 'core', 'monoestructural',
    'kettlebell', 'mancuerna', 'balon_otros', 'isometrico', 'movilidad'
  )),
  body_zone text not null check (body_zone in (
    'piernas', 'cadera_gluteos', 'espalda', 'pecho', 'hombros',
    'brazos', 'abdomen', 'cuerpo_completo', 'cardio'
  )),
  implement text not null default 'ninguno',
  uses_barbell boolean not null default false,
  video_url text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index exercises_zone_idx on public.exercises (body_zone);
create index exercises_type_idx on public.exercises (type);

create table public.accessories (
  slug text primary key,
  name text not null,
  kind text not null check (kind in ('personal', 'box')),
  purpose text
);

create table public.exercise_accessories (
  exercise_id uuid not null references public.exercises(id) on delete cascade,
  accessory_slug text not null references public.accessories(slug) on delete cascade,
  primary key (exercise_id, accessory_slug)
);

-- ---------- WODs ----------

create table public.wods (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  slug text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
  name text not null,
  wod_date date,
  status text not null default 'draft' check (status in ('draft', 'published')),
  doc jsonb not null,
  total_duration_s integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);

create index wods_author_idx on public.wods (author_id);
create trigger wods_updated_at before update on public.wods
  for each row execute function public.set_updated_at();

-- ---------- Sesiones y pesos ----------

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  wod_id uuid not null references public.wods(id) on delete cascade,
  athlete_id uuid not null references public.profiles(id) on delete cascade,
  level text not null check (level in ('sta', 'fun', 'fit', 'eli')),
  status text not null default 'in_progress' check (status in ('in_progress', 'finished', 'abandoned')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  wod_snapshot jsonb not null, -- copia del doc al iniciar
  result jsonb,                 -- SessionResultDoc
  created_at timestamptz not null default now()
);

create index sessions_athlete_idx on public.sessions (athlete_id, started_at desc);

create table public.weight_logs (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  athlete_id uuid not null references public.profiles(id) on delete cascade,
  exercise_id uuid references public.exercises(id) on delete set null,
  block_id text not null,
  part_id text not null,
  item_id text not null,
  round_index integer, -- null = mismo peso toda la parte
  weight numeric(6,2) not null check (weight >= 0),
  unit text not null check (unit in ('kg', 'lb')),
  created_at timestamptz not null default now()
);

create index weight_logs_last_idx on public.weight_logs (athlete_id, exercise_id, created_at desc);

-- ---------- RLS ----------

alter table public.profiles enable row level security;
alter table public.exercises enable row level security;
alter table public.accessories enable row level security;
alter table public.exercise_accessories enable row level security;
alter table public.wods enable row level security;
alter table public.sessions enable row level security;
alter table public.weight_logs enable row level security;

-- Perfiles: cualquier usuario autenticado ve perfiles (búsqueda de compañero futura); cada uno edita el suyo.
create policy profiles_select on public.profiles for select to authenticated using (true);
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid() and is_coach = (select p.is_coach from public.profiles p where p.id = auth.uid()));

-- Biblioteca: lectura pública; los coaches agregan ejercicios.
create policy exercises_select on public.exercises for select using (true);
create policy exercises_insert on public.exercises for insert to authenticated
  with check (public.is_coach() and created_by = auth.uid());
create policy accessories_select on public.accessories for select using (true);
create policy exercise_accessories_select on public.exercise_accessories for select using (true);
create policy exercise_accessories_insert on public.exercise_accessories for insert to authenticated
  with check (public.is_coach());

-- WODs: publicados visibles para todos (enlace abierto); borradores solo para su autor.
create policy wods_select on public.wods for select
  using (status = 'published' or author_id = auth.uid());
create policy wods_insert on public.wods for insert to authenticated
  with check (author_id = auth.uid() and public.is_coach());
create policy wods_update on public.wods for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy wods_delete on public.wods for delete to authenticated
  using (author_id = auth.uid());

-- Sesiones y pesos: solo el propio atleta.
create policy sessions_all on public.sessions for all to authenticated
  using (athlete_id = auth.uid()) with check (athlete_id = auth.uid());
create policy weight_logs_all on public.weight_logs for all to authenticated
  using (athlete_id = auth.uid()) with check (athlete_id = auth.uid());

-- ---------- Vista: último peso por ejercicio (RF-71) ----------

create or replace view public.last_weights with (security_invoker = true) as
select distinct on (athlete_id, exercise_id)
  athlete_id, exercise_id, weight, unit, created_at
from public.weight_logs
where exercise_id is not null
order by athlete_id, exercise_id, created_at desc;
