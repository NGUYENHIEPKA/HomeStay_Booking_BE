-- ============================================================================
-- Machine-to-machine booking API: idempotency bền vững và tạo booking nguyên tử.
-- File này chỉ được áp dụng theo quy trình migration của dự án.
-- ============================================================================

create table public.integration_booking_idempotency (
  idempotency_key text primary key,
  payload_hash text not null,
  booking_id uuid references public.bookings (id) on delete restrict,
  created_at timestamptz not null default now()
);

alter table public.integration_booking_idempotency enable row level security;

comment on table public.integration_booking_idempotency is
  'Khoá idempotency bền vững cho API booking machine-to-machine';

create or replace function public.create_integration_booking(
  p_idempotency_key text,
  p_payload_hash text,
  p_guest_name text,
  p_phone text,
  p_check_in date,
  p_check_out date,
  p_deposit numeric,
  p_agreed_price numeric,
  p_adults integer,
  p_children integer,
  p_unit_ids uuid[],
  p_note text
)
returns table (booking_id uuid, idempotent_replay boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  existing_hash text;
  existing_booking_id uuid;
  new_booking_id uuid;
begin
  -- ON CONFLICT chờ transaction đang claim cùng key hoàn tất. Mọi thay đổi
  -- phía dưới cùng nằm trong transaction của một RPC call.
  insert into public.integration_booking_idempotency (idempotency_key, payload_hash)
  values (p_idempotency_key, p_payload_hash)
  on conflict (idempotency_key) do nothing
  returning idempotency_key into existing_hash;

  if existing_hash is null then
    select payload_hash, booking_id
      into existing_hash, existing_booking_id
      from public.integration_booking_idempotency
     where idempotency_key = p_idempotency_key;

    if existing_hash is distinct from p_payload_hash then
      raise exception using
        errcode = 'P0001',
        message = 'integration_idempotency_payload_conflict';
    end if;

    if existing_booking_id is null then
      raise exception using
        errcode = 'P0001',
        message = 'integration_idempotency_result_missing';
    end if;

    return query select existing_booking_id, true;
    return;
  end if;

  new_booking_id := gen_random_uuid();

  insert into public.bookings (
    id,
    guest_name,
    phone,
    check_in,
    check_out,
    deposit,
    agreed_price,
    adults,
    children,
    source_id,
    note,
    status
  )
  values (
    new_booking_id,
    p_guest_name,
    p_phone,
    p_check_in,
    p_check_out,
    p_deposit,
    p_agreed_price,
    p_adults,
    p_children,
    null,
    p_note,
    'unconfirmed'
  );

  insert into public.booking_units (booking_id, unit_id)
  select new_booking_id, requested_unit.unit_id
    from unnest(p_unit_ids) as requested_unit(unit_id);

  update public.integration_booking_idempotency
     set booking_id = new_booking_id
   where idempotency_key = p_idempotency_key;

  return query select new_booking_id, false;
end;
$$;

revoke all on function public.create_integration_booking(
  text, text, text, text, date, date, numeric, numeric, integer, integer, uuid[], text
) from public;
grant execute on function public.create_integration_booking(
  text, text, text, text, date, date, numeric, numeric, integer, integer, uuid[], text
) to service_role;
