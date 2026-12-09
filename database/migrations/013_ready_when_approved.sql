-- ============================================================================
-- AlimaCare migration 013: "I'm ready" also for approved patients
--
-- Reception approves a patient after the vitals check, which puts them in line
-- for the doctor. Approved patients can now tap "I'm ready" like waiting ones.
-- Run after 011. Idempotent.
-- ============================================================================

begin;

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

  -- "Ready" only makes sense once the patient is in line for the doctor.
  if p_signal = 'READY' and v.status not in ('APPROVED', 'WAITING', 'CALLED') then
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
