-- FOOD CART connected workflow upgrade
-- Apply ONLY to the existing Food Cart Supabase project, after schema.sql.
-- Additive and data-preserving: no tables or existing records are dropped.

-- Protect role, username, active status and duty from self-service profile updates.
create or replace function public.fc_protect_profile_privileges()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null and not public.fc_is_admin() then
    if new.role is distinct from old.role
       or new.is_active is distinct from old.is_active
       or new.username is distinct from old.username
       or new.is_on_duty is distinct from old.is_on_duty then
      raise exception 'Only an administrator can change role, username, account status or duty';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists fc_profile_privilege_guard on public.profiles;
create trigger fc_profile_privilege_guard
before update on public.profiles
for each row execute function public.fc_protect_profile_privileges();

-- Stock movement now changes the actual inventory balance atomically.
create or replace function public.fc_apply_stock_movement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current numeric(12,3);
  v_next numeric(12,3);
begin
  select quantity into v_current
  from public.inventory_items
  where id = new.inventory_item_id
  for update;

  if not found then
    raise exception 'Inventory item not found';
  end if;

  if new.movement_type in ('in','return') then
    v_next := v_current + new.quantity;
  elsif new.movement_type in ('out','wastage') then
    v_next := v_current - new.quantity;
  else
    raise exception 'Use stock in, stock out, wastage or return for a quantity movement';
  end if;

  if v_next < 0 then
    raise exception 'Insufficient stock. Available quantity: %', v_current;
  end if;

  update public.inventory_items set quantity = v_next
  where id = new.inventory_item_id;
  return new;
end;
$$;

drop trigger if exists fc_stock_movement_apply on public.stock_movements;
create trigger fc_stock_movement_apply
before insert on public.stock_movements
for each row execute function public.fc_apply_stock_movement();

-- Server-side order creation: validates menu availability and calculates prices
-- from the database instead of trusting prices or totals sent by the browser.
create or replace function public.fc_place_order(
  p_delivery_method text,
  p_delivery_address text,
  p_location_url text,
  p_payment_method text,
  p_items jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid;
  v_item_count integer;
  v_total numeric(12,2);
  v_currency text;
  v_currency_max text;
begin
  if auth.uid() is null or public.fc_role() <> 'customer' then
    raise exception 'A signed-in customer account is required';
  end if;
  if p_delivery_method not in ('delivery','pickup') then
    raise exception 'Invalid delivery method';
  end if;
  if p_delivery_method = 'delivery' and coalesce(trim(p_delivery_address),'') = '' then
    raise exception 'Delivery address is required';
  end if;
  if p_payment_method not in ('cash','online') then
    raise exception 'Invalid payment method';
  end if;
  if p_items is null or jsonb_typeof(p_items) is distinct from 'array'
     or jsonb_array_length(p_items) < 1
     or jsonb_array_length(p_items) > 50 then
    raise exception 'Cart must contain between 1 and 50 items';
  end if;

  with requested as (
    select (item->>'id')::uuid as menu_item_id,
           (item->>'qty')::numeric as quantity
    from jsonb_array_elements(p_items) as items(item)
  ),
  priced as (
    select mi.id, mi.name, mi.price, mi.currency, r.quantity,
           (mi.price * r.quantity) as line_total
    from requested r
    join public.menu_items mi on mi.id = r.menu_item_id
    where mi.available = true and r.quantity > 0 and r.quantity <= 999
  )
  select count(*), coalesce(sum(line_total),0), min(currency), max(currency)
  into v_item_count, v_total, v_currency, v_currency_max
  from priced;

  if v_item_count <> jsonb_array_length(p_items) then
    raise exception 'One or more menu items are unavailable or have an invalid quantity';
  end if;
  if v_currency is distinct from v_currency_max then
    raise exception 'Cart items must use the same currency';
  end if;

  insert into public.orders(
    customer_id, status, delivery_method, delivery_address, location_url,
    payment_method, payment_status, total, currency
  )
  values(
    auth.uid(), 'pending_admin', p_delivery_method,
    case when p_delivery_method='delivery' then trim(p_delivery_address) else null end,
    nullif(trim(coalesce(p_location_url,'')),''),
    p_payment_method, 'pending', v_total, coalesce(v_currency,'NPR')
  )
  returning id into v_order_id;

  insert into public.order_items(order_id,menu_item_id,item_name,quantity,unit_price,line_total)
  select v_order_id, mi.id, mi.name, r.quantity, mi.price, mi.price*r.quantity
  from jsonb_array_elements(p_items) as items(item)
  cross join lateral (
    select (item->>'id')::uuid as menu_item_id,
           (item->>'qty')::numeric as quantity
  ) r
  join public.menu_items mi on mi.id=r.menu_item_id and mi.available=true;

  return v_order_id;
end;
$$;

revoke insert on table public.orders, public.order_items from authenticated;
revoke all on function public.fc_place_order(text,text,text,text,jsonb) from public;
grant execute on function public.fc_place_order(text,text,text,text,jsonb) to authenticated;

-- Notify Admin for new orders and the customer/assigned staff when status or
-- assignment changes. Notifications are inserted by this trusted trigger.
create or replace function public.fc_notify_order_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text;
  v_body text;
begin
  if tg_op = 'INSERT' then
    insert into public.notifications(user_id,title,body)
    select p.id, 'New Food Cart order',
           'Order #' || new.order_number::text || ' is waiting for Admin approval.'
    from public.profiles p
    where p.role='admin' and p.is_active=true;
    return new;
  end if;

  if new.status is not distinct from old.status
     and new.cook_id is not distinct from old.cook_id
     and new.porter_id is not distinct from old.porter_id then
    return new;
  end if;

  v_title := case
    when new.status is distinct from old.status then 'Order status updated'
    else 'Order assignment updated'
  end;
  v_body := 'Order #' || new.order_number::text || ' is now ' ||
    replace(new.status::text,'_',' ') || '.';

  insert into public.notifications(user_id,title,body)
  select distinct recipient.user_id, v_title, v_body
  from unnest(array[new.customer_id,new.cook_id,new.porter_id]) as recipient(user_id)
  where recipient.user_id is not null;

  return new;
end;
$$;

drop trigger if exists fc_order_notifications on public.orders;
create trigger fc_order_notifications
after insert or update on public.orders
for each row execute function public.fc_notify_order_event();

create index if not exists fc_notifications_user_created_idx
  on public.notifications(user_id, created_at desc);
create index if not exists fc_orders_customer_created_idx
  on public.orders(customer_id, created_at desc);

-- Enable live database events used by the app. Existing publication/table
-- memberships are checked first, so this can safely be run more than once.
do $$
declare
  v_table text;
begin
  if exists (select 1 from pg_publication where pubname='supabase_realtime') then
    foreach v_table in array array[
      'orders','order_items','profiles','messages','notifications',
      'conversations','conversation_members','inventory_items','stock_movements'
    ] loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname='supabase_realtime'
          and schemaname='public'
          and tablename=v_table
      ) then
        execute format('alter publication supabase_realtime add table public.%I',v_table);
      end if;
    end loop;
  end if;
end;
$$;

comment on function public.fc_place_order(text,text,text,text,jsonb) is
'Validates customer order contents and calculates all prices on the server in one transaction.';
comment on function public.fc_apply_stock_movement() is
'Applies every stock movement to inventory balance and prevents negative stock.';
comment on function public.fc_notify_order_event() is
'Creates recipient notifications for new orders, order status changes and staff assignments.';
