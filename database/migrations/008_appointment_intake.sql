-- ============================================================================
-- AlimaCare migration 008: appointment intake details
--
-- Patients now book an appointment through the same intake form as a walk-in.
-- The appointment keeps a copy of the answers the walk-in form collects, so
-- staff and the doctor see the same information without joining the live
-- patient queue.
--
-- Idempotent. Run after 006.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. Intake columns (same vocabulary as public.patients)
-- ----------------------------------------------------------------------------
alter table public.appointments
  add column if not exists respondent_role public.respondent_role,
  add column if not exists visit_purpose public.visit_purpose,
  add column if not exists identity_unknown boolean not null default false,
  add column if not exists civil_status public.civil_status,
  add column if not exists address text,
  add column if not exists allergies text,
  add column if not exists symptom_duration text,
  add column if not exists symptom_severity smallint,
  add column if not exists medical_history text,
  add column if not exists current_medications text,
  add column if not exists has_request_slip boolean,
  add column if not exists priority_lane public.priority_lane not null default 'regular',
  add column if not exists priority_id_number text,
  add column if not exists payment_type public.payment_type not null default 'cash',
  add column if not exists hmo_provider text,
  add column if not exists hmo_no text,
  add column if not exists philhealth_pin text,
  add column if not exists emergency_contact_name text,
  add column if not exists emergency_contact_relationship text,
  add column if not exists emergency_contact_number text,
  add column if not exists guardian_full_name text,
  add column if not exists guardian_relationship public.guardian_relationship,
  add column if not exists guardian_contact_number text,
  add column if not exists guardian_id_type text,
  add column if not exists signature_data text;

do $$
begin
  alter table public.appointments
    add constraint appointments_scheduled_purpose
      check (visit_purpose is null or visit_purpose in ('consultation', 'diagnostic')),
    add constraint appointments_intake_lengths
      check (
        char_length(coalesce(address, '')) <= 240
        and char_length(coalesce(allergies, '')) <= 500
        and char_length(coalesce(symptom_duration, '')) <= 200
        and char_length(coalesce(medical_history, '')) <= 1000
        and char_length(coalesce(current_medications, '')) <= 1000
        and char_length(coalesce(priority_id_number, '')) <= 60
        and char_length(coalesce(emergency_contact_name, '')) <= 120
        and char_length(coalesce(emergency_contact_relationship, '')) <= 60
        and char_length(coalesce(guardian_full_name, '')) <= 120
        and char_length(coalesce(guardian_id_type, '')) <= 80
        and char_length(coalesce(signature_data, '')) <= 800000
      );
exception
  when duplicate_object then null;
end $$;

comment on column public.appointments.visit_purpose
  is 'Only consultation and diagnostic visits can be scheduled.';

-- ----------------------------------------------------------------------------
-- 2. Booking RPC: accept the full intake payload
--
-- Accepts both the new shape { doctorId, date, time, intake: {...} } and the
-- old flat shape, so a client still on the previous deployment can finish a
-- booking during the rollout.
-- ----------------------------------------------------------------------------
create or replace function public.book_appointment(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_intake jsonb;
  v_doctor public.doctors;
  v_date date;
  v_time time;
  v_dob date;
  v_age integer;
  v_full_name text;
  v_sex text;
  v_contact text;
  v_reason text;
  v_role public.respondent_role;
  v_purpose public.visit_purpose;
  v_row public.appointments;
begin
  if p is null or jsonb_typeof(p) <> 'object' then
    raise exception 'Invalid appointment request.';
  end if;

  v_intake := case when p ? 'intake' then p -> 'intake' else p end;

  if v_intake is null or jsonb_typeof(v_intake) <> 'object' then
    raise exception 'Invalid appointment details.';
  end if;

  select d.*
  into v_doctor
  from public.doctors d
  where d.id = (p ->> 'doctorId')::uuid
    and d.active
    and d.accepts_patients;

  if not found then
    raise exception 'That doctor is not available for appointments.';
  end if;

  v_date := (p ->> 'date')::date;
  v_time := (p ->> 'time')::time;
  v_full_name := btrim(coalesce(v_intake ->> 'fullName', ''));
  v_dob := nullif(v_intake ->> 'dob', '')::date;
  v_age := nullif(v_intake ->> 'age', '')::integer;
  v_sex := btrim(coalesce(v_intake ->> 'sex', ''));
  v_contact := regexp_replace(coalesce(v_intake ->> 'contactNumber', ''), '[\s()-]', '', 'g');
  -- The previous client sent `reason` and no age; keep accepting that shape.
  v_reason := btrim(coalesce(
    nullif(v_intake ->> 'chiefComplaint', ''),
    nullif(v_intake ->> 'reason', ''),
    ''
  ));

  v_role := coalesce(
    nullif(v_intake ->> 'respondentRole', '')::public.respondent_role,
    'self'
  );
  v_purpose := coalesce(
    nullif(v_intake ->> 'visitPurpose', '')::public.visit_purpose,
    'consultation'
  );

  if v_purpose not in ('consultation', 'diagnostic') then
    raise exception 'Appointments are only for consultations or diagnostics. For emergencies, please use walk-in intake.';
  end if;

  if coalesce((v_intake ->> 'consentGiven')::boolean, false) is not true then
    raise exception 'Please accept the data privacy consent.';
  end if;

  if v_full_name = '' then
    raise exception 'Full name is required.';
  end if;

  if v_dob is null then
    raise exception 'Date of birth is required.';
  end if;

  if v_sex not in ('Male', 'Female', 'Other') then
    raise exception 'Invalid sex.';
  end if;

  if v_contact !~ '^[0-9+]{7,15}$' then
    raise exception 'Enter a valid contact number.';
  end if;

  if v_reason = '' then
    raise exception 'Please enter the reason for your visit.';
  end if;

  if v_age is null and v_dob is not null then
    v_age := extract(year from age(v_date, v_dob))::integer;
  end if;

  if v_age is null or v_age < 0 or v_age > 150 then
    raise exception 'Date of birth is not valid.';
  end if;

  if not exists (
    select 1
    from public.appointment_slots(v_doctor.id, 7) s
    where s.slot_date = v_date and s.slot_start = v_time
  ) then
    raise exception 'That time slot is no longer available. Please choose another.';
  end if;

  insert into public.appointments (
    full_name,
    dob,
    age,
    sex,
    contact_number,
    reason,
    respondent_role,
    visit_purpose,
    identity_unknown,
    civil_status,
    address,
    allergies,
    symptom_duration,
    symptom_severity,
    medical_history,
    current_medications,
    has_request_slip,
    priority_lane,
    priority_id_number,
    payment_type,
    hmo_provider,
    hmo_no,
    philhealth_pin,
    emergency_contact_name,
    emergency_contact_relationship,
    emergency_contact_number,
    guardian_full_name,
    guardian_relationship,
    guardian_contact_number,
    guardian_id_type,
    signature_data,
    consent_given,
    doctor_id,
    doctor_name,
    department,
    room,
    scheduled_date,
    scheduled_time
  )
  values (
    v_full_name,
    v_dob,
    v_age::smallint,
    v_sex::public.patient_sex,
    v_contact,
    v_reason,
    v_role,
    v_purpose,
    false,
    nullif(v_intake ->> 'civilStatus', '')::public.civil_status,
    nullif(v_intake ->> 'address', ''),
    nullif(v_intake ->> 'allergies', ''),
    nullif(v_intake ->> 'symptomDuration', ''),
    nullif(v_intake ->> 'symptomSeverity', '')::smallint,
    nullif(v_intake ->> 'medicalHistory', ''),
    nullif(v_intake ->> 'currentMedications', ''),
    nullif(v_intake ->> 'hasRequestSlip', '')::boolean,
    coalesce(nullif(v_intake ->> 'priorityLane', ''), 'regular')::public.priority_lane,
    nullif(v_intake ->> 'priorityIdNumber', ''),
    coalesce(nullif(v_intake ->> 'paymentType', ''), 'cash')::public.payment_type,
    nullif(v_intake ->> 'hmoProvider', ''),
    nullif(v_intake ->> 'hmoNo', ''),
    nullif(v_intake ->> 'philhealthPin', ''),
    nullif(v_intake ->> 'emergencyContactName', ''),
    nullif(v_intake ->> 'emergencyContactRelationship', ''),
    nullif(v_intake ->> 'emergencyContactNumber', ''),
    nullif(v_intake ->> 'guardianFullName', ''),
    nullif(v_intake ->> 'guardianRelationship', '')::public.guardian_relationship,
    nullif(v_intake ->> 'guardianContactNumber', ''),
    nullif(v_intake ->> 'guardianIdType', ''),
    nullif(v_intake ->> 'signatureData', ''),
    true,
    v_doctor.id,
    v_doctor.full_name,
    v_doctor.department,
    v_doctor.room,
    v_date,
    v_time
  )
  returning * into v_row;

  return jsonb_build_object(
    'id', v_row.id,
    'reference', v_row.reference,
    'fullName', v_row.full_name,
    'doctorId', v_row.doctor_id,
    'doctorName', v_row.doctor_name,
    'department', v_row.department,
    'room', v_row.room,
    'date', v_row.scheduled_date,
    'time', v_row.scheduled_time,
    'status', v_row.status,
    'priorityLane', v_row.priority_lane,
    'paymentType', v_row.payment_type,
    'createdAt', v_row.created_at
  );
exception
  when unique_violation then
    raise exception 'That time slot was just taken. Please choose another.';
  when invalid_text_representation or invalid_datetime_format then
    raise exception 'Invalid appointment details.';
end;
$$;

commit;
