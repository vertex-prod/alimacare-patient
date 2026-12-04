-- ============================================================================
-- AlimaCare migration 005: priority lane verification
--
-- A patient can only CLAIM Senior / PWD / Pregnant on the form. Staff verify
-- the physical ID at the counter and either confirm the lane or downgrade the
-- patient to Regular. Run after 001-004. Idempotent.
-- ============================================================================

begin;

alter table public.patients
  add column if not exists priority_id_number text
    check (priority_id_number is null or char_length(priority_id_number) <= 60),
  add column if not exists priority_claimed_lane public.priority_lane,
  add column if not exists priority_verification text not null default 'not_required'
    check (priority_verification in ('not_required', 'pending', 'verified', 'downgraded')),
  add column if not exists priority_verified_by_name text,
  add column if not exists priority_verified_at timestamptz;

-- Backfill: existing priority patients still need a counter check.
update public.patients
set priority_verification = 'pending',
    priority_claimed_lane = priority_lane
where priority_lane <> 'regular' and priority_verification = 'not_required';

-- Staff may change only the verification outcome (and downgrade the lane).
grant update (
  priority_lane, priority_verification, priority_verified_by_name,
  priority_verified_at
) on public.patients to authenticated;
grant update (
  priority_lane, priority_verification, priority_verified_by_name,
  priority_verified_at
) on public.patients to service_role;

-- register_patient: same whitelist as before plus the claimed lane, ID number
-- and server-side eligibility rules (so the API cannot be bypassed).
create or replace function public.register_patient(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row public.patients;
  v_lane public.priority_lane;
  v_age smallint;
  v_sex text;
begin
  if p is null or jsonb_typeof(p) <> 'object' then
    raise exception 'Invalid registration.';
  end if;

  if not coalesce((p ->> 'consent_given')::boolean, false) then
    raise exception 'Data privacy consent is required.';
  end if;

  v_lane := coalesce(nullif(p ->> 'priority_lane', ''), 'regular')::public.priority_lane;
  v_age := (p ->> 'age')::smallint;
  v_sex := p ->> 'sex';

  if v_lane = 'senior_citizen' and v_age < 60 then
    raise exception 'Senior Citizen lane requires age 60 or above.';
  end if;
  if v_lane = 'pregnant' and (v_sex <> 'Female' or v_age < 10 or v_age > 60) then
    raise exception 'Pregnant lane is only available for female patients of childbearing age.';
  end if;
  if v_lane in ('senior_citizen', 'pwd')
     and coalesce(nullif(trim(p ->> 'priority_id_number'), ''), '') = '' then
    raise exception 'An ID number is required for this priority lane.';
  end if;

  insert into public.patients (
    respondent_role, visit_purpose, full_name, identity_unknown, dob, age, sex,
    civil_status, address, contact_number, chief_complaint, allergies,
    symptom_duration, symptom_severity, medical_history, existing_conditions,
    current_medications, has_request_slip, priority_lane, payment_type,
    hmo_provider, hmo_no, philhealth_pin, employer_name, room_preference,
    emergency_contact_name, emergency_contact_relationship,
    emergency_contact_number, guardian_full_name, guardian_relationship,
    guardian_contact_number, guardian_id_type, signature_data, consent_given,
    status, priority_id_number, priority_claimed_lane, priority_verification
  )
  values (
    (p ->> 'respondent_role')::public.respondent_role,
    (p ->> 'visit_purpose')::public.visit_purpose,
    p ->> 'full_name',
    coalesce((p ->> 'identity_unknown')::boolean, false),
    nullif(p ->> 'dob', '')::date,
    v_age,
    (p ->> 'sex')::public.patient_sex,
    nullif(p ->> 'civil_status', '')::public.civil_status,
    p ->> 'address',
    p ->> 'contact_number',
    p ->> 'chief_complaint',
    p ->> 'allergies',
    p ->> 'symptom_duration',
    nullif(p ->> 'symptom_severity', '')::smallint,
    p ->> 'medical_history',
    p ->> 'existing_conditions',
    p ->> 'current_medications',
    nullif(p ->> 'has_request_slip', '')::boolean,
    v_lane,
    coalesce(nullif(p ->> 'payment_type', ''), 'cash')::public.payment_type,
    p ->> 'hmo_provider',
    p ->> 'hmo_no',
    p ->> 'philhealth_pin',
    p ->> 'employer_name',
    nullif(p ->> 'room_preference', '')::public.room_preference,
    p ->> 'emergency_contact_name',
    p ->> 'emergency_contact_relationship',
    p ->> 'emergency_contact_number',
    p ->> 'guardian_full_name',
    nullif(p ->> 'guardian_relationship', '')::public.guardian_relationship,
    p ->> 'guardian_contact_number',
    p ->> 'guardian_id_type',
    p ->> 'signature_data',
    true,
    'PENDING_RECEPTION',
    nullif(trim(p ->> 'priority_id_number'), ''),
    case when v_lane <> 'regular' then v_lane end,
    case when v_lane <> 'regular' then 'pending' else 'not_required' end
  )
  returning * into v_row;

  return to_jsonb(v_row) - 'signature_data';
end;
$$;

-- get_ticket_status: now also returns the verification state for the badge.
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
    'patients_ahead', v_ahead
  );
end;
$$;

revoke all on function public.register_patient(jsonb) from public;
revoke all on function public.get_ticket_status(text) from public;
grant execute on function public.register_patient(jsonb) to anon, authenticated, service_role;
grant execute on function public.get_ticket_status(text) to anon, authenticated, service_role;

commit;
