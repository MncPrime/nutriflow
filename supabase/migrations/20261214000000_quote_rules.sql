-- Regra de preço e pedido: margem de segurança, validade do orçamento e sinal,
-- mais a data da última alteração de preço de cada alimento.

alter table public.business_configs
  add column safety_margin_percent numeric(7, 4) not null default 0
    check (safety_margin_percent >= 0 and safety_margin_percent <= 50),
  add column quote_validity_days integer not null default 3
    check (quote_validity_days between 1 and 30),
  add column deposit_percent numeric(7, 4) not null default 0
    check (deposit_percent >= 0 and deposit_percent <= 100);

alter table public.foods
  add column price_updated_at timestamptz;

update public.foods
  set price_updated_at = updated_at
  where price_per_purchase_unit is not null;

create or replace function private.touch_food_price_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.price_per_purchase_unit is not null then
      new.price_updated_at := now();
    end if;
  elsif new.price_per_purchase_unit is distinct from old.price_per_purchase_unit then
    new.price_updated_at := case when new.price_per_purchase_unit is null then null else now() end;
  else
    new.price_updated_at := old.price_updated_at;
  end if;
  return new;
end;
$$;

create trigger foods_touch_price_updated_at
before insert or update on public.foods
for each row execute function private.touch_food_price_updated_at();

-- price_updated_at não é concedida a anon: os grants de foods são por coluna
-- (ver 20261002030000_protect_public_prices.sql) e continuam como estão.
