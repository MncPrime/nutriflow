-- Tema visual do app, definido pelo fornecedor no painel do admin.
-- Fica fora de business_configs porque aquela tabela não é lida por anon.
-- O tema é público (só aparência); apenas administradores gravam.

create table if not exists public.business_themes (
  business_id uuid primary key,
  theme jsonb not null
    check (jsonb_typeof(theme) = 'object' and octet_length(theme::text) <= 4096),
  updated_at timestamptz not null default now(),
  -- preenchida por private.touch_updated_at()
  updated_by uuid references auth.users (id) on delete set null
);

drop trigger if exists business_themes_touch_updated_at on public.business_themes;
create trigger business_themes_touch_updated_at
before update on public.business_themes
for each row execute function private.touch_updated_at();

alter table public.business_themes enable row level security;

drop policy if exists "Anyone can read the business theme" on public.business_themes;
create policy "Anyone can read the business theme"
on public.business_themes for select
to anon, authenticated
using (true);

drop policy if exists "Admins can manage the business theme" on public.business_themes;
create policy "Admins can manage the business theme"
on public.business_themes for all
to authenticated
using (public.is_nutriflow_admin())
with check (public.is_nutriflow_admin());

revoke all on public.business_themes from anon, authenticated;
-- sem updated_by: o id do administrador não é público
grant select (business_id, theme, updated_at) on public.business_themes to anon;
grant select, insert, update, delete on public.business_themes to authenticated;
