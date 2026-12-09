-- ============================================================================
-- AlimaCare migration 011: "I'm ready" signal
--
-- When a patient is next in line they can tap "I'm ready" on their ticket page
-- and staff see a Ready badge. Extends the presence signal from migration 010.
-- Run after 010. Idempotent.
-- ============================================================================

begin;

alter table public.patients
  drop constraint if exists patients_presence_signal_values;

alter table public.patients
  add constraint patients_presence_signal_values
    check (presence_signal is null
           or presence_signal in ('ARRIVED', 'RUNNING_LATE', 'READY'));

create or replace function public.set_ticket_presence(p_ref text, p_signal text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v public.patients;
begin
  if p_ref is null
     or p_ref !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     or p_signal not in ('ARRIVED', 'RUNNING_LATE', 'READY') then
    return false;
  end if;

  select * into v from public.patients where id = p_ref::uuid;

  if not found
     or v.status not in ('PENDING_RECEPTION', 'APPROVED', 'WAITING', 'CALLED') then
    return false;
  end if;

  -- "Ready" only makes sense once the patient is waiting for the doctor.
  if p_signal = 'READY' and v.status not in ('WAITING', 'CALLED') then
    return false;
  end if;

  -- "I'm here" never downgrades an existing "Ready".
  if p_signal = 'ARRIVED' and v.presence_signal = 'READY' then
    return true;
  end if;

  update public.patients
     set presence_signal = p_signal,
         presence_at = now()
   where id = v.id;

  return true;
end;
$$;

revoke all on function public.set_ticket_presence(text, text) from public;
grant execute on function public.set_ticket_presence(text, text)
  to anon, authenticated, service_role;

commit;
