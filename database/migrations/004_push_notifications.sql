-- ============================================================================
-- AlimaCare migration 004: background push notifications for patients
--
-- Stores each patient's browser push subscription so the server can alert them
-- ("you're next" / "your turn") even when the website is closed. A subscription
-- is deleted automatically once the visit is finished. Run after 001-003.
-- Idempotent.
-- ============================================================================

begin;

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  patient_uuid uuid not null references public.patients(id) on delete cascade,
  endpoint text not null unique check (char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  sent_next boolean not null default false,
  sent_called boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists push_subscriptions_patient_idx
  on public.push_subscriptions (patient_uuid);

-- Nobody reads this table from the browser: RLS on, no policies.
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;

-- The server (service role) sends notifications and cleans up.
grant select, update, delete on public.push_subscriptions to service_role;

-- Anonymous patients save a subscription only through this function, which
-- needs a real ticket reference and ignores finished visits.
create or replace function public.save_push_subscription(
  p_ref text,
  p_endpoint text,
  p_p256dh text,
  p_auth text
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v public.patients;
begin
  if p_ref is null or length(p_ref) > 64 then
    return false;
  end if;

  if p_ref ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select * into v from public.patients where id = p_ref::uuid;
  else
    select * into v from public.patients where patient_id = p_ref;
  end if;

  if not found
     or v.status in ('COMPLETED', 'CANCELLED', 'NO_SHOW', 'ARCHIVED') then
    return false;
  end if;

  insert into public.push_subscriptions (patient_uuid, endpoint, p256dh, auth)
  values (v.id, p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update
    set patient_uuid = excluded.patient_uuid,
        p256dh = excluded.p256dh,
        auth = excluded.auth,
        sent_next = false,
        sent_called = false;

  return true;
end;
$$;

revoke all on function public.save_push_subscription(text, text, text, text) from public;
grant execute on function public.save_push_subscription(text, text, text, text)
  to anon, authenticated, service_role;

-- The notifier reads the queue with the service role.
grant select on public.patients to service_role;

commit;
