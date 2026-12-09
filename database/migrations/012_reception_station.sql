-- ============================================================================
-- AlimaCare migration 012: call a patient to a reception station
--
-- Reception calls a waiting patient to a station (Station 1, 2, 3...) for the
-- weight, height and blood pressure check. The patient's ticket page, sound
-- alert, push notification and SMS then tell them exactly where to go.
-- Calling again (same or another station) alerts the patient again.
--
-- Run after 010. Idempotent.
-- ============================================================================

begin;

alter table public.patients
  add column if not exists reception_station text,
  add column if not exists reception_called_at timestamptz,
  add column if not exists sms_reception_sent_at timestamptz;

do $$
begin
  alter table public.patients
    add constraint patients_reception_station_length
      check (reception_station is null
             or char_length(btrim(reception_station)) between 1 and 40);
exception
  when duplicate_object then null;
end $$;

alter table public.push_subscriptions
  add column if not exists sent_reception_at timestamptz;

-- Reception/admin staff set these two columns through their signed-in session.
grant update (reception_station, reception_called_at)
  on public.patients to authenticated;

-- Ticket status now also returns the station while the patient is still at the
-- reception stage.
create or replace function public.get_ticket_status(p_ref text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v public.patients;
  v_ahead integer;
  v_avg numeric;
  v_samples integer;
begin
  if p_ref is null or length(p_ref) > 64 then
    return null;
  end if;

  if p_ref ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select * into v from public.patients where id = p_ref::uuid;
  else
    select * into v from public.patients where patient_id = p_ref;
  end if;

  if not found then
    return null;
  end if;

  if v.status in ('COMPLETED', 'CANCELLED', 'NO_SHOW', 'ARCHIVED') then
    v_ahead := null;
  elsif v.status in ('CALLED', 'ONGOING') then
    v_ahead := 0;
  elsif v.queue_date is not null and v.department is not null then
    select count(*)::integer into v_ahead
    from public.patients o
    where o.queue_date = v.queue_date
      and o.department = v.department
      and o.registration_datetime < v.registration_datetime
      and o.status in ('PENDING_RECEPTION', 'APPROVED', 'WAITING');
  end if;

  if v.department is not null then
    select avg(m), count(*)::integer
      into v_avg, v_samples
    from (
      select extract(epoch from (p.completed_time - p.consultation_start_time)) / 60.0 as m
      from public.patients p
      where p.department = v.department
        and p.status = 'COMPLETED'
        and p.consultation_start_time is not null
        and p.completed_time > p.consultation_start_time
        and p.completed_time > now() - interval '14 days'
      order by p.completed_time desc
      limit 50
    ) recent
    where m between 3 and 60;
  end if;

  return jsonb_build_object(
    'patient_id', v.patient_id,
    'full_name', v.full_name,
    'status', v.status,
    'visit_purpose', v.visit_purpose,
    'department', v.department,
    'priority_lane', v.priority_lane,
    'priority_verification', v.priority_verification,
    'queue_number', v.queue_number,
    'assigned_room', v.assigned_room,
    'estimated_wait_minutes', v.estimated_wait_minutes,
    'assigned_doctor', v.assigned_doctor,
    'completed_time', v.completed_time,
    'patients_ahead', v_ahead,
    'avg_service_minutes',
      case when coalesce(v_samples, 0) >= 5 then round(v_avg)::integer end,
    'presence_signal', v.presence_signal,
    'reception_station', case when v.status = 'PENDING_RECEPTION' then v.reception_station end,
    'reception_called_at', case when v.status = 'PENDING_RECEPTION' then v.reception_called_at end,
    'has_feedback', exists (
      select 1 from public.visit_feedback f where f.patient_uuid = v.id
    )
  );
end;
$$;

revoke all on function public.get_ticket_status(text) from public;
grant execute on function public.get_ticket_status(text) to anon, authenticated, service_role;

commit;
