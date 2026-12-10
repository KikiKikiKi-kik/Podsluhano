-- ============================================================
-- Подслушка: схема базы данных
-- Вставь целиком в Supabase -> SQL Editor -> Run
-- ============================================================

-- Профили (имя, фамилия, класс; флаги админа и бана)
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  first_name  text not null default '',
  last_name   text not null default '',
  class_name  text,
  is_admin    boolean not null default false,
  is_banned   boolean not null default false,
  created_at  timestamptz not null default now()
);

-- Опубликованные посты (их видят все)
-- author_name = null  -> пост анонимный
create table public.posts (
  id          bigint generated always as identity primary key,
  content     text not null check (char_length(content) between 1 and 2000),
  author_name text,
  created_at  timestamptz not null default now()
);

-- Заявки: то, что люди пишут админу
create table public.submissions (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  content     text not null check (char_length(content) between 1 and 1000),
  status      text not null default 'new' check (status in ('new', 'published', 'rejected')),
  created_at  timestamptz not null default now()
);

alter table public.profiles    enable row level security;
alter table public.posts       enable row level security;
alter table public.submissions enable row level security;

-- Вспомогательные функции
create or replace function public.is_admin()
returns boolean language sql security definer set search_path = public stable as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.is_banned()
returns boolean language sql security definer set search_path = public stable as $$
  select coalesce((select is_banned from public.profiles where id = auth.uid()), false)
$$;

-- Бан / разбан (только для админа)
create or replace function public.set_ban(target uuid, banned boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Нет прав';
  end if;
  update public.profiles set is_banned = banned where id = target and is_admin = false;
end;
$$;

-- Автоматически создаём профиль при регистрации
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, first_name, last_name, class_name)
  values (
    new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data->>'first_name'), ''), ''), 50),
    left(coalesce(nullif(trim(new.raw_user_meta_data->>'last_name'), ''), ''), 50),
    left(nullif(trim(new.raw_user_meta_data->>'class_name'), ''), 10)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Права на колонки: пользователь может менять только имя/фамилию/класс,
-- но не is_admin и не is_banned
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (first_name, last_name, class_name) on public.profiles to authenticated;

-- Политики
create policy "profiles_select" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "posts_read" on public.posts
  for select to anon, authenticated using (true);

create policy "posts_admin_write" on public.posts
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "submissions_insert" on public.submissions
  for insert to authenticated
  with check (user_id = auth.uid() and not public.is_banned());

create policy "submissions_select" on public.submissions
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy "submissions_admin_update" on public.submissions
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "submissions_admin_delete" on public.submissions
  for delete to authenticated using (public.is_admin());

-- ============================================================
-- ПОСЛЕ регистрации на сайте сделай себя админом.
-- Замени почту на свою и выполни отдельно:
--
-- update public.profiles set is_admin = true
-- where id = (select id from auth.users where email = 'ТВОЯ@ПОЧТА');
-- ============================================================
